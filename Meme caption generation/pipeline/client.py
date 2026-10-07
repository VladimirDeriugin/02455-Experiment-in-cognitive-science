"""Thin wrapper over the Anthropic SDK for running one agent stage.

Every stage is the same shape: a system prompt, a user turn that may carry the
image, and a structured JSON response validated against a Pydantic model.

Request building is split from sending so the same stage definition can go down
either path - a live `messages.create` call, or the Batch API at half price.
A stage is described by a `StageSpec`; `build_request_params` turns one into
API parameters, and `parse_message` turns a response back into a model.
"""

from __future__ import annotations

import base64
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, TypeVar

import anthropic
from pydantic import BaseModel, ValidationError

from .config import StageConfig
from .schema_utils import json_schema_for

T = TypeVar("T", bound=BaseModel)

MEDIA_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
}

IMAGE_SUFFIXES = tuple(MEDIA_TYPES)


class PipelineError(RuntimeError):
    """A stage could not produce a usable result."""


@dataclass(frozen=True)
class StageSpec:
    """Everything needed to run one agent, without having run it."""

    name: str
    config: StageConfig
    system: str
    content: list[dict[str, Any]]
    output_model: type[BaseModel]


@dataclass
class Usage:
    """Token accounting, summed across the stages of a run."""

    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_input_tokens: int = 0
    cache_creation_input_tokens: int = 0

    def add(self, other: "Usage") -> None:
        self.input_tokens += other.input_tokens
        self.output_tokens += other.output_tokens
        self.cache_read_input_tokens += other.cache_read_input_tokens
        self.cache_creation_input_tokens += other.cache_creation_input_tokens

    def as_dict(self) -> dict[str, int]:
        return {
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "cache_read_input_tokens": self.cache_read_input_tokens,
            "cache_creation_input_tokens": self.cache_creation_input_tokens,
        }


@dataclass
class StageUsage:
    """Per-stage usage, keyed by stage name, plus the total.

    `tier` records whether the run went through the Batch API, because batch
    tokens bill at half the standard rate - the counts alone do not say that.
    """

    per_stage: dict[str, dict[str, int]] = field(default_factory=dict)
    total: Usage = field(default_factory=Usage)
    tier: str = "standard"

    def record(self, stage: str, usage: Usage) -> None:
        self.per_stage[stage] = usage.as_dict()
        self.total.add(usage)

    def as_dict(self) -> dict[str, Any]:
        return {
            "tier": self.tier,
            "per_stage": self.per_stage,
            "total": self.total.as_dict(),
        }


def load_image_block(path: Path) -> dict[str, Any]:
    """A base64 image content block for `path`."""
    media_type = MEDIA_TYPES.get(path.suffix.lower())
    if media_type is None:
        supported = ", ".join(sorted(MEDIA_TYPES))
        raise PipelineError(
            f"unsupported image type {path.suffix!r} for {path}; supported: {supported}"
        )
    data = base64.standard_b64encode(path.read_bytes()).decode("utf-8")
    return {
        "type": "image",
        "source": {"type": "base64", "media_type": media_type, "data": data},
    }


def build_request_params(spec: StageSpec) -> dict[str, Any]:
    """The Messages API parameters for one stage.

    Identical for the live and batch paths, so the two cannot drift apart.
    """
    return {
        "model": spec.config.model,
        "max_tokens": spec.config.max_tokens,
        "system": spec.system,
        "messages": [{"role": "user", "content": spec.content}],
        "thinking": {"type": "adaptive"},
        "output_config": {
            "format": {
                "type": "json_schema",
                "schema": json_schema_for(spec.output_model),
            },
            "effort": spec.config.effort,
        },
    }


def usage_from(response: Any) -> Usage:
    usage = response.usage
    return Usage(
        input_tokens=getattr(usage, "input_tokens", 0) or 0,
        output_tokens=getattr(usage, "output_tokens", 0) or 0,
        cache_read_input_tokens=getattr(usage, "cache_read_input_tokens", 0) or 0,
        cache_creation_input_tokens=getattr(usage, "cache_creation_input_tokens", 0) or 0,
    )


def parse_message(spec: StageSpec, response: Any) -> tuple[Any, Usage]:
    """Validate a completed message against the stage's output model."""
    if response.stop_reason == "refusal":
        category = getattr(response.stop_details, "category", None)
        raise PipelineError(
            f"{spec.name}: the model declined this request (category: {category})"
        )
    if response.stop_reason == "max_tokens":
        raise PipelineError(
            f"{spec.name}: hit max_tokens ({spec.config.max_tokens}) before finishing; "
            "raise max_tokens for this stage"
        )

    text = next((b.text for b in response.content if b.type == "text"), None)
    if text is None:
        raise PipelineError(f"{spec.name}: response contained no text block")

    try:
        parsed = spec.output_model.model_validate_json(text)
    except ValidationError as exc:
        raise PipelineError(
            f"{spec.name}: response did not match the schema - {exc}"
        ) from exc

    return parsed, usage_from(response)


def run_stage(client: anthropic.Anthropic, spec: StageSpec) -> tuple[Any, Usage]:
    """Run one agent live and return its validated output plus token usage."""
    try:
        response = client.messages.create(**build_request_params(spec))
    except anthropic.BadRequestError as exc:
        raise PipelineError(f"{spec.name}: bad request - {exc.message}") from exc
    except anthropic.AuthenticationError as exc:
        raise PipelineError(
            f"{spec.name}: authentication failed - set ANTHROPIC_API_KEY or run `ant auth login`"
        ) from exc
    except anthropic.NotFoundError as exc:
        raise PipelineError(f"{spec.name}: unknown model {spec.config.model!r}") from exc
    except anthropic.RateLimitError as exc:
        retry_after = exc.response.headers.get("retry-after", "unknown")
        raise PipelineError(f"{spec.name}: rate limited, retry after {retry_after}s") from exc
    except anthropic.APIStatusError as exc:
        raise PipelineError(
            f"{spec.name}: API error {exc.status_code} - {exc.message}"
        ) from exc
    except anthropic.APIConnectionError as exc:
        raise PipelineError(f"{spec.name}: could not reach the API - {exc}") from exc

    return parse_message(spec, response)
