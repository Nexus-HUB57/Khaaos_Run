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
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
