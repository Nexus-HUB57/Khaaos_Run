// Khaaos Run — padrão CIGKV de solo nos cinco mundos (auditoria
// 2026-12-19, pergunta do Lucas: "Todos os mundos estão padrão CIGKV?").
//
// O #604 corrigiu só no CIGKV: canvas tileável sem emenda (wrapDraw),
// jitter de tint largo/suave (sem banda da triangulação = grade) e
// micro-relevo/roughness derivados. Os outros quatro mundos mantinham
// canvas cortado na borda, jitter histórico .18/.12 e — Priadus e
// Arukheea — nem roughnessMap/bump tinham. Esta frente estende o mesmo
// padrão: replay determinístico ±512 recortado às bordas, jitter suave
// nos cinco, micro em todos. Identidade de cada bioma intacta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const calls = { clip: 0, translate: [], rect: 0 };
const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
  bezierCurveTo() {}, closePath() {}, save() {}, restore() {},
  translate(dx, dy) { calls.translate.push([dx, dy]); },
  rect() { calls.rect += 1; }, clip() { calls.clip += 1; },
  rotate() {}, scale() {}, fillText() {}, strokeText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}
const { groundMaterial } = await import('../src/game3d/textures3d.js');
const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

test('solo padrão CIGKV: micro-relevo e roughness nos cinco mundos', () => {
  for (const world of WORLDS) {
    const mat = groundMaterial(28, null, world);
    assert.ok(mat.map, `${world}: mapa de solo presente`);
    assert.ok(mat.roughnessMap, `${world}: roughness derivada (micro padrão CIGKV)`);
    assert.equal(mat.bumpMap, mat.map, `${world}: bump de micro-relevo próximo`);
    assert.ok(mat.bumpScale > 0, `${world}: bumpScale ${mat.bumpScale}`);
    assert.equal(mat.userData.groundDetail, `${world.toLowerCase()}-micro`);
  }
});

test('solo padrão CIGKV: replay tileável ±512 nos quatro mundos não-CIGKV', () => {
  for (const world of WORLDS.slice(1)) {
    calls.clip = 0; calls.rect = 0; calls.translate = [];
    groundMaterial(28, null, world);
    assert.equal(calls.clip, 8, `${world}: 8 passes de borda recortados`);
    assert.equal(calls.rect, 8, `${world}: clip só nas faixas de borda`);
    const shifts = calls.translate.map(([dx, dy]) => `${dx},${dy}`).sort();
    assert.deepEqual(shifts, [
      '-512,-512', '-512,0', '-512,512', '0,-512',
      '0,512', '512,-512', '512,0', '512,512',
    ], `${world}: réplicas nas bordas opostas (tile sem emenda)`);
  }
});

test('solo padrão CIGKV: jitter de tint suave nos cinco, sem banda de grade', () => {
  const terrain = read('../src/game3d/terrain3d.js');
  assert.match(terrain, /const jitter = \(vnoise\(x, z, \.05, 0x7ea1\) - \.5\) \* \.05;/,
    'jitter largo/suave único (padrão #604) para todos os mundos');
  assert.doesNotMatch(terrain, /vnoise\(x, z, \.18/,
    'jitter histórico .18/.12 (grade) removido de todos os mundos');
});

test('solo padrão CIGKV: bandas de Ckesalth fecham no tile (32×16=512)', () => {
  const tex = read('../src/game3d/textures3d.js');
  assert.match(tex, /band < 32/, '32 bandas');
  assert.match(tex, /const y0 = band \* 16 - 8;/, 'período 16 px divide o tile');
});
