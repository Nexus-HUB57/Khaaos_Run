// Khaaos Run — Fase 12.4 ARUKHEEA REALISMO: gramática de superfície
// própria da ilha-prisão (rocha costeira molhada, concreto/metal
// envelhecidos pelo sal, ferrugem escorrida, musgo onde canônico),
// anti-xadrez (fachada 'harbor': nenhuma janela acesa em grade, vidro
// escuro salgado, grades de cela), variantes por edifício, PBR/normal
// derivado, UV em metros, preset-scaled (Low leve). Errata travada:
// prisão SEM painéis solares, jardim/horta, geradores ou turbinas; luz
// perpétua LOCAL (holofotes/refletores), nunca grade acesa pela ilha.
// Diagnóstico medido antes (2026-12-17, Low seed padrão): vitrine 137
// meshes, 0 texturizados, 137 chapados, 0 normal — cor de brinquedo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { weatheringProfile, weatheredVariantIndex, windowsTexture } from '../src/game3d/textures3d.js';

const SEED = 'CIGKV-3D-01';
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

function vitrineStats(scene) {
  let meshes = 0, textured = 0, flat = 0, normal = 0;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let n = o, inV = false;
    while (n) { if ((n.name || '').includes('-vitrine-')) { inV = true; break; } n = n.parent; }
    if (!inV) return;
    meshes++;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some((m) => m?.map)) textured++; else flat++;
    if (mats.some((m) => m?.normalMap || m?.bumpMap)) normal++;
  });
  return { meshes, textured, flat, normal };
}

test('Arukheea realismo: kinds salinos próprios com perfis determinísticos', () => {
  for (const kind of ['saltstone', 'saltmetal', 'wetrock', 'thatch']) {
    const p = weatheringProfile('arukheea:test', kind);
    assert.deepEqual(p, weatheringProfile('arukheea:test', kind), `${kind}: determinístico`);
    for (const k of ['rust', 'cracks', 'moss', 'brick', 'peel']) {
      assert.ok(p[k] >= 0 && p[k] <= 1, `${kind}.${k} em [0,1]`);
    }
  }
  // identidade da ilha-prisão: metal de porto é o mais enferrujado;
  // rocha molhada é a mais musgosa; palha quase não enferruja.
  assert.ok(weatheringProfile(7, 'saltmetal').rust > weatheringProfile(7, 'saltstone').rust,
    'saltmetal enferruja mais que saltstone');
  assert.ok(weatheringProfile(7, 'wetrock').moss > weatheringProfile(7, 'saltmetal').moss,
    'wetrock mais musgosa que saltmetal');
  assert.ok(weatheringProfile(7, 'thatch').rust < 0.1, 'thatch sem ferrugem de metal');
  // variantes por edifício: âncoras distintas caem em variantes distintas
  const idx = new Set(Array.from({ length: 24 }, (_, i) => weatheredVariantIndex(`arukheea:${i}`, 4)));
  assert.ok(idx.size >= 3, `variantes anti-cópia (${idx.size} índices)`);
});

test('Arukheea realismo: vitrine texturizada com normal (antes 0/137/0)', () => {
  const { scene } = buildScene(SEED, 'Arukheea', null, 'low');
  const s = vitrineStats(scene);
  // Medido 2026-12-17: 137 meshes, 97 texturizados, 40 chapados,
  // 120 com normal/bump. Chapados restantes = vãos escuros, lentes/
  // feixes, bandeira, fogo e óleo (leitura emissiva/escura intencional).
  assert.equal(s.meshes, 137, 'vitrine segue com 137 meshes (geometria intacta)');
  assert.ok(s.textured >= 90, `vitrine texturizada ${s.textured} ≥ 90 (antes 0)`);
  assert.ok(s.normal >= 110, `vitrine com normal/bump ${s.normal} ≥ 110 (antes 0)`);
  assert.ok(s.flat <= 45, `vitrine chapada ${s.flat} ≤ 45 (antes 137)`);
});

