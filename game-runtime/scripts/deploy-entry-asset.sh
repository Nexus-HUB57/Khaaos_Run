#!/usr/bin/env bash
# Deriva o asset de ENTRADA do index.html construído: o <script
# type="module" src="...assets/<entry>-<hash>.js"> que o navegador
# realmente executa. Imprime "assets/<entry>-<hash>.js" e sai 0;
# qualquer desvio (0 ou >1 entries) é falha dura (exit 1).
#
# Aprendizado 2026-12-15 (deploy quebrado pós-#543): guarda de deploy
# acoplada a NOME de chunk quebra a cada otimização de bundle. O entry
# já foi main-<hash>.js, depois game-pack-00-<hash>.js (manualChunks) e
# agora game-bootstrap-<hash>.js (bootstrap leve da #543, runtime em
# import dinâmico). O contrato estável não é o nome — é ser o script
# module do index.html. Modulepreload/vendor/packs são <link>, não
# entry, e ficam fora de propósito: a verificação por hash exato do
# deploy compara ESTE asset ao vivo.
set -euo pipefail

HTML="${1:?uso: deploy-entry-asset.sh <dist/index.html>}"

SCRIPT_TAGS=$(grep -oE '<script[^>]*>' "$HTML" || true)
# O Vite injeta o modulepreload-polyfill como <script type="module">
# antes do entry — ele não é o entry do jogo e sai da conta. Fora ele,
# tem de sobrar exatamente 1 script module: o entry.
ASSET_PATHS=$(printf '%s\n' "$SCRIPT_TAGS" \
  | grep -E "type=[\"']module[\"']" \
  | grep -oE 'assets/[^"]+\.js' \
  | grep -vE '^assets/modulepreload-polyfill-[^"]+\.js$' \
  | sort -u || true)

if [[ -z "$ASSET_PATHS" ]]; then
  echo "::error::entry module (script type=module assets/*.js) não encontrado em $HTML" >&2
  exit 1
fi
if [[ $(printf '%s\n' "$ASSET_PATHS" | wc -l) -ne 1 ]]; then
  echo "::error::esperado exatamente 1 entry module em $HTML, achei: $ASSET_PATHS" >&2
  exit 1
fi

printf '%s\n' "$ASSET_PATHS"
