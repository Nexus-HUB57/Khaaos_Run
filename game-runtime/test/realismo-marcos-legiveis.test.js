// Khaaos Run — marcos heróis legíveis a 100 m (auditoria Fase 2.2, regra 3:
// "três marcos nomeáveis visíveis a 100 m" por mundo, sem HUD). Trava o
// contrato de legibilidade: silhueta angular, altura mínima, sobrevivência
// à névoa do próprio mundo e paridade low/high (marco nunca encolhe por FPS).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import {
  HERO_LANDMARKS, LANDMARK_LEGIBILITY, landmarkAngularDeg, fogTransmittance,
} from '../src/game3d/worldmarks3d.js';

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

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

function landmarkBox(scene, name) {
  const found = [];
  scene.traverse((o) => { if (o.name === name) found.push(o); });
  assert.ok(found.length >= 1, `marco ${name} presente`);
  // melhor exemplar (maior silhueta) quando o nome repete (torres, bunkers)
  let best = null;
  for (const obj of found) {
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    box.getSize(size);
    const score = Math.max(size.y, size.x, size.z);
    if (!best || score > best.score) best = { obj, size, score };
  }
  return best;
}

test('helpers puros: ângulo e transmitância da névoa', () => {
  assert.equal(landmarkAngularDeg(0), 0);
  assert.ok(Math.abs(landmarkAngularDeg(100, 100) - 45) < 1e-9);
  assert.ok(landmarkAngularDeg(7, 100) >= LANDMARK_LEGIBILITY.minAngularDeg);
  assert.equal(fogTransmittance(0, 100), 1);
  assert.ok(fogTransmittance(0.0036, 100) >= LANDMARK_LEGIBILITY.minFogTransmittance);
  assert.ok(fogTransmittance(0.01, 100) < LANDMARK_LEGIBILITY.minFogTransmittance);
});

test('registro: 5 mundos, pelo menos 3 marcos nomeáveis cada', () => {
  assert.deepEqual(Object.keys(HERO_LANDMARKS).sort(), [...WORLDS].sort());
  for (const id of WORLDS) {
    assert.ok(HERO_LANDMARKS[id].length >= LANDMARK_LEGIBILITY.minPerWorld, `${id}: >= 3 marcos`);
    assert.equal(new Set(HERO_LANDMARKS[id]).size, HERO_LANDMARKS[id].length, `${id}: sem duplicados`);
  }
});

test('legibilidade a 100 m em todos os mundos, igual no low e no high', () => {
  for (const id of WORLDS) {
    const heights = {};
    for (const tier of ['low', 'high']) {
      const { scene } = buildScene(1234, id, null, tier);
      scene.updateMatrixWorld(true);
      const density = scene.fog?.density ?? 0;
      assert.ok(
        fogTransmittance(density) >= LANDMARK_LEGIBILITY.minFogTransmittance,
        `${id}/${tier}: névoa ${density} deixa o marco legível a 100 m`,
      );
      for (const name of HERO_LANDMARKS[id]) {
        const { obj, size } = landmarkBox(scene, name);
        assert.ok(size.y >= LANDMARK_LEGIBILITY.minHeightM,
          `${id}/${tier} ${name}: altura ${size.y.toFixed(1)} m >= ${LANDMARK_LEGIBILITY.minHeightM} m`);
        const angular = landmarkAngularDeg(Math.max(size.y, size.x, size.z));
        assert.ok(angular >= LANDMARK_LEGIBILITY.minAngularDeg,
          `${id}/${tier} ${name}: silhueta ${angular.toFixed(1)}° a 100 m >= ${LANDMARK_LEGIBILITY.minAngularDeg}°`);
        let meshes = 0;
        obj.traverse((o) => {
          if (!o.isMesh) return;
          meshes++;
          assert.ok(o.userData.noCull, `${id}/${tier} ${name}: mesh nunca cullado`);
        });
        assert.ok(meshes >= 1, `${id}/${tier} ${name}: tem geometria`);
        (heights[name] ??= {})[tier] = size.y;
      }
    }
    for (const name of HERO_LANDMARKS[id]) {
      assert.ok(Math.abs(heights[name].low - heights[name].high) < 0.01,
        `${id} ${name}: mesma altura no low e no high (marco não encolhe por FPS)`);
    }
  }
});

test('Priadus: templo Angkor com torres prasat e escadaria (gap 3 da F2.2)', () => {
  const { scene } = buildScene(1234, 'Priadus', null, 'high');
  scene.updateMatrixWorld(true);
  const central = scene.getObjectByName('priadus-temple-prasat-central');
  assert.ok(central, 'prasat central presente');
  const corners = [];
  scene.traverse((o) => { if (o.name === 'priadus-temple-prasat') corners.push(o); });
  assert.equal(corners.length, 4, '4 prasat de canto');
  const stair = scene.getObjectByName('priadus-temple-stair');
  assert.ok(stair, 'escadaria presente');
  assert.equal(stair.children.length, 9, '9 degraus');
  const { size } = landmarkBox(scene, 'priadus-temple-angkor');
  assert.ok(size.y >= 15, `templo dominante: ${size.y.toFixed(1)} m de altura`);
  assert.ok(landmarkAngularDeg(size.y) >= 8, 'silhueta vertical >= 8° a 100 m');
});
