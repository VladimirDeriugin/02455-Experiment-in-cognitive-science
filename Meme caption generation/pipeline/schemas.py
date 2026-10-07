"""Structured output schemas for every stage of the pipeline.

Each agent returns one of these models. They are the single source of truth:
`schema_utils.json_schema_for` derives the JSON Schema the API validates
against, and the same model validates the response on the way back.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict


class Strict(BaseModel):
    """Base for every stage output.

    `extra="forbid"` makes Pydantic emit `additionalProperties: false`, which
    the structured-outputs API requires.
    """

    model_config = ConfigDict(extra="forbid", use_attribute_docstrings=True)


# --- Stage 1: Visual Detail Extraction ---------------------------------------


class VisualDetails(Strict):
    subject: str
    """Who or what the image is of."""

    action: str
    """The main action, or an explicit statement that the scene is static."""

    background: str
    """Setting and background elements."""

    notable_details: list[str]
    """Small specifics a caption could hang on: text, expressions, oddities."""

    paragraph: str
    """The who/what/where written as one connected paragraph."""


# --- Stage 2: Visual Humor Ideation ------------------------------------------


class HumorElement(Strict):
    element: str
    """The thing in the image this observation is about."""

    kind: Literal["direct", "analogous"]
    """`direct` = funny on its own; `analogous` = funny by resemblance."""

    why_funny: str


class HumorIdeation(Strict):
    elements: list[HumorElement]
    core_incongruity: str
    """The single strongest tension in the image, in one sentence."""


# --- Stage 3: Narrative and Conflict Extrapolation ---------------------------


class Narrative(Strict):
    title: str
    """Short handle, e.g. "Group Project Disaster"."""

    experience_domain: str
    """Which Gen Z experience it draws on."""

    conflict: str
    """The tension that makes the narrative funny."""

    mapping: str
    """How the image maps onto the narrative."""


class NarrativeSet(Strict):
    narratives: list[Narrative]


# --- Stage 4/5: Caption Generation -------------------------------------------


class CaptionSet(Strict):
    captions: list[str]


# --- Stage 6: Caption Ranking ------------------------------------------------


class RankedCaption(Strict):
    id: str
    """The anonymised caption id handed to the ranker, e.g. "C07"."""

    humor: int
    relatability: int
    alignment: int
    keep: bool
    """False means the caption falls below the Gen Z humor threshold."""

    reason: str
    """A short phrase, at most eight words - not a sentence."""


class Ranking(Strict):
    ranked: list[RankedCaption]
    """Every caption, best first."""

    notes: str
    """What drove the ranking, for the write-up. Two sentences at most."""
