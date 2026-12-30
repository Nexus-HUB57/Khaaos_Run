import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../forge3d/index.html', import.meta.url), 'utf8');
const vite = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');

test('rota /forge3d entra no build multi-página', () => {
  assert.match(vite, /forge3d:\s*resolve\(__dirname,\s*'forge3d\/index\.html'\)/);
});

test('página sem CDN e sem segredo', () => {
  assert.doesNotMatch(html, /https:\/\/(cdn|unpkg|jsdelivr)/);
  assert.doesNotMatch(html, /(api[_-]?key|token|password)\s*[:=]\s*['"][^'"]+['"]/i);
});

test('navegabilidade completa estilo studio', () => {
  for (const view of ['dev', 'preview', 'terminal', 'connectors', 'forgenet', 'adan', 'panels']) {
    assert.match(html, new RegExp(`data-view="${view}"`));
    assert.match(html, new RegExp(`id="view-${view}"`));
  }
});

test('conectores reais e gated nomeados, sem simulação', () => {
  assert.match(html, /api\.github\.com\/repos\/Nexus-HUB57/);
  assert.match(html, /raw\.githubusercontent\.com\/Nexus-HUB57\/KR_In-Gamers-3D/);
  assert.match(html, /\/healthz/);
  assert.match(html, /0 nós externos/);
  assert.match(html, /gated/);
  assert.match(html, /STALE/);
});

test('terminal é allowlist, nunca shell', () => {
  assert.match(html, /comando fora da allowlist/);
  assert.doesNotMatch(html, /\beval\s*\(/);
  assert.doesNotMatch(html, /child_process|execSync|spawn\(/);
});

test('Adan N fallback determinístico com recibo e EVA intacta', () => {
  assert.match(html, /fallback-deterministico/);
  assert.match(html, /officialNvidiaIntegration:false/);
  assert.match(html, /não é alocação oficial; EVA single-writer/);
  assert.match(html, /crypto\.subtle\.digest\("SHA-256"/);
});

test('responsivo celular', () => {
  assert.match(html, /@media\(max-width:760px\)/);
  assert.match(html, /touch-action:none/);
});
