// Missão Priadus A1 — dossel fechado com contraste medido (2026-12-28,
// referência de qualidade CIGKV Onda 1/A1 aplicada a Priadus).
//
// A auditoria mediu a razão iluminado/sombra dos 5 mundos e Priadus era o
// quadro MAIS CHAPADO do jogo: sol 2,0 contra ambiente 2,82 ≈ 1,71:1 — pior
// que o 1,91:1 que motivou a A1 do CIGKV. O rebalanceamento custo zero sobe o
// sol de dossel p/ 3,4 (feixes rasantes de 16° pelo sunDir canônico, o 4º
// mundo com direção própria) e corta o ambiente p/ 2,03 → razão ≈2,67:1,
// mantendo o CÂNONE bit a bit: sol pálido '#d9e4c8' filtrado pela copa,
// rebatida de musgo '#3e4a38' (piso anti-preto da Fase 4a), exposição 1,16
// (Priadus segue o mundo mais escuro) e névoa/céu canônicos intactos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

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

const { buildScene, lightingProfile, shadowContrastRatio, atmosphereProfile } =
  await import('../src/game3d/world3d.js');
const { SCENARIOS } = await import('../src/game3d/scenarios.js');

// luminância relativa (sRGB) — piso de visibilidade em 1ª pessoa (Fase 4a)
const luminance = (hex) => {
  const c = new THREE.Color(hex);
  const f = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
};

test('A1 Priadus · razão iluminado/sombra ≥2,6:1 (era ≈1,71:1, o quadro mais chapado dos 5 mundos)', () => {
  const lp = lightingProfile('Priadus');
  // Conta: ambiente = hemi 0,85 + fill 0,45 + back 0,35 + IBL 0,38 = 2,03;
  // iluminado = sol 3,4 + 2,03 = 5,43 → 5,43/2,03 ≈ 2,67:1.
  assert.ok(Math.abs(shadowContrastRatio(lp) - 5.43 / 2.03) < 1e-9,
    `razão ${shadowContrastRatio(lp).toFixed(2)}:1`);
  assert.ok(shadowContrastRatio(lp) >= 2.6, 'gate da missão: sombra ≥2,6× mais escura no dossel');
  // o dossel é mais suave que o fim de tarde aberto do CIGKV (identidade própria)
  assert.ok(shadowContrastRatio(lp) < shadowContrastRatio(lightingProfile('CIGKV')),
    'Priadus 2,67:1 < CIGKV 3,31:1 — dossel fechado, não deserto aberto');
  assert.equal(lp.sunIntensity, 3.4, 'sol de dossel dominante');
  assert.equal(lp.hemiIntensity, 0.85, 'hemisfério cortado do chapado 1,25');
  assert.equal(lp.fillIntensity, 0.45, 'fill sem sombra não vaza por parede');
  assert.equal(lp.envIntensity, 0.38, 'IBL reduzido');
});

test('A1 Priadus · piso de legibilidade: a sombra nunca vira preto (Fase 4a preservada)', () => {
  const lp = lightingProfile('Priadus');
  // Ambiente 2,03 × exposição 1,16 = 2,36 > piso do CIGKV A1 (1,60×1,22=1,95):
  // mesmo com o mundo mais escuro, a face em sombra recebe MAIS energia que a
  // do CIGKV em fim de tarde — o reteste "tela preta" da Fase 4a não volta.
  const ambient = lp.hemiIntensity + lp.fillIntensity + lp.backIntensity + lp.envIntensity;
  assert.ok(ambient >= 2.0, `piso ambiente ${ambient.toFixed(2)} ≥ 2,00`);
  const cigkvFloor = 1.6 * lightingProfile('CIGKV').exposure;
  assert.ok(ambient * lp.exposure > cigkvFloor, `piso ${(ambient * lp.exposure).toFixed(2)} > CIGKV A1 (${cigkvFloor.toFixed(2)})`);
  // rebatida de musgo no chão — anti-preto da Fase 4a bit a bit
  assert.equal(lp.hemiGround, '#3e4a38', 'PRIADUS REALISMO: rebatida de musgo fundo intacta');
  assert.ok(luminance(lp.hemiGround) > luminance('#2c3138') * 1.5, 'chão devolve luz');
  // rim + fill mínimos recortam o operativo em contraluz (receita A1)
  assert.ok(lp.backIntensity >= 0.3, 'rim mínimo de contraluz');
  assert.ok(lp.fillIntensity >= 0.4, 'fill mínimo nas faces voltadas à câmera');
});

