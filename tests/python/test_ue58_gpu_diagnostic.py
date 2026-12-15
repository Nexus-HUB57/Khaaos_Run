import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts/build/ue58_gpu_diagnostic.py"


class UE58GpuDiagnosticTests(unittest.TestCase):
    def run_diagnostic(self, ue_root: Path, fake_bin: Path, *extra: str):
        env = {**os.environ, "PATH": f"{fake_bin}:{os.environ.get('PATH', '')}"}
        output = ue_root.parent / "report.json"
        result = subprocess.run(
            [sys.executable, str(SCRIPT), "--ue-root", str(ue_root), "--output", str(output), *extra],
            cwd=ROOT,
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )
        return result, json.loads(output.read_text())

    def write_executable(self, directory: Path, name: str, content: str):
        path = directory / name
        path.write_text(f"#!/bin/sh\n{content}\n")
        path.chmod(0o755)

    def test_missing_engine_is_explicit_block(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            result, report = self.run_diagnostic(root / "engine", root / "bin", "--require-gpu")
            self.assertEqual(result.returncode, 2)
            self.assertEqual(report["status"], "BLOCKED_NO_ENGINE")
            self.assertIn("engine_missing", report["blockers"])
            self.assertTrue(report["secrets_not_inspected"])

    def test_engine_without_nvidia_is_blocked_as_no_gpu(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ue = root / "engine"
            (ue / "Engine/Binaries/Linux").mkdir(parents=True)
            (ue / "Engine/Build").mkdir(parents=True)
            (ue / "Engine/Binaries/Linux/UnrealEditor-Cmd").write_text("")
            (ue / "Engine/Build/Build.version").write_text("{}")
            fake = root / "bin"
            fake.mkdir()
            result, report = self.run_diagnostic(ue, fake, "--require-gpu")
            self.assertEqual(result.returncode, 2)
            self.assertEqual(report["status"], "BLOCKED_NO_GPU")
            self.assertIn("gpu_missing_or_below_vram", report["blockers"])

    def test_fake_complete_host_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ue = root / "engine"
            (ue / "Engine/Binaries/Linux").mkdir(parents=True)
            (ue / "Engine/Build").mkdir(parents=True)
            (ue / "Engine/Binaries/Linux/UnrealEditor-Cmd").write_text("")
            (ue / "Engine/Build/Build.version").write_text("{}")
            fake = root / "bin"
            fake.mkdir()
            self.write_executable(fake, "nvidia-smi", "echo 'Fake RTX, 16 GiB, 555.1'")
            self.write_executable(fake, "vulkaninfo", "echo 'GPU id : 0 (Fake Vulkan)'\nexit 0")
            self.write_executable(fake, "blender", "echo 'Blender 4.2.0'")
            result, report = self.run_diagnostic(ue, fake, "--require-gpu")
            self.assertEqual(result.returncode, 0)
            self.assertEqual(report["status"], "PASS")
            self.assertEqual(report["gpu"]["vram_mib"], 16384)


if __name__ == "__main__":
    unittest.main()
