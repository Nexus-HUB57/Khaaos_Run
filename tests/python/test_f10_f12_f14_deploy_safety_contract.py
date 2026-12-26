import json
import subprocess
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACKAGER = ROOT / "scripts/build/package_ue58_release.py"
VPS_WORKFLOW = ROOT / ".github/workflows/vps-staging-deploy.yml"
UE58_WORKFLOW = ROOT / ".github/workflows/ue58-release-cd.yml"
RENDER_RUNBOOK = ROOT / "docs/RENDER_DEPLOYMENT.md"


class UE58ReleasePackageModeTests(unittest.TestCase):
    def run_packager(self, root: Path, staging: Path | None = None, require_binary: bool = False):
        output = root / "package.tar.gz"
        report = root / "report.json"
        command = [
            sys.executable,
            str(PACKAGER),
            "--output",
            str(output),
            "--report",
            str(report),
        ]
        if staging is not None:
            command.extend(["--staging", str(staging)])
        if require_binary:
            command.append("--require-binary")
        result = subprocess.run(command, cwd=ROOT, text=True, capture_output=True, check=False)
        parsed_report = json.loads(report.read_text(encoding="utf-8")) if report.exists() else None
        return result, output, parsed_report

    def make_server_binary(self, staging: Path) -> Path:
        server = staging / "LinuxServer/KhaaosRun/Binaries/Linux/KhaaosRunServer"
        server.parent.mkdir(parents=True, exist_ok=True)
        server.write_bytes(b"\x7fELF\x02\x01\x01test-fixture")
        server.chmod(0o755)
        return server

    def make_cooked_payload(self, staging: Path) -> Path:
        cooked = staging / "LinuxServer/KhaaosRun/Content/Paks/KhaaosRun.pak"
        cooked.parent.mkdir(parents=True, exist_ok=True)
        cooked.write_bytes(b"cooked-fixture")
        return cooked

    def test_source_only_fallback_is_created_and_labeled(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            result, output, report = self.run_packager(Path(tmp))
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue(output.is_file())
            self.assertEqual(report["buildMode"], "source_config_engine_required")
            self.assertEqual(report["package"]["status"], "created")
            with tarfile.open(output, "r:gz") as archive:
                self.assertFalse(any(name.startswith("khaaos-run/Build/Staging/") for name in archive.getnames()))

    def test_partial_staging_remains_source_only_and_is_not_packaged(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            root = Path(tmp)
            staging = root / "staging"
            self.make_cooked_payload(staging)
            result, output, report = self.run_packager(root, staging)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual(report["buildMode"], "source_config_engine_required")
            with tarfile.open(output, "r:gz") as archive:
                self.assertFalse(any(name.endswith("/KhaaosRun.pak") for name in archive.getnames()))

    def test_binary_gate_rejects_absent_staging_without_creating_package(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            result, output, report = self.run_packager(Path(tmp), require_binary=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(output.exists())
            self.assertEqual(report["buildMode"], "source_config_engine_required")
            self.assertEqual(report["package"]["status"], "not_created")
            self.assertTrue(any("KhaaosRunServer ELF" in error for error in report["errors"]))

    def test_binary_gate_rejects_cooked_payload_without_server_binary(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            root = Path(tmp)
            staging = root / "staging"
            self.make_cooked_payload(staging)
            result, output, report = self.run_packager(root, staging, require_binary=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(output.exists())
            self.assertEqual(report["buildMode"], "source_config_engine_required")
            self.assertEqual(report["package"]["status"], "not_created")

    def test_binary_gate_rejects_server_binary_without_cooked_payload(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            root = Path(tmp)
            staging = root / "staging"
            self.make_server_binary(staging)
            result, output, report = self.run_packager(root, staging, require_binary=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(output.exists())
            self.assertEqual(report["buildMode"], "source_config_engine_required")
            self.assertEqual(report["package"]["status"], "not_created")

    def test_binary_gate_rejects_non_executable_server_file(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            root = Path(tmp)
            staging = root / "staging"
            server = self.make_server_binary(staging)
            server.chmod(0o644)
            self.make_cooked_payload(staging)
            result, output, report = self.run_packager(root, staging, require_binary=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(output.exists())
            self.assertEqual(report["buildMode"], "source_config_engine_required")

    def test_complete_compiled_and_cooked_payload_passes_binary_gate(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            root = Path(tmp)
            staging = root / "staging"
            self.make_server_binary(staging)
            self.make_cooked_payload(staging)
            result, output, report = self.run_packager(root, staging, require_binary=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue(output.is_file())
            self.assertEqual(report["buildMode"], "compiled_staging")
            self.assertEqual(report["package"]["status"], "created")
            with tarfile.open(output, "r:gz") as archive:
                names = archive.getnames()
            self.assertTrue(any(name.endswith("/KhaaosRunServer") for name in names))
            self.assertTrue(any(name.endswith("/KhaaosRun.pak") for name in names))
            self.assertTrue(any(name.endswith("/manifest.json") for name in names))


class DeploymentWorkflowSafetyTests(unittest.TestCase):
    def test_vps_publication_is_success_only_and_run_scoped(self):
        workflow = VPS_WORKFLOW.read_text(encoding="utf-8")
        self.assertIn("id: upload", workflow)
        self.assertIn("if: ${{ success() }}", workflow)
        self.assertNotIn("if: ${{ always() }}", workflow)
        self.assertIn("github.run_id", workflow)
        self.assertIn("github.run_attempt", workflow)
        self.assertIn("kr-runtime-${run_tag}.tgz", workflow)
        self.assertIn("kr-dist-${run_tag}.tgz", workflow)
        self.assertIn("steps.upload.outputs.runtime_sha256", workflow)
        self.assertIn("steps.upload.outputs.dist_sha256", workflow)

    def test_vps_checks_both_hashes_and_archive_members_before_install_mutation(self):
        workflow = VPS_WORKFLOW.read_text(encoding="utf-8")
        first_mutation = workflow.index('tar xzf "$runtime_archive"')
        self.assertLess(workflow.index("sha256sum --check --status"), first_mutation)
        self.assertLess(workflow.index('validate_archive "$runtime_archive"'), first_mutation)
        self.assertLess(workflow.index('validate_archive "$dist_archive"'), first_mutation)
        self.assertLess(workflow.index('tar -tzf "$archive"'), first_mutation)
        self.assertIn('cd /opt/khaaos-staging/app', workflow)
        self.assertIn('rm -rf dist && mkdir -p dist', workflow)
        self.assertIn("contract is documented", workflow)
        self.assertIn("no isolated release/symlink", workflow)

    def test_release_workflow_requires_binary_evidence_for_publish_or_deploy(self):
        workflow = UE58_WORKFLOW.read_text(encoding="utf-8")
        self.assertIn("REQUIRE_BINARY: ${{ inputs.publish == true || inputs.deploy == true }}", workflow)
        self.assertIn("binary_args+=(--require-binary)", workflow)
        self.assertIn("if: ${{ success() && inputs.publish == true }}", workflow)
        self.assertIn("if: ${{ success() && inputs.deploy == true && inputs.publish == true }}", workflow)
        self.assertIn("needs: package", workflow)
        self.assertIn("needs: [package, publish]", workflow)

    def test_render_runbook_distinguishes_automatic_and_manual_health_and_secret_paths(self):
        runbook = RENDER_RUNBOOK.read_text(encoding="utf-8")
        self.assertIn("deploy-feature-staging.yml", runbook)
        self.assertIn("deploy.yml", runbook)
        self.assertIn("workflow_dispatch", runbook)
        self.assertIn("/healthz.json", runbook)
        self.assertIn("/readyz", runbook)
        self.assertIn("/healthz`", runbook)
        self.assertIn("RENDER_DEPLOY_ENABLED", runbook)
        self.assertIn("RENDER_SERVICE_URL", runbook)
        self.assertIn("RENDER_DEPLOY_HOOK_URL", runbook)
        self.assertIn("API_KEY_RENDER", runbook)
        self.assertIn("DOCKER_HOST_sa1", runbook)
        self.assertIn("não depende do resultado de uma execução CI", runbook)


if __name__ == "__main__":
    unittest.main()
