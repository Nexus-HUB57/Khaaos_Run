import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts/build/audit_ue58_render_config.py"
spec = importlib.util.spec_from_file_location("ue58_render_config_audit", SCRIPT)
module = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(module)


def test_repository_render_contract_passes():
    result = module.audit(ROOT / "Unreal/KhaaosRun")
    assert result["status"] == "PASS", result
    assert result["contract"]["native_acceptance_required"] is True
    assert result["snapshot"]["system"]["r.Shadow.Virtual.MaxPhysicalPages"] == "4096"


def test_missing_medium_profile_is_fail_closed(tmp_path):
    config = tmp_path / "Config"
    config.mkdir()
    (config / "DefaultEngine.ini").write_text(
        "[/Script/Engine.RendererSettings]\n"
        "r.DynamicGlobalIlluminationMethod=1\n"
        "r.ReflectionMethod=1\n"
        "r.Nanite.ProjectEnabled=True\n"
        "r.Shadow.Virtual.Enable=1\n"
        "r.GenerateMeshDistanceFields=True\n\n"
        "[SystemSettings]\n"
        + "\n".join(f"{key}={value}" for key, value in module.REQUIRED_SYSTEM.items())
        + "\n",
        encoding="utf-8",
    )
    (config / "DefaultDeviceProfiles.ini").write_text(
        "[Android DeviceProfile]\nDeviceType=Android\n", encoding="utf-8"
    )
    result = module.audit(tmp_path)
    assert result["status"] == "FAIL"
    assert any("KhaaosWindowsMedium" in error for error in result["errors"])


def test_vsm_budget_outside_contract_is_rejected(tmp_path):
    config = tmp_path / "Config"
    config.mkdir()
    engine_text = (
        "[/Script/Engine.RendererSettings]\n"
        + "\n".join(f"{key}={value}" for key, value in module.REQUIRED_ENGINE.items())
        + "\n\n[SystemSettings]\n"
        + "\n".join(
            f"{key}={('32768' if key == 'r.Shadow.Virtual.MaxPhysicalPages' else value)}"
            for key, value in module.REQUIRED_SYSTEM.items()
        )
        + "\n"
    )
    profile_text = "[KhaaosWindowsMedium DeviceProfile]\n" + "\n".join(
        f"+CVars={key}={value}" for key, value in module.REQUIRED_MEDIUM.items()
    ) + "\n"
    (config / "DefaultEngine.ini").write_text(engine_text, encoding="utf-8")
    (config / "DefaultDeviceProfiles.ini").write_text(profile_text, encoding="utf-8")
    result = module.audit(tmp_path)
    assert result["status"] == "FAIL"
    assert any("physical page pool" in error for error in result["errors"])
