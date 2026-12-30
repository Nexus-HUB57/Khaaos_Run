// Khaaos Run — identidade de ENCOSTA por mundo (terrenos/gráficos).
//
// Frente seguinte à #749 (cache de vértices): a tinta por altitude dizia
// quão alto, não o que a encosta é. Cada mundo agora responde à
// inclinação com matéria própria (rocha seca / barro úmido / limo /
// estratos / areia de deslizamento) via vertex color no build — sem
// textura nova, sem draw novo, sem custo por frame.
//
// Contrato pinado:
//  1. plano (normal.y=1) é identidade EXATA — área jogável intocada;
//  2. mesma encosta, cinco respostas distintas — nunca homogeneizar;
//  3. Ckesalth tem estratos por altitude só na encosta;
//  4. wiring real: buildTerrain dos cinco + patch do vale modulam.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildTerrain, buildValeTerrainPatch,
  applyTerrainSlopeTint, TERRAIN_SLOPE_IDENTITY,
} from '../src/game3d/terrain3d.js';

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

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

// geometria sintética: vértices com normal/altura controladas, cor base 1
function probeGeometry(specs) {
  const geo = new THREE.BufferGeometry();
  const pos = [], nor = [], col = [];
  for (const { ny, y } of specs) {
    pos.push(0, y, 0);
    const nx = Math.sqrt(Math.max(0, 1 - ny * ny));
    nor.push(nx, ny, 0);
    col.push(1, 1, 1);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
const rgb = (geo, i) => [0, 1, 2].map((k) => geo.attributes.color.getComponent(i, k));

test('encosta: plano é identidade exata nos cinco mundos', () => {
  for (const id of WORLDS) {
    const geo = probeGeometry([{ ny: 1, y: 0 }, { ny: 1, y: 5 }]);
    assert.equal(applyTerrainSlopeTint(geo, id), 0, `${id}: plano modulado`);
    assert.deepEqual(rgb(geo, 0), [1, 1, 1], `${id}: tinta do plano mudou`);
    assert.deepEqual(rgb(geo, 1), [1, 1, 1], `${id}: tinta do plano alto mudou`);
  }
});

test('encosta: mesma inclinação, cinco matérias distintas e legíveis', () => {
  const answers = new Map();
  for (const id of WORLDS) {
    // ~26° de encosta (ny=0.9): leitura de matéria, não ruído
    const geo = probeGeometry([{ ny: 0.9, y: 2 }]);
    assert.equal(applyTerrainSlopeTint(geo, id), 1, `${id}: encosta não modulada`);
    const [r, g, b] = rgb(geo, 0);
    const delta = Math.max(Math.abs(1 - r), Math.abs(1 - g), Math.abs(1 - b));
    assert.ok(delta > 0.03, `${id}: resposta fraca demais (${delta.toFixed(3)})`);
    answers.set(id, [r, g, b].map((v) => v.toFixed(4)).join('/'));
  }
  assert.equal(new Set(answers.values()).size, WORLDS.length,
    `encostas homogeneizadas: ${[...answers.entries()].map(([k, v]) => `${k}=${v}`).join(' ; ')}`);
  // direção da matéria: Priadus puxa verde (limo), Arukheea segura o
  // vermelho da areia clara, CIGKV escurece rocha em todos os canais
  const pri = answers.get('Priadus').split('/').map(Number);
  assert.ok(pri[1] > pri[0], 'Priadus: limo deveria puxar verde');
  const aru = answers.get('Arukheea').split('/').map(Number);
  assert.ok(aru[0] >= aru[1] && aru[1] > aru[2], 'Arukheea: areia clara quente');
});

test('encosta: estratos de Ckesalth variam por altitude, só na encosta', () => {
  const geo = probeGeometry([
    { ny: 0.9, y: 0.65 },   // sin(1.56)≈1 → faixa clara
    { ny: 0.9, y: 1.96 },   // sin(4.70)≈−1 → faixa escura
    { ny: 1, y: 0.65 },     // plano na mesma altitude: sem faixa
  ]);
  applyTerrainSlopeTint(geo, 'Ckesalth');
  assert.ok(rgb(geo, 0)[0] > rgb(geo, 1)[0] + 0.05,
    `estratos não leem: ${rgb(geo, 0)[0].toFixed(3)} vs ${rgb(geo, 1)[0].toFixed(3)}`);
  assert.deepEqual(rgb(geo, 2), [1, 1, 1], 'plano ganhou faixa de estrato');
  assert.ok(TERRAIN_SLOPE_IDENTITY.Ckesalth.strata > 0, 'perfil sem estratos');
  for (const id of WORLDS.filter((w) => w !== 'Ckesalth')) {
    assert.equal(TERRAIN_SLOPE_IDENTITY[id].strata, 0, `${id}: estrato vazou`);
  }
});

test('encosta: wiring real nos cinco terrenos e no patch do vale', () => {
  for (const id of WORLDS) {
    const t = buildTerrain({ id }, { segments: 64 });
    assert.equal(t.userData.slopeIdentity, id, `${id}: identidade exposta`);
    assert.ok(t.userData.slopeVertices > 0, `${id}: nenhuma encosta modulada`);
  }
  const patch = buildValeTerrainPatch({ id: 'CIGKV' }, 'low');
  assert.equal(patch.userData.slopeIdentity, 'CIGKV');
  assert.ok(patch.userData.slopeVertices > 0, 'vale: encosta não modulada');
});
