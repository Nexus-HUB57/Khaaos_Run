// Mochila fora do corpo (veredito Lucas 2026-12-20, BUILD 42d2b3d): no G100
// a mochila corria à frente/acima da cabeça ("parece uma corrida e a mochila
// tá ganhando"). Medido no rig real (animated-avatar-m-01, bind): spine1
// y=1,147 z=.035, spine2 y=1,291 z=.053, head y=1,490; a casca da mochila de
// gear nascia em z=.340 (29 cm atrás do eixo do peito) com topo em 1,60 m —
// acima da cabeça — e correndo o topo ia a 1,72 m. Causa: âncora no spine1
// com offset z duplicado (fit +.09 sobre peças já autorais em z≈.21).
// Guarda: rig sintético nas medidas reais do bind + ciclo de corrida
// amostrado (pitch/yaw aditivos da marcha) — a mochila fica nas costas,
// atrás do peito e abaixo da cabeça, em todos os quadros.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData() { return { data: new Uint8ClampedArray(4).fill(128) }; },
  putImageData() {},
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { syncHumanoidGear, humanGaitPose, poseHumanGait, HUMANOID_GEAR_TAGS } =
  await import('../src/game3d/humanoid3d.js');
const { buildGearMesh } = await import('../src/game3d/gear3d.js');
const { buildHumanoidCosmetics, resolveIdentityLook } =
  await import('../src/game3d/humanoidCosmetics3d.js');

// Rig sintético nas medidas REAIS do bind do animated-avatar-m-01 (metros do
// pivô, −Z frente): hips/spine/spine1/spine2/neck/head medidos na sonda.
function measuredRig() {
  const root = new THREE.Group();
  const mk = (name, parent, x, y, z) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    return b;
  };
  const hips = mk('hips', root, -.029, .902, .005);
  const spine = mk('spine', hips, .001, .101, .013);
  const spine1 = mk('spine1', spine, .001, .144, .017);
  const spine2 = mk('spine2', spine1, .001, .144, .018);
  const neck = mk('neck', spine2, .002, .144, .018);
  const head = mk('head', neck, 0, .055, .007);
  const bones = { hips, spine, spine1, spine2, neck, head };
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const bind = { q: {}, p: {}, l: {}, s: {} };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const pos = new THREE.Vector3(), scl = new THREE.Vector3();
  for (const [k, bone] of Object.entries(bones)) {
    bone.updateWorldMatrix(true, false);
    m.multiplyMatrices(rootInv, bone.matrixWorld);
    m.decompose(pos, q, scl);
    bind.q[k] = q.clone(); bind.p[k] = pos.clone();
    bind.l[k] = bone.quaternion.clone(); bind.s[k] = 1;
  }
  return { root, bones, bind };
}

function dressGear(body) {
  const head = new THREE.Object3D();
  const torso = new THREE.Object3D();
  for (const [kind, lvl, parent] of [['helmet', 3, head], ['vest', 4, torso], ['pack', 3, torso]]) {
    const g = buildGearMesh(kind, lvl, { batchStatic: false });
    g.name = HUMANOID_GEAR_TAGS[kind];
    parent.add(g);
  }
  return syncHumanoidGear(body, { head, torso });
}

test('mochila · gear ancora no PEITO (spine2), sem offset duplicado, abaixo da cabeça', () => {
  const body = measuredRig();
  assert.equal(dressGear(body), 3);
  const pack = body.root.getObjectByName(HUMANOID_GEAR_TAGS.pack);
  assert.ok(pack.parent === body.bones.spine2, `mochila vive no bone do peito (pai=${pack.parent?.name})`);
  body.root.updateMatrixWorld(true);
  const shell = pack.getObjectByName('pack_shell');
  const shellW = shell.getWorldPosition(new THREE.Vector3());
  const chestW = body.bones.spine2.getWorldPosition(new THREE.Vector3());
  const headW = body.bones.head.getWorldPosition(new THREE.Vector3());
  const dz = shellW.z - chestW.z;
  assert.ok(dz > .10 && dz < .24, `casca atrás do peito sem flutuar (dz=${dz.toFixed(3)})`);
  const box = new THREE.Box3().setFromObject(pack);
  assert.ok(box.max.y < headW.y, `topo da mochila abaixo da cabeça (${box.max.y.toFixed(2)} < ${headW.y.toFixed(2)})`);
  assert.ok(box.min.y > .80, `base da mochila acima do quadril (${box.min.y.toFixed(2)})`);
});

test('mochila · ciclo de corrida amostrado: nunca passa da cabeça nem vem à frente', () => {
  const body = measuredRig();
  dressGear(body);
  const pack = body.root.getObjectByName(HUMANOID_GEAR_TAGS.pack);
  const shell = pack.getObjectByName('pack_shell');
  const rest = new Map(Object.entries(body.bones).map(([k, b]) => [k, b.quaternion.clone()]));
  for (let i = 0; i < 16; i++) {
    for (const [k, b] of Object.entries(body.bones)) b.quaternion.copy(rest.get(k));
    const pose = humanGaitPose({ phase: i / 16, sn: 1, t: i / 16, locomotion: 1, armed: true });
    poseHumanGait(body, pose);
    body.root.updateMatrixWorld(true);
    const shellW = shell.getWorldPosition(new THREE.Vector3());
    const chestW = body.bones.spine2.getWorldPosition(new THREE.Vector3());
    const headW = body.bones.head.getWorldPosition(new THREE.Vector3());
    const box = new THREE.Box3().setFromObject(pack);
    assert.ok(shellW.z > chestW.z + .05, `quadro ${i}: casca atrás do peito (dz=${(shellW.z - chestW.z).toFixed(3)})`);
    // headW é o BONE da cabeça (base do crânio); o topo do crânio fica ~.3 m
    // acima. Correndo inclinado, o canto superior da mochila sobe — o teto
    // é não passar da altura da cabeça em pé (bind 1,49 + folga).
    assert.ok(box.max.y < headW.y + .20, `quadro ${i}: topo não ganha da cabeça (${box.max.y.toFixed(2)} vs ${headW.y.toFixed(2)})`);
  }
});

test('mochila · cosmética de identidade também ancora no peito (spine2)', () => {
  const body = measuredRig();
  const look = resolveIdentityLook('OP_MALE_VANGUARD'); // pack: true
  const kit = buildHumanoidCosmetics(look);
  assert.equal(kit.attach(body), true);
  const packBody = body.root.getObjectByName('pack_body');
  assert.ok(packBody.parent === body.bones.spine2, `mochila cosmética no peito (pai=${packBody.parent?.name})`);
  body.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(packBody);
  const headW = body.bones.head.getWorldPosition(new THREE.Vector3());
  assert.ok(box.max.y < headW.y, `topo cosmético abaixo da cabeça (${box.max.y.toFixed(2)})`);
});
