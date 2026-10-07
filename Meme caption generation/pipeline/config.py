"""Per-stage model configuration and the two presets.

Every stage is a separate agent, so every stage gets its own model, token
ceiling and effort level.

Two presets:

- `paper()`   - faithful to the walkthrough: Opus everywhere, high effort,
                15 + 15 captions.
- `cheap()`   - the default. Tuned down where the profiling said it was
                defensible; see README "Making it cheaper" for what each
                change trades away.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Literal

Effort = Literal["low", "medium", "high", "xhigh", "max"]

DEFAULT_MODEL = "claude-opus-5"
DESCRIPTION_MODEL = "claude-sonnet-5"

STAGE_FIELDS = (
    "visual_details",
    "humor_ideation",
    "narratives",
    "visual_captions",
    "narrative_captions",
    "ranking",
)


@dataclass(frozen=True)
class StageConfig:
    model: str = DEFAULT_MODEL
    max_tokens: int = 16000
    effort: Effort = "high"


@dataclass(frozen=True)
class PipelineConfig:
    visual_details: StageConfig = StageConfig()
    humor_ideation: StageConfig = StageConfig()
    narratives: StageConfig = StageConfig()
    visual_captions: StageConfig = StageConfig()
    narrative_captions: StageConfig = StageConfig()
    ranking: StageConfig = StageConfig()

    n_narratives: int = 5
    n_captions_per_strategy: int = 15
    """Candidates per strategy. Both sets are pooled for the ranker."""

    n_final: int = 5
    """How many top-ranked captions to surface as the final selection."""

    shuffle_seed: int = 0
    """Seed for the shuffle that anonymises caption order before ranking."""

    @classmethod
    def paper(cls) -> "PipelineConfig":
        """Faithful to the walkthrough: Opus at high effort, 15 + 15 captions."""
        return cls()

    @classmethod
    def cheap(cls) -> "PipelineConfig":
        """Roughly a third of the paper preset's cost. See README for the trades.

        Stage 1 is literal description, which is the one job here that does not
        need a frontier model, so it drops to Sonnet at low effort. The stages
        that carry the humour stay on Opus, at medium rather than high effort.
        Candidate captions drop from 15 + 15 to 10 + 10, which is still a 4:1
        field for a final five.
        """
        return cls(
            visual_details=StageConfig(model=DESCRIPTION_MODEL, effort="low"),
            humor_ideation=StageConfig(effort="medium"),
            narratives=StageConfig(effort="medium"),
            visual_captions=StageConfig(effort="medium"),
            narrative_captions=StageConfig(effort="medium"),
            ranking=StageConfig(effort="medium"),
            n_narratives=4,
            n_captions_per_strategy=10,
        )

    def with_model(self, model: str) -> "PipelineConfig":
        """Same config with every stage pointed at `model`."""
        return replace(
            self,
            **{name: replace(getattr(self, name), model=model) for name in STAGE_FIELDS},
        )

    def with_effort(self, effort: Effort) -> "PipelineConfig":
        """Same config with every stage set to `effort`."""
        return replace(
            self,
            **{name: replace(getattr(self, name), effort=effort) for name in STAGE_FIELDS},
        )

    def with_max_tokens(self, max_tokens: int) -> "PipelineConfig":
        return replace(
            self,
            **{
                name: replace(getattr(self, name), max_tokens=max_tokens)
                for name in STAGE_FIELDS
            },
        )


PRESETS = {"paper": PipelineConfig.paper, "cheap": PipelineConfig.cheap}
