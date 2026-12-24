// Khaaos Run — CKESALTH REALISMO (Fase 12.3, worker B superfícies).
// Gramática provada em Barburhen/CIGKV/Priadus aplicada ao deserto das
// almas esquecidas com identidade própria: meio-dia sol alto branco,
// resort em reboco desbotado, vilarejo beduíno, refinaria em metal
// corroído pelo calor, lagoas de óleo em chamas, palmeiras caídas secas,
// areia movediça e Cemitério de Areia. Referência é bússola, não molde.
//
// Diagnóstico (sonda seed CIGKV-3D-01, Low, antes): dressing 100% cor
// sólida chapada (167 meshes flat + 208 da palmeira caída), duna com
// material DEFAULT branco (m.dune inexistente), chão de basalto quase-
// preto com fenda de brasa contradizendo o groundTint pinado '#cdbb9d',
// janela acesa com emissive ao meio-dia e acácia de 2,8 m (arbusto).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import {
  weatheringProfile, weatheredVariantIndex, windowsTexture,
  GROUND_BIOMES, groundMaterial,
} from '../src/game3d/textures3d.js';
import { TREE_ARCHETYPES, treeArchetypeFor } from '../src/game3d/vegetation3d.js';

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

function sceneStats(scene) {
  let meshes = 0, tris = 0;
  const materials = new Set(), textured = new Set(), relief = new Set(), flat = new Set();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    const base = o.geometry.index
      ? o.geometry.index.count / 3
      : (o.geometry.attributes.position?.count ?? 0) / 3;
    tris += base * (o.isInstancedMesh ? o.count : 1);
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m) continue;
      materials.add(m.uuid);
      if (m.map) textured.add(m.uuid); else flat.add(m.uuid);
      if (m.normalMap || m.bumpMap) relief.add(m.uuid);
    }
  });
  return { meshes, tris: Math.round(tris), materials: materials.size,
    textured: textured.size, relief: relief.size, flat: flat.size };
}

test('Ckesalth Low: envelhecimento desértico mensurável dentro do teto', () => {
  const { scene } = buildScene('CIGKV-3D-01', 'Ckesalth', null, 'low');
  assert.deepEqual(scene.userData.weathering,
    { world: 'Ckesalth', size: 256, variants: 4, featureScale: 1 });
  const stats = sceneStats(scene);
  // Medido 2026-12-15 (antes → depois): texturizados 51 → 97, relevo
  // 17 → 59, chapados 118 → 95, tris 96.742 → 107.394, meshes 1082 → 1268.
  assert.ok(stats.textured >= 85, `materiais texturizados ${stats.textured} ≥ 85`);
  assert.ok(stats.relief >= 50, `materiais com normal/bump ${stats.relief} ≥ 50`);
  assert.ok(stats.flat <= 105, `materiais chapados ${stats.flat} ≤ 105`);
  // Integração 12.3 (escala+realismo+fauna na mesma frente): medido 130.684;
  // teto re-pinado 130k→135k documentado — segue o 5× mais leve (CIGKV 182k,
  // Barburhen 258k, Priadus ~314k); leveza final é veredito do Lucas no G100.
  assert.ok(stats.tris <= 135000, `Low ${stats.tris} tris ≤ 135.000`);
  // Missão CIGKV E1 (2026-12-16): chunking em células de 100 m sobe o
  // inventário p/ 1684 meshes (432 células de cull); visível cai
  // (centro tris 82,9k→36,8k). Teto re-pinado 1400→1750 documentado.
  assert.ok(stats.meshes <= 1750, `Low ${stats.meshes} meshes ≤ 1750 (inventário c/ células)`);
});

test('Ckesalth: preset scaling do envelhecimento (Low leve, High detalha)', () => {
  const low = buildScene('CIGKV-3D-01', 'Ckesalth', null, 'low').scene;
  const high = buildScene('CIGKV-3D-01', 'Ckesalth', null, 'high').scene;
  assert.equal(low.userData.weathering.size, 256);
  assert.ok(high.userData.weathering.size > low.userData.weathering.size,
    'High usa canvas maior que o Low');
  assert.ok(high.userData.weathering.variants >= low.userData.weathering.variants);
  // sólido invariante por preset: marcos do dressing não somem no Low
  for (const type of ['resortwall', 'refinetower', 'oiltank', 'pipeline', 'fallenpalm', 'tent', 'dune']) {
    assert.equal(low.userData.districtDressing.counts[type],
      high.userData.districtDressing.counts[type], `${type} invariante por preset`);
    assert.ok(low.userData.districtDressing.counts[type] > 0, `${type} presente`);
  }
});

test('Ckesalth: kinds desérticos sem musgo e com assinatura própria', () => {
  for (const kind of ['stucco', 'bedouin', 'heatmetal', 'sandstone']) {
    const p = weatheringProfile('ckesalth:test', kind);
    assert.ok(p.moss <= .1, `${kind}: sem musgo no deserto (${p.moss})`);
    assert.deepEqual(p, weatheringProfile('ckesalth:test', kind), `${kind}: determinístico`);
  }
  assert.ok(weatheringProfile(7, 'heatmetal').rust > weatheringProfile(7, 'stucco').rust,
    'refinaria enferruja mais que o reboco do resort');
  assert.ok(weatheringProfile(7, 'stucco').peel > weatheringProfile(7, 'sandstone').peel,
    'reboco descasca mais que a pedra-mesa');
  // variantes por construção: âncoras distintas caem em variantes distintas
  const idx = new Set(['resortwall:0', 'resortwall:1', 'oiltank:2', 'tent:3', 'refinetower:4']
    .map((k) => weatheredVariantIndex(k, 4)));
  assert.ok(idx.size >= 3, `variantes anti-cópia (${idx.size} índices)`);
});

