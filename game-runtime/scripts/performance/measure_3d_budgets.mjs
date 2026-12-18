import * as THREE from 'three';
import { buildScene } from '../../src/game3d/world3d.js';
import { createOperative } from '../../src/game3d/entities3d.js';
import { buildOperativeProxy, buildOperativeSilhouette, createCharacterLOD, lodThresholds } from '../../src/game3d/lod3d.js';
import { collect3dMetrics } from '../../src/game3d/metrics3d.js';
import { PERF_BUDGET_SEED, perfBudgetViolations } from '../../src/game3d/perfBudget3d.js';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; }, createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };

const worlds = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];
const tiers = ['low', 'medium', 'high'];
const out = { disclaimer: 'engine-less composition estimate; not native GPU validation', seed: PERF_BUDGET_SEED, runners: {}, worlds: {} };

for (const tier of tiers) {
  const group = new THREE.Group();
  const th = lodThresholds(tier);
  const distances = [th.full * .5, (th.full + th.sil) * .5, (th.sil + th.cull) * .5, th.cull + 10];
  for (let i = 0; i < 24; i++) {
    const runner = createOperative({ variant: `BENCH_${tier}_${i}`, skin: '#b97a4b', vest: '#3a3f47' });
    const proxy = buildOperativeProxy({ skin: '#b97a4b', vest: '#3a3f47', variant: `BENCH_${tier}_${i}` });
    const silhouette = buildOperativeSilhouette({ vest: '#3a3f47' });
    const lod = createCharacterLOD(runner, proxy, silhouette, { tier });
    const distance = distances[Math.floor(i / 6)];
    lod.update(distance);
    lod.group.position.set((i % 6) * 2.5, 0, distance);
    group.add(lod.group);
  }
  group.updateMatrixWorld(true);
  out.runners[tier] = collect3dMetrics(group);
}

for (const world of worlds) {
  out.worlds[world] = {};
  for (const tier of tiers) {
    const { scene } = buildScene(PERF_BUDGET_SEED, world, null, tier);
    scene.updateMatrixWorld(true);
    out.worlds[world][tier] = collect3dMetrics(scene);
    out.worlds[world][tier].budgetViolations = perfBudgetViolations(world, tier, out.worlds[world][tier]);
  }
}

console.log(JSON.stringify(out, null, 2));
