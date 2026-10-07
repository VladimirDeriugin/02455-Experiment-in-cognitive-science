"""The half-price path: run a whole folder through the Batch API.

The pipeline is a chain - stage N needs stage N-1 - so a single image cannot be
batched end to end. What batches is the *other* axis: all images at one stage.
So the run is six batch rounds, each holding one request per surviving image:

    round 1: visual details   for every image   -> wait
    round 2: humor ideation   for every image   -> wait
    ...
    round 6: ranking          for every image   -> done

Every token in every round bills at 50% of the standard rate, and nothing about
the prompts or the model changes - this is the one lever here that costs no
quality at all. The price is latency: rounds usually finish in minutes, but the
API's only guarantee is 24 hours.

An image that fails at any round is dropped from the later rounds and reported,
so one bad image cannot take down the run.
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

import anthropic
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request

from . import runner, stages
from .client import (
    PipelineError,
    StageSpec,
    StageUsage,
    build_request_params,
    load_image_block,
    parse_message,
)
from .config import PipelineConfig
from .runner import PipelineResult

POLL_SECONDS = 15


@dataclass
class ImageState:
    """Everything known about one image as it moves through the rounds."""

    path: Path
    image_block: dict[str, Any]
    usage: StageUsage = field(default_factory=lambda: StageUsage(tier="batch"))
    issues: list[str] = field(default_factory=list)
    outputs: dict[str, Any] = field(default_factory=dict)
    candidates: list[runner.Candidate] = field(default_factory=list)
    failed: str | None = None


def _submit(
    client: anthropic.Anthropic, specs: dict[str, StageSpec]
) -> str:
    """Create a batch from {custom_id: spec} and return the batch id."""
    requests = [
        Request(
            custom_id=custom_id,
            params=MessageCreateParamsNonStreaming(**build_request_params(spec)),
        )
        for custom_id, spec in specs.items()
    ]
    try:
        batch = client.messages.batches.create(requests=requests)
    except anthropic.APIStatusError as exc:
        raise PipelineError(f"could not create batch: {exc.message}") from exc
    return batch.id


def _wait(
    client: anthropic.Anthropic,
    batch_id: str,
    poll_seconds: int,
    on_poll: Callable[[str, Any], None] | None,
) -> None:
    while True:
        batch = client.messages.batches.retrieve(batch_id)
        if batch.processing_status == "ended":
            return
        if on_poll is not None:
            on_poll(batch.processing_status, batch.request_counts)
        time.sleep(poll_seconds)


def _collect(
    client: anthropic.Anthropic, batch_id: str, specs: dict[str, StageSpec]
) -> tuple[dict[str, Any], dict[str, str]]:
    """Return ({custom_id: parsed}, {custom_id: error message})."""
    parsed: dict[str, Any] = {}
    errors: dict[str, str] = {}

    for result in client.messages.batches.results(batch_id):
        spec = specs[result.custom_id]
        kind = result.result.type
        if kind == "succeeded":
            try:
                value, usage = parse_message(spec, result.result.message)
            except PipelineError as exc:
                errors[result.custom_id] = str(exc)
            else:
                parsed[result.custom_id] = (value, usage)
        elif kind == "errored":
            errors[result.custom_id] = f"{spec.name}: {result.result.error.type}"
        else:
            errors[result.custom_id] = f"{spec.name}: request {kind}"

    for custom_id in specs:
        if custom_id not in parsed and custom_id not in errors:
            errors[custom_id] = f"{specs[custom_id].name}: no result returned"

    return parsed, errors


def _round(
    client: anthropic.Anthropic,
    stage_name: str,
    specs: dict[str, StageSpec],
    states: dict[str, ImageState],
    poll_seconds: int,
    on_event: Callable[[str], None] | None,
) -> dict[str, Any]:
    """Submit one stage for every live image, wait, and record the outcome."""
    if not specs:
        return {}

    def say(message: str) -> None:
        if on_event is not None:
            on_event(message)

    say(f"{stage_name}: submitting {len(specs)} request(s)")
    batch_id = _submit(client, specs)
    say(f"{stage_name}: batch {batch_id} queued")

    _wait(
        client,
        batch_id,
        poll_seconds,
        lambda status, counts: say(
            f"{stage_name}: {status}, {counts.processing} still processing"
        ),
    )

    parsed, errors = _collect(client, batch_id, specs)
    for custom_id, message in errors.items():
        states[custom_id].failed = message
        states[custom_id].issues.append(message)
    if errors:
        say(f"{stage_name}: {len(errors)} failed, {len(parsed)} succeeded")
    else:
        say(f"{stage_name}: all {len(parsed)} succeeded")

    values = {}
    for custom_id, (value, usage) in parsed.items():
        states[custom_id].usage.record(stage_name, usage)
        states[custom_id].outputs[stage_name] = value
        values[custom_id] = value
    return values


def run_batch_pipeline(
    image_paths: list[Path],
    *,
    client: anthropic.Anthropic | None = None,
    config: PipelineConfig | None = None,
    poll_seconds: int = POLL_SECONDS,
    on_event: Callable[[str], None] | None = None,
) -> tuple[dict[Path, PipelineResult], dict[Path, str]]:
    """Run every image through all six stages, one batch round per stage.

    Returns ({image path: result}, {image path: failure reason}).
    """
    client = client or anthropic.Anthropic()
    config = config or PipelineConfig.cheap()

    # Index-based ids: image filenames may contain spaces or other characters
    # that are awkward as custom_ids, and the mapping back is kept here.
    states = {
        f"img-{i:04d}": ImageState(path=path, image_block=load_image_block(path))
        for i, path in enumerate(image_paths)
    }

    def live() -> dict[str, ImageState]:
        return {cid: st for cid, st in states.items() if st.failed is None}

    # Round 1-2: the image-reading stages.
    _round(
        client, stages.VISUAL_DETAILS,
        {
            cid: stages.visual_details_spec(config.visual_details, st.image_block)
            for cid, st in live().items()
        },
        states, poll_seconds, on_event,
    )
    _round(
        client, stages.HUMOR_IDEATION,
        {
            cid: stages.humor_ideation_spec(
                config.humor_ideation, st.image_block,
                st.outputs[stages.VISUAL_DETAILS],
            )
            for cid, st in live().items()
        },
        states, poll_seconds, on_event,
    )

    # Round 3-5: the text-only stages.
    _round(
        client, stages.NARRATIVES,
        {
            cid: stages.narratives_spec(
                config.narratives, st.outputs[stages.VISUAL_DETAILS],
                st.outputs[stages.HUMOR_IDEATION], config.n_narratives,
            )
            for cid, st in live().items()
        },
        states, poll_seconds, on_event,
    )
    _round(
        client, stages.VISUAL_CAPTIONS,
        {
            cid: stages.visual_captions_spec(
                config.visual_captions, st.outputs[stages.VISUAL_DETAILS],
                st.outputs[stages.HUMOR_IDEATION], config.n_captions_per_strategy,
            )
            for cid, st in live().items()
        },
        states, poll_seconds, on_event,
    )
    _round(
        client, stages.NARRATIVE_CAPTIONS,
        {
            cid: stages.narrative_captions_spec(
                config.narrative_captions, st.outputs[stages.VISUAL_DETAILS],
                st.outputs[stages.HUMOR_IDEATION], st.outputs[stages.NARRATIVES],
                config.n_captions_per_strategy,
            )
            for cid, st in live().items()
        },
        states, poll_seconds, on_event,
    )

    # Round 6: anonymise per image, then rank.
    ranking_specs = {}
    for cid, st in live().items():
        visual_set = st.outputs[stages.VISUAL_CAPTIONS]
        narrative_set = st.outputs[stages.NARRATIVE_CAPTIONS]
        st.issues += runner.check_caption_counts(
            visual_set, narrative_set, config.n_captions_per_strategy
        )
        st.candidates = runner.anonymise(
            visual_set.captions, narrative_set.captions, config.shuffle_seed
        )
        ranking_specs[cid] = stages.ranking_spec(
            config.ranking, st.image_block, st.outputs[stages.VISUAL_DETAILS],
            [(c.caption_id, c.text) for c in st.candidates],
        )
    _round(client, stages.RANKING, ranking_specs, states, poll_seconds, on_event)

    results: dict[Path, PipelineResult] = {}
    failures: dict[Path, str] = {}
    for st in states.values():
        if st.failed is not None:
            failures[st.path] = st.failed
            continue
        results[st.path] = runner.assemble(
            st.path, config,
            st.outputs[stages.VISUAL_DETAILS],
            st.outputs[stages.HUMOR_IDEATION],
            st.outputs[stages.NARRATIVES],
            st.outputs[stages.VISUAL_CAPTIONS],
            st.outputs[stages.NARRATIVE_CAPTIONS],
            st.outputs[stages.RANKING],
            st.candidates, st.usage, st.issues,
        )
    return results, failures
