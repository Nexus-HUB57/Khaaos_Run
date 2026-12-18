#!/usr/bin/env bash
# Deploy de release ja enviada para /tmp/khaaos-console-release.tgz.
# Backup, migracoes, symlink atomico, health e rollback automatico.
set -euo pipefail
DOMAIN="${1:-console.gcodegames.top}"
APP_ROOT="/opt/khaaos-console"
ENV_FILE="/etc/khaaos-console.env"
PKG="/tmp/khaaos-console-release.tgz"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
RELEASE="$APP_ROOT/releases/$TS"
PREVIOUS="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"

[[ $EUID -eq 0 ]] || { echo "CONSOLE_DEPLOY_FAIL root requerido"; exit 1; }
[[ -f "$PKG" && -f "$ENV_FILE" ]] || { echo "CONSOLE_DEPLOY_FAIL pacote/env ausente"; exit 1; }
grep -q '^REPL_ID=.\+' "$ENV_FILE" || { echo "CONSOLE_DEPLOY_FAIL REPL_ID vazio no env do VPS"; exit 1; }
grep -q '^MARSHAL_CONSOLE_OPERATOR_IDS=.\+' "$ENV_FILE" || echo "AVISO: MARSHAL_CONSOLE_OPERATOR_IDS vazio; console deny-by-default ate o primeiro login"

mkdir -p "$RELEASE" "$APP_ROOT/backups"
tar xzf "$PKG" -C "$RELEASE"
chown -R khaaos-console:khaaos-console "$RELEASE"
[[ -f "$RELEASE/dist/index.mjs" && -f "$RELEASE/scripts/start.mjs" ]] || {
  echo "CONSOLE_DEPLOY_FAIL release sem dist/scripts"; exit 1;
}

# Backup antes de migracao (sem imprimir credenciais).
set -a; # shellcheck disable=SC1090
. "$ENV_FILE"; set +a
pg_dump "$DATABASE_URL" >"$APP_ROOT/backups/pre-migrate-$TS.sql"
chmod 600 "$APP_ROOT/backups/pre-migrate-$TS.sql"

sed -i 's/^RUN_DB_MIGRATIONS=.*/RUN_DB_MIGRATIONS=true/' "$ENV_FILE"
ln -sfn "$RELEASE" "$APP_ROOT/current.next"
mv -Tf "$APP_ROOT/current.next" "$APP_ROOT/current"
systemctl restart khaaos-console

healthy=0
for _ in $(seq 1 30); do
  if curl -sf http://127.0.0.1:3107/readyz >/dev/null; then healthy=1; break; fi
  sleep 2
done
sed -i 's/^RUN_DB_MIGRATIONS=.*/RUN_DB_MIGRATIONS=false/' "$ENV_FILE"

if [[ "$healthy" != 1 ]]; then
  echo "CONSOLE_DEPLOY_FAIL health local; rollback"
  if [[ -n "$PREVIOUS" && -d "$PREVIOUS" ]]; then
    ln -sfn "$PREVIOUS" "$APP_ROOT/current.next"; mv -Tf "$APP_ROOT/current.next" "$APP_ROOT/current"
    systemctl restart khaaos-console || true
  else
    systemctl stop khaaos-console || true
  fi
  exit 1
fi

printf '%s\n' "$PREVIOUS" >"$APP_ROOT/previous-release"
rm -f "$PKG"
echo "CONSOLE_DEPLOY_OK release=$TS health=local"
curl -sk -o /dev/null -w "publico https://${DOMAIN}/marshal-console http=%{http_code}\n" \
  "https://${DOMAIN}/marshal-console" || true