test('A1 Priadus · sol frio e baixo de dossel com direção canônica própria (16° WNW)', () => {
  const p = SCENARIOS.PRIADUS;
  const lp = lightingProfile('Priadus');
  assert.ok(p.sunDir, 'Priadus deixa de ser o ÚNICO mundo sem sunDir');
  const len = Math.hypot(p.sunDir.x, p.sunDir.y, p.sunDir.z);
  const elevation = Math.asin(p.sunDir.y / len) * 180 / Math.PI;
  assert.ok(elevation > 12 && elevation < 20, `elevação ${elevation.toFixed(1)}° = sol baixo de dossel (feixes rasantes)`);
  // assinatura distinta do fim de tarde do CIGKV (22°): o teste cego (Fase 10)
  // precisa reconhecer CADA mundo pela luz, sem HUD
  const c = SCENARIOS.CIGKV;
  const cLen = Math.hypot(c.sunDir.x, c.sunDir.y, c.sunDir.z);
  const cElev = Math.asin(c.sunDir.y / cLen) * 180 / Math.PI;
  assert.ok(Math.abs(elevation - cElev) > 4, `elevação distinta do CIGKV (${elevation.toFixed(1)}° vs ${cElev.toFixed(1)}°)`);
  const horiz = (s) => { const l = Math.hypot(s.sunDir.x, s.sunDir.z); return [s.sunDir.x / l, s.sunDir.z / l]; };
  const [px, pz] = horiz(p); const [cx, cz] = horiz(c);
  const dot = px * cx + pz * cz;
  assert.ok(dot < 0.999, `azimute distinto do CIGKV (dot ${dot.toFixed(3)})`);
  // cânone intacto: sol pálido filtrado pela copa, céu/névoa canônicos
  assert.equal(lp.sunColor, '#d9e4c8', 'sol filtrado pelo dossel, não azul-noite (pin PRIADUS REALISMO)');
  assert.equal(p.sky.top, '#26332c', 'zênite fechado com luz (Fase 4a)');
  assert.equal(p.fogColor, '#525a58', 'névoa alucinógena CINZA canônica');
  const a = atmosphereProfile('Priadus');
  assert.equal(a.sunDiscStrength, 2.0, 'disco pálido sobe com o sol de dossel (era 1,6)');
  assert.ok(a.sunDiscStrength < atmosphereProfile('Ckesalth').sunDiscStrength, 'disco segue abaixo do âmbar máximo de Ckesalth');
});

test('A1 Priadus · ordem de exposição e razões dos mundos preservadas', () => {
  // ordem F41: Priadus segue o mundo mais escuro do jogo
  assert.equal(lightingProfile('Priadus').exposure, 1.16, 'exposição 1,16 intacta');
  assert.ok(lightingProfile('Priadus').exposure < lightingProfile('CIGKV').exposure, 'Priadus < CIGKV');
  assert.ok(lightingProfile('CIGKV').exposure < lightingProfile('Ckesalth').exposure, 'CIGKV < Ckesalth');
  // razão de contraste por mundo: cada bioma lê diferente no teste cego
  // (dossel 2,67 · fim de tarde 3,31 · nublado difuso ~1,73 por CÂNONE)
  const ratio = (id) => shadowContrastRatio(lightingProfile(id));
  assert.ok(ratio('Priadus') >= 2.6, `Priadus ${ratio('Priadus').toFixed(2)}:1 ≥ 2,6`);
  assert.ok(ratio('CIGKV') >= 3, 'CIGKV pino da A1 intacto');
  assert.ok(ratio('Barburhen') < 2, 'Barburhen segue nublado DIFUSO por cânon (sol difuso frio)');
});

test('A1 Priadus · buildScene aplica o perfil: sol rasante, bias anti-acne e cânone na cena', () => {
  const { scene } = buildScene('a1-priadus-luz-dossel', 'Priadus', null, 'low');
  assert.equal(scene.userData.lighting.exposure, 1.16, 'exposição do perfil na cena');
  let sun = null;
  scene.traverse((o) => { if (o.isDirectionalLight && !sun && o.castShadow) sun = o; });
  assert.ok(sun, 'direcional com sombra presente');
  assert.equal(sun.intensity, 3.4, 'intensidade do perfil na cena');
  assert.equal(sun.color.getHexString(), 'd9e4c8', 'sol pálido filtrado');
  // posição = sunDir canônico × 300 (o frustum de sombra segue o sol rasante)
  const p = SCENARIOS.PRIADUS;
  assert.ok(Math.abs(sun.position.x - p.sunDir.x * 300) < 0.5 &&
            Math.abs(sun.position.y - p.sunDir.y * 300) < 0.5 &&
            Math.abs(sun.position.z - p.sunDir.z * 300) < 0.5,
    `sol em (${sun.position.x.toFixed(0)}, ${sun.position.y.toFixed(0)}, ${sun.position.z.toFixed(0)}) = sunDir×300`);
  assert.ok(Math.abs(sun.shadow.normalBias - 0.024) < 1e-9, 'normalBias .024 anti-acne do sol rasante');
  assert.equal(scene.fog.color.getHexString(), '525a58', 'FogExp2 cinza alucinógeno intacto');
  // céu canônico no shader (mesma receita ACES/sRGB da A1 do CIGKV)
  let skyShader = '';
  scene.traverse((o) => { if (o.material?.isShaderMaterial && o.material.uniforms?.sunHalo) skyShader = o.material.fragmentShader; });
  assert.ok(skyShader.includes('#include <tonemapping_fragment>'), 'céu passa pelo ACES como o resto da cena');
  assert.ok(skyShader.includes('#include <colorspace_fragment>'), 'céu passa pela conversão sRGB');
});
