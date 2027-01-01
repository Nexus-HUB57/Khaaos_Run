// Realismo PhD — atmosfera canônica por mundo + anisotropia por tier.
//
// Fecha o item 1 da auditoria P0 ("mesma névoa, mesma luz, mesma LUT nos
// 5 mundos") na camada que faltava: o céu tinha halo/disco solares laranja
// fixos no shader, nuvens rosa-crepúsculo iguais em todos os mundos,
// estrelas visíveis de dia e a mesma densidade de névoa para selva de
// esporos, deserto e porto encoberto. Cada mundo agora tem perfil
// atmosférico próprio (P1 + errata), custo zero de frame (uniforms), e a
// anisotropia das texturas segue o tier (orçamento low-end nível mobile).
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

const { buildScene, ATMOSPHERE_PROFILES, atmosphereProfile, fogDensityFor } =
  await import('../src/game3d/world3d.js');
const { QUALITY_TIERS } = await import('../src/game3d/quality3d.js');
const { groundTexture, setTextureAnisotropy, textureAnisotropy } =
  await import('../src/game3d/textures3d.js');

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];
const fogFactor = (density, d) => 1 - Math.exp(-((density * d) ** 2));

test('perfil atmosférico próprio, congelado e completo por mundo', () => {
  for (const id of WORLDS) {
    const a = atmosphereProfile(id);
    assert.equal(ATMOSPHERE_PROFILES[id], a, `${id} resolve pelo mapa`);
    assert.equal(Object.isFrozen(a), true, `${id} congelado`);
    for (const k of ['fogDensity', 'sunHaloColor', 'sunHaloStrength', 'sunDiscColor',
      'sunDiscStrength', 'cloudColor', 'cloudOpacity', 'starVisibility']) {
      assert.ok(k in a, `${id}.${k} presente`);
    }
    assert.ok(a.cloudOpacity > 0 && a.cloudOpacity <= 1, `${id}: opacidade de nuvem válida`);
    assert.ok(a.starVisibility >= 0 && a.starVisibility <= 1, `${id}: estrelas em [0,1]`);
  }
  assert.equal(atmosphereProfile('Mundo-Futuro-99'), ATMOSPHERE_PROFILES.default, 'fallback = default');
});

test('assinaturas distintas: névoa, halo e nuvem variam por mundo', () => {
  assert.equal(new Set(WORLDS.map((id) => atmosphereProfile(id).fogDensity)).size, 5, '5 densidades de névoa');
  assert.equal(new Set(WORLDS.map((id) => atmosphereProfile(id).sunHaloColor)).size, 5, '5 cores de halo');
  assert.equal(new Set(WORLDS.map((id) => atmosphereProfile(id).cloudColor)).size, 5, '5 cores de nuvem');
});

test('cânone: CIGKV fim de tarde sem estrela, porto encoberto sem halo laranja, deserto com calor', () => {
  // A1 (Lucas, 2026-12-16): CIGKV é fim de tarde dourado; sem estrelas.
  assert.equal(atmosphereProfile('CIGKV').starVisibility, 0, 'CIGKV sem estrelas de dia');
  assert.equal(atmosphereProfile('Ckesalth').starVisibility, 0, 'Ckesalth meio-dia sem estrelas');
  assert.equal(atmosphereProfile('Arukheea').starVisibility, 0, 'Arukheea praia de dia sem estrelas');
  // Priadus é o entardecer fechado: único com estrela vespertina.
  assert.ok(atmosphereProfile('Priadus').starVisibility > 0, 'Priadus mantém estrela do entardecer');
  // Lucas 2026-12-24: Arukheea é praia de céu azul — halo de sol de dia,
  // não mais o apagado do porto cinza.
  assert.ok(atmosphereProfile('Arukheea').sunHaloStrength > atmosphereProfile('Barburhen').sunHaloStrength,
    'Arukheea praia: halo de sol acima do nublado de Barburhen');
  // Ckesalth é meio-dia: sol branco e halo contido; a chama, não o céu,
  // mantém o laranja como assinatura dominante (P1.4).
  assert.equal(atmosphereProfile('Ckesalth').sunHaloColor, '#fff0d2', 'Ckesalth: halo solar branco-quente');
  assert.ok(atmosphereProfile('Ckesalth').sunHaloStrength < atmosphereProfile('CIGKV').sunHaloStrength,
    'o halo de meio-dia não pode parecer mais crepuscular que o CIGKV');
  // Nuvem branca fina de praia, mais leve que a névoa fechada de Priadus.
  assert.ok(atmosphereProfile('Arukheea').cloudOpacity < atmosphereProfile('Priadus').cloudOpacity,
    'nuvem de praia < névoa de Priadus');
});

