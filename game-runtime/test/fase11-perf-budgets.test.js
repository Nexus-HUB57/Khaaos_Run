// Khaaos Run — Fase 11: gate de orçamentos de performance por mundo/preset.
//
// Mede a cena real montada (seed 555, a mesma dos testes de realismo) com o
// coletor engine-less do #537 e reprova se draws/triângulos/texturas ou o
// mundo físico estourarem o orçamento de perfBudget3d.js. Não é promessa de
// FPS: GPU só se mede no aparelho/runner. Estouro se corrige na causa
// (instancing/LOD/cull), nunca removendo marco, colisor ou fauna.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import {
  PERF_BUDGETS, PERF_BUDGET_SEED, PERF_BUDGET_WORLDS, PERF_BUDGET_TIERS,
  perfBudgetViolations, colliderBudgetViolations,
} from '../src/game3d/perfBudget3d.js';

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

test('Fase 11 · avaliador de orçamento reprova estouro e aceita o limite exato', () => {
  // Limite exato derivado do orçamento vigente (catraca aperta sem pin velho).
  const budget = PERF_BUDGETS.CIGKV.low;
  const ok = { drawCalls: budget.drawCalls, triangles: budget.triangles, estimatedTextureBytes: budget.textureBytes };
  assert.deepEqual(perfBudgetViolations('CIGKV', 'low', ok), []);
  const over = { drawCalls: budget.drawCalls + 1, triangles: budget.triangles + 1, estimatedTextureBytes: budget.textureBytes + 1 };
  assert.equal(perfBudgetViolations('CIGKV', 'low', over).length, 3);
  assert.equal(perfBudgetViolations('CIGKV', 'low', {}).length, 3, 'não medido reprova');
  assert.equal(perfBudgetViolations('Narnia', 'low', ok).length, 1);
  assert.deepEqual(colliderBudgetViolations('CIGKV', 2560), []);
  assert.equal(colliderBudgetViolations('CIGKV', 2561).length, 1);
});

for (const world of PERF_BUDGET_WORLDS) {
  test(`Fase 11 · ${world} dentro do orçamento nos 3 presets (seed ${PERF_BUDGET_SEED})`, () => {
    const measured = {};
    for (const tier of PERF_BUDGET_TIERS) {
      const { scene } = buildScene(PERF_BUDGET_SEED, world, null, tier);
      scene.updateMatrixWorld(true);
      const metrics = collect3dMetrics(scene);
      measured[tier] = metrics;
      assert.deepEqual(
        perfBudgetViolations(world, tier, metrics), [],
        `${world}/${tier}: draws ${metrics.drawCalls}, tris ${metrics.triangles}, `
        + `tex ${(metrics.estimatedTextureBytes / 1048576).toFixed(2)} MB`,
      );
      // Identidade não apagada para caber: cena vazia também reprova.
      assert.ok(metrics.triangles >= 80000, `${world}/${tier}: tris ${metrics.triangles} — identidade presente`);
      assert.ok(metrics.drawCalls >= 800, `${world}/${tier}: draws ${metrics.drawCalls} — dressing presente`);
    }
    // Low nunca custa mais que Medium/High no mesmo mundo (mesma medição).
    assert.ok(measured.low.triangles <= measured.medium.triangles, `${world}: tris low ≤ medium`);
    assert.ok(measured.medium.triangles <= measured.high.triangles, `${world}: tris medium ≤ high`);
    assert.ok(measured.low.drawCalls <= measured.high.drawCalls, `${world}: draws low ≤ high`);
    assert.ok(measured.low.estimatedTextureBytes <= measured.high.estimatedTextureBytes,
      `${world}: texturas low ≤ high`);
  });

  test(`Fase 11 · ${world} mundo físico dentro do orçamento de CPU estrutural`, () => {
    const layout = getWorldLayout(String(PERF_BUDGET_SEED), world);
    assert.deepEqual(colliderBudgetViolations(world, layout.colliders.length), []);
    assert.ok(layout.colliders.length >= 800, `${world}: colisão sólida presente (${layout.colliders.length})`);
  });
}
