import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OPENING_MS, openingPrefersPoster } from '../src/game3d/platformEntry3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (path) => readFileSync(resolve(here, path), 'utf8');

test('Fase 1: movimento reduzido e economia de dados mantêm o quadro estático', () => {
  assert.equal(openingPrefersPoster({ matchMedia: () => ({ matches: true }) }), true);
  assert.equal(openingPrefersPoster({ navigator: { connection: { saveData: true } } }), true);
  assert.equal(openingPrefersPoster({ navigator: { connection: { effectiveType: '2g' } } }), true);
  assert.equal(openingPrefersPoster({ navigator: { connection: { effectiveType: 'slow-2g' } } }), true);
  assert.equal(openingPrefersPoster({ matchMedia: () => ({ matches: false }), navigator: { connection: { effectiveType: '4g' } } }), false);
});

test('Fase 1: live action aprovado em tela cheia mantém pôster, skip, marca oficial e freeze canônico', () => {
  const html = read('../index.html');
  const opening = html.match(/<section data-step="opening"[\s\S]*?<\/section>/)?.[0];
  const freeze = html.match(/<section data-step="freeze"[\s\S]*?<\/section>/)?.[0];
  assert.ok(opening, 'seção de abertura existe');
  assert.ok(freeze, 'seção freeze existe');
  assert.equal(OPENING_MS, 7000);
  assert.match(opening, /id="openingVideo"[^>]*muted[^>]*playsinline[^>]*poster="assets\/video\/arukheea-entry-poster\.jpg"/);
  assert.match(opening, /arukheea-entry-live-action-portrait\.mp4" media="\(orientation: portrait\)"/);
  assert.match(opening, /arukheea-entry-live-action\.mp4"/);
  assert.doesNotMatch(opening, /opening-scene--/, 'storyboard CSS reprovado por Lucas não volta');
  assert.match(opening, /src="assets\/brand\/kr-emblem-official\.jpg"[^>]*loading="eager"[^>]*fetchpriority="high"/);
  assert.match(opening, /id="openingSkip"[^>]*>PULAR ABERTURA</);
  assert.doesNotMatch(opening, /<audio\b|\bautoplay\b/i, 'sem som automático; vídeo mudo é ligado pelo runtime');
  assert.match(freeze, /FAÇA SEU CADASTRO — OU GAME OVER/);
  assert.match(freeze, /assets\/brand\/kr-emblem-official\.jpg/);

  const css = read('../src/game3d/styles3d.css');
  assert.match(css, /\.opening-video \{[^}]*object-fit: cover;/);
  assert.match(css, /\.platform-entry\[data-opening-motion="static"\] \.opening-video \{ display: none; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\n  \.opening-video \{ display: none; \}\n\}/);
  assert.match(css, /\.opening-skip \{[^}]*flex: none;/, 'PULAR não estica na coluna (ghost-btn é flex:1)');
  assert.doesNotMatch(css, /kr-opening-(pulse|qg|training)/, 'cenas CSS reprovadas removidas');

  const runtime = read('../src/game3d/platformEntry3d.js');
  assert.match(runtime, /root\.dataset\.openingMotion = openingPrefersPoster\(doc\.defaultView \|\| globalThis\)/);
  assert.match(runtime, /\$\('#openingSkip'\)\.addEventListener\('click', afterOpening\)/);
});
