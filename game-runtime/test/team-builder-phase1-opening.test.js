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

test('Fase 1: storyboard leve mantém pôster imediato, skip, marca oficial e freeze canônico', () => {
  const html = read('../index.html');
  const opening = html.match(/<section data-step="opening"[\s\S]*?<\/section>/)?.[0];
  const freeze = html.match(/<section data-step="freeze"[\s\S]*?<\/section>/)?.[0];
  assert.ok(opening, 'seção de abertura existe');
  assert.ok(freeze, 'seção freeze existe');
  assert.equal(OPENING_MS, 7000);
  assert.match(opening, /class="opening-visual" aria-hidden="true"/);
  assert.match(opening, /opening-scene--pulse/);
  assert.match(opening, /opening-scene--qg/);
  assert.match(opening, /opening-scene--training/);
  assert.match(opening, /src="assets\/brand\/kr-emblem-official\.jpg"[^>]*loading="eager"[^>]*fetchpriority="high"/);
  assert.match(opening, /id="openingSkip"[^>]*>PULAR ABERTURA</);
  assert.doesNotMatch(opening, /<(?:video|audio)\b|\bautoplay\b/i, 'sem mídia ou som automático nesta prova');
  assert.match(freeze, /FAÇA SEU CADASTRO — OU GAME OVER/);
  assert.match(freeze, /assets\/brand\/kr-emblem-official\.jpg/);

  const css = read('../src/game3d/styles3d.css');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.opening-scene \{ animation: none !important;/);
  assert.match(css, /data-opening-motion="static"[\s\S]*?\.opening-scene--pulse \{ opacity: 1;/);
  assert.match(css, /@keyframes kr-opening-pulse/);
  assert.match(css, /@keyframes kr-opening-qg/);
  assert.match(css, /@keyframes kr-opening-training/);

  const runtime = read('../src/game3d/platformEntry3d.js');
  assert.match(runtime, /root\.dataset\.openingMotion = openingPrefersPoster\(doc\.defaultView \|\| globalThis\)/);
  assert.match(runtime, /\$\('#openingSkip'\)\.addEventListener\('click', afterOpening\)/);
});
