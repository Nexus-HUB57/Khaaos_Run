#!/usr/bin/env bash
set -euo pipefail
APP_ROOT="/opt/khaaos-console"
TARGET="${1:-}"
if [[ -z "$TARGET" && -f "$APP_ROOT/previous-release" ]]; then
  TARGET="$(cat "$APP_ROOT/previous-release")"
fi
[[ -n "$TARGET" && -d "$TARGET" ]] || { echo "CONSOLE_ROLLBACK_FAIL release alvo ausente"; exit 1; }
case "$TARGET" in "$APP_ROOT"/releases/*) ;; *) echo "CONSOLE_ROLLBACK_FAIL alvo fora de releases"; exit 1;; esac
ln -sfn "$TARGET" "$APP_ROOT/current.next"
mv -Tf "$APP_ROOT/current.next" "$APP_ROOT/current"
systemctl restart khaaos-console
for _ in $(seq 1 30); do
  curl -sf http://127.0.0.1:3107/readyz >/dev/null && { echo "CONSOLE_ROLLBACK_OK target=$TARGET"; exit 0; }
  sleep 2
done
echo "CONSOLE_ROLLBACK_FAIL health apos rollback"
exit 1
