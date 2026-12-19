// Khaaos Run — QUALIDADE + PRESENÇA DA FAUNA (vereditos Lucas 2026-12-19:
// "fauna não aparece ou aparece pouco jogando" + "qualidade dos animais
// vergonhosa, tipo Roblox, horrível").
//
// Causa medida antes: esfera 6x3/5x3 facetada, cor chapada sem textura,
// perna/pata de papel, jacaré sem pernas, caranguejo de caixas (7 draws),
// sombra de vitrine duplicada e densidade Low cortando 30% dos animais.
// Este teste trava a reconstrução:
//   • presença mínima por mundo no Low (piso de densidade .8);
//   • detalhe geométrico mínimo por espécie hero (tris/animal);
//   • textura procedural de pelo/pena/escama nos materiais da fauna;
//   • jacaré com pernas/dentes e caranguejo fundido (1 draw);
//   • vitrine do primeiro quadro presente em todo mundo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  bezierCurveTo() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, setTransform() {}, drawImage() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { buildScene } = await import('../src/game3d/world3d.js');
const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];
const trisOf = (obj) => {
  let t = 0;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    t += (g.index ? g.index.count : g.attributes.position.count) / 3
      * (o.isInstancedMesh ? o.count : 1);
  });
  return t;
};

test('fauna qualidade: presença mínima e vitrine em todo mundo no Low', () => {
  for (const id of WORLDS) {
    const { scene } = buildScene(555, id, null, 'low');
    const fauna = scene.userData.fauna;
    const total = Object.values(fauna.counts).reduce((a, b) => a + b, 0);
    assert.ok(total >= 12, `${id}: só ${total} grupos de fauna no Low`);
    const showcase = fauna.placements.filter((i) => i.showcase);
    assert.ok(showcase.length >= 3, `${id}: vitrine do primeiro quadro com ${showcase.length}`);
    assert.ok(trisOf(fauna.group) >= 9000,
      `${id}: fauna com ${Math.round(trisOf(fauna.group))} tris — voltou o bloco liso`);
  }
});

test('fauna qualidade: espécie hero com detalhe e textura, sem caixa/papel', () => {
  const { scene } = buildScene(555, 'Barburhen', null, 'low');
  const bySpecies = {};
  for (const child of scene.userData.fauna.group.children) {
    const sp = child.userData?.species;
    if (sp && !child.userData.band && !bySpecies[sp]) bySpecies[sp] = child;
  }
  for (const [sp, min] of [['rat', 500], ['jackal', 900], ['dog', 900]]) {
    assert.ok(bySpecies[sp], `${sp} ausente`);
    assert.ok(trisOf(bySpecies[sp]) >= min,
      `${sp}: ${Math.round(trisOf(bySpecies[sp]))} tris < ${min} (Roblox de volta)`);
  }
  // textura procedural presente nos materiais da fauna
  let textured = 0;
  scene.userData.fauna.group.traverse((o) => {
    if (o.isMesh && o.material?.map) textured++;
  });
  assert.ok(textured >= 20, `só ${textured} meshes de fauna com textura de pelo/pena`);
  // UV presente na geometria fundida (sem UV a textura não aparece)
  const ratBody = bySpecies.rat.children.find((c) => c.isMesh);
  assert.ok(ratBody.geometry.attributes.uv, 'geometria fundida sem UV');
});

test('fauna qualidade: jacaré com pernas/dentes e caranguejo fundido', () => {
  const priadus = buildScene(555, 'Priadus', null, 'low').scene;
  const croc = priadus.userData.fauna.group.children
    .find((c) => c.userData?.species === 'croc');
  assert.ok(croc, 'jacaré ausente');
  assert.ok(trisOf(croc) >= 1200, `jacaré com ${Math.round(trisOf(croc))} tris`);
  const crocBox = new THREE.Box3().setFromObject(croc).getSize(new THREE.Vector3());
  assert.ok(crocBox.x >= .75, `jacaré estreito demais (${crocBox.x.toFixed(2)} m) — sem pernas?`);

  const arukheea = buildScene(555, 'Arukheea', null, 'low').scene;
  const crab = arukheea.userData.fauna.group.children
    .find((c) => c.userData?.species === 'crab');
  assert.ok(crab, 'caranguejo ausente');
  let crabDraws = 0;
  crab.traverse((o) => { if (o.isMesh && !o.userData.contactShadow) crabDraws++; });
  assert.equal(crabDraws, 1, `caranguejo com ${crabDraws} draws — caixas soltas de volta`);
  assert.ok(trisOf(crab) >= 600, `caranguejo com ${Math.round(trisOf(crab))} tris`);
});
