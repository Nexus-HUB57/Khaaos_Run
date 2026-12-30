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

test('layout IDE estilo Firebase Studio: topo, preview central, chat EVA à direita', () => {
  assert.match(html, /id="publishBtn">Publicar</);
  assert.match(html, /grid-template-columns:52px minmax\(0,1fr\) 380px/);
  assert.match(html, /aside class="chat"/);
  assert.match(html, /id="chatLog"/);
  assert.match(html, /id="chatIn"/);
  assert.match(html, /Descreva a arquitetura que quer criar/);
});

test('preview com barra de rota, refresh e dispositivos', () => {
  assert.match(html, /id="pvRoute" value="\/forge3d"/);
  assert.match(html, /id="pvRefresh"/);
  for (const d of ['retrato', 'paisagem', 'desktop']) {
    assert.match(html, new RegExp(`data-device="${d}"`));
  }
  assert.match(html, /id="previewCanvas"/);
});

test('editor de código e terminal inferior em abas', () => {
  assert.match(html, /id="codeEditor"/);
  assert.match(html, /data-tab="code"/);
  assert.match(html, /data-tab="terminal"/);
  assert.match(html, /data-tab="output"/);
  assert.match(html, /JSON\.parse\(\$\("codeEditor"\)\.value\)/);
});

test('EVA JARVIS gera arquitetura genuína determinística com recibo', () => {
  assert.match(html, /function evaArchitecture\(prompt\)/);
  assert.match(html, /forge3d-blueprint\/1/);
  assert.match(html, /gates:\["receita → GLB determinístico"/);
  assert.match(html, /receipt\.output_sha256/);
  assert.match(html, /modelo LLM e forja no servidor/);
  assert.match(html, /single-writer/);
});

test('navegabilidade completa estilo studio', () => {
  for (const view of ['ide', 'dev', 'connectors', 'forgenet', 'adan', 'panels']) {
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

test('terminal é allowlist, nunca shell; publicar é gated', () => {
  assert.match(html, /comando fora da allowlist/);
  assert.doesNotMatch(html, /\beval\s*\(/);
  assert.doesNotMatch(html, /child_process|execSync|spawn\(/);
  assert.match(html, /Publicar — gated/);
  assert.match(html, /merge de Lucas/);
});

test('Adan N fallback determinístico com recibo e EVA intacta', () => {
  assert.match(html, /fallback-deterministico/);
  assert.match(html, /officialNvidiaIntegration:false/);
  assert.match(html, /não é alocação oficial; EVA single-writer/);
  assert.match(html, /crypto\.subtle\.digest\("SHA-256"/);
});

test('responsivo G100 retrato e paisagem', () => {
  assert.match(html, /@media\(max-width:900px\)/);
  assert.match(html, /orientation:landscape/);
  assert.match(html, /nav\.mobilebar/);
  for (const t of ['preview', 'eva', 'codigo', 'terminal', 'mais']) {
    assert.match(html, new RegExp(`data-mtab="${t}"`));
  }
  assert.match(html, /touch-action:none/);
});
