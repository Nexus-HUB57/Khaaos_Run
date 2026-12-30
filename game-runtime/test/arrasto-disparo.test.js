import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createDragFireGuard,
  DRAG_FIRE_WINDOW_MS,
  DRAG_FIRE_THRESHOLD_PX,
} from '../src/game3d/dragFireGuard.js';

// Frente arrasto-disparo (gate visual 2026-12-13): segurar o botão
// esquerdo para arrastar a câmera gastava munição (15→8 em Barburhen).
// Decisão: tiro imediato no mousedown (latência zero); arrasto acima do
// limiar dentro da janela inicial corta e suprime até soltar.

test('clique parado atira imediatamente (latência zero)', () => {
  const g = createDragFireGuard();
  assert.equal(g.pointerDown(1000), true);
  assert.equal(g.pointerMove(2, 1, 1010), false); // micro-movimento não corta
  assert.equal(g.suppressed, false);
  assert.equal(g.pointerUp(), false);
});

test('arrasto de olhar dentro da janela corta e suprime até soltar', () => {
  const g = createDragFireGuard();
  assert.equal(g.pointerDown(0), true);
  // varredura típica de arrasto: centenas de px em poucos eventos
  assert.equal(g.pointerMove(60, 0, 16), false);
  assert.equal(g.pointerMove(60, 0, 32), true); // passou do limiar: corta
  assert.equal(g.suppressed, true);
  // continuar arrastando (ou parar) não rearma o tiro com botão segurado
  assert.equal(g.pointerMove(200, 0, 48), false);
  assert.equal(g.pointerMove(0, 0, 500), false);
  assert.equal(g.suppressed, true);
  assert.equal(g.pointerUp(), false);
  // próximo clique começa limpo e atira
  assert.equal(g.pointerDown(1000), true);
  assert.equal(g.suppressed, false);
  assert.equal(g.pointerUp(), false);
});

test('segurar mirando sem arrastar continua atirando após a janela', () => {
  const g = createDragFireGuard();
  assert.equal(g.pointerDown(0), true);
  // movimento de tracking depois da janela é mira atirando, não arrasto
  assert.equal(g.pointerMove(300, 0, DRAG_FIRE_WINDOW_MS + 50), false);
  assert.equal(g.pointerMove(300, 0, DRAG_FIRE_WINDOW_MS + 500), false);
  assert.equal(g.suppressed, false);
  assert.equal(g.pointerUp(), false);
});

test('limiar é acumulado e estrito: no limiar não corta, acima corta', () => {
  const g = createDragFireGuard();
  g.pointerDown(0);
  assert.equal(g.pointerMove(DRAG_FIRE_THRESHOLD_PX, 0, 10), false);
  assert.equal(g.pointerMove(1, 0, 20), true);
  g.pointerUp();
});

test('reset (perda/relock do pointer) zera o gesto sem atirar', () => {
  const g = createDragFireGuard();
  g.pointerDown(0);
  g.pointerMove(200, 0, 10);
  assert.equal(g.suppressed, true);
  g.reset();
  assert.equal(g.suppressed, false);
  assert.equal(g.tracking, false);
  // movimento sem botão segurado nunca corta nem arma nada
  assert.equal(g.pointerMove(500, 0, 20), false);
});

test('fiação no main3d: guard no mousedown/mousemove/mouseup e relock sem tiro', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const main3d = readFileSync(resolve(here, '../src/game3d/main3d.js'), 'utf8');
  // clique que (re)trava nunca atira: mousedown exige pointer lock
  assert.match(main3d, /addEventListener\('mousedown', \(e\) => \{\s*\n\s*if \(!this\.pointerLocked\) return;/);
  assert.match(main3d, /this\.input\.fire = this\.dragFire\.pointerDown\(performance\.now\(\)\)/);
  assert.match(main3d, /this\.dragFire\.pointerMove\(e\.movementX, e\.movementY, performance\.now\(\)\)/);
  assert.match(main3d, /this\.input\.fire = this\.dragFire\.pointerUp\(\)/);
  // mudança de lock zera o gesto e não deixa fire preso
  assert.match(main3d, /this\.dragFire\.reset\(\)/);
  assert.match(main3d, /if \(!this\.pointerLocked\) this\.input\.fire = false;/);
  // touch intocado: fire touch continua vindo do hud (buildSimInput)
  assert.match(main3d, /fire: !trainStunned && !onboard && \(this\.input\.fire \|\| !!touch\.fire \|\| !!this\.meleeTapPending\)/);
});
