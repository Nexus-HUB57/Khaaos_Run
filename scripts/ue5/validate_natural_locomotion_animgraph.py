#!/usr/bin/env python3
"""Validate natural-locomotion wiring across all canonical UE5.8 AnimBPs.

Run inside Unreal Editor Python:
  UnrealEditor-Cmd KhaaosRun.uproject -run=pythonscript \
    -script=scripts/ue5/validate_natural_locomotion_animgraph.py

Exit codes:
  0: all six graph wirings were verified;
  1: deterministic contract/asset/graph failure;
  2: validation is blocked or inconclusive (for example, graph API unavailable).

The script is read-only. It never creates, moves, connects or saves graph nodes.
"""
import hashlib
import json
import os
import tempfile

import unreal

MANIFEST_RELATIVE = "Content/Characters/natural_locomotion_animgraph_wiring.json"
REPORT_NAME = "NaturalLocomotionAnimGraphValidation_report.json"
REQUIRED_PROPERTIES = ("SmoothedSpeed", "SmoothedDirection")
EXPECTED_SPECIES = {"Huran", "Khael", "Venex", "Onith", "Zheers", "Skeetw"}
EXPECTED_PINS = {"X": "SmoothedSpeed", "Y": "SmoothedDirection"}
EXIT_OK = 0
EXIT_FAIL = 1
EXIT_BLOCKED = 2


def log(message, warning=False):
    fn = unreal.log_warning if warning else unreal.log_display
    fn("[NaturalLocomotionAnimGraph] " + message)


def safe_editor_property(obj, name, default=None):
    try:
        return obj.get_editor_property(name)
    except Exception:  # noqa: BLE001
        return default


def asset_exists(path):
    if not isinstance(path, str) or not path:
        return False
    try:
        return bool(unreal.EditorAssetLibrary.does_asset_exist(path))
    except Exception as exc:  # noqa: BLE001
        log("asset lookup failed for {}: {}".format(path, exc), warning=True)
        return False


def load_asset(path):
    try:
        asset = unreal.EditorAssetLibrary.load_asset(path)
        if asset is None:
            raise RuntimeError("load_asset returned None")
        return asset, None
    except Exception as exc:  # noqa: BLE001
        return None, str(exc)


def class_name(obj):
    try:
        unreal_class = obj.get_class()
        name = unreal_class.get_name()
        if name:
            return str(name)
    except Exception:  # noqa: BLE001
        pass
    return getattr(obj, "__class__", type(obj)).__name__


def object_path(obj):
    if obj is None:
        return None
    try:
        return str(obj.get_path_name())
    except Exception:  # noqa: BLE001
        return str(obj)


def normalize_asset_path(path):
    """Normalize common /Game/Package and /Game/Package.Object spellings."""
    if not path:
        return None
    value = str(path).split(" ", 1)[0]
    if "." not in value.rsplit("/", 1)[-1]:
        leaf = value.rsplit("/", 1)[-1]
        value = value + "." + leaf
    return value


def pin_name(pin):
    value = getattr(pin, "pin_name", None)
    if value is None:
        value = getattr(pin, "name", "")
    return str(value)


def linked_pins(pin):
    return list(getattr(pin, "linked_to", None) or [])


def linked_pin_names(pin):
    return [pin_name(item) for item in linked_pins(pin)]


def member_reference_name(reference):
    if reference is None:
        return None
    for name in ("member_name", "member_name_text"):
        value = getattr(reference, name, None)
        if value:
            return str(value)
        value = safe_editor_property(reference, name)
        if value:
            return str(value)
    return None


def source_variable_name(pin):
    for linked_pin in linked_pins(pin):
        node = getattr(linked_pin, "owning_node", None)
        if node is None:
            continue
        reference = safe_editor_property(node, "variable_reference")
        value = member_reference_name(reference)
        if value:
            return value
        for name in ("variable_name", "member_name"):
            value = safe_editor_property(node, name)
            if value:
                return str(value)
    return None


def find_generated_class(asset):
    generated = getattr(asset, "generated_class", None)
    if generated is None:
        generated = safe_editor_property(asset, "generated_class")
    return generated


def find_property(obj_class, name):
    if obj_class is None:
        return None
    for method_name in ("find_property", "find_property_by_name"):
        method = getattr(obj_class, method_name, None)
        if method:
            try:
                value = method(name)
                if value:
                    return method_name
            except Exception:  # noqa: BLE001
                pass
    return None


