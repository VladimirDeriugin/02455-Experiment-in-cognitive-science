"""Batch runner tests. A stub batch client stands in for the API - no calls, no cost."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pipeline.batch import run_batch_pipeline
from pipeline.config import PipelineConfig
from pipeline.stages import ORDER

from test_runner import PNG_1X1, _payloads  # noqa: E402


@pytest.fixture
def images(tmp_path: Path) -> list[Path]:
    # A space in a filename must not reach a custom_id.
    paths = []
    for name in ("chess.png", "man and sign.png", "powerful cat.png"):
        path = tmp_path / name
        path.write_bytes(PNG_1X1)
        paths.append(path)
    return paths


def _message(payload: dict):
    return SimpleNamespace(
        content=[SimpleNamespace(type="text", text=json.dumps(payload))],
        stop_reason="end_turn",
        stop_details=None,
        usage=SimpleNamespace(
            input_tokens=10, output_tokens=5,
            cache_read_input_tokens=0, cache_creation_input_tokens=0,
        ),
    )


class StubBatchClient:
    """Serves one canned payload per stage, to every request in that round.

    `fail` maps a custom_id to the round index at which it should error.
    """

    def __init__(self, n_captions: int, n_total: int, fail: dict[str, int] | None = None):
        self.stage_payloads = _payloads(n_captions, n_total)
        self.fail = fail or {}
        self.rounds: list[list[dict]] = []
        self.batches: dict[str, tuple[int, list[dict]]] = {}
        self.messages = SimpleNamespace(
            batches=SimpleNamespace(
                create=self._create, retrieve=self._retrieve, results=self._results,
            )
        )

    def _create(self, requests):
        index = len(self.rounds)
        self.rounds.append(list(requests))
        batch_id = f"batch-{index}"
        self.batches[batch_id] = (index, list(requests))
        return SimpleNamespace(id=batch_id, processing_status="in_progress")

    def _retrieve(self, batch_id):
        return SimpleNamespace(
            id=batch_id, processing_status="ended",
            request_counts=SimpleNamespace(processing=0, succeeded=0, errored=0),
        )

    def _results(self, batch_id):
        index, requests = self.batches[batch_id]
        payload = self.stage_payloads[index]
        for request in requests:
            custom_id = request["custom_id"]
            if self.fail.get(custom_id) == index:
                yield SimpleNamespace(
                    custom_id=custom_id,
                    result=SimpleNamespace(
                        type="errored", error=SimpleNamespace(type="invalid_request")
                    ),
                )
            else:
                yield SimpleNamespace(
                    custom_id=custom_id,
                    result=SimpleNamespace(type="succeeded", message=_message(payload)),
                )


def _config() -> PipelineConfig:
    return PipelineConfig(n_final=2, n_captions_per_strategy=3, n_narratives=1)


def test_batch_runs_one_round_per_stage_with_every_image(images):
    client = StubBatchClient(n_captions=3, n_total=6)

    results, failures = run_batch_pipeline(
        images, client=client, config=_config(), poll_seconds=0
    )

    assert len(client.rounds) == len(ORDER) == 6
    assert [len(r) for r in client.rounds] == [3] * 6
    assert set(results) == set(images)
    assert failures == {}


def test_batch_results_match_the_live_runner_shape(images):
    client = StubBatchClient(n_captions=3, n_total=6)

    results, _ = run_batch_pipeline(
        images, client=client, config=_config(), poll_seconds=0
    )

    result = results[images[0]]
    assert len(result.ranked) == 6
    assert result.final == [e.text for e in result.ranked[:2]]
    assert {e.source for e in result.ranked} == {"visual", "narrative"}
    assert result.issues == []


def test_batch_usage_is_marked_as_the_batch_tier(images):
    client = StubBatchClient(n_captions=3, n_total=6)

    results, _ = run_batch_pipeline(
        images, client=client, config=_config(), poll_seconds=0
    )

    usage = results[images[0]].usage
    # Half-price tokens - the counts alone would not say so.
    assert usage["tier"] == "batch"
    assert sorted(usage["per_stage"]) == sorted(ORDER)
    assert usage["total"]["input_tokens"] == 60


def test_custom_ids_never_carry_the_filename(images):
    client = StubBatchClient(n_captions=3, n_total=6)

    run_batch_pipeline(images, client=client, config=_config(), poll_seconds=0)

    ids = {request["custom_id"] for round_ in client.rounds for request in round_}
    assert ids == {"img-0000", "img-0001", "img-0002"}
    assert not any(" " in cid for cid in ids)


def test_a_failed_image_is_dropped_from_later_rounds_and_reported(images):
    # The second image fails at round 0 (visual details).
    client = StubBatchClient(n_captions=3, n_total=6, fail={"img-0001": 0})

    results, failures = run_batch_pipeline(
        images, client=client, config=_config(), poll_seconds=0
    )

    assert set(results) == {images[0], images[2]}
    assert list(failures) == [images[1]]
    assert "visual_details" in failures[images[1]]
    # Round 0 carried all three; every later round carries only the survivors.
    assert [len(r) for r in client.rounds] == [3, 2, 2, 2, 2, 2]


def test_a_failure_in_a_later_round_still_yields_the_other_images(images):
    # The third image fails at round 5 (ranking) - the last stage.
    client = StubBatchClient(n_captions=3, n_total=6, fail={"img-0002": 5})

    results, failures = run_batch_pipeline(
        images, client=client, config=_config(), poll_seconds=0
    )

    assert set(results) == {images[0], images[1]}
    assert "ranking" in failures[images[2]]
    assert [len(r) for r in client.rounds] == [3] * 6


def test_batch_requests_carry_the_same_params_as_a_live_call(images):
    client = StubBatchClient(n_captions=3, n_total=6)

    run_batch_pipeline(images, client=client, config=_config(), poll_seconds=0)

    params = client.rounds[0][0]["params"]
    assert params["model"] == _config().visual_details.model
    assert params["thinking"] == {"type": "adaptive"}
    assert params["output_config"]["format"]["type"] == "json_schema"
    assert params["output_config"]["effort"] == _config().visual_details.effort


def test_only_the_image_stages_send_the_image(images):
    client = StubBatchClient(n_captions=3, n_total=6)

    run_batch_pipeline(images, client=client, config=_config(), poll_seconds=0)

    sends_image = [
        any(
            block["type"] == "image"
            for block in round_[0]["params"]["messages"][0]["content"]
        )
        for round_ in client.rounds
    ]
    assert sends_image == [True, True, False, False, False, True]
