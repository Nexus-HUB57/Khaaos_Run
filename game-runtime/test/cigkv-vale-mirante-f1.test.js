// Khaaos Run — Vale + Mirante do CIGKV, F1: relevo jogável provado.
// Regras de Lucas (2026-12-18): vale no meio, mirante de franco-atirador,
// subidas só Sul/Leste, Norte/Oeste penhascos honestos, placa-bandeira
// KR no alto, CIGKV cartão de visita. Altura única valeHeightAt:
// terreno, suporte da sim (jogador/bots/predição/sala) e ancoragem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import {
  getWorldLayout, stepActorMovement, groundHeightAt, supportAt, findClimb,
} from '../src/game3d/sim3d.js';
import { terrainHeightAt } from '../src/game3d/terrain3d.js';
import {
  VALE_MIRANTE_PLAN as P, VALE_F1_PLAN as F, valeHeightAt, valeSurfaceHeightAt, valeParapetSegments,
} from '../src/game3d/valeMirantePlan.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
  bezierCurveTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

const layout = getWorldLayout('555', 'CIGKV');
const world = {
  colliders: layout.colliders, floors: layout.floors,
  size: layout.size, scenarioId: 'CIGKV',
};
const actorAt = (x, z) => ({
  x, z, y: groundHeightAt(world, x, z), vy: 0, yaw: 0,
  speed: 5.2, stamina: 100, onGround: true, alive: true,
});
const walk = (a, dx, dy, seconds) => {
  for (let t = 0; t < seconds * 30; t++) {
    stepActorMovement(a, { dx, dy, sprint: true }, 1 / 30, world);
  }
  return a;
};

test('F1 vale: altura única — terreno, suporte e sim leem a superfície do patch', () => {
  for (const [x, z] of [[0, 335], [0, 0], [60, 40], [0, -88], [0, -96], [140, -88]]) {
    assert.equal(terrainHeightAt(x, z, 'CIGKV'), +valeSurfaceHeightAt(x, z).toFixed(3),
      `terreno (${x},${z}) = valeSurfaceHeightAt`);
    assert.equal(groundHeightAt(world, x, z), valeSurfaceHeightAt(x, z),
      `sim (${x},${z}) = valeSurfaceHeightAt`);
  }
  assert.equal(groundHeightAt(world, 0, 335), 0, 'spawn intacto');
  assert.equal(supportAt(world, 0, 0, 0), 0, 'Hub/base y=0 intacto');
  assert.ok(supportAt(world, 60, 40, -7) < -6.9, 'fundo do vale sustenta a −7 m');
  assert.equal(supportAt(world, P.mirante.x, P.mirante.z, P.mirante.y), P.mirante.y,
    'mirante sustenta a +7 m');
  // Demais mundos: plano histórico intacto.
  assert.equal(terrainHeightAt(0, 0, 'Barburhen'), 0);
  assert.equal(groundHeightAt({ scenarioId: 'Barburhen' }, 60, 40), 0);
});

test('F1 vale: rotas Sul e Leste sobem ao mirante andando (sim real)', () => {
  // Sul: faixa leste do corredor (x=6) contorna o monolito do Hub e
  // sobe a rampa militar até o platô do mirante.
  const south = walk(actorAt(6, 150), 0, -1, 45);
  assert.ok(south.z < -80, `Sul chegou ao mirante (z=${south.z.toFixed(1)})`);
  assert.ok(south.y > 6.5, `Sul no platô (y=${south.y.toFixed(2)})`);
  // Leste: trilha estreita do platô leste ao ombro do mirante.
  const east = walk(actorAt(140, -88), -1, 0, 30);
  assert.ok(east.x < 16, `Leste chegou ao mirante (x=${east.x.toFixed(1)})`);
  assert.ok(east.y > 6.5, `Leste no platô (y=${east.y.toFixed(2)})`);
});

