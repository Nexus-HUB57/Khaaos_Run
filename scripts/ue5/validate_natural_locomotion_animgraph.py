#!/usr/bin/env python3
"""Validate natural-locomotion wiring across all canonical UE5.8 AnimBPs.

Run inside Unreal Editor Python:
  UnrealEditor-Cmd.exe KhaaosRun.uproject -run=pythonscript \
    -script=scripts/ue5/validate_natural_locomotion_animgraph.py

The script never creates or rewrites graph nodes. It validates the manifest,
assets and AnimInstance properties, then performs best-effort graph inspection
through BlueprintEditorLibrary when that API is exposed by the UE5.8 build.
"""
import json
import os

import unreal

MANIFEST_RELATIVE = "Content/Characters/natural_locomotion_animgraph_wiring.json"
REPORT_NAME = "NaturalLocomotionAnimGraphValidation_report.json"
REQUIRED_PROPERTIES = ("SmoothedSpeed", "SmoothedDirection")
REQUIRED_PINS = {"X": "SmoothedSpeed", "Y": "SmoothedDirection"}


def log(message, warning=False):
    fn = unreal.log_warning if warning else unreal.log_display
    fn("[NaturalLocomotionAnimGraph] " + message)


def asset_exists(path):
    try:
        return bool(unreal.EditorAssetLibrary.does_asset_exist(path))
    except Exception as exc:  # noqa: BLE001
        log("asset lookup failed for {}: {}".format(path, exc), warning=True)
        return False


def get_editor_property(obj, name, default=None):
    try:
        return obj.get_editor_property(name)
    except Exception:  # noqa: BLE001
        return default


def find_property(obj_class, name):
    """Best-effort reflection across UE5.8 Python builds."""
    for method_name in ("find_property", "find_property_by_name"):
        method = getattr(obj_class, method_name, None)
        if method:
            try:
                if method(name):
                    return True
            except Exception:  # noqa: BLE001
                pass
    return False


def class_name(obj):
    return getattr(obj, "__class__", type(obj)).__name__


def object_path(obj):
    try:
        return str(obj.get_path_name())
    except Exception:  # noqa: BLE001
        return str(obj)


def pin_name(pin):
    value = getattr(pin, "pin_name", None)
    return str(value if value is not None else getattr(pin, "name", ""))


def linked_pin_names(pin):
    linked = getattr(pin, "linked_to", None) or []
    return [pin_name(item) for item in linked]


def source_variable_name(pin):
    """Extract a variable name when the linked node exposes one."""
    linked = getattr(pin, "linked_to", None) or []
    for linked_pin in linked:
        node = getattr(linked_pin, "owning_node", None)
        if node is None:
            continue
        variable_ref = get_editor_property(node, "variable_reference")
        if variable_ref is not None:
            for attr in ("member_name", "member_name_text"):
                value = getattr(variable_ref, attr, None)
                if value:
                    return str(value)
        for attr in ("variable_name", "member_name"):
            value = get_editor_property(node, attr)
            if value:
                return str(value)
    return None


def inspect_graph(asset, expected_blend_path):
    """Inspect BlendSpace Player nodes if the Editor exposes graph APIs."""
    result = {
        "apiAvailable": False,
        "graphsInspected": 0,
        "blendSpacePlayers": [],
        "status": "unsupported_by_editor_python_api",
        "warnings": [],
    }
    library = getattr(unreal, "BlueprintEditorLibrary", None)
    get_graphs = getattr(library, "get_all_graphs", None) if library else None
    get_nodes = getattr(library, "get_all_nodes", None) if library else None
    if not get_graphs or not get_nodes:
        result["warnings"].append("BlueprintEditorLibrary graph enumeration is unavailable")
        return result

    result["apiAvailable"] = True
    try:
        graphs = get_graphs(asset) or []
    except Exception as exc:  # noqa: BLE001
        result["warnings"].append("could not enumerate graphs: {}".format(exc))
        return result

    for graph in graphs:
        result["graphsInspected"] += 1
        try:
            nodes = get_nodes(graph) or []
        except Exception as exc:  # noqa: BLE001
            result["warnings"].append("could not enumerate graph nodes: {}".format(exc))
            continue
        for node in nodes:
            node_type = class_name(node)
            if "BlendSpacePlayer" not in node_type and "BlendSpace" not in node_type:
                continue
            pins = {}
            for pin in getattr(node, "pins", []) or []:
                name = pin_name(pin)
                if name in ("X", "Y", "Speed", "Direction"):
                    pins[name] = {
                        "linkedPins": linked_pin_names(pin),
                        "sourceVariable": source_variable_name(pin),
                    }
            blend_asset = get_editor_property(node, "blend_space")
            if blend_asset is None:
                blend_asset = get_editor_property(node, "blend_space_asset")
            actual_path = object_path(blend_asset) if blend_asset else None
            result["blendSpacePlayers"].append({
                "nodeClass": node_type,
                "node": object_path(node),
                "blendSpace": actual_path,
                "expectedBlendSpace": expected_blend_path,
                "assetMatches": actual_path == expected_blend_path if actual_path else False,
                "pins": pins,
            })

    if not result["blendSpacePlayers"]:
        result["status"] = "blendspace_player_not_found"
    else:
        result["status"] = "inspected"
    return result


