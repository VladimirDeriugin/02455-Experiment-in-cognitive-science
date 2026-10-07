"""Offline checks for schema generation - these make no API calls."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pipeline import schemas
from pipeline.schema_utils import inline_refs, json_schema_for

STAGE_MODELS = [
    schemas.VisualDetails,
    schemas.HumorIdeation,
    schemas.NarrativeSet,
    schemas.CaptionSet,
    schemas.Ranking,
]


def _find_refs(node) -> list[str]:
    if isinstance(node, list):
        return [r for item in node for r in _find_refs(item)]
    if isinstance(node, dict):
        found = [node["$ref"]] if "$ref" in node else []
        return found + [r for v in node.values() for r in _find_refs(v)]
    return []


@pytest.mark.parametrize("model", STAGE_MODELS, ids=lambda m: m.__name__)
def test_schema_has_no_refs_or_defs(model):
    schema = json_schema_for(model)
    assert _find_refs(schema) == []
    assert "$defs" not in schema


@pytest.mark.parametrize("model", STAGE_MODELS, ids=lambda m: m.__name__)
def test_schema_forbids_extra_properties(model):
    schema = json_schema_for(model)
    assert schema["additionalProperties"] is False
    assert sorted(schema["required"]) == sorted(model.model_fields)


def test_nested_model_is_inlined_with_its_fields():
    schema = json_schema_for(schemas.HumorIdeation)
    element = schema["properties"]["elements"]["items"]
    assert element["additionalProperties"] is False
    assert sorted(element["properties"]) == ["element", "kind", "why_funny"]
    assert element["properties"]["kind"]["enum"] == ["direct", "analogous"]


def test_sibling_keys_override_the_resolved_definition():
    schema = {
        "$defs": {"Inner": {"type": "object", "description": "original"}},
        "properties": {"x": {"$ref": "#/$defs/Inner", "description": "override"}},
    }
    assert inline_refs(schema)["properties"]["x"] == {
        "type": "object",
        "description": "override",
    }


def test_recursive_ref_is_rejected():
    schema = {
        "$defs": {"Node": {"properties": {"next": {"$ref": "#/$defs/Node"}}}},
        "properties": {"root": {"$ref": "#/$defs/Node"}},
    }
    with pytest.raises(ValueError, match="recursive"):
        inline_refs(schema)


def test_dangling_ref_is_rejected():
    with pytest.raises(ValueError, match="dangling"):
        inline_refs({"$defs": {}, "properties": {"x": {"$ref": "#/$defs/Missing"}}})


def test_non_local_ref_is_rejected():
    with pytest.raises(ValueError, match="only local"):
        inline_refs({"properties": {"x": {"$ref": "https://example.com/s.json"}}})
