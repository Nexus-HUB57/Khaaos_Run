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

test('Abertura da plataforma: Marechal/Embaixadora/King, U$1M pisca três vezes e Chamada Encerrada', () => {
  const html = read('../index.html');
  const opening = html.match(/<section data-step="opening"[\s\S]*?<\/section>/)?.[0];
  const freeze = html.match(/<section data-step="freeze"[\s\S]*?<\/section>/)?.[0];
  assert.ok(opening, 'seção de abertura existe');
  assert.ok(freeze, 'seção freeze existe');
  assert.equal(OPENING_MS, 12000);
  assert.match(opening, /class="opening-keyframe" src="assets\/video\/abertura-plataforma-marechal\.webp"/);
  assert.doesNotMatch(opening, /arukheea/i, 'filme de Arukheea é entrada do mundo, não abertura da plataforma (Lucas 2026-12-28)');
  assert.match(opening, /O alistamento para os Zheers está aberto\./);
  assert.match(opening, /U\$1M de Recompensa/);
  assert.match(opening, /E agora\?!/);
  assert.match(opening, /PAGAMOS AO SOBREVIVENTE DA GUERRA DO KHAAOS/);
  assert.match(opening, /Chamada Encerrada/);
  assert.doesNotMatch(opening, /opening-scene--/, 'storyboard CSS reprovado por Lucas não volta');
  assert.match(opening, /src="assets\/brand\/kr-emblem-official\.jpg"[^>]*loading="eager"[^>]*fetchpriority="high"/);
  assert.match(opening, /id="openingSkip"[^>]*>PULAR ABERTURA</);
  assert.doesNotMatch(opening, /<audio\b|\bautoplay\b/i, 'sem som automático; vídeo mudo é ligado pelo runtime');
  assert.match(freeze, /FAÇA SEU CADASTRO — OU GAME OVER/);
  assert.match(freeze, /assets\/brand\/kr-emblem-official\.jpg/);

  const css = read('../src/game3d/styles3d.css');
  assert.match(css, /\.opening-keyframe \{[^}]*object-fit: cover;/);
  assert.match(css, /\.opening-beat--recompensa \{[^}]*animation: opening-flash \.9s steps\(1, end\) 3\.6s 3 both;/, 'U$1M pisca exatamente três vezes');
  assert.match(css, /\.platform-entry\[data-opening-motion="static"\] \.opening-beat,/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.opening-beat, \.opening-blackout \{ display: none; \}/);
  assert.match(css, /\.opening-skip \{[^}]*flex: none;/, 'PULAR não estica na coluna (ghost-btn é flex:1)');
  assert.doesNotMatch(css, /kr-opening-(pulse|qg|training)/, 'cenas CSS reprovadas removidas');

  const runtime = read('../src/game3d/platformEntry3d.js');
  assert.match(runtime, /root\.dataset\.openingMotion = openingPrefersPoster\(doc\.defaultView \|\| globalThis\)/);
  assert.match(runtime, /\$\('#openingSkip'\)\.addEventListener\('click', afterOpening\)/);
});
