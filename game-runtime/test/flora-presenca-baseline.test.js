// Khaaos Run — ciclo presença flora, Fase 0 sonda/baseline + Fase 1
// variantes de overdraw atrás de flag (plano Docs/Flora_Presenca_Ciclo.md,
// Lucas 2027-01-01, BUILD 36eb340: "sem presença da respectiva flora").
//
// Contrato pinado: presença é CONTAGEM (cone de visada + raio de cull,
// por camada/tier), baseline Low por mundo não muda sem ciclo próprio,
// variante só entra atrás de flag explícita e o default é o baseline
// (DoubleSide/alphaTest .42/sparseKeep .4/midDist 58). Overdraw aqui é
// proxy analítico rotulado — frametime/FPS só na rota fixa no G100.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  FLORA_OVERDRAW_VARIANTS, floraOverdrawVariant, floraPresenceRoute,
  floraPresenceAt, floraOverdrawProxy, buildGrassFieldLOD,
} from '../src/game3d/vegetation3d.js';
import { natureCounts, NATURE_LOW } from '../src/game3d/naturePlan.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { buildScene } from '../src/game3d/world3d.js';

const ctx2d = {
  fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, imageSmoothingEnabled: true,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, closePath() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, fill() {},
  save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, drawImage() {},
  setTransform() {}, quadraticCurveTo() {}, bezierCurveTo() {}, rect() {}, clip() {},
  fillText() {}, strokeText() {}, arcTo() {}, roundRect() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  createPattern() { return {}; },
  getImageData() { return { data: new Uint8ClampedArray(4).fill(128) }; },
  putImageData() {}, createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4).fill(128) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

test('Fase 0 · baseline Low pinado por mundo (presença diluída é o fato medido)', () => {
  const expected = {
    CIGKV: { trees: 35, bushes: 20, dense: 0, understory: 0 },
    Barburhen: { trees: 49, bushes: 44, dense: 27, understory: 0 },
    Priadus: { trees: 246, bushes: 20, dense: 94, understory: 75 },
    Ckesalth: { trees: 28, bushes: 20, dense: 0, understory: 0 },
    Arukheea: { trees: 88, bushes: 20, dense: 0, understory: 0 },
  };
  for (const [world, counts] of Object.entries(expected)) {
    const low = natureCounts(resolveScenario(world), NATURE_LOW);
    for (const [key, value] of Object.entries(counts)) {
      assert.equal(low[key], value, `${world}/${key} baseline Low`);
    }
  }
});

test('Fase 0 · sonda conta presença por camada/tier no cone e no raio de cull', () => {
  const layers = {
    trees: [{ x: 0, z: -10 }, { x: 0, z: -40 }, { x: 0, z: -80 }, { x: 0, z: -200 }, { x: 60, z: -10 }],
    grass: [{ x: 2, z: -5 }, { x: -2, z: -50 }],
  };
  const at = floraPresenceAt(layers, { x: 0, z: 0, dirX: 0, dirZ: -1, fovDeg: 70 });
  assert.deepEqual(at.trees, { near: 1, sparse: 1, impostor: 1, total: 3 },
    'fora do cone e além de 110 m não conta como presença');
  assert.deepEqual(at.grass, { near: 1, sparse: 1, impostor: 0, total: 2 });
  const route = floraPresenceRoute({ x: 0, z: 335 });
  assert.equal(route[0].along, 0);
  assert.ok(route.at(-1).along >= 200 && route[0].dirZ < 0, 'rota desembarque->centro');
});

test('Fase 1 · variantes a-e definidas, proxy ordena sem prometer frametime', () => {
  assert.deepEqual(Object.keys(FLORA_OVERDRAW_VARIANTS),
    ['frontside', 'coverage', 'sparse', 'impostor', 'tuft']);
  assert.equal(floraOverdrawVariant('inexistente'), null, 'flag inválida = baseline');
  const tiers = { near: 100, sparse: 200, impostor: 300 };
  const base = floraOverdrawProxy(tiers, null);
  assert.ok(floraOverdrawProxy(tiers, 'frontside') < base * .55, 'FrontSide corta o proxy ~metade');
  assert.ok(floraOverdrawProxy(tiers, 'sparse') < base, 'count dinâmico reduz submetidas');
  assert.ok(floraOverdrawProxy(tiers, 'tuft') < base, 'tufo maior com menos instâncias não estoura o proxy');
});

test('Fase 1 · flag aplica no campo de grama; sem flag, baseline intacto', () => {
  const spots = Array.from({ length: 40 }, (_, i) => ({ x: i, z: -i, s: 1 }));
  const base = buildGrassFieldLOD({ spots, seed: 7 });
  assert.equal(base.mats[0].side, THREE.DoubleSide);
  assert.equal(base.mats[0].alphaTest, .42);
  assert.equal(base.sparseKeep, .4);
  assert.equal(base.midDist, 58);
  const v = floraOverdrawVariant('frontside');
  const flagged = buildGrassFieldLOD({
    spots, seed: 7, side: v.side, alphaTest: v.alphaTest,
    alphaToCoverage: v.alphaToCoverage, sparseKeep: v.sparseKeep, midDist: v.midDist,
  });
  assert.equal(flagged.mats[0].side, THREE.FrontSide, 'variante a atrás de flag');
  const cov = floraOverdrawVariant('coverage');
  const flaggedCov = buildGrassFieldLOD({ spots, seed: 7, alphaTest: cov.alphaTest, alphaToCoverage: true });
  assert.equal(flaggedCov.mats[0].alphaToCoverage, true);
  assert.equal(flaggedCov.mats[0].alphaTest, .18);
});

test('Fase 0 · cena real expõe sonda no userData (1º quadro + rota), sem flag = baseline', () => {
  for (const world of ['CIGKV', 'Priadus']) {
    const { scene } = buildScene(555, world, null, 'low');
    const probe = scene.userData.floraPresence;
    assert.ok(probe, `${world}: sonda presente`);
    assert.equal(probe.variant, 'baseline');
    for (const layer of ['trees', 'bushes', 'dense', 'understory', 'grass']) {
      assert.ok(probe.firstFrame.landscape[layer], `${world}/${layer} no 1º quadro`);
      assert.ok(probe.firstFrame.portrait[layer].total <= probe.firstFrame.landscape[layer].total,
        `${world}/${layer}: retrato não vê mais que paisagem`);
    }
    assert.ok(probe.route.landscape.length >= 9, `${world}: rota fixa amostrada`);
    assert.ok(Number.isFinite(probe.overdrawProxy), `${world}: proxy finito`);
  }
  const { scene } = buildScene(555, 'Priadus', null, 'low', { floraVariant: 'frontside' });
  assert.equal(scene.userData.floraPresence.variant, 'frontside');
  assert.ok(scene.userData.floraPresence.overdrawProxy
    < scene.userData.floraPresence.overdrawProxyBaseline,
  'proxy da variante abaixo do baseline na mesma cena');
});
