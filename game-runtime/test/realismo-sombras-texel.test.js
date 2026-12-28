// Realismo — densidade de texel do shadow map: o volume de sombra deixa de
// cobrir a arena inteira (±150 m, ±335 m no CIGKV) e passa a cobrir a área
// de ação por tier (±60/80/100 m), com âncora em snap de texel (sem shimmer)
// e direção do sol canônica por mundo preservada ao acompanhar o jogador.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4).fill(128) }; },
  putImageData() {},
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { buildScene, sunOffsetFor, shadowAnchorFor, applyShadowFrustum } = await import('../src/game3d/world3d.js');
const { shadowFrustumFor, qualityTier } = await import('../src/game3d/quality3d.js');
const { resolveScenario } = await import('../src/game3d/scenarios.js');

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

test('frustum por tier: texel denso em todos os tiers, raio cresce com o tier', () => {
  const low = shadowFrustumFor('low'), med = shadowFrustumFor('medium'), high = shadowFrustumFor('high');
  assert.deepEqual([low.radius, med.radius, high.radius], [60, 80, 100]);
  for (const f of [low, med, high]) {
    assert.ok(f.texel <= 0.12, `texel ${f.texel.toFixed(3)} m denso (antes 0,15–0,65 m)`);
    assert.ok(f.far <= 520 && f.near >= 10, `profundidade contida ${f.near}–${f.far} m (antes até 1565 m)`);
    assert.equal(f.mapSize, qualityTier(f === low ? 'low' : f === med ? 'medium' : 'high').shadowMapSize);
  }
  assert.ok(high.texel < 0.1, `high abaixo de 10 cm/texel (${high.texel.toFixed(3)})`);
  assert.ok(high.texel < med.texel && med.texel < low.texel, 'tier maior = sombra mais nítida');
  assert.equal(shadowFrustumFor('desconhecido').radius, 100, 'fallback high');
});

test('buildScene aplica o frustum do tier em todos os mundos (sem volume de arena)', () => {
  for (const id of WORLDS) {
    const { scene, sun } = buildScene(7, id, null, 'high');
    const c = sun.shadow.camera;
    assert.deepEqual([c.left, c.right, c.top, c.bottom], [-100, 100, 100, -100], `${id}: volume da ação, não da arena`);
    assert.equal(sun.shadow.mapSize.width, 2048, `${id}: mapa high`);
    assert.ok(c.far <= 520, `${id}: far contido (${c.far})`);
    assert.equal(scene.userData.shadowFrustum.radius, 100, `${id}: frustum registrado`);
  }
  for (const [tier, radius, map] of [['low', 60, 1024], ['medium', 80, 1536]]) {
    const { sun } = buildScene(7, 'CIGKV', null, tier);
    assert.equal(sun.shadow.camera.right, radius, `CIGKV ${tier}: raio ${radius} m`);
    assert.equal(sun.shadow.mapSize.width, map, `CIGKV ${tier}: mapa ${map}`);
  }
});

test('direção do sol é a canônica do mundo (não o sol baixo único)', () => {
  for (const id of WORLDS) {
    const o = sunOffsetFor(id);
    const dir = resolveScenario(id).sunDir;
    if (dir) {
      const len = Math.hypot(o.x, o.y, o.z), dLen = Math.hypot(dir.x, dir.y, dir.z);
      const dot = (o.x * dir.x + o.y * dir.y + o.z * dir.z) / (len * dLen);
      assert.ok(dot > 0.999, `${id}: offset alinhado ao sunDir canônico (dot ${dot.toFixed(4)})`);
      // CIGKV: sol BAIXO de fim de tarde dourado (Lucas 2026-12-16, y=114).
      // Priadus A1 (2026-12-28): 2º mundo de sol BAIXO — dossel rasante de
      // ~16° (canônico Fase 4a "sol frio e baixo", y=84), feixes atravessando
      // a copa; os demais mundos com sunDir mantêm o sol alto canônico.
      if (id === 'CIGKV') assert.equal(o.y, 114, 'CIGKV fim de tarde (0,38×300)');
      else if (id === 'Priadus') assert.ok(Math.abs(o.y - 84) < 1e-6, `Priadus dossel rasante (0,28×300, y=${o.y})`);
      else assert.ok(o.y > 180, `${id}: sol alto preservado (y=${o.y})`);
    } else {
      assert.deepEqual(o, { x: -160, y: 60, z: -240 }, `${id}: posição histórica sem sunDir`);
    }
  }
  const { sun } = buildScene(7, 'Ckesalth', null, 'high');
  assert.equal(sun.position.y, 255, 'Ckesalth meio-dia (0,85×300) na cena');
});

test('âncora com snap de texel: grade estável, deslocamento ≤ meio texel', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const { texel } = shadowFrustumFor(tier);
    for (const [x, z] of [[0, 0], [13.37, -42.9], [199.9, 88.1], [-77.7, -3.3]]) {
      const a = shadowAnchorFor(x, z, tier);
      assert.ok(Math.abs(a.x - x) <= texel / 2 + 1e-9, `${tier}: snap x contido`);
      assert.ok(Math.abs(a.z - z) <= texel / 2 + 1e-9, `${tier}: snap z contido`);
      const again = shadowAnchorFor(a.x, a.z, tier);
      assert.equal(again.x, a.x, `${tier}: idempotente x`);
      assert.equal(again.z, a.z, `${tier}: idempotente z`);
    }
    // movimento menor que meio texel não move a âncora (sem shimmer)
    const base = shadowAnchorFor(50, 50, tier);
    const nudged = shadowAnchorFor(base.x + texel * 0.2, base.z - texel * 0.2, tier);
    assert.deepEqual([nudged.x, nudged.z], [base.x, base.z], `${tier}: micro-movimento não desloca o volume`);
  }
});

test('troca de tier reaplica raio e mapa juntos (applyShadowFrustum)', () => {
  const { sun } = buildScene(7, 'Priadus', null, 'high');
  const f = applyShadowFrustum(sun, 'low');
  assert.equal(f.radius, 60);
  assert.equal(sun.shadow.camera.right, 60);
  assert.equal(sun.shadow.mapSize.width, 1024);
  applyShadowFrustum(sun, 'high');
  assert.equal(sun.shadow.camera.right, 100);
  assert.equal(sun.shadow.mapSize.width, 2048);
});
