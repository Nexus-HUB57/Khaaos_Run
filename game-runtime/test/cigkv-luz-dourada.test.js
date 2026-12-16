// Missão CIGKV Onda 1/A1 — fim de tarde dourado (decisão do Lucas,
// 2026-12-16, supersede o dia claro da errata P1; poças/lama seguem).
//
// Auditoria mediu o culpado nº 1 do "efeito Roblox": luz chapada — sol 2,6
// contra hemisfério 1,25 + fill 0,6 + back 0,5 + IBL 0,5 (razão
// iluminado/sombra ≈1,91:1), céu saturado, névoa efetiva 0,00116 (5% a
// 200 m, horizonte duro) e shader do céu sem tone mapping (cor mudava
// entre tiers). Este teste pina o rebalanceamento e suas guardas:
// razão ≥3:1, piso de legibilidade em contraluz, sol baixo quente,
// névoa quente com combate limpo, céu no pipeline ACES/sRGB e
// cordilheira dentro da névoa.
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

const { buildScene, lightingProfile, shadowContrastRatio, atmosphereProfile, fogDensityFor } =
  await import('../src/game3d/world3d.js');
const { SCENARIOS } = await import('../src/game3d/scenarios.js');

const fogFactor = (d) => 1 - Math.exp(-((fogDensityFor('CIGKV') * d) ** 2));

test('A1 · razão iluminado/sombra ≥3:1 (era ≈1,91:1 no dia claro chapado)', () => {
  const lp = lightingProfile('CIGKV');
  // Conta: ambiente = hemi 0,70 + fill 0,25 + back 0,30 + IBL 0,35 = 1,60;
  // iluminado = sol 3,7 + 1,60 = 5,30 → 5,30/1,60 ≈ 3,31:1.
  assert.ok(Math.abs(shadowContrastRatio(lp) - 5.3 / 1.6) < 1e-9,
    `razão ${shadowContrastRatio(lp).toFixed(2)}:1`);
  assert.ok(shadowContrastRatio(lp) >= 3, 'gate da missão: sombra ≥3× mais escura');
  assert.equal(lp.sunIntensity, 3.7, 'sol quente dominante');
  assert.equal(lp.hemiIntensity, 0.7, 'hemisfério cortado quase à metade');
  assert.equal(lp.fillIntensity, 0.25, 'fill sem sombra não vaza mais por parede');
  assert.equal(lp.envIntensity, 0.35, 'IBL reduzido');
  assert.equal(lp.exposure, 1.22, 'exposição segura o highlight do sol forte');
});

test('A1 · piso de legibilidade: contraluz não esconde o operativo', () => {
  const lp = lightingProfile('CIGKV');
  // Piso ambiente total 1,60 (× exposição 1,22) mantém silhueta legível em
  // sombra/contraluz; o back quente é o rim que recorta o operativo do fundo.
  const ambient = lp.hemiIntensity + lp.fillIntensity + lp.backIntensity + lp.envIntensity;
  assert.ok(ambient >= 1.55, `piso ambiente ${ambient.toFixed(2)} ≥ 1,55`);
  assert.ok(lp.backIntensity >= 0.28, 'rim quente mínimo de contraluz');
  assert.ok(lp.fillIntensity >= 0.22, 'fill frio mínimo nas faces voltadas à câmera');
});

test('A1 · sol baixo e quente, céu/névoa dourados coerentes', () => {
  const c = SCENARIOS.CIGKV;
  const len = Math.hypot(c.sunDir.x, c.sunDir.y, c.sunDir.z);
  const elevation = Math.asin(c.sunDir.y / len) * 180 / Math.PI;
  assert.ok(elevation > 15 && elevation < 28, `elevação ${elevation.toFixed(1)}° = fim de tarde`);
  assert.equal(lightingProfile('CIGKV').sunColor, '#ffb066', 'sol quente');
  assert.equal(c.sky.top, '#4a6fa5', 'zênite azul-aço dessaturado');
  assert.equal(c.sky.horizon, '#f6cf9a', 'horizonte dourado');
  assert.equal(c.fogColor, '#d8af82', 'névoa quente casando com o horizonte');
  const a = atmosphereProfile('CIGKV');
  assert.equal(a.sunHaloColor, '#ffb066', 'halo do sol baixo');
  assert.equal(a.starVisibility, 0, 'fim de tarde, sem estrela');
});

test('A1 · névoa com perspectiva aérea sem apagar o combate', () => {
  assert.ok(Math.abs(fogDensityFor('CIGKV') - 0.0038 / Math.sqrt(5)) < 1e-9,
    'base 0,0038 → efetiva ≈0,00170 no 5× (era 0,00116)');
  assert.ok(fogFactor(30) < 0.02, `combate a 30 m limpo (${(100 * fogFactor(30)).toFixed(1)}%)`);
  assert.ok(fogFactor(200) > 0.08 && fogFactor(200) < 0.16,
    `200 m com véu dourado (${(100 * fogFactor(200)).toFixed(1)}%)`);
  assert.ok(fogFactor(380) < 0.4, `borda legível sob o véu (${(100 * fogFactor(380)).toFixed(1)}%)`);
});

test('A1 · céu no pipeline ACES/sRGB e cordilheira dentro da névoa', () => {
  const { scene } = buildScene('a1-luz-dourada', 'CIGKV', null, 'low');
  let skyShader = '', mountains = 0, mountainsFogged = 0;
  scene.traverse((o) => {
    if (o.material?.isShaderMaterial && o.material.uniforms?.sunHalo) {
      skyShader = o.material.fragmentShader;
    }
    if (o.name === 'skyline-mountain') {
      mountains++;
      if (o.material.fog) mountainsFogged++;
    }
  });
  assert.ok(skyShader.includes('#include <tonemapping_fragment>'),
    'céu passa pelo ACES como o resto da cena (cor igual entre tiers)');
  assert.ok(skyShader.includes('#include <colorspace_fragment>'),
    'céu passa pela conversão sRGB');
  assert.ok(mountains > 0 && mountainsFogged === mountains,
    'cordilheira dissolve na névoa (sem cartão recortado)');
});