def validate_manifest(path):
    result = {"valid": False, "errors": [], "manifest": None, "sha256": None}
    try:
        raw = open(path, "rb").read()
        result["sha256"] = hashlib.sha256(raw).hexdigest()
        result["manifest"] = json.loads(raw.decode("utf-8"))
    except (OSError, UnicodeDecodeError, ValueError) as exc:
        result["errors"].append("manifest read/parse failed: {}".format(exc))
        return result

    manifest = result["manifest"]
    if manifest.get("schemaVersion") != 1:
        result["errors"].append("schemaVersion must be 1")
    if manifest.get("engine") != "Unreal Engine 5.8":
        result["errors"].append("engine must be Unreal Engine 5.8")
    blend = manifest.get("blendSpace", {})
    if blend.get("assetName") != "BS_NaturalLocomotion":
        result["errors"].append("blendSpace.assetName is invalid")
    if blend.get("axis0") != "SmoothedSpeed":
        result["errors"].append("blendSpace.axis0 must be SmoothedSpeed")
    if blend.get("axis1") != "SmoothedDirection":
        result["errors"].append("blendSpace.axis1 must be SmoothedDirection")
    if blend.get("speedRange") != [0.0, 1000.0]:
        result["errors"].append("blendSpace.speedRange is invalid")
    if blend.get("directionRange") != [-180.0, 180.0]:
        result["errors"].append("blendSpace.directionRange is invalid")
    if blend.get("directionWrap") is not True:
        result["errors"].append("blendSpace.directionWrap must be true")
    if manifest.get("animInstanceProperties") != {
        "speed": "SmoothedSpeed",
        "direction": "SmoothedDirection",
    }:
        result["errors"].append("animInstanceProperties contract is invalid")

    species = manifest.get("species")
    if not isinstance(species, list) or {item.get("id") for item in species if isinstance(item, dict)} != EXPECTED_SPECIES:
        result["errors"].append("species IDs do not match the six canonical species")
    if not isinstance(species, list) or len(species) != len(EXPECTED_SPECIES):
        result["errors"].append("manifest must contain exactly six species")
    seen = set()
    for item in species if isinstance(species, list) else []:
        if not isinstance(item, dict):
            result["errors"].append("species entry is not an object")
            continue
        species_id = item.get("id")
        if species_id in seen:
            result["errors"].append("duplicate species id: {}".format(species_id))
        seen.add(species_id)
        for field in ("id", "animBlueprint", "blendSpace"):
            if not isinstance(item.get(field), str) or not item[field]:
                result["errors"].append("missing {} for species {}".format(field, species_id))

    result["valid"] = not result["errors"]
    return result


def inspect_graph(asset, expected_blend_path):
    result = {
        "status": "blocked_api_unavailable",
        "apiAvailable": False,
        "graphsInspected": 0,
        "players": [],
        "errors": [],
        "warnings": [],
    }
    library = getattr(unreal, "BlueprintEditorLibrary", None)
    get_graphs = getattr(library, "get_all_graphs", None) if library else None
    get_nodes = getattr(library, "get_all_nodes", None) if library else None
    if not get_graphs or not get_nodes:
        result["errors"].append("BlueprintEditorLibrary graph API unavailable")
        return result

    result["apiAvailable"] = True
    try:
        graphs = get_graphs(asset) or []
    except Exception as exc:  # noqa: BLE001
        result["errors"].append("graph enumeration failed: {}".format(exc))
        return result

    for graph in graphs:
        result["graphsInspected"] += 1
        try:
            nodes = get_nodes(graph) or []
        except Exception as exc:  # noqa: BLE001
            result["errors"].append("node enumeration failed: {}".format(exc))
            continue
        for node in nodes:
            node_class = class_name(node)
            if node_class != "AnimGraphNode_BlendSpacePlayer" and "AnimGraphNode_BlendSpacePlayer" not in node_class:
                continue
            pins = {}
            for pin in getattr(node, "pins", []) or []:
                name = pin_name(pin)
                if name in ("X", "Y", "Speed", "Direction"):
                    pins[name] = {
                        "linkedPins": linked_pin_names(pin),
                        "sourceVariable": source_variable_name(pin),
                        "linked": bool(linked_pins(pin)),
                    }
            blend_asset = safe_editor_property(node, "blend_space")
            if blend_asset is None:
                blend_asset = safe_editor_property(node, "blend_space_asset")
            actual_path = object_path(blend_asset)
            result["players"].append({
                "nodeClass": node_class,
                "node": object_path(node),
                "blendSpace": actual_path,
                "expectedBlendSpace": expected_blend_path,
                "assetMatches": normalize_asset_path(actual_path) == normalize_asset_path(expected_blend_path),
                "pins": pins,
            })

    if len(result["players"]) != 1:
        result["errors"].append(
            "expected exactly one AnimGraphNode_BlendSpacePlayer; found {}".format(len(result["players"]))
        )
        result["status"] = "invalid_player_count"
        return result

    player = result["players"][0]
    if not player["assetMatches"]:
        result["errors"].append("BlendSpace Player references the wrong BlendSpace")
    for pin, variable in EXPECTED_PINS.items():
        pin_data = player["pins"].get(pin) or player["pins"].get("Speed" if pin == "X" else "Direction")
        if not pin_data or not pin_data["linked"]:
            result["errors"].append("{} pin is not connected".format(pin))
        elif pin_data.get("sourceVariable") != variable:
            result["errors"].append(
                "{} pin source is {}, expected {}".format(pin, pin_data.get("sourceVariable"), variable)
            )
    result["status"] = "validated" if not result["errors"] else "invalid_wiring"
    return result


