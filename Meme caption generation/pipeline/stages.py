"""The six agents, one spec builder each.

Stage order and responsibilities follow the paper:

1. visual detail extraction  (sees the image)
2. visual humor ideation     (sees the image + stage 1)
3. narrative extrapolation   (text only, chains stages 1-2)
4. captions from the visual  (text only)
5. captions from narratives  (text only)
6. Gen Z ranking agent       (sees the image + all candidate captions)

Each function returns a `StageSpec` rather than calling the API, so the same
definition serves the live runner and the batch runner.
"""

from __future__ import annotations

from typing import Any

from . import prompts
from .client import StageSpec
from .config import StageConfig
from .schemas import (
    CaptionSet,
    HumorIdeation,
    NarrativeSet,
    Ranking,
    VisualDetails,
)

VISUAL_DETAILS = "visual_details"
HUMOR_IDEATION = "humor_ideation"
NARRATIVES = "narratives"
VISUAL_CAPTIONS = "visual_captions"
NARRATIVE_CAPTIONS = "narrative_captions"
RANKING = "ranking"

ORDER = (
    VISUAL_DETAILS,
    HUMOR_IDEATION,
    NARRATIVES,
    VISUAL_CAPTIONS,
    NARRATIVE_CAPTIONS,
    RANKING,
)


def visual_details_spec(config: StageConfig, image: dict[str, Any]) -> StageSpec:
    return StageSpec(
        name=VISUAL_DETAILS,
        config=config,
        system=prompts.VISUAL_DETAILS_SYSTEM,
        content=[image, {"type": "text", "text": prompts.VISUAL_DETAILS_USER}],
        output_model=VisualDetails,
    )


def humor_ideation_spec(
    config: StageConfig, image: dict[str, Any], visual: VisualDetails
) -> StageSpec:
    return StageSpec(
        name=HUMOR_IDEATION,
        config=config,
        system=prompts.HUMOR_IDEATION_SYSTEM,
        content=[image, {"type": "text", "text": prompts.humor_ideation_user(visual)}],
        output_model=HumorIdeation,
    )


def narratives_spec(
    config: StageConfig, visual: VisualDetails, humor: HumorIdeation, n: int
) -> StageSpec:
    return StageSpec(
        name=NARRATIVES,
        config=config,
        system=prompts.NARRATIVE_SYSTEM,
        content=[{"type": "text", "text": prompts.narrative_user(visual, humor, n)}],
        output_model=NarrativeSet,
    )


def visual_captions_spec(
    config: StageConfig, visual: VisualDetails, humor: HumorIdeation, n: int
) -> StageSpec:
    return StageSpec(
        name=VISUAL_CAPTIONS,
        config=config,
        system=prompts.CAPTION_SYSTEM,
        content=[
            {"type": "text", "text": prompts.visual_captions_user(visual, humor, n)}
        ],
        output_model=CaptionSet,
    )


def narrative_captions_spec(
    config: StageConfig,
    visual: VisualDetails,
    humor: HumorIdeation,
    narratives: NarrativeSet,
    n: int,
) -> StageSpec:
    return StageSpec(
        name=NARRATIVE_CAPTIONS,
        config=config,
        system=prompts.CAPTION_SYSTEM,
        content=[
            {
                "type": "text",
                "text": prompts.narrative_captions_user(visual, humor, narratives, n),
            }
        ],
        output_model=CaptionSet,
    )


def ranking_spec(
    config: StageConfig,
    image: dict[str, Any],
    visual: VisualDetails,
    captions: list[tuple[str, str]],
) -> StageSpec:
    """`captions` is the shuffled, anonymised (id, text) list."""
    return StageSpec(
        name=RANKING,
        config=config,
        system=prompts.RANKING_SYSTEM,
        content=[
            image,
            {"type": "text", "text": prompts.ranking_user(visual, captions)},
        ],
        output_model=Ranking,
    )
