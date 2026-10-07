"""Turn a Pydantic model into a JSON Schema the structured-outputs API accepts.

Pydantic hoists nested models into `$defs` and points at them with `$ref`.
The API's schema validator is not guaranteed to follow those, so we inline
every local reference and drop `$defs` before sending.
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel

_DEFS_PREFIX = "#/$defs/"


def inline_refs(schema: dict[str, Any]) -> dict[str, Any]:
    """Return `schema` with every local `$ref` replaced by its definition."""
    defs = schema.get("$defs", {})

    def walk(node: Any, stack: frozenset[str]) -> Any:
        if isinstance(node, list):
            return [walk(item, stack) for item in node]
        if not isinstance(node, dict):
            return node

        ref = node.get("$ref")
        if ref is not None:
            if not ref.startswith(_DEFS_PREFIX):
                raise ValueError(f"only local $defs references are supported, got {ref!r}")
            name = ref[len(_DEFS_PREFIX):]
            if name not in defs:
                raise ValueError(f"dangling $ref: {ref!r}")
            if name in stack:
                raise ValueError(f"recursive $ref: {ref!r}")
            resolved = walk(defs[name], stack | {name})
            # Sibling keys alongside a $ref (e.g. an overriding description) win.
            siblings = {k: walk(v, stack) for k, v in node.items() if k != "$ref"}
            return {**resolved, **siblings}

        return {k: walk(v, stack) for k, v in node.items() if k != "$defs"}

    return walk(schema, frozenset())


def json_schema_for(model: type[BaseModel]) -> dict[str, Any]:
    """The inlined JSON Schema for a stage output model."""
    return inline_refs(model.model_json_schema())