test('névoa por mundo com piso de visibilidade (nunca tela preta)', () => {
  // Pins históricos intactos.
  assert.ok(Math.abs(fogDensityFor('Barburhen') - 0.0036 / Math.sqrt(5)) < 1e-9, 'Fase 12.1: Barburhen 0,0036/√5 (borda de 380 m legível)');
  // Fase 12.2: Priadus 5× divide a densidade por √5 (borda de 380 m
  // legível); o perfil-base de esporos segue mais denso que a poeira.
  assert.ok(Math.abs(fogDensityFor('Priadus') - 0.0052 / Math.sqrt(5)) < 1e-9, 'Fase 12.2: Priadus 0,0052/√5 (realismo: profundidade)');
  assert.ok(atmosphereProfile('Priadus').fogDensity > atmosphereProfile('Ckesalth').fogDensity, 'perfil esporos > poeira');
  assert.ok(fogDensityFor('Arukheea') < fogDensityFor('Priadus'), 'névoa marinha leve de praia < selva fechada');
  for (const id of WORLDS) {
    // A 100 m (regra dos marcos visíveis) nenhum mundo pode fechar a vista.
    assert.ok(fogFactor(fogDensityFor(id), 100) < 0.2, `${id}: marco a 100 m legível`);
    assert.ok(fogFactor(fogDensityFor(id), 30) < 0.05, `${id}: combate a 30 m limpo`);
  }
});

test('buildScene aplica céu, nuvem e névoa do perfil em cada mundo', () => {
  for (const id of WORLDS) {
    const { scene } = buildScene('atmo-test', id, null, 'low');
    const a = atmosphereProfile(id);
    assert.equal(scene.userData.atmosphere, a, `${id}: perfil publicado no userData`);
    assert.ok(Math.abs(scene.fog.density - fogDensityFor(id)) < 1e-12, `${id}: FogExp2 do perfil`);
    const sky = scene.children.find((c) => c.isMesh && c.material?.uniforms?.night);
    assert.ok(sky, `${id}: domo do céu presente`);
    const u = sky.material.uniforms;
    assert.equal(`#${u.sunHalo.value.getHexString()}`, a.sunHaloColor, `${id}: halo no shader`);
    assert.equal(u.sunHaloStrength.value, a.sunHaloStrength, `${id}: força do halo`);
    assert.equal(u.starVisibility.value, a.starVisibility, `${id}: estrelas do perfil`);
    const clouds = scene.userData.clouds;
    assert.ok(clouds?.children.length > 0, `${id}: nuvens presentes`);
    const cm = clouds.children[0].material;
    assert.equal(`#${cm.color.getHexString()}`, a.cloudColor, `${id}: cor da nuvem do clima`);
    assert.equal(cm.opacity, a.cloudOpacity, `${id}: opacidade da nuvem`);
  }
});

test('anisotropia por tier: orçamento low-end sem perder o high', () => {
  assert.equal(QUALITY_TIERS.low.anisotropy, 2, 'low = 2×');
  assert.equal(QUALITY_TIERS.medium.anisotropy, 4, 'medium = 4×');
  assert.equal(QUALITY_TIERS.high.anisotropy, 8, 'high = 8× (histórico F41)');
  try {
    assert.equal(setTextureAnisotropy(2), 2);
    assert.equal(groundTexture().anisotropy, 2, 'textura nova respeita o cap do tier');
    assert.equal(setTextureAnisotropy(999), 16, 'cap clampado em 16');
    assert.equal(setTextureAnisotropy(0), 1, 'cap mínimo 1');
    assert.equal(setTextureAnisotropy('lixo'), 8, 'inválido volta ao default histórico');
    assert.equal(textureAnisotropy(), 8);
    assert.equal(groundTexture().anisotropy, 8, 'default histórico preservado');
  } finally {
    setTextureAnisotropy(8); // não vaza estado p/ outros testes do processo
  }
});
