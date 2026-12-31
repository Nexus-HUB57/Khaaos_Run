#!/usr/bin/env bash
set -Eeuo pipefail

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

ROOT_DIR="$(git rev-parse --show-toplevel 2>/dev/null || true)"
[[ -n "$ROOT_DIR" ]] || fail "execute o script dentro de um checkout Git"
[[ "$(uname -s)" == "Linux" ]] || fail "o runner UE5.8 suportado por este script é Linux"

UE_ROOT="${UE_ROOT:-${UE5_INSTALL_DIR:-/opt/unreal-engine/5.8}}"
UE_PLATFORM="${UE_PLATFORM:-Linux}"
UE_CONFIGURATION="${UE_CONFIGURATION:-Development}"
UE_EDITOR_TARGET="${UE_EDITOR_TARGET:-KhaaosRunEditor}"
UE_PROJECT="${UE_PROJECT:-Unreal/KhaaosRun/KhaaosRun.uproject}"

[[ "$UE_CONFIGURATION" == "Development" || "$UE_CONFIGURATION" == "Debug" ]] || \
  fail "Automation Tests exigem Development ou Debug; recebido: $UE_CONFIGURATION"

if [[ "$UE_PROJECT" != /* ]]; then
  UE_PROJECT="$ROOT_DIR/$UE_PROJECT"
fi
BUILD_SH="$UE_ROOT/Engine/Build/BatchFiles/Linux/Build.sh"
EDITOR_CMD="${UE_EDITOR_CMD:-$UE_ROOT/Engine/Binaries/Linux/UnrealEditor-Cmd}"
BUILD_VERSION="$UE_ROOT/Engine/Build/Build.version"

[[ -f "$UE_PROJECT" ]] || fail "uproject não encontrado: $UE_PROJECT"
[[ -x "$BUILD_SH" ]] || fail "Build.sh não executável: $BUILD_SH"
[[ -x "$EDITOR_CMD" ]] || fail "UnrealEditor-Cmd não executável: $EDITOR_CMD"
[[ -f "$BUILD_VERSION" ]] || fail "Build.version não encontrado: $BUILD_VERSION"

python3 - "$BUILD_VERSION" <<'PY'
import json
import sys
from pathlib import Path

version = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
major, minor = version.get("MajorVersion"), version.get("MinorVersion")
if (major, minor) != (5, 8):
    raise SystemExit(f"FAIL: esperado Unreal Engine 5.8, encontrado {major}.{minor}")
print(f"PASS: Unreal Engine {major}.{minor}")
PY

RUN_ID="${GITHUB_RUN_ID:-local}"
RUN_ATTEMPT="${GITHUB_RUN_ATTEMPT:-1}"
REPORT_BASE="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
REPORT_DIR="${UE_AUTOMATION_REPORT_DIR:-$REPORT_BASE/zu-occurrence-${RUN_ID}-${RUN_ATTEMPT}}"
LOG_FILE="$REPORT_DIR/UnrealEditor.log"
mkdir -p "$REPORT_DIR"
[[ ! -e "$REPORT_DIR/AutomationReport.json" ]] || fail "recusando sobrescrever relatório existente: $REPORT_DIR"

cleanup() {
  status=$?
  if [[ "$status" -ne 0 ]]; then
    echo "Diagnóstico: report_dir=$REPORT_DIR log=$LOG_FILE" >&2
  fi
  trap - EXIT
  exit "$status"
}
trap cleanup EXIT

# Compilação real do módulo que contém FReplicatedZuOccurrencePlan e o GameState.
echo "==> Build $UE_EDITOR_TARGET $UE_PLATFORM $UE_CONFIGURATION"
"$BUILD_SH" "$UE_EDITOR_TARGET" "$UE_PLATFORM" "$UE_CONFIGURATION" \
  "-Project=$UE_PROJECT" \
  -WaitMutex \
  -NoP4

# ReportExportPath é um diretório; o nome final do JSON é descoberto depois.
echo "==> Automation Khaaos.Zu.OccurrenceSnapshot"
EDITOR_STATUS=0
"$EDITOR_CMD" "$UE_PROJECT" \
  -NullRHI \
  -unattended \
  -nop4 \
  -nopause \
  -nosplash \
  "-ExecCmds=Automation RunTest Khaaos.Zu.OccurrenceSnapshot;Quit" \
  "-TestExit=Automation Test Queue Empty" \
  "-ReportExportPath=$REPORT_DIR" \
  "-log=$LOG_FILE" || EDITOR_STATUS=$?

REPORT_JSON=""
while IFS= read -r candidate; do
  if python3 - "$candidate" <<'PY' >/dev/null 2>&1
import json, sys
from pathlib import Path
value = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
raise SystemExit(0 if isinstance(value, dict) and isinstance(value.get("tests"), list) and "failed" in value else 1)
PY
  then
    [[ -z "$REPORT_JSON" ]] || fail "mais de um relatório Automation válido em $REPORT_DIR"
    REPORT_JSON="$candidate"
  fi
done < <(find "$REPORT_DIR" -type f -name '*.json' -print | sort)

[[ -n "$REPORT_JSON" ]] || fail "nenhum AutomationReport JSON válido foi produzido"

python3 - "$REPORT_JSON" <<'PY'
import json
import sys
from pathlib import Path

report = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
for field in ("failed", "inProcess", "succeeded", "succeededWithWarnings", "notRun"):
    value = report.get(field)
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise SystemExit(f"FAIL: contador inválido no relatório: {field}={value!r}")
if report["failed"] != 0 or report["inProcess"] != 0:
    raise SystemExit(f"FAIL: relatório falhou ou ficou incompleto: failed={report['failed']} inProcess={report['inProcess']}")
expected = {
    "Khaaos.Zu.OccurrenceSnapshot.RoundTrip",
    "Khaaos.Zu.OccurrenceSnapshot.FailClosed",
}
observed = set()
for test in report.get("tests", []):
    name = test.get("fullTestPath") or test.get("testDisplayName") or test.get("name")
    matched = next((expected_name for expected_name in expected if isinstance(name, str) and (name == expected_name or name.endswith("." + expected_name))), None)
    if matched:
        if matched in observed:
            raise SystemExit(f"FAIL: teste duplicado no relatório: {matched}")
        observed.add(matched)
        state = str(test.get("state", "")).casefold()
        errors = test.get("errors", 0)
        if isinstance(errors, bool) or not isinstance(errors, int) or errors < 0:
            raise SystemExit(f"FAIL: contador errors inválido em {matched}: {errors!r}")
        if state not in {"success", "successwithwarnings", "succeeded", "passed"} or errors != 0:
            raise SystemExit(f"FAIL: teste {matched} não passou: state={state!r} errors={test.get('errors')}")
missing = expected - observed
if missing:
    raise SystemExit(f"FAIL: testes bridge ausentes no relatório: {', '.join(sorted(missing))}")
print(f"PASS: {len(observed)}/{len(expected)} Automation Tests do bridge Zu passaram")
PY

if [[ "$EDITOR_STATUS" -ne 0 ]]; then
  fail "UnrealEditor-Cmd retornou status $EDITOR_STATUS; consulte $LOG_FILE"
fi

echo "PASS: compilação real e Automation Tests concluídos"
echo "REPORT_JSON=$REPORT_JSON"
echo "LOG_FILE=$LOG_FILE"
