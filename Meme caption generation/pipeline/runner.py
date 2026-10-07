"""Orchestration: image in, ranked captions out.

This module holds the parts that are the same whether the run goes through the
live API or the Batch API - caption anonymisation, mapping the ranking back,
and assembling the result. `run_pipeline` is the live, one-image-at-a-time
path; `batch.py` is the half-price path for a whole folder.

The one methodological addition to the paper: before the ranking agent sees the
candidate captions, they are shuffled with a fixed seed and relabelled
`C01`..`CNN`. The ranker therefore cannot tell a visual-humor caption from a
narrative-driven one, so the two strategies can be compared without position or
source bias. The mapping back to the source is kept here and reattached after.
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import anthropic
from pydantic import BaseModel

from . import stages
from .client import StageSpec, StageUsage, load_image_block, run_stage
from .config import STAGE_FIELDS, PipelineConfig
from .schemas import CaptionSet, HumorIdeation, NarrativeSet, Ranking, VisualDetails

CaptionSource = Literal["visual", "narrative"]


@dataclass(frozen=True)
class Candidate:
    caption_id: str
    source: CaptionSource
    text: str


class RankedEntry(BaseModel):
    rank: int
    caption_id: str
    source: CaptionSource
    text: str
    humor: int
    relatability: int
    alignment: int
    mean_score: float
    keep: bool
    reason: str


class PipelineResult(BaseModel):
    image: str
    config: dict[str, Any]
    visual_details: VisualDetails
    humor_ideation: HumorIdeation
    narratives: NarrativeSet
    captions: dict[str, list[str]]
    ranked: list[RankedEntry]
    final: list[str]
    """The top `n_final` captions - what you actually use as stimuli."""

    kept: list[str]
    ranking_notes: str
    issues: list[str]
    usage: dict[str, Any]


def config_summary(config: PipelineConfig) -> dict[str, Any]:
    return {
        "stages": {
            name: {
                "model": getattr(config, name).model,
                "max_tokens": getattr(config, name).max_tokens,
                "effort": getattr(config, name).effort,
            }
            for name in STAGE_FIELDS
        },
        "n_narratives": config.n_narratives,
        "n_captions_per_strategy": config.n_captions_per_strategy,
        "n_final": config.n_final,
        "shuffle_seed": config.shuffle_seed,
    }


def anonymise(
    visual_captions: list[str], narrative_captions: list[str], seed: int
) -> list[Candidate]:
    """Shuffle both caption sets together and relabel them C01..CNN."""
    pooled: list[tuple[CaptionSource, str]] = [
        ("visual", text) for text in visual_captions
    ] + [("narrative", text) for text in narrative_captions]
    random.Random(seed).shuffle(pooled)
    return [
        Candidate(caption_id=f"C{i:02d}", source=source, text=text)
        for i, (source, text) in enumerate(pooled, start=1)
    ]


def resolve_ranking(
    ranking: Ranking, candidates: list[Candidate]
) -> tuple[list[RankedEntry], list[str]]:
    """Map the ranker's ids back to captions, reporting any id problems."""
    by_id = {c.caption_id: c for c in candidates}
    issues: list[str] = []
    entries: list[RankedEntry] = []
    seen: set[str] = set()

    for scored in ranking.ranked:
        candidate = by_id.get(scored.id)
        if candidate is None:
            issues.append(f"ranker returned unknown caption id {scored.id!r}; dropped")
            continue
        if scored.id in seen:
            issues.append(f"ranker returned caption id {scored.id!r} twice; kept the first")
            continue
        seen.add(scored.id)
        entries.append(
            RankedEntry(
                rank=len(entries) + 1,
                caption_id=candidate.caption_id,
                source=candidate.source,
                text=candidate.text,
                humor=scored.humor,
                relatability=scored.relatability,
                alignment=scored.alignment,
                mean_score=round(
                    (scored.humor + scored.relatability + scored.alignment) / 3, 2
                ),
                keep=scored.keep,
                reason=scored.reason,
            )
        )

    missing = [c.caption_id for c in candidates if c.caption_id not in seen]
    if missing:
        issues.append(
            f"ranker did not score {len(missing)} caption(s): {', '.join(missing)}; "
            "appended unranked at the end"
        )
        for caption_id in missing:
            candidate = by_id[caption_id]
            entries.append(
                RankedEntry(
                    rank=len(entries) + 1,
                    caption_id=candidate.caption_id,
                    source=candidate.source,
                    text=candidate.text,
                    humor=0,
                    relatability=0,
                    alignment=0,
                    mean_score=0.0,
                    keep=False,
                    reason="not scored by the ranking agent",
                )
            )

    return entries, issues


