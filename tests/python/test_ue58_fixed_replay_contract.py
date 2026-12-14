import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts/performance/ue58_fixed_replay.mjs"


def run_replay(*args):
    return subprocess.run(
        ["node", str(SCRIPT), *args],
        cwd=ROOT,
        text=True,
        capture_output=True,
        check=False,
    )


def test_simulated_replay_emits_extended_statistics(tmp_path):
    output = tmp_path / "replay"
    result = run_replay("--dry-run", "--simulate-metrics", "--output-dir", str(output))
    assert result.returncode == 0, result.stderr
    report = json.loads((output / "replay-result.json").read_text())
    gpu = report["metrics"]["aggregate"]["gpu"]
    assert gpu["samples"] == 20
    assert gpu["meanMs"] == 10.54
    assert gpu["p50Ms"] == 10.2
    assert gpu["p95Ms"] == 12.88
    assert gpu["maxMs"] == 14.4
    assert report["acceptance"]["baselineStatus"] == "NOT_PROVISIONED"


def test_invalid_regression_tolerance_fails_closed(tmp_path):
    result = run_replay(
        "--dry-run",
        "--output-dir",
        str(tmp_path / "replay"),
        "--max-regression-percent",
        "-1",
    )
    assert result.returncode != 0
    assert "entre 0 e 100" in result.stderr


def test_metric_contract_requires_native_columns():
    replay = json.loads((ROOT / "scripts/performance/ue58-fixed-replay.json").read_text())
    contract = replay["metricContract"]
    assert "Server Tick" in contract["requiredColumns"]
    assert "Memory Growth MB" in contract["requiredColumns"]
    assert contract["baselineStatistics"] == ["mean", "p50", "p95", "max"]
    assert contract["missingMetricPolicy"] == "fail_native_acceptance"