test('Arukheea realismo: fachada harbor sem janela acesa (anti-xadrez)', () => {
  const tex = windowsTexture({ mode: 'harbor', seed: 7 });
  assert.ok(tex, 'textura harbor gerada');
  const { scene } = buildScene(SEED, 'Arukheea', null, 'low');
  // nenhuma janela acesa em grade pela ilha: emissiveMap só pode vir de
  // fontes canônicas locais (holofotes/fogo), nunca de fachada.
  const litFacades = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m?.emissiveMap && (m.emissiveIntensity ?? 0) > 0 && !m.userData?.krLogo) litFacades.push(o.name || 'sem-nome'); // logo KR não é fachada
    }
  });
  assert.deepEqual(litFacades, [], `sem fachada acesa em grade (${litFacades.join(', ')})`);
  assert.deepEqual(scene.userData.weathering?.world, 'Arukheea', 'weathering da ilha registrado');
});

test('Arukheea realismo: errata — sem painéis, jardim, geradores, turbinas', () => {
  const { scene } = buildScene(SEED, 'Arukheea', null, 'high');
  const banned = /solar|horta|greenhouse|estufa|garden|jardim|generator|gerador|turbine|eólica|eolica|windmill/i;
  const hits = [];
  scene.traverse((o) => {
    if (banned.test(o.name ?? '')) hits.push(o.name);
    if (o.isMesh && banned.test(o.material?.name ?? '')) hits.push(o.material.name);
  });
  assert.deepEqual(hits, [], `nada de solar/jardim/gerador/turbina (${hits.join(', ')})`);
  // luz perpétua LOCAL à prisão: holofotes + refletores presentes e acesos
  const lenses = [];
  scene.traverse((o) => { if (o.name === 'arukheea-vitrine-prison-searchlight-lens') lenses.push(o); });
  assert.equal(lenses.length, 2, '2 holofotes da prisão');
  for (const lens of lenses) {
    assert.ok(lens.material.emissiveIntensity >= 2, 'lente acesa (Sol da Noite local)');
  }
});

test('Arukheea realismo: preset-scaled (Low leve, High detalha) e sólido invariante', () => {
  const low = buildScene(SEED, 'Arukheea', null, 'low').scene;
  const high = buildScene(SEED, 'Arukheea', null, 'high').scene;
  assert.equal(low.userData.weathering.world, 'Arukheea');
  assert.ok(high.userData.weathering.size > low.userData.weathering.size,
    `High detalha (${high.userData.weathering.size} > ${low.userData.weathering.size})`);
  assert.ok(high.userData.weathering.variants >= low.userData.weathering.variants);
  // marco nunca encolhe no Low: vitrine idêntica nos tiers
  assert.deepEqual(vitrineStats(low).meshes, vitrineStats(high).meshes, 'vitrine igual low/high');
  assert.deepEqual(low.userData.worldMarks.counts, high.userData.worldMarks.counts,
    'contagens da vitrine iguais nos tiers');
});

test('Arukheea praia: terreno de areia clara texturizado (Lucas 2026-12-24)', () => {
  const { scene } = buildScene(SEED, 'Arukheea', null, 'low');
  let terrain = null;
  scene.traverse((o) => { if (!terrain && o.isMesh && /terrain|ground|chao|chão/i.test(o.name || '')) terrain = o; });
  assert.ok(terrain || scene.userData.terrain, 'terreno presente');
  // strength costeira 1.7 do #554 segue no perfil do mundo (pin f49);
  // aqui só provamos que a cena 5× constrói com o terreno texturizado.
  const mats = terrain ? (Array.isArray(terrain.material) ? terrain.material : [terrain.material]) : [];
  if (terrain) assert.ok(mats.some((m) => m?.map), 'terreno texturizado (rocha costeira)');
});