def select_final(ranked: list[RankedEntry], n_final: int) -> tuple[list[str], list[str]]:
    """The top `n_final` captions the ranker kept, plus any shortfall warning.

    Falls back to filtered captions in rank order if the ranker kept fewer than
    `n_final` - you asked for N stimuli and should get N, with a warning rather
    than a silently short list.
    """
    issues: list[str] = []
    kept = [e for e in ranked if e.keep]
    chosen = kept[:n_final]

    if len(chosen) < n_final:
        shortfall = n_final - len(chosen)
        filler = [e for e in ranked if not e.keep][:shortfall]
        if filler:
            issues.append(
                f"ranker kept only {len(kept)} caption(s) but {n_final} were requested; "
                f"topped up with {len(filler)} filtered caption(s) - review these"
            )
            chosen = chosen + filler
        else:
            issues.append(
                f"only {len(chosen)} caption(s) available but {n_final} were requested"
            )

    return [e.text for e in chosen], issues


def check_caption_counts(
    visual: CaptionSet, narrative: CaptionSet, expected: int
) -> list[str]:
    issues = []
    for label, produced in (
        ("visual", len(visual.captions)),
        ("narrative", len(narrative.captions)),
    ):
        if produced != expected:
            issues.append(
                f"{label} caption agent returned {produced} captions, expected {expected}"
            )
    return issues


def assemble(
    image_path: Path,
    config: PipelineConfig,
    visual: VisualDetails,
    humor: HumorIdeation,
    narratives: NarrativeSet,
    visual_set: CaptionSet,
    narrative_set: CaptionSet,
    ranking: Ranking,
    candidates: list[Candidate],
    usage: StageUsage,
    issues: list[str],
) -> PipelineResult:
    """Build the result object once every stage has produced its output."""
    ranked, ranking_issues = resolve_ranking(ranking, candidates)
    final, final_issues = select_final(ranked, config.n_final)

    return PipelineResult(
        image=str(image_path),
        config=config_summary(config),
        visual_details=visual,
        humor_ideation=humor,
        narratives=narratives,
        captions={
            "visual": visual_set.captions,
            "narrative": narrative_set.captions,
        },
        ranked=ranked,
        final=final,
        kept=[e.text for e in ranked if e.keep],
        ranking_notes=ranking.notes,
        issues=issues + ranking_issues + final_issues,
        usage=usage.as_dict(),
    )


def run_pipeline(
    image_path: Path,
    *,
    client: anthropic.Anthropic | None = None,
    config: PipelineConfig | None = None,
    on_stage: Any = None,
) -> PipelineResult:
    """Run all six agents over one image, live.

    `on_stage` is an optional callback taking the stage name, called as each
    stage starts - used by the CLI for progress output.
    """
    client = client or anthropic.Anthropic()
    config = config or PipelineConfig.cheap()
    usage = StageUsage()
    issues: list[str] = []

    def go(spec: StageSpec):
        if on_stage is not None:
            on_stage(spec.name)
        parsed, stage_usage = run_stage(client, spec)
        usage.record(spec.name, stage_usage)
        return parsed

    image = load_image_block(image_path)

    visual = go(stages.visual_details_spec(config.visual_details, image))
    humor = go(stages.humor_ideation_spec(config.humor_ideation, image, visual))
    narratives = go(
        stages.narratives_spec(config.narratives, visual, humor, config.n_narratives)
    )
    visual_set = go(
        stages.visual_captions_spec(
            config.visual_captions, visual, humor, config.n_captions_per_strategy
        )
    )
    narrative_set = go(
        stages.narrative_captions_spec(
            config.narrative_captions, visual, humor, narratives,
            config.n_captions_per_strategy,
        )
    )

    issues += check_caption_counts(
        visual_set, narrative_set, config.n_captions_per_strategy
    )
    candidates = anonymise(
        visual_set.captions, narrative_set.captions, config.shuffle_seed
    )
    ranking = go(
        stages.ranking_spec(
            config.ranking, image, visual,
            [(c.caption_id, c.text) for c in candidates],
        )
    )

    return assemble(
        image_path, config, visual, humor, narratives, visual_set,
        narrative_set, ranking, candidates, usage, issues,
    )