def validate_anim_blueprint(species, anim_path, blend_path, result):
    item = {
        "species": species,
        "animBlueprint": anim_path,
        "blendSpace": blend_path,
        "animBlueprintExists": asset_exists(anim_path),
        "blendSpaceExists": asset_exists(blend_path),
        "properties": {},
        "graph": None,
        "errors": [],
        "warnings": [],
    }
    if not item["animBlueprintExists"]:
        item["errors"].append("AnimBP asset not found")
    if not item["blendSpaceExists"]:
        item["errors"].append("BlendSpace asset not found")

    if item["animBlueprintExists"]:
        asset = unreal.EditorAssetLibrary.load_asset(anim_path)
        generated = getattr(asset, "generated_class", None)
        generated_class = generated() if callable(generated) else generated
        for prop in REQUIRED_PROPERTIES:
            present = bool(generated_class and find_property(generated_class, prop))
            item["properties"][prop] = present
            if not present:
                item["errors"].append("generated AnimInstance property missing: {}".format(prop))
        item["graph"] = inspect_graph(asset, blend_path)
        item["warnings"].extend(item["graph"]["warnings"])
        if item["graph"]["status"] == "blendspace_player_not_found":
            item["warnings"].append("BlendSpace Player was not found by the available graph API")
        elif item["graph"]["status"] == "unsupported_by_editor_python_api":
            item["warnings"].append("graph wiring requires manual confirmation in this Editor build")

    result["animBlueprints"].append(item)
    result["errors"].extend("{}: {}".format(species, error) for error in item["errors"])


def load_manifest(path, result):
    if not os.path.isfile(path):
        result["errors"].append("wiring manifest not found: {}".format(path))
        return []
    try:
        with open(path, "r", encoding="utf-8") as handle:
            manifest = json.load(handle)
    except (OSError, ValueError) as exc:
        result["errors"].append("invalid wiring manifest: {}".format(exc))
        return []

    blend_space = manifest.get("blendSpace", {})
    if blend_space.get("axis0") != REQUIRED_PINS["X"]:
        result["errors"].append("manifest axis0 is not SmoothedSpeed")
    if blend_space.get("axis1") != REQUIRED_PINS["Y"]:
        result["errors"].append("manifest axis1 is not SmoothedDirection")
    species = manifest.get("species", [])
    if len(species) != 6:
        result["errors"].append("manifest must contain six canonical species")
    return species


def main():
    manifest_path = os.path.join(unreal.Paths.project_dir(), MANIFEST_RELATIVE)
    result = {
        "schemaVersion": 2,
        "engine": "Unreal Engine 5.8",
        "status": "failed",
        "manifest": manifest_path,
        "animBlueprints": [],
        "errors": [],
        "warnings": [],
        "contract": {
            "blendSpace": "BS_NaturalLocomotion",
            "X": "SmoothedSpeed",
            "Y": "SmoothedDirection",
        },
    }

    for entry in load_manifest(manifest_path, result):
        validate_anim_blueprint(
            entry.get("id", "unknown"),
            entry.get("animBlueprint", ""),
            entry.get("blendSpace", ""),
            result,
        )

    for item in result["animBlueprints"]:
        result["warnings"].extend(
            "{}: {}".format(item["species"], warning) for warning in item["warnings"]
        )

    has_graph_warnings = any(item["warnings"] for item in result["animBlueprints"])
    result["status"] = (
        "assets_and_properties_valid_graph_requires_manual_confirmation"
        if not result["errors"] and has_graph_warnings
        else "ready_for_graph_wiring"
        if not result["errors"]
        else "failed"
    )

    report_path = os.path.join(unreal.Paths.project_saved_dir(), REPORT_NAME)
    with open(report_path, "w", encoding="utf-8") as handle:
        json.dump(result, handle, indent=2, ensure_ascii=False)
    log("report: {}".format(report_path))
    log("status: {}".format(result["status"]))
    for message in result["errors"]:
        log(message, warning=True)
    for message in result["warnings"]:
        log(message, warning=True)
    return 1 if result["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