test('Ckesalth: nenhuma janela acesa ao meio-dia (só a lava emite)', () => {
  const { scene } = buildScene('CIGKV-3D-01', 'Ckesalth', null, 'low');
  const lit = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (m?.emissiveMap && (m.emissiveIntensity ?? 0) > 0 && !m.userData?.krLogo) { // logo KR não é janela
        lit.push('#' + m.emissive.getHexString());
      }
    }
  });
  assert.ok(lit.every((c) => c === '#ff7a1e'),
    `emissiveMap só da lava canônica (achado: ${lit.join(',') || 'nenhum'})`);
  assert.ok(windowsTexture({ mode: 'desert', seed: 'ckesalth:test' }),
    'fachada desértica gerada');
});

test('Ckesalth: chão de areia de refinaria modelado, tint pinado intacto', () => {
  assert.equal(SCENARIOS.CKESALTH.groundTint, '#cdbb9d', 'groundTint pinado (T71)');
  assert.match(GROUND_BIOMES.Ckesalth.label, /areia de refinaria/);
  assert.doesNotMatch(GROUND_BIOMES.Ckesalth.label, /basalto|brasa/);
  // #554: Arukheea deixou a areia branca (strength .9) e virou rocha
  // costeira fraturada (1.7) — relevo dela agora supera o da areia de
  // refinaria; o pin antigo contradizia o f49 atualizado no mesmo PR.
  assert.ok(GROUND_BIOMES.Arukheea.strength < GROUND_BIOMES.Ckesalth.strength,
    'areia clara de praia (Lucas 2026-12-24) com relevo mais suave que areia de refinaria');
  const { scene } = buildScene('CIGKV-3D-01', 'Ckesalth', null, 'low');
  const terrain = scene.getObjectByName('terrain');
  assert.equal(terrain.material.userData.groundDetail, 'ckesalth-micro');
  assert.ok(terrain.material.roughnessMap && terrain.material.bumpMap,
    'areia com roughness+bump (ondulação/crosta/óleo)');
  const ground = groundMaterial(56, null, 'Ckesalth');
  assert.ok(ground.map && ground.normalMap, 'par PBR do chão presente');
});

test('Ckesalth: dressing texturizado — duna não é mais material default', () => {
  const { scene } = buildScene('CIGKV-3D-01', 'Ckesalth', null, 'low');
  const dressing = scene.getObjectByName('district-dressing');
  assert.ok(dressing, 'dressing presente');
  let basic = 0, texturedMeshes = 0, totalMeshes = 0;
  const countPiece = (o, weight = 1) => {
    totalMeshes += weight;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m?.type === 'MeshBasicMaterial') basic += weight;
    if (m?.map) texturedMeshes += weight;
  };
  dressing.traverse((o) => { if (o.isMesh) countPiece(o); });
  // Fusão estática (2026-12-19): peças do dressing absorvidas vivem no
  // holder da cena com sourceRoot — contam pelo mergedCount, mesmo
  // material; a invariante é o dressing texturizado, não a representação.
  scene.traverse((o) => {
    if (o.isMesh && o.userData?.staticMerged && o.userData?.sourceRoot === 'district-dressing') {
      countPiece(o, o.userData.mergedCount ?? 1);
    }
  });
  assert.equal(basic, 0, 'nenhum mesh com material básico/default no dressing');
  assert.ok(texturedMeshes / totalMeshes >= .6,
    `dressing texturizado ${texturedMeshes}/${totalMeshes} ≥ 60%`);
  const oil = scene.getObjectByName('patch-oilpool');
  assert.ok(oil?.isInstancedMesh, 'lagoas de óleo instanciadas');
  assert.equal(oil.material.userData.surfaceTag, 'ckesalth-oil-pool');
  assert.ok(oil.material.roughness <= .2, 'óleo espelhado sob o sol alto');
  const quick = scene.getObjectByName('patch-quicksand');
  if (quick) {
    assert.equal(quick.material.userData.surfaceTag, 'ckesalth-quicksand');
    assert.ok(quick.material.bumpMap, 'areia movediça com relevo');
  }
});

test('Ckesalth: acácia adulta e capim seco no corredor do pouso', () => {
  assert.equal(treeArchetypeFor('Ckesalth'), 'dry');
  const dry = TREE_ARCHETYPES.dry;
  assert.ok(dry.trunkH >= 3.2, `tronco de acácia adulta (${dry.trunkH} m; antes 2,3)`);
  assert.ok(dry.spreadY[1] >= 4, `copa guarda-sol alta (${dry.spreadY[1]} m; antes 2,8)`);
  const { scene } = buildScene('CIGKV-3D-01', 'Ckesalth', null, 'low');
  const spawn = SCENARIOS.CKESALTH.playerSpawn;
  const near = scene.userData.grassSpots.filter((s) =>
    Math.hypot(s.x - spawn.x, s.z - spawn.z) <= 90);
  assert.ok(near.length >= 40,
    `capim seco perto do pouso/corredor (${near.length} tufos)`);
});

test('Ckesalth: proibições canônicas — sem montanha/mar de fundo', () => {
  const { scene } = buildScene('CIGKV-3D-01', 'Ckesalth', null, 'low');
  let mountains = 0;
  scene.traverse((o) => { if (o.name === 'skyline-mountain') mountains++; });
  assert.equal(mountains, 0, 'resort sem mar/montanhas (errata)');
});
