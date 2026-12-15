#!/usr/bin/env python3
"""Audit the UE5.8 render-performance contract without requiring Unreal Engine.

This validates authored project configuration only. It intentionally does not claim
that an Unreal build, map, GPU or driver accepted the CVars; that remains a native
runner gate.
"""
from __future__ import annotations

import argparse
import configparser
import json
import re
import sys
from pathlib import Path

SCHEMA = "khaaos.ue58.render-config-audit/v1"
REQUIRED_ENGINE = {
    "r.DynamicGlobalIlluminationMethod": "1",
    "r.ReflectionMethod": "1",
    "r.Nanite.ProjectEnabled": "True",
    "r.Shadow.Virtual.Enable": "1",
    "r.GenerateMeshDistanceFields": "True",
}
REQUIRED_SYSTEM = {
    "r.Lumen.DiffuseIndirect.Allow": "1",
    "r.Lumen.DiffuseIndirect.Quality": "2",
    "r.Lumen.Reflections.Quality": "2",
    "r.Lumen.Reflections.ScreenTraces": "1",
    "r.Lumen.Reflections.SmoothBias": "0.75",
    "r.Shadow.Virtual.Cache": "1",
    "r.Shadow.Virtual.MaxPhysicalPages": "4096",
    "r.ShadowDistanceScale": "1.0",
    "r.Nanite.MaxPixelsPerEdge": "1",
}
REQUIRED_MEDIUM = {
    **REQUIRED_SYSTEM,
    "sg.ResolutionQuality": "100",
    "sg.ViewDistanceQuality": "3",
    "sg.ShadowQuality": "3",
    "sg.PostProcessQuality": "3",
    "sg.EffectsQuality": "3",
    "sg.FoliageQuality": "3",
}


def parse_ini(path: Path) -> dict[str, dict[str, str]]:
    sections: dict[str, dict[str, str]] = {}
    current = None
    for lineno, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith((";", "#")):
            continue
        match = re.fullmatch(r"\[([^]]+)\]", line)
        if match:
            current = match.group(1)
            sections.setdefault(current, {})
            continue
        if current is None or "=" not in line:
            continue
        key, value = line.split("=", 1)
        # UE's +CVars=key=value syntax is represented as a key/value pair here.
        if key == "+CVars":
            if "=" not in value:
                continue
            key, value = value.split("=", 1)
        sections[current][key.strip()] = value.strip()
    return sections


def check_expected(found: dict[str, str], expected: dict[str, str], label: str, errors: list[str], warnings: list[str]) -> dict[str, str]:
    result = {}
    for key, wanted in expected.items():
        actual = found.get(key)
        result[key] = actual if actual is not None else "MISSING"
        if actual is None:
            errors.append(f"{label}: missing {key}={wanted}")
        elif actual.lower() != wanted.lower():
            errors.append(f"{label}: {key}={actual}, expected {wanted}")
    return result


def audit(project_root: Path) -> dict:
    config_dir = project_root / "Config"
    engine_path = config_dir / "DefaultEngine.ini"
    profiles_path = config_dir / "DefaultDeviceProfiles.ini"
    errors: list[str] = []
    warnings: list[str] = []
    if not engine_path.is_file():
        errors.append(f"missing {engine_path}")
    if not profiles_path.is_file():
        errors.append(f"missing {profiles_path}")
    if errors:
        return {"schema": SCHEMA, "status": "FAIL", "errors": errors, "warnings": warnings}

    engine = parse_ini(engine_path)
    profiles = parse_ini(profiles_path)
    renderer = engine.get("/Script/Engine.RendererSettings", {})
    system = engine.get("SystemSettings", {})
    medium = profiles.get("KhaaosWindowsMedium DeviceProfile", {})
    snapshot = {
        "engine": check_expected(renderer, REQUIRED_ENGINE, "RendererSettings", errors, warnings),
        "system": check_expected(system, REQUIRED_SYSTEM, "SystemSettings", errors, warnings),
        "medium_profile": check_expected(medium, REQUIRED_MEDIUM, "KhaaosWindowsMedium", errors, warnings),
    }
    # Guard against accidental values that exceed the fixed replay budget.
    try:
        lumen_quality = int(system.get("r.Lumen.DiffuseIndirect.Quality", "-1"))
        reflections_quality = int(system.get("r.Lumen.Reflections.Quality", "-1"))
        pages = int(system.get("r.Shadow.Virtual.MaxPhysicalPages", "-1"))
        if not 0 <= lumen_quality <= 2:
            errors.append("SystemSettings: Lumen diffuse quality must be in [0,2]")
        if not 0 <= reflections_quality <= 2:
            errors.append("SystemSettings: Lumen reflections quality must be in [0,2]")
        if not 1024 <= pages <= 16384:
            errors.append("SystemSettings: VSM physical page pool must be in [1024,16384]")
    except ValueError as exc:
        errors.append(f"invalid numeric render budget: {exc}")
    return {
        "schema": SCHEMA,
        "status": "PASS" if not errors else "FAIL",
        "project_root": str(project_root),
        "contract": {
            "profile": "KhaaosWindowsMedium",
            "replay_budget": {
                "game_thread_p95_ms": 8.33,
                "render_thread_p95_ms": 8.33,
                "gpu_p95_ms": 16.67,
                "lumen_gpu_p95_ms": 8.33,
                "nanite_fallback_percent_max": 5.0,
            },
            "native_acceptance_required": True,
        },
        "snapshot": snapshot,
        "errors": errors,
        "warnings": warnings,
    }


def self_test() -> int:
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "Config").mkdir()
        engine = """[/Script/Engine.RendererSettings]\nr.DynamicGlobalIlluminationMethod=1\nr.ReflectionMethod=1\nr.Nanite.ProjectEnabled=True\nr.Shadow.Virtual.Enable=1\nr.GenerateMeshDistanceFields=True\n\n[SystemSettings]\n""" + "\n".join(f"{k}={v}" for k, v in REQUIRED_SYSTEM.items()) + "\n"
        profile = "[KhaaosWindowsMedium DeviceProfile]\n" + "\n".join(f"+CVars={k}={v}" for k, v in REQUIRED_MEDIUM.items()) + "\n"
        (root / "Config/DefaultEngine.ini").write_text(engine, encoding="utf-8")
        (root / "Config/DefaultDeviceProfiles.ini").write_text(profile, encoding="utf-8")
        result = audit(root)
        assert result["status"] == "PASS", result
        (root / "Config/DefaultDeviceProfiles.ini").write_text("[KhaaosWindowsMedium]\n", encoding="utf-8")
        assert audit(root)["status"] == "FAIL"
    print("ue58 render config audit selftest: PASS")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("project_root", nargs="?", default="Unreal/KhaaosRun")
    parser.add_argument("--output")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    result = audit(Path(args.project_root).resolve())
    text = json.dumps(result, indent=2, ensure_ascii=False) + "\n"
    if args.output:
        Path(args.output).write_text(text, encoding="utf-8")
    print(text, end="")
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
