#!/usr/bin/env bash
# Provisionamento idempotente e isolado. Exige root no VPS.
# Segredos gerados localmente; nunca impressos.
set -euo pipefail
DOMAIN="${1:-console.gcodegames.top}"
APP_USER="khaaos-console"
APP_ROOT="/opt/khaaos-console"
ENV_FILE="/etc/khaaos-console.env"
OPS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

[[ $EUID -eq 0 ]] || { echo "CONSOLE_PROVISION_FAIL root requerido"; exit 1; }
[[ "$DOMAIN" =~ ^[a-z0-9.-]+$ ]] || { echo "CONSOLE_PROVISION_FAIL dominio invalido"; exit 1; }

for bin in nginx node npm psql redis-cli; do
  command -v "$bin" >/dev/null 2>&1 || {
    echo "CONSOLE_PROVISION_FAIL ferramenta ausente: $bin (instalar em janela combinada; nada alterado no jogo)"
    exit 1
  }
done

id "$APP_USER" >/dev/null 2>&1 || useradd --system --home "$APP_ROOT" --shell /usr/sbin/nologin "$APP_USER"
install -d -o "$APP_USER" -g "$APP_USER" -m 750 "$APP_ROOT" "$APP_ROOT/releases" "$APP_ROOT/backups"
install -d -o "$APP_USER" -g "$APP_USER" -m 750 /var/log/khaaos-console

# PostgreSQL: banco/usuario proprios. Senha gerada uma vez e guardada so no env.
if [[ ! -f "$ENV_FILE" ]]; then
  DB_PASS="$(openssl rand -hex 24)"
  SESSION_SECRET="$(openssl rand -hex 32)"
  WS_TOKEN_SECRET="$(openssl rand -hex 32)"
  umask 077
  cat >"$ENV_FILE" <<EOF
NODE_ENV=production
PORT=3107
DATABASE_URL=postgres://khaaos_console:${DB_PASS}@127.0.0.1:5432/khaaos_console
SESSION_SECRET=${SESSION_SECRET}
WS_TOKEN_SECRET=${WS_TOKEN_SECRET}
REPL_ID=
PUBLIC_ORIGIN=https://${DOMAIN}
REDIS_URL=redis://127.0.0.1:6379/0
REDIS_REQUIRED=true
REDIS_NAMESPACE=khaaos-console
ZONE_OPERATOR_IDS=
MARSHAL_CONSOLE_OPERATOR_IDS=
KRC_CHECKOUT_ENABLED=false
RUN_DB_MIGRATIONS=false
EOF
  chmod 600 "$ENV_FILE"
  chown root:"$APP_USER" "$ENV_FILE"
else
  DB_PASS="$(sed -n 's#^DATABASE_URL=postgres://khaaos_console:\([^@]*\)@.*#\1#p' "$ENV_FILE")"
  [[ -n "$DB_PASS" ]] || { echo "CONSOLE_PROVISION_FAIL DATABASE_URL existente fora do padrao; revisar no VPS"; exit 1; }
  chmod 600 "$ENV_FILE"
fi

# Valores opcionais vindos de GitHub Secrets pelo workflow (stdin, sem eco).
# Formato: CHAVE=valor para REPL_ID/ZONE_OPERATOR_IDS/MARSHAL_CONSOLE_OPERATOR_IDS.
if [[ ! -t 0 ]]; then
  while IFS='=' read -r key value; do
    case "$key" in
      REPL_ID|ZONE_OPERATOR_IDS|MARSHAL_CONSOLE_OPERATOR_IDS)
        if [[ -n "${value:-}" ]]; then
          tmp="$(mktemp)"; grep -v "^${key}=" "$ENV_FILE" >"$tmp" || true
          printf '%s=%s\n' "$key" "$value" >>"$tmp"
          install -o root -g "$APP_USER" -m 600 "$tmp" "$ENV_FILE"; rm -f "$tmp"
        fi
        ;;
    esac
  done
fi

sudo -u postgres psql -v ON_ERROR_STOP=1 -tc "SELECT 1 FROM pg_roles WHERE rolname='khaaos_console'" | grep -q 1 || \
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE ROLE khaaos_console LOGIN PASSWORD '${DB_PASS}'"
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "ALTER ROLE khaaos_console PASSWORD '${DB_PASS}'" >/dev/null
sudo -u postgres psql -v ON_ERROR_STOP=1 -tc "SELECT 1 FROM pg_database WHERE datname='khaaos_console'" | grep -q 1 || \
  sudo -u postgres createdb -O khaaos_console khaaos_console

systemctl enable --now postgresql redis-server >/dev/null
redis-cli -h 127.0.0.1 ping | grep -q PONG

install -m 644 "$OPS_DIR/khaaos-console.service" /etc/systemd/system/khaaos-console.service
sed "s/__CONSOLE_DOMAIN__/${DOMAIN}/g" "$OPS_DIR/nginx-console.conf.template" \
  >"/etc/nginx/sites-available/${DOMAIN}.conf"
ln -sfn "/etc/nginx/sites-available/${DOMAIN}.conf" "/etc/nginx/sites-enabled/${DOMAIN}.conf"
nginx -t
systemctl daemon-reload
systemctl reload nginx

# Porta interna nao deve ser publica. Se ufw estiver ativo, negar de fora.
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw deny 3107/tcp >/dev/null || true
fi

echo "CONSOLE_PROVISION_OK domain=$DOMAIN env=$ENV_FILE"
echo "Proximo: DNS + certbot --nginx -d $DOMAIN; depois deploy manual e login OIDC do Lucas."
