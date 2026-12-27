// Khaaos Run — APACHE FORJADO ATRAVESSA A ARUKHEEA (Lucas 2026-12-26:
// foto no G100 do helicóptero-bolha no heliporto — "Bem melhor que esse
// rs" sobre o preview do Apache; autorizou atravessar substituindo esse
// helicóptero). Este guarda trava:
//   1. o GLB forjado (Forge PR #32) pousado em public/assets/models com
//      nome curto apache.glb, bytes idênticos aos medidos na Forge
//      (411.740 B, SHA-256 518c5821…1633ad8d) e registrado no loader;
//   2. travessia nos DOIS helicópteros de Arukheea (vitrine da prisão +
//      dressing do distrito 1 — teto Forge de 2 instâncias simultâneas):
//      slot noMerge com fallback procedural visível até o GLB pousar;
//      sem GLB (node), nada some;
//   3. escala de guerra normalizada (comprimento-alvo único, nunca o
//      brinquedo de rotor 2,6 m) e nenhum slot em outro mundo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildScene } from '../src/game3d/world3d.js';
import { APACHE_MODEL, APACHE_TARGET_LENGTH, applyForgedApache } from '../src/game3d/assets3d.js';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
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

test('Apache · GLB forjado pousado byte a byte (Forge #32) e registrado no loader', () => {
  assert.equal(APACHE_MODEL, 'apache');
  const buf = readFileSync(new URL('../public/assets/models/apache.glb', import.meta.url));
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', 'apache.glb é GLB binário');
  assert.equal(buf.length, 411740, 'bytes medidos na Forge');
  assert.equal(
    createHash('sha256').update(buf).digest('hex'),
    '518c5821f78b3dae414c42a6bde6e65c5ee872448907ebb4835e989c1633ad8d',
    'SHA-256 idêntico ao asset forjado (sem substituto inventado)',
  );
});

test('Apache · os dois helicópteros de Arukheea viram slot com fallback visível', async () => {
  const { scene } = buildScene(555, 'Arukheea', null, 'high');
  const slots = [];
  scene.traverse((o) => { if (o.name === 'arukheea-apache-slot') slots.push(o); });
  assert.equal(slots.length, 2, 'vitrine da prisão + dressing do distrito (teto Forge: 2 instâncias)');
  for (const slot of slots) {
    assert.equal(slot.userData.noMerge, true, 'fallback fora da fusão estática até o GLB pousar');
    assert.ok(slot.children.length >= 1, 'procedural presente como fallback');
    assert.ok(slot.children.every((c) => c.visible), 'fallback visível antes do GLB');
    assert.equal(slot.userData.apacheApplied ?? null, null, 'nada aplicado antes do fetch');
  }
  // em node o fetch do GLB falha: applyForgedApache resolve 0 e o fallback fica
  const applied = await applyForgedApache(slots[0]);
  assert.equal(applied, 0, 'sem rede/asset, o slot não é apagado');
  assert.ok(slots[0].children.every((c) => c.visible), 'fallback permanece');
  // outro mundo não ganha Apache de Arukheea
  const other = buildScene(555, 'Ckesalth', null, 'low').scene;
  let stray = 0;
  other.traverse((o) => { if (o.name === 'arukheea-apache-slot') stray++; });
  assert.equal(stray, 0, 'Ckesalth sem slot de Apache');
});

test('Apache · escala de guerra normalizada (nunca o brinquedo)', () => {
  // GLB forjado: bbox 14,07 × 4,35 × 16,56 m. Alvo 8,4 m de comprimento
  // total (rotor Ø~7,1 m, altura ~2,2 m) — cabe no heliporto da prisão
  // sem dwarf no keep e lê aeronave de guerra ao lado do jogador,
  // contra o procedural de rotor 2,6 m / corpo-bolha Ø1 m.
  assert.equal(APACHE_TARGET_LENGTH, 8.4);
});
