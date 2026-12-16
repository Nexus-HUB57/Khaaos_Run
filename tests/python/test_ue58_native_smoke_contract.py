import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts/build/ue58_native_smoke.mjs"


class UE58NativeSmokeContractTests(unittest.TestCase):
    def test_complete_host_and_automation_marker_pass(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ue = root / "ue"
            (ue / "Engine/Binaries/Linux").mkdir(parents=True)
            (ue / "Engine/Build").mkdir(parents=True)
            (ue / "Engine/Binaries/Linux/UnrealEditor-Cmd").write_text("")
            (ue / "Engine/Build/Build.version").write_text("{}")
            project = root / "KhaaosRun.uproject"
            project.write_text('{"EngineAssociation":"5.8"}\n')
            staging = root / "staging"
            staging.mkdir()
            (staging / "KhaaosRun.pak").write_bytes(b"pak")
            report = root / "report.json"
            env = {**os.environ, "UE5_NATIVE_SMOKE_COMMAND": "printf '%s\\n' 'Automation Test Queue Finished'"}
            result = subprocess.run(
                ["node", str(SCRIPT), "--ue-root", str(ue), "--uproject", str(project), "--staging", str(staging), "--output", str(report)],
                cwd=ROOT,
                env=env,
                text=True,
                capture_output=True,
                check=False,
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual(json.loads(report.read_text())["status"], "PASS")

    def test_missing_engine_is_blocked_not_failed_as_test_result(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            project = root / "KhaaosRun.uproject"
            project.write_text('{"EngineAssociation":"5.8"}\n')
            staging = root / "staging"
            staging.mkdir()
            (staging / "KhaaosRun.pak").write_bytes(b"pak")
            report = root / "report.json"
            result = subprocess.run(
                ["node", str(SCRIPT), "--ue-root", str(root / "missing"), "--uproject", str(project), "--staging", str(staging), "--output", str(report)],
                cwd=ROOT,
                text=True,
                capture_output=True,
                check=False,
            )
            self.assertEqual(result.returncode, 2)
            self.assertEqual(json.loads(report.read_text())["status"], "BLOCKED_NO_ENGINE")


if __name__ == "__main__":
    unittest.main()
