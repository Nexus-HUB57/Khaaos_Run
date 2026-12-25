#!/usr/bin/env python3
"""Validate the UE5.8 natural-locomotion AnimGraph wiring contract.

Run inside Unreal Editor Python after importing the character assets:
  UnrealEditor-Cmd.exe KhaaosRun.uproject -run=pythonscript \
    -script=scripts/ue5/validate_natural_locomotion_animgraph.py

This script deliberately does not fabricate or silently rewrite AnimGraph
nodes. UE5.8 Editor Python support for graph-node construction is not stable
across builds. It verifies the assets and emits an honest report indicating
that the BlendSpace Player node still requires an Editor-side connection.
"""
import json
import os
import unreal

MANIFEST_RELATIVE = "Content/Characters/natural_locomotion_animgraph_wiring.json"
REPORT_NAME = "NaturalLocomotionAnimGraphValidation_report.json"
REQUIRED_PROPERTIES = ("SmoothedSpeed", "SmoothedDirection")


def log(message, warning=False):
    fn = unreal.log_warning if warning else unreal.log_display
    fn("[NaturalLocomotionAnimGraph] " + message)


def asset_exists(path):
    try:
        return unreal.EditorAssetLibrary.does_asset_exist(path)
    except Exception as exc:  # noqa: BLE001
        log("asset lookup failed for {}: {}".format(path, exc), warning=True)
        return False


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


def validate_anim_blueprint(path, result):
    item = {"animBlueprint": path, "exists": asset_exists(path), "properties": {}, "errors": []}
    if not item["exists"]:
        item["errors"].append("AnimBP asset not found on this UE project")
        result["errors"].extend(item["errors"])
        result["animBlueprints"].append(item)
        return

    asset = unreal.EditorAssetLibrary.load_asset(path)
    generated = getattr(asset, "generated_class", None)
    generated_class = generated() if callable(generated) else generated
    for prop in REQUIRED_PROPERTIES:
        present = bool(generated_class and find_property(generated_class, prop))
        item["properties"][prop] = present
        if not present:
            item["errors"].append("generated AnimInstance property missing: {}".format(prop))
    result["animBlueprints"].append(item)
    result["errors"].extend(item["errors"])


def main():
    manifest_path = os.path.join(unreal.Paths.project_dir(), MANIFEST_RELATIVE)
    result = {
        "schemaVersion": 1,
        "status": "blocked_until_editor_graph_wiring",
        "manifest": manifest_path,
        "blendSpaces": [],
        "animBlueprints": [],
        "errors": [],
        "manualAction": {
            "node": "BlendSpace Player",
            "asset": "BS_NaturalLocomotion",
            "X": "SmoothedSpeed",
            "Y": "SmoothedDirection",
            "compileAndSave": True,
        },
    }

    if not os.path.isfile(manifest_path):
        result["errors"].append("wiring manifest not found: {}".format(manifest_path))
    else:
        try:
            with open(manifest_path, "r", encoding="utf-8") as handle:
                manifest = json.load(handle)
            if manifest.get("blendSpace", {}).get("axis0") != "SmoothedSpeed":
                result["errors"].append("manifest axis0 is not SmoothedSpeed")
            if manifest.get("blendSpace", {}).get("axis1") != "SmoothedDirection":
                result["errors"].append("manifest axis1 is not SmoothedDirection")
        except (OSError, ValueError) as exc:
            result["errors"].append("invalid wiring manifest: {}".format(exc))

    species_paths = (
        ("Huran", "/Game/Characters/Huran/Anim/ABP_Huran_Aquatic.ABP_Huran_Aquatic", "/Game/Characters/Huran/Animations/BS_NaturalLocomotion.BS_NaturalLocomotion"),
        ("Khael", "/Game/Characters/Khael/Anim/ABP_Khael_Arcane.ABP_Khael_Arcane", "/Game/Characters/Khael/Animations/BS_NaturalLocomotion.BS_NaturalLocomotion"),
        ("Venex", "/Game/Characters/Venex/Anim/ABP_Venex_Tech.ABP_Venex_Tech", "/Game/Characters/Venex/Animations/BS_NaturalLocomotion.BS_NaturalLocomotion"),
        ("Onith", "/Game/Characters/Onith/Anim/ABP_Onith_Brute.ABP_Onith_Brute", "/Game/Characters/Onith/Animations/BS_NaturalLocomotion.BS_NaturalLocomotion"),
        ("Zheers", "/Game/Characters/Zheers/Anim/ABP_Zheers_Tribal.ABP_Zheers_Tribal", "/Game/Characters/Zheers/Animations/BS_NaturalLocomotion.BS_NaturalLocomotion"),
        ("Skeetw", "/Game/Characters/Skeetw/Anim/ABP_Skeetw_Avian.ABP_Skeetw_Avian", "/Game/Characters/Skeetw/Animations/BS_NaturalLocomotion.BS_NaturalLocomotion"),
    )
    for species, anim_path, blend_path in species_paths:
        result["blendSpaces"].append({"species": species, "path": blend_path, "exists": asset_exists(blend_path)})
        if not result["blendSpaces"][-1]["exists"]:
            result["errors"].append("BlendSpace missing for {}: {}".format(species, blend_path))
        validate_anim_blueprint(anim_path, result)

    result["status"] = "ready_for_manual_graph_wiring" if not result["errors"] else "blocked_until_assets_or_properties_exist"
    report_path = os.path.join(unreal.Paths.project_saved_dir(), REPORT_NAME)
    with open(report_path, "w", encoding="utf-8") as handle:
        json.dump(result, handle, indent=2, ensure_ascii=False)
    log("report: {}".format(report_path))
    log("status: {}".format(result["status"]))
    if result["errors"]:
        for error in result["errors"]:
            log(error, warning=True)
        return 1
    log("Assets and AnimInstance pins validated. Connect X=SmoothedSpeed and Y=SmoothedDirection in the BlendSpace Player, then compile/save.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
