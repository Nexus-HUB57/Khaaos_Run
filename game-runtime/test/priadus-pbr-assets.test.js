// Regressões dos mapas PBR de Priadus: assets compactos, integração headless,
// cavidade de pitcher, superfícies de fauna/flora e placements determinísticos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildScene } from '../src/game3d/world3d.js';
import { carnivorePlacements } from '../src/game3d/vegetation3d.js';
import { priadusPbrMaterial } from '../src/game3d/textures3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';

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

const seed = 'priadus-pbr-regression-2026';
const scene = buildScene(seed, 'Priadus', null, 'low').scene;
const textureDir = new URL('../public/assets/textures/priadus/', import.meta.url);
const requiredMaps = [
  'pitcher-leaf-albedo.jpg', 'pitcher-leaf-normal.png', 'pitcher-leaf-roughness.png',
  'crocodile-scales-albedo.jpg', 'crocodile-scales-normal.png', 'crocodile-scales-roughness.png',
];

test('Priadus PBR: albedo, normal e roughness existem nos dois conjuntos compactos', () => {
  for (const filename of requiredMaps) {
    const bytes = readFileSync(new URL(filename, textureDir));
    assert.ok(bytes.length > 1000, `${filename}: asset não vazio`);
  }
  assert.deepEqual(priadusPbrMaterial('pitcher-leaf').userData.pbrMaps, {
    albedo: '/assets/textures/priadus/pitcher-leaf-albedo.jpg',
    normal: '/assets/textures/priadus/pitcher-leaf-normal.png',
    roughness: '/assets/textures/priadus/pitcher-leaf-roughness.png',
  });
  assert.deepEqual(priadusPbrMaterial('crocodile-scales').userData.pbrMaps, {
    albedo: '/assets/textures/priadus/crocodile-scales-albedo.jpg',
    normal: '/assets/textures/priadus/crocodile-scales-normal.png',
    roughness: '/assets/textures/priadus/crocodile-scales-roughness.png',
  });
});

test('Priadus PBR: a cena aplica mapas às superfícies de jacaré e flora e mantém a boca do pitcher', () => {
  const assets = new Set();
  let interiors = 0, basins = 0;
  scene.traverse((object) => {
    if (object.name === 'priadus-pitcher-interior') interiors++;
    if (object.name === 'priadus-pitcher-basin') basins++;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (material?.userData?.pbrAsset) assets.add(material.userData.pbrAsset);
    }
  });
  assert.ok(assets.has('pitcher-leaf'), 'material PBR da flora presente na cena');
  assert.ok(assets.has('crocodile-scales'), 'material PBR da fauna presente na cena');
  const pitcherCount = scene.userData.carniflora?.counts?.pitcher ?? 0;
  assert.ok(pitcherCount > 0, 'pitchers do plano Priadus continuam presentes');
  assert.equal(interiors, pitcherCount, 'cada pitcher tem parede interna escura');
  assert.equal(basins, pitcherCount, 'cada pitcher tem fundo visível');
});

test('Priadus PBR: geração de materiais não altera determinismo dos placements de flora', () => {
  const layout = getWorldLayout(seed, 'Priadus');
  const first = carnivorePlacements(layout, 'Priadus');
  const second = carnivorePlacements(layout, 'Priadus');
  assert.deepEqual(second, first);
  assert.equal(first.counts.pitcher, 7);
  assert.equal(first.counts.snapTrap, 5);
});
