// Khaaos Run — guarda do boot de PRODUÇÃO (chunks do Vite).
//
// Incidente 2026-12-11 (gcodegames.top): o jogo abria no menu, mas a
// partida nunca iniciava e o seletor de operativo ficava em
// "CARREGANDO…" vazio. Causa: worldMusic.js era o ÚNICO módulo de
// src/game3d fora de vite.game-chunks.json, caindo no chunk
// "game-other". O ciclo game-pack-00 (main3d → audio3d → MusicEngine)
// × game-other (worldMusic → audiomix, no pack-00) fazia o bootstrap
// executar antes da inicialização da classe MusicEngine:
//   ReferenceError: Cannot access 'oo' before initialization (TDZ)
// O dev server não reproduz (módulos ESM nativos, sem manualChunks),
// por isso a suíte verde não pegou. Esta guarda torna o mapa TOTAL:
// todo .js de src/game3d precisa de chunk explícito — módulo novo sem
// entrada falha aqui, antes de quebrar o boot publicado.
//
// Incidente 2026-12-14 (BUILD 3bb7496, PR #530 vault+mantle): MESMO
// sintoma — modal de inserção nunca fechava, operativo em "CARREGANDO…"
// vazio. Causa: entities3d.js (game-pack-01) passou a importar gait.js
// (game-pack-00) p/ a pose de escalada, criando a ÚNICA aresta
// pack-01 → pack-00 e o ciclo pack-00 ⇄ pack-01 ("Circular chunk" no
// build) — bootstrap em TDZ antes de popular o seletor/fechar o modal.
// Correção: gait.js mora no game-pack-01 (importadores do pack-00 já
// apontavam 00 → 01). Guarda nova abaixo: o grafo de packs derivado
// dos imports reais de src/game3d precisa ser ACÍCLICO — import novo
// que feche ciclo entre chunks falha aqui, não no celular do jogador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createThreeChunkPlan, THREE_SOURCE_CHUNK_LIMIT } from '../vite-three-chunks.js';

const here = dirname(fileURLToPath(import.meta.url));
const chunks = JSON.parse(readFileSync(resolve(here, '../vite.game-chunks.json'), 'utf8'));
const modules = readdirSync(resolve(here, '../src/game3d')).filter((f) => f.endsWith('.js'));

test('boot prod: todo módulo de src/game3d tem chunk explícito (sem fallthrough game-other)', () => {
  const missing = modules.filter((f) => !chunks[f]);
  assert.deepEqual(missing, [], `módulos sem chunk em vite.game-chunks.json: ${missing.join(', ')}`);
});

test('boot prod: worldMusic.js vive no mesmo pack do audio3d/main3d (ciclo TDZ 2026-12-11)', () => {
  assert.equal(chunks['worldMusic.js'], chunks['audio3d.js']);
  assert.equal(chunks['worldMusic.js'], chunks['main3d.js']);
});

test('boot prod: runtime e landmarks do mundo são chunks separados e o main os solicita sob demanda', () => {
  assert.equal(chunks['world3d.js'], 'game-world-runtime');
  assert.equal(chunks['worldmarks3d.js'], 'game-world-landmarks');
  for (const file of ['districts3d.js', 'fauna3d.js', 'interiors3d.js', 'vegetation3d.js', 'floraTextures3d.js']) {
    assert.equal(chunks[file], 'game-world-runtime', `${file} deve ficar fora do pack eager`);
  }
  const main = readFileSync(resolve(here, '../src/game3d/main3d.js'), 'utf8');
  assert.doesNotMatch(main, /from\s+['"]\.\/world3d\.js['"]/, 'main3d não deve importar o runtime de mundo estaticamente');
  assert.match(main, /import\(['"]\.\/world3d\.js['"]\)/, 'runtime de mundo deve ser solicitado por import dinâmico');
  assert.match(main, /await loadWorldRuntime\(scenarioId\)/, 'bootstrap deve aguardar o cenário selecionado');
});

test('boot prod: grafo de packs é acíclico (ciclo TDZ 2026-12-14, entities3d → gait)', () => {
  // Arestas pack → pack derivadas dos imports estáticos. O import dinâmico
  // do world runtime é contado explicitamente por ser um chunk crítico lazy;
  // outros imports dinâmicos não participam da avaliação síncrona/TDZ.
  const edges = new Map(); // pack -> Set(pack)
  const examples = new Map(); // "a>b" -> "modA -> modB"
  for (const file of modules) {
    const from = chunks[file];
    if (!from) continue;
    const src = readFileSync(resolve(here, '../src/game3d', file), 'utf8');
    const imports = [
      ...src.matchAll(/from\s+['"]\.\/([\w.-]+\.js)['"]/g),
      ...src.matchAll(/import\(\s*['"]\.\/(world3d\.js)['"]\s*\)/g),
    ];
    for (const match of imports) {
      const to = chunks[match[1]];
      if (!to || to === from) continue;
      if (!edges.has(from)) edges.set(from, new Set());
      edges.get(from).add(to);
      examples.set(`${from}>${to}`, `${file} -> ${match[1]}`);
    }
  }
  // DFS com pilha: qualquer aresta de volta a um pack na pilha é ciclo.
  const state = new Map(); // pack -> 'visiting' | 'done'
  const stack = [];
  const visit = (pack) => {
    state.set(pack, 'visiting');
    stack.push(pack);
    for (const next of edges.get(pack) ?? []) {
      if (state.get(next) === 'visiting') {
        const cycle = [...stack.slice(stack.indexOf(next)), next];
        const detail = cycle.slice(0, -1)
          .map((p, i) => examples.get(`${p}>${cycle[i + 1]}`))
          .join(' · ');
        assert.fail(`ciclo entre chunks: ${cycle.join(' -> ')} (${detail}) — mova o módulo importado p/ o pack de quem importa ou p/ um pack abaixo na cadeia`);
      }
      if (!state.has(next)) visit(next);
    }
    stack.pop();
    state.set(pack, 'done');
  };
  for (const pack of edges.keys()) if (!state.has(pack)) visit(pack);
});

test('boot prod: Three dividido por ordem topológica, abaixo do teto de fonte e sem ciclos entre chunks', () => {
  const plan = createThreeChunkPlan(resolve(here, '../node_modules/three/src'));
  assert.ok(plan.sourceBytesByChunk.size > 1, 'three/src deve ser dividido em vários chunks');
  for (const [chunk, bytes] of plan.sourceBytesByChunk) {
    assert.ok(bytes <= THREE_SOURCE_CHUNK_LIMIT, `${chunk}: ${bytes} bytes excedem o teto de fonte`);
  }

  const state = new Map();
  const visit = (chunk, chain = []) => {
    assert.notEqual(state.get(chunk), 'visiting', `ciclo entre chunks Three: ${[...chain, chunk].join(' -> ')}`);
    if (state.get(chunk) === 'done') return;
    state.set(chunk, 'visiting');
    for (const dependency of plan.dependenciesByChunk.get(chunk) ?? []) visit(dependency, [...chain, chunk]);
    state.set(chunk, 'done');
  };
  for (const chunk of plan.sourceBytesByChunk.keys()) visit(chunk);

  const viteConfig = readFileSync(resolve(here, '../vite.config.js'), 'utf8');
  assert.match(viteConfig, /createThreeChunkPlan/);
  assert.doesNotMatch(viteConfig, /three-runtime-cycle/);
});
