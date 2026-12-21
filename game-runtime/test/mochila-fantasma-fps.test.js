// Veredito Lucas 2026-12-21 18:54 -03 (prints moto g100, Barburhen):
// "Mochila fantasma e primeira pessoa do além ... tá meio mórbido".
// Causas medidas: mãos do rig FPS a (-.30/+.30, -.77, -.22) e arma em
// (.17, -.19, -.80) — mãos 58 cm abaixo e 58 cm atrás do grip, fora do
// quadro; peitoral cápsula grande no centro inferior (massas amarelas);
// câmera TPS deitado com shoulder .75 jogava o corpo p/ a esquerda em
// retrato e o corpo escuro alinhado ao eixo sumia, sobrando a mochila.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  bezierCurveTo() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, fillText() {},
  setTransform() {}, drawImage() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4).fill(128) }; },
  putImageData() {}, createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { createFirstPersonRig, createWeaponModel, fitFirstPersonWeapon, createOperative, animateOperative } =
  await import('../src/game3d/entities3d.js');
const { tpsProneCamera } = await import('../src/game3d/cull3d.js');

const GRIP = { g19: [0, -.1, .04], sucata: [0, -.06, -.1], default: [0, -.11, .12] };
const SUPPORT = {
  g19: [0, -.045, -.12], mp5: [0, -.055, -.26], m4: [0, -.055, -.30],
  ar47: [0, -.065, -.30], barrett: [0, -.055, -.44], shotgun: [0, -.05, -.40],
  lmg: [0, -.025, -.30], pulse: [0, -.035, -.24], sucata: [0, 0, -.35],
};
const world = (obj, local = [0, 0, 0]) => obj.localToWorld(new THREE.Vector3(...local));

test('FPS soldado: mão direita no grip e esquerda no apoio, toda arma', () => {
  assert.equal(typeof fitFirstPersonWeapon, 'function', 'fitFirstPersonWeapon exportado');
  for (const id of Object.keys(SUPPORT)) {
    const rig = createFirstPersonRig({ vest: '#F97316' });
    const weapon = createWeaponModel(id);
    rig.add(weapon.group);
    const fit = fitFirstPersonWeapon(rig, weapon.group, id);
    rig.updateMatrixWorld(true);
    const handR = world(rig.userData.hands.armR.group);
    const handL = world(rig.userData.hands.armL.group);
    const grip = world(weapon.group, GRIP[id] ?? GRIP.default);
    assert.ok(handR.distanceTo(grip) < .035,
      `${id}: mão direita a ${handR.distanceTo(grip).toFixed(3)} m do grip (soldada)`);
    const support = world(weapon.group, SUPPORT[id]);
    // apoio pode ser clampado p/ alcance do braço (barrett), nunca órfão
    assert.ok(handL.distanceTo(support) < .16,
      `${id}: mão esquerda a ${handL.distanceTo(support).toFixed(3)} m do apoio`);
    assert.ok(fit.handR && fit.handL, `${id}: fit reporta os alvos das mãos`);
    // cano p/ frente (-Z) e arma no quadro inferior direito, não placa central
    const muzzle = world(weapon.group, [0, 0, -.5]);
    assert.ok(muzzle.z < grip.z - .3, `${id}: cano aponta p/ frente`);
    assert.ok(weapon.group.position.x > .05 && weapon.group.position.x < .3, `${id}: arma à direita da mira`);
    assert.ok(weapon.group.position.z > -.75 && weapon.group.position.z < -.35,
      `${id}: viewmodel perto (z=${weapon.group.position.z.toFixed(2)}), sem placa distante`);
  }
});

test('FPS legível no G100: mãos/arma no quadro, peitoral só na borda inferior', () => {
  for (const [W, H] of [[360, 800], [800, 360]]) {
    const rig = createFirstPersonRig({ vest: '#EAB308' });
    const weapon = createWeaponModel('g19');
    rig.add(weapon.group);
    fitFirstPersonWeapon(rig, weapon.group, 'g19');
    const cam = new THREE.PerspectiveCamera(68, W / H, .05, 50);
    cam.add(rig); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    const ndc = (v) => v.clone().project(cam);
    for (const side of ['armR', 'armL']) {
      const p = ndc(world(rig.userData.hands[side].group));
      assert.ok(Math.abs(p.x) < .92 && p.y > -.95 && p.y < .2,
        `${W}x${H} ${side} no quadro (ndc ${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
    }
    const chest = rig.children.find((o) => o.userData?.fpChest);
    assert.ok(chest, 'peitoral identificado');
    const box = new THREE.Box3().setFromObject(chest);
    const top = ndc(new THREE.Vector3(0, box.max.y, box.max.z));
    assert.ok(top.y < -.72, `${W}x${H} peitoral só na borda inferior (topo ndc y=${top.y.toFixed(2)})`);
  }
});

test('rastejo TPS: corpo centrado e legível em retrato, sem enterrar', () => {
  const pc = tpsProneCamera({ prone: true, ads: false });
  assert.ok(pc.shoulder <= .35, `shoulder deitado ${pc.shoulder} (corpo não foge p/ esquerda)`);
  assert.ok(pc.lift >= .95, `lift ${pc.lift} vê o comprimento do corpo`);
  const { group, parts } = createOperative({ vest: '#F97316' });
  for (let i = 0; i < 90; i++) {
    animateOperative(parts, { t: i / 60, speedNorm: .25, prone: true, dt: 1 / 60 });
  }
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  assert.ok(box.min.y >= -.13, `nada enterrado (minY ${box.min.y.toFixed(2)})`);
  assert.ok(box.max.x - box.min.x > .95, `corpo espalhado lê (largura ${(box.max.x - box.min.x).toFixed(2)} m)`);
  for (const [W, H] of [[360, 800], [800, 360]]) {
    const shoulder = .75 * pc.shoulder;
    const cam = new THREE.PerspectiveCamera(62, W / H, .1, 500);
    cam.position.set(shoulder, Math.max(.4, .6 + pc.lift), pc.dist);
    cam.lookAt(shoulder, pc.lookLift, -30);
    cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    const center = box.getCenter(new THREE.Vector3()).project(cam);
    assert.ok(Math.abs(center.x) < .38, `${W}x${H} corpo centrado (ndc x=${center.x.toFixed(2)})`);
    assert.ok(center.y > -.85 && center.y < .1, `${W}x${H} corpo no quadro (ndc y=${center.y.toFixed(2)})`);
  }
});
