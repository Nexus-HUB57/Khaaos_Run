#!/usr/bin/env python3
"""Diagnose the minimum contract for a real UE5.8 GPU runner.

The report is read-only and never reads credentials. Callers must use the
explicit status rather than treating a JSON file as a PASS.
"""
from __future__ import annotations

import argparse
import json
import os
import platform
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any

SCHEMA = "khaaos.ue58.gpu-runner-diagnostic/v2"


def probe(command: list[str], timeout: int = 15) -> dict[str, Any]:
    try:
        result = subprocess.run(command, text=True, capture_output=True, timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"found": False, "ok": False, "output": None, "error": type(exc).__name__}
    output = (result.stdout or result.stderr).strip()
    return {"found": True, "ok": result.returncode == 0, "output": output or None, "returncode": result.returncode}


def command_exists(name: str) -> bool:
    return shutil.which(name) is not None


def parse_vram_mib(query: str | None) -> int | None:
    if not query:
        return None
    match = re.search(r"([0-9]+(?:\.[0-9]+)?)\s*MiB", query, re.IGNORECASE)
    if match:
        return int(float(match.group(1)))
    match = re.search(r"([0-9]+(?:\.[0-9]+)?)\s*GiB", query, re.IGNORECASE)
    return int(float(match.group(1)) * 1024) if match else None


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ue-root", default=os.environ.get("UE5_ROOT", "/opt/UnrealEngine"))
    parser.add_argument("--blender", default=os.environ.get("BLENDER_BIN", "blender"))
    parser.add_argument("--min-vram-mib", type=int, default=int(os.environ.get("UE58_MIN_VRAM_MIB", "8192")))
    parser.add_argument("--output", default="artifacts/cigkv-vertical-slice/ue58-gpu-diagnostic.json")
    parser.add_argument("--require-gpu", action="store_true")
    args = parser.parse_args()

    ue_root = Path(args.ue_root)
    editor = ue_root / "Engine/Binaries/Linux/UnrealEditor-Cmd"
    build_version = ue_root / "Engine/Build/Build.version"
    nvidia = probe(["nvidia-smi", "--query-gpu=name,memory.total,driver_version", "--format=csv,noheader"])
    vulkan = probe(["vulkaninfo", "--summary"], timeout=20) if command_exists("vulkaninfo") else {"found": False, "ok": False, "output": None, "error": "command_missing"}
    blender = probe([args.blender, "--version"])
    meminfo = Path("/proc/meminfo").read_text(errors="replace") if Path("/proc/meminfo").exists() else ""
    available_mib = None
    match = re.search(r"^MemAvailable:\s+(\d+)\s+kB", meminfo, re.MULTILINE)
    if match:
        available_mib = int(match.group(1)) // 1024
    vram_mib = parse_vram_mib(nvidia.get("output"))
    gpu_ready = bool(nvidia["ok"] and nvidia.get("output") and (vram_mib is None or vram_mib >= args.min_vram_mib))
    ue_ready = editor.is_file() and build_version.is_file()
    blender_ready = bool(blender["ok"] and blender.get("output") and re.search(r"Blender\s+4\.", blender["output"]))
    blockers: list[str] = []
    if not ue_ready:
        blockers.append("engine_missing")
    if args.require_gpu and not gpu_ready:
        blockers.append("gpu_missing_or_below_vram")
    if args.require_gpu and not vulkan["ok"]:
        blockers.append("vulkan_unavailable")
    if not blender_ready:
        blockers.append("blender4_missing")

    if ue_ready and args.require_gpu and not gpu_ready:
        status = "BLOCKED_NO_GPU"
    elif not ue_ready:
        status = "BLOCKED_NO_ENGINE"
    elif blockers:
        status = "BLOCKED_INCOMPLETE_HOST"
    else:
        status = "PASS"

    report = {
        "schema": SCHEMA,
        "status": status,
        "ready": status == "PASS",
        "blockers": blockers,
        "requirements": {"gpu_required": args.require_gpu, "min_vram_mib": args.min_vram_mib},
        "platform": {"system": platform.system(), "release": platform.release(), "machine": platform.machine(), "available_memory_mib": available_mib},
        "ue5": {"root": str(ue_root), "editor_cmd": str(editor), "editor_exists": editor.is_file(), "build_version_exists": build_version.is_file()},
        "gpu": {"nvidia_smi_found": nvidia["found"], "query": nvidia.get("output"), "vram_mib": vram_mib, "ready": gpu_ready},
        "vulkan": {"vulkaninfo_found": vulkan["found"], "summary": vulkan.get("output"), "ready": vulkan["ok"]},
        "blender": {"binary": args.blender, "found": blender["found"], "version": blender.get("output"), "ready": blender_ready},
        "secrets_not_inspected": True,
    }
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0 if report["ready"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
