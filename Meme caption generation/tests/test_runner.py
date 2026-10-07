"""Orchestration tests. A stub client stands in for the API - no calls, no cost."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pipeline.config import PipelineConfig
from pipeline.runner import (
    PipelineResult,
    anonymise,
    resolve_ranking,
    run_pipeline,
    select_final,
)
from pipeline.schemas import RankedCaption, Ranking

# A 1x1 transparent PNG, so load_image_block has real bytes to encode.
PNG_1X1 = bytes.fromhex(
    "89504e470d0a1a0a"
    "0000000d49484452000000010000000108060000001f15c489"
    "0000000a49444154789c63000100000500010d0a2db4"
    "0000000049454e44ae426082"
)


@pytest.fixture
def image(tmp_path: Path) -> Path:
    path = tmp_path / "demolition.png"
    path.write_bytes(PNG_1X1)
    return path


# --- caption anonymisation ---------------------------------------------------


def test_anonymise_relabels_and_mixes_both_sources():
    visual = [f"v{i}" for i in range(15)]
    narrative = [f"n{i}" for i in range(15)]

    candidates = anonymise(visual, narrative, seed=0)

    assert [c.caption_id for c in candidates] == [f"C{i:02d}" for i in range(1, 31)]
    assert {c.text for c in candidates} == set(visual) | set(narrative)
    # Ids must not track the source, or the ranker could infer the strategy.
    first_half = [c.source for c in candidates[:15]]
    assert "visual" in first_half and "narrative" in first_half


def test_anonymise_is_reproducible_for_a_seed():
    a = anonymise(["v1", "v2"], ["n1", "n2"], seed=7)
    b = anonymise(["v1", "v2"], ["n1", "n2"], seed=7)
    assert [x.text for x in a] == [x.text for x in b]


# --- mapping the ranking back ------------------------------------------------


def _scored(cid: str, keep: bool = True, humor: int = 8) -> RankedCaption:
    return RankedCaption(
        id=cid, humor=humor, relatability=7, alignment=9, keep=keep, reason="r"
    )


def test_resolve_ranking_reattaches_source_and_ranks_in_order():
    candidates = anonymise(["v1"], ["n1"], seed=0)
    second, first = candidates[0], candidates[1]
    ranking = Ranking(
        ranked=[_scored(first.caption_id), _scored(second.caption_id)], notes=""
    )

    entries, issues = resolve_ranking(ranking, candidates)

    assert issues == []
    assert [e.rank for e in entries] == [1, 2]
    assert [e.caption_id for e in entries] == [first.caption_id, second.caption_id]
    assert entries[0].source == first.source
    assert entries[0].text == first.text
    assert entries[0].mean_score == pytest.approx((8 + 7 + 9) / 3, abs=0.01)


def test_resolve_ranking_drops_unknown_ids():
    candidates = anonymise(["v1"], [], seed=0)
    ranking = Ranking(ranked=[_scored("C99"), _scored("C01")], notes="")

    entries, issues = resolve_ranking(ranking, candidates)

    assert [e.caption_id for e in entries] == ["C01"]
    assert any("unknown caption id 'C99'" in i for i in issues)


def test_resolve_ranking_keeps_first_of_a_duplicate_id():
    candidates = anonymise(["v1"], [], seed=0)
    ranking = Ranking(ranked=[_scored("C01", humor=9), _scored("C01", humor=2)], notes="")

    entries, issues = resolve_ranking(ranking, candidates)

    assert len(entries) == 1 and entries[0].humor == 9
    assert any("twice" in i for i in issues)


def test_resolve_ranking_appends_captions_the_ranker_skipped():
    candidates = anonymise(["v1", "v2"], [], seed=0)
    ranking = Ranking(ranked=[_scored(candidates[0].caption_id)], notes="")

    entries, issues = resolve_ranking(ranking, candidates)

    assert len(entries) == 2
    assert entries[1].keep is False
    assert entries[1].reason == "not scored by the ranking agent"
    assert any("did not score 1 caption" in i for i in issues)


# --- end to end with a stub client -------------------------------------------


class StubClient:
    """Returns a canned response per stage, in call order."""

    def __init__(self, payloads: list[dict]):
        self.payloads = list(payloads)
        self.calls: list[dict] = []
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        payload = self.payloads.pop(0)
        return SimpleNamespace(
            content=[SimpleNamespace(type="text", text=json.dumps(payload))],
            stop_reason="end_turn",
            stop_details=None,
            usage=SimpleNamespace(
                input_tokens=10,
                output_tokens=5,
                cache_read_input_tokens=0,
                cache_creation_input_tokens=0,
            ),
        )


# Deliberately neutral caption text, so a source-leak test cannot pass or fail
# on the words "visual" and "narrative" appearing in the captions themselves.
def _visual_caption(i: int) -> str:
    return f"alpha{i}"


def _narrative_caption(i: int) -> str:
    return f"beta{i}"


def _payloads(n_captions: int, n_total: int) -> list[dict]:
    return [
        {
            "subject": "an excavator", "action": "demolishing a wall",
            "background": "a site", "notable_details": ["dust"],
            "paragraph": "a paragraph",
        },
        {
            "elements": [
                {"element": "scale gap", "kind": "analogous", "why_funny": "david v goliath"}
            ],
            "core_incongruity": "one hose against a machine",
        },
        {
            "narratives": [
                {
                    "title": "Group Project Disaster",
                    "experience_domain": "school",
                    "conflict": "one person does everything",
                    "mapping": "hose guy is the freeloader",
                }
            ]
        },
        {"captions": [_visual_caption(i) for i in range(n_captions)]},
        {"captions": [_narrative_caption(i) for i in range(n_captions)]},
        {
            "ranked": [
                {
                    "id": f"C{i:02d}", "humor": 8, "relatability": 7,
                    "alignment": 9, "keep": i <= 2, "reason": "because",
                }
                for i in range(1, n_total + 1)
            ],
            "notes": "the kept ones name a real situation",
        },
    ]


def _ranking_prompt(client: StubClient) -> str:
    return "".join(
        block["text"]
        for block in client.calls[-1]["messages"][0]["content"]
        if block["type"] == "text"
    )


def test_run_pipeline_produces_a_complete_result(image: Path):
    config = PipelineConfig(n_final=2, n_captions_per_strategy=3, n_narratives=1)
    client = StubClient(_payloads(n_captions=3, n_total=6))

    result = run_pipeline(image, client=client, config=config)

    assert isinstance(result, PipelineResult)
    assert len(client.calls) == 6
    assert len(result.ranked) == 6
    assert result.kept == [e.text for e in result.ranked[:2]]
    assert result.issues == []
    assert result.usage["total"]["input_tokens"] == 60
    assert {e.source for e in result.ranked} == {"visual", "narrative"}
    assert json.loads(result.model_dump_json())["image"] == str(image)


def test_run_pipeline_flags_a_short_caption_set(image: Path):
    config = PipelineConfig(n_final=2, n_captions_per_strategy=5, n_narratives=1)
    # The caption agents return 3 each instead of the requested 5.
    client = StubClient(_payloads(n_captions=3, n_total=6))

    result = run_pipeline(image, client=client, config=config)

    assert any("visual caption agent returned 3" in i for i in result.issues)
    assert any("narrative caption agent returned 3" in i for i in result.issues)


def test_ranker_sees_anonymised_ids_only(image: Path):
    config = PipelineConfig(n_final=2, n_captions_per_strategy=3, n_narratives=1)
    client = StubClient(_payloads(n_captions=3, n_total=6))

    run_pipeline(image, client=client, config=config)

    listing = _ranking_prompt(client).split("Captions to rank:")[1]
    lines = [ln for ln in listing.splitlines() if ln.strip() and ln.startswith("C")]
    assert len(lines) == 6
    # Every line is exactly "Cnn: <caption>" - no source label rides along.
    assert all(re.fullmatch(r"C\d{2}: (alpha|beta)\d", ln) for ln in lines), lines
    assert {ln.split(": ", 1)[1] for ln in lines} == {
        _visual_caption(i) for i in range(3)
    } | {_narrative_caption(i) for i in range(3)}


def test_ranker_does_not_receive_the_captions_grouped_by_source(image: Path):
    config = PipelineConfig(n_final=2, n_captions_per_strategy=8, n_narratives=1)
    client = StubClient(_payloads(n_captions=8, n_total=16))

    run_pipeline(image, client=client, config=config)

    listing = _ranking_prompt(client).split("Captions to rank:")[1]
    order = [
        "visual" if "alpha" in ln else "narrative"
        for ln in listing.splitlines()
        if ln.startswith("C")
    ]
    assert order != ["visual"] * 8 + ["narrative"] * 8


def test_stages_receive_the_configured_model_and_effort(image: Path):
    config = PipelineConfig(n_final=2, n_captions_per_strategy=3, n_narratives=1)
    config = config.with_model("claude-sonnet-5").with_effort("low")
    client = StubClient(_payloads(n_captions=3, n_total=6))

    run_pipeline(image, client=client, config=config)

    assert {c["model"] for c in client.calls} == {"claude-sonnet-5"}
    assert {c["output_config"]["effort"] for c in client.calls} == {"low"}


def test_only_the_image_stages_send_the_image(image: Path):
    config = PipelineConfig(n_final=2, n_captions_per_strategy=3, n_narratives=1)
    client = StubClient(_payloads(n_captions=3, n_total=6))

    run_pipeline(image, client=client, config=config)

    sends_image = [
        any(b["type"] == "image" for b in c["messages"][0]["content"])
        for c in client.calls
    ]
    # Visual details, humor ideation and ranking look at the image; the rest do not.
    assert sends_image == [True, True, False, False, False, True]


# --- final selection ---------------------------------------------------------


def _entry(rank: int, keep: bool, text: str) -> "RankedEntry":
    from pipeline.runner import RankedEntry

    return RankedEntry(
        rank=rank, caption_id=f"C{rank:02d}", source="visual", text=text,
        humor=8, relatability=7, alignment=9, mean_score=8.0, keep=keep, reason="r",
    )


def test_select_final_takes_the_top_kept_captions():
    ranked = [_entry(i, keep=True, text=f"t{i}") for i in range(1, 9)]

    final, issues = select_final(ranked, n_final=5)

    assert final == ["t1", "t2", "t3", "t4", "t5"]
    assert issues == []


def test_select_final_skips_filtered_captions():
    ranked = [
        _entry(1, keep=True, text="a"),
        _entry(2, keep=False, text="dropped"),
        _entry(3, keep=True, text="b"),
    ]

    final, issues = select_final(ranked, n_final=2)

    assert final == ["a", "b"]
    assert issues == []


def test_select_final_tops_up_and_warns_when_too_few_were_kept():
    ranked = [
        _entry(1, keep=True, text="a"),
        _entry(2, keep=False, text="filler"),
        _entry(3, keep=False, text="filler2"),
    ]

    final, issues = select_final(ranked, n_final=3)

    assert final == ["a", "filler", "filler2"]
    assert any("topped up with 2 filtered" in i for i in issues)


def test_select_final_warns_when_nothing_is_left_to_top_up_with():
    final, issues = select_final([_entry(1, keep=True, text="a")], n_final=4)

    assert final == ["a"]
    assert any("only 1 caption(s) available" in i for i in issues)


def test_run_pipeline_surfaces_the_final_selection(image: Path):
    config = PipelineConfig(n_final=2, n_captions_per_strategy=3, n_narratives=1)
    client = StubClient(_payloads(n_captions=3, n_total=6))

    result = run_pipeline(image, client=client, config=config)

    assert result.final == [e.text for e in result.ranked[:2]]
    assert result.config["n_final"] == 2


# --- presets -----------------------------------------------------------------


def test_cheap_preset_is_cheaper_on_every_axis_than_paper():
    from pipeline.config import STAGE_FIELDS

    paper, cheap = PipelineConfig.paper(), PipelineConfig.cheap()
    order = ["low", "medium", "high", "xhigh", "max"]

    assert cheap.n_captions_per_strategy < paper.n_captions_per_strategy
    assert cheap.n_narratives < paper.n_narratives
    for name in STAGE_FIELDS:
        assert order.index(getattr(cheap, name).effort) <= order.index(
            getattr(paper, name).effort
        ), name
    # Only the literal-description stage drops off the frontier model.
    assert cheap.visual_details.model == "claude-sonnet-5"
    assert cheap.ranking.model == "claude-opus-5"
    assert cheap.humor_ideation.model == "claude-opus-5"