test('F1 vale: Norte e Oeste são penhascos — andar não sobe, sem parede invisível', () => {
  const north = walk(actorAt(0, -160), 0, 1, 30);
  assert.ok(north.y < 2.5, `Norte bloqueado na base do penhasco (y=${north.y.toFixed(2)}, z=${north.z.toFixed(1)})`);
  assert.ok(north.z < P.mirante.z - P.mirante.radius, 'Norte não entrou no platô');
  const west = walk(actorAt(-60, -80), 1, 0, 30);
  assert.ok(west.y < 2.5, `Oeste bloqueado na base do penhasco (y=${west.y.toFixed(2)}, x=${west.x.toFixed(1)})`);
  assert.ok(west.x < P.mirante.x - P.mirante.radius + 1, 'Oeste não entrou no platô');
});

test('F1 vale: parapeito/placa sólidos no SSOT, vault de dentro sem terceira rota', () => {
  const parapet = layout.solidColliders.filter((c) => c.kind === 'hero:valeParapet');
  assert.ok(parapet.length >= valeParapetSegments().length, 'colliders derivados de cada segmento do plano (grade AABB)');
  assert.ok(parapet.every((c) => c.yMin === P.mirante.y
    && Math.abs(c.yMax - (P.mirante.y + F.parapet.height)) < 1e-9),
  'parapeito do platô à crista de 1,05 m');
  const pole = layout.solidColliders.filter((c) => c.kind === 'hero:valeFlagPole');
  const board = layout.solidColliders.filter((c) => c.kind === 'hero:valeFlag');
  assert.equal(pole.length, 1); assert.equal(board.length, 1);
  assert.equal(pole[0].yMax, P.flag.topY, 'mastro até o topo canônico +15 m');
  // De dentro, salto encostado no parapeito vira vault (cobertura
  // contestável); da base do penhasco, nenhum plano de escalada alcança
  // o platô (altura ≫ MANTLE_MAX) — sem terceira rota.
  const inside = { ...actorAt(0, -100), y: P.mirante.y };
  const plan = findClimb(world, inside, 0, -1);
  assert.ok(plan && plan.kind === 'vault', `vault sobre o parapeito (${plan?.kind})`);
  const cliffBase = { ...actorAt(0, -107), y: 0 };
  assert.equal(findClimb(world, cliffBase, 0, 1), null, 'penhasco norte não escala');
});

test('F1 vale: cena Low dentro do teto com financiamento declarado', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  scene.updateMatrixWorld(true);
  const hidden = collect3dMetrics(scene, { includeHidden: true });
  const glbTris = F.financing.glbTris;
  assert.ok(hidden.triangles + glbTris <= F.financing.ceiling,
    `Low ocultos ${hidden.triangles} + GLBs ${glbTris} = ${hidden.triangles + glbTris} ≤ 182k`);
  const vale = scene.getObjectByName('vale-mirante');
  assert.ok(vale, 'estrutura do mirante na cena');
  const valeMetrics = collect3dMetrics(vale);
  assert.ok(valeMetrics.drawCalls <= 2, `estrutura fundida (${valeMetrics.drawCalls} draws)`);
  assert.ok(valeMetrics.triangles <= F.financing.structureMaxTris,
    `estrutura ${valeMetrics.triangles} tris ≤ ${F.financing.structureMaxTris}`);
  const patch = scene.getObjectByName('vale-terrain-patch');
  assert.ok(patch, 'patch de terreno do vale na cena');
  assert.equal(collect3dMetrics(patch).triangles, F.financing.patchLowTris,
    'patch Low = tris declarados no financiamento');
  const terrain = scene.getObjectByName('terrain');
  assert.ok(collect3dMetrics(terrain).triangles <=
    F.financing.horizonLowTo * F.financing.horizonLowTo * 2,
    'horizonte Low financiado (58→22 segmentos, faces sob o patch fora)');
  assert.ok(scene.getObjectByName('vale-flag-board'), 'placa-bandeira KR no alto');
  assert.ok(scene.getObjectByName('vale-parapet'), 'parapeito no arco Norte/Oeste');
});