def validate_anim_blueprint(entry):
    species = entry["id"]
    item = {
        "species": species,
        "animBlueprint": entry["animBlueprint"],
        "blendSpace": entry["blendSpace"],
        "assets": {},
        "properties": {},
        "graph": None,
        "status": "failed",
        "errors": [],
        "warnings": [],
    }
    item["assets"]["animBlueprint"] = asset_exists(entry["animBlueprint"])
    item["assets"]["blendSpace"] = asset_exists(entry["blendSpace"])
    for name, exists in item["assets"].items():
        if not exists:
            item["errors"].append("{} asset not found".format(name))
    if item["errors"]:
        return item

    asset, load_error = load_asset(entry["animBlueprint"])
    if load_error:
        item["errors"].append("AnimBP load failed: {}".format(load_error))
        return item

    generated_class = find_generated_class(asset)
    for prop in REQUIRED_PROPERTIES:
        method = find_property(generated_class, prop)
        item["properties"][prop] = bool(method)
        if not method:
            item["errors"].append("generated AnimInstance property missing: {}".format(prop))
    if item["errors"]:
        return item

    item["graph"] = inspect_graph(asset, entry["blendSpace"])
    item["errors"].extend(item["graph"]["errors"])
    item["warnings"].extend(item["graph"]["warnings"])
    if item["graph"]["status"] == "blocked_api_unavailable":
        item["status"] = "blocked"
    elif item["errors"]:
        item["status"] = "failed"
    else:
        item["status"] = "validated"
    return item


def write_report(path, report):
    directory = os.path.dirname(path)
    os.makedirs(directory, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix=".natural-locomotion-", suffix=".json", dir=directory)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(report, handle, indent=2, ensure_ascii=False)
            handle.write("\n")
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def main():
    project_dir = unreal.Paths.project_dir()
    manifest_path = os.path.join(project_dir, MANIFEST_RELATIVE)
    report_path = os.path.join(unreal.Paths.project_saved_dir(), REPORT_NAME)
    manifest_result = validate_manifest(manifest_path)
    report = {
        "schemaVersion": 3,
        "engine": "Unreal Engine 5.8",
        "verdict": "FAIL",
        "exitCode": EXIT_FAIL,
        "manifest": manifest_path,
        "manifestSha256": manifest_result["sha256"],
        "animBlueprints": [],
        "errors": list(manifest_result["errors"]),
        "warnings": [],
        "coverage": {"assets": False, "properties": False, "graphPins": False},
    }
    if manifest_result["valid"]:
        for entry in manifest_result["manifest"]["species"]:
            item = validate_anim_blueprint(entry)
            report["animBlueprints"].append(item)
            report["errors"].extend("{}: {}".format(item["species"], error) for error in item["errors"])
            report["warnings"].extend("{}: {}".format(item["species"], warning) for warning in item["warnings"])

    if report["animBlueprints"]:
        report["coverage"]["assets"] = all(all(item["assets"].values()) for item in report["animBlueprints"])
        report["coverage"]["properties"] = all(all(item["properties"].values()) for item in report["animBlueprints"])
        report["coverage"]["graphPins"] = all(item["status"] == "validated" for item in report["animBlueprints"])

    blocked = any(item["status"] == "blocked" for item in report["animBlueprints"])
    if not report["errors"] and not blocked and report["coverage"]["graphPins"]:
        report["verdict"] = "PASS"
        report["exitCode"] = EXIT_OK
    elif blocked and not any(item["status"] == "failed" for item in report["animBlueprints"]):
        report["verdict"] = "BLOCKED"
        report["exitCode"] = EXIT_BLOCKED
    else:
        report["verdict"] = "FAIL"
        report["exitCode"] = EXIT_FAIL

    try:
        write_report(report_path, report)
    except Exception as exc:  # noqa: BLE001
        log("could not write report: {}".format(exc), warning=True)
        return EXIT_FAIL

    log("report: {}".format(report_path))
    log("verdict: {}".format(report["verdict"]))
    for message in report["errors"]:
        log(message, warning=True)
    for message in report["warnings"]:
        log(message, warning=True)
    return report["exitCode"]


if __name__ == "__main__":
    raise SystemExit(main())
