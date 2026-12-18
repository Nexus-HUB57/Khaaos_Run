#!/usr/bin/env bash
# Somente leitura. Não imprime valores de ambiente/segredos.
set -euo pipefail
DOMAIN="${1:-console.gcodegames.top}"

echo "== host =="
hostname
. /etc/os-release && echo "$PRETTY_NAME"
uptime
echo "cpu=$(nproc)"
free -h | sed -n '1,2p'
df -h / /opt 2>/dev/null | sed -n '1,3p'

echo "== ferramentas =="
for bin in nginx node npm psql redis-cli certbot curl tar; do
  if command -v "$bin" >/dev/null 2>&1; then
    printf '%s OK ' "$bin"; "$bin" --version 2>/dev/null | head -1 || true
  else
    echo "$bin AUSENTE"
  fi
done

echo "== servicos (sem tocar no jogo) =="
for svc in nginx postgresql redis-server khaaos-console; do
  printf '%s: ' "$svc"; systemctl is-active "$svc" 2>/dev/null || true
done

echo "== portas relevantes =="
ss -tlnp 2>/dev/null | grep -E ':(80|443|3107|5432|6379)\b' || echo "nenhuma porta relevante escutando"

echo "== dns publico =="
if command -v getent >/dev/null 2>&1; then getent ahosts "$DOMAIN" | head -3 || echo "DNS_SEM_RESOLUCAO $DOMAIN"; fi

echo "== jogo ao vivo (leitura) =="
curl -sk -o /dev/null -w 'gcodegames.top http=%{http_code}\n' https://gcodegames.top/ || true
echo "CONSOLE_PREFLIGHT_OK domain=$DOMAIN"
