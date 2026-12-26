#!/usr/bin/env python3
"""Empacota uma entrega final reproduzível do Khaaos Run.

O pacote inclui o projeto UE5.8, source/config/content versionados, runtime,
relatório de performance e, quando fornecido, o staging compilado pelo runner
UE. O fallback engine-less continua source-only e nunca afirma que um cook
ocorreu. Publicação/deploy binário deve solicitar --require-binary.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import tarfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PROJECT = ROOT / "Unreal" / "KhaaosRun"
DEFAULT_OUTPUT = ROOT / "artifacts" / "release" / "khaaos-run-ue58.tar.gz"
COOKED_EXTENSIONS = {".pak", ".utoc", ".ucas", ".umap"}
SERVER_BINARY_NAME = "KhaaosRunServer"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def repo_files(include_staging: Path | None) -> list[Path]:
    roots = [
        PROJECT / "KhaaosRun.uproject",
        PROJECT / "Config",
        PROJECT / "Source",
        PROJECT / "Content",
        ROOT / "game-runtime" / "src",
        ROOT / "game-runtime" / "server",
        ROOT / "game-runtime" / "package.json",
        ROOT / "docs" / "performance",
        ROOT / "artifacts" / "performance",
    ]
    files: set[Path] = set()
    for root in roots:
        if root.is_file():
            files.add(root)
        elif root.is_dir():
            files.update(path for path in root.rglob("*") if path.is_file())
    if include_staging and include_staging.is_dir():
        files.update(path for path in include_staging.rglob("*") if path.is_file())
    return sorted(files)


def validate() -> dict:
    errors: list[str] = []
    project_file = PROJECT / "KhaaosRun.uproject"
    if not project_file.exists():
        errors.append("uproject ausente")
    else:
        try:
            project = json.loads(project_file.read_text(encoding="utf-8"))
            if project.get("EngineAssociation") != "5.8":
                errors.append("EngineAssociation diferente de 5.8")
        except Exception as exc:
            errors.append(f"uproject inválido: {exc}")
    required = [PROJECT / "Config" / "DefaultEngine.ini", PROJECT / "Source", PROJECT / "Content"]
    errors.extend(f"ausente: {path.relative_to(ROOT)}" for path in required if not path.exists())
    return {"status": "passed" if not errors else "failed", "errors": errors}


def inspect_staging(staging: Path | None) -> dict:
    evidence = {"serverBinary": None, "cookedFiles": []}
    if not staging or not staging.is_dir():
        return evidence

    for path in sorted(staging.rglob("*")):
        if not path.is_file():
            continue
        if path.name == SERVER_BINARY_NAME:
            try:
                with path.open("rb") as handle:
                    if handle.read(4) == b"\x7fELF" and os.access(path, os.X_OK):
                        evidence["serverBinary"] = path.relative_to(staging).as_posix()
            except OSError:
                continue
        if path.suffix.lower() in COOKED_EXTENSIONS:
            evidence["cookedFiles"].append(path.relative_to(staging).as_posix())
    return evidence


def write_report(report_path: Path | None, result: dict) -> None:
    if report_path:
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--staging", type=Path, help="diretório de staging UE cookado/compilado")
    parser.add_argument("--report", type=Path)
    parser.add_argument(
        "--require-binary",
        action="store_true",
        help="falha sem o binário ELF KhaaosRunServer e pelo menos um artefato cookado",
    )
    args = parser.parse_args()
    output = (ROOT / args.output).resolve() if not args.output.is_absolute() else args.output
    staging = (ROOT / args.staging).resolve() if args.staging and not args.staging.is_absolute() else args.staging
    report_path = (ROOT / args.report).resolve() if args.report and not args.report.is_absolute() else args.report
    validation = validate()
    evidence = inspect_staging(staging)
    has_binary_build = bool(evidence["serverBinary"] and evidence["cookedFiles"])
    result = {
        "schema": "khaaos.ue58.release-package/v1",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "engineTarget": "UE5.8",
        "validation": validation,
        "buildMode": "compiled_staging" if has_binary_build else "source_config_engine_required",
        "buildEvidence": evidence,
    }

    errors = list(validation["errors"])
    if args.require_binary and not has_binary_build:
        errors.append("publicação/deploy binário exige KhaaosRunServer ELF executável e artefato cookado (.pak/.utoc/.ucas/.umap)")
    if errors:
        result["package"] = {"status": "not_created"}
        result["errors"] = errors
        write_report(report_path, result)
        print(json.dumps(result, indent=2, ensure_ascii=False))
        return 1

    include_staging = staging if has_binary_build else None
    files = repo_files(include_staging)
    output.parent.mkdir(parents=True, exist_ok=True)
    entries = []
    with tarfile.open(output, "w:gz") as archive:
        for file in files:
            rel = file.relative_to(ROOT).as_posix()
            archive.add(file, arcname=f"khaaos-run/{rel}", recursive=False)
            entries.append({"path": rel, "bytes": file.stat().st_size, "sha256": sha256(file)})
        manifest = {**result, "files": entries, "fileCount": len(entries)}
        manifest_bytes = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        manifest_info = tarfile.TarInfo("khaaos-run/manifest.json")
        manifest_info.size = len(manifest_bytes)
        manifest_info.mode = 0o644
        manifest_info.mtime = int(datetime.now(timezone.utc).timestamp())
        archive.addfile(manifest_info, io.BytesIO(manifest_bytes))

    result["package"] = {
        "status": "created",
        "path": str(output),
        "bytes": output.stat().st_size,
        "sha256": sha256(output),
        "fileCount": len(files),
    }
    write_report(report_path, result)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
