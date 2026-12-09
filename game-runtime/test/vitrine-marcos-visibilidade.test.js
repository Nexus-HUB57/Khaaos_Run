// Khaaos Run — BUG 2 (reteste ao vivo 09-12): VITRINE DO CIGKV E MARCOS DE
// CKESALTH NUNCA VISTOS AO VIVO.
//
// A investigação (sim real + buildScene + passe de culling replicado)
// provou 4 causas independentes, nenhuma delas "build defasado":
//
// Causa 1 (yaw invertido, CIGKV + Ckesalth): a pose de pouso/desembarque
// usava yaw = atan2(-x,-z) — que olha RADIALMENTE PARA FORA (o comentário
// "olhando para o centro" estava certo, a fórmula estava invertida) — e,
// pior, a pose yaw morria no step seguinte (sim3d #stepActor sobrescreve
// yaw com input.yaw, que nascia 0 e que o cliente nunca sincronizava).
// Em Ckesalth o spawn com yaw 0 olhava 123° fora do centro: o vilarejo a
// 54 m ficava ATRÁS do jogador e NENHUM herói entrava no frustum inicial.
//
// Causa 2 (culling, Ckesalth): só os heróis tinham propagateNoCull — os
// marcos do anel (mesas/colunas/tocha/dunas) eram escondidos pelo passe a
// 4 Hz como props (110 m), porque a distância efetiva de um InstancedMesh
// é medida até a origem do grupo (0,0,0). Do spawn (148 m do centro) tudo
// estava culled; só a chama da tocha (y 18,6 ≥ landmarkY) escapava.
// CIGKV/Barburhen/Priadas/Arukheea já tinham propagateNoCull(group).
//
// Causa 3 (planar, CIGKV): anel e holowall da vitrine são PLANOS de frente
// para o spawn — do pouso real do trem (o jogador cai em qualquer direção
// ao redor do spawn) o anel era visto de perfil em 13% das seeds (fio de
// 1,1 m). O par cruzado (segundo toro/plano a 90°) garante ≥14 m de
// largura aparente de qualquer direção horizontal.
//
// Causa 4 (chama, Ckesalth): a lagoa é um disco PLANO — do solo, a 221 m
// com 28% de névoa, só as chamas a denunciam, e com 3,2 m elas subtendiam
// 0,8°. As chamas agora têm 5 m.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { buildScene } from '../src/game3d/world3d.js';
import { KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { faceCenterYaw, trainRoute, safeJumpPose, trainDoorJumpPose, platformSlotPose, wagonOfIndex, wagonSeatOfIndex } from '../src/shared/zuTrain.js';
import { arenaRingStartFor } from '../src/game3d/safeZone.js';

const DT = 1 / 30;
const idle = () => ({ ...DEFAULT_INPUT });
const fwd = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
const offAxis = (from, yaw, to) => {
  const f = fwd(yaw);
  const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1;
  return Math.acos(Math.max(-1, Math.min(1, (f.x * dx + f.z * dz) / l))) * 180 / Math.PI;
};
// câmera do olhar: olho em (x, 1.62, z), yaw dado (0 = -Z, para o centro no CIGKV)
function frustumAt(x, y, z, yaw, aspect = 16 / 9) {
  const cam = new THREE.PerspectiveCamera(62, aspect, 0.1, 1200);
  cam.position.set(x, y, z);
  cam.lookAt(x - Math.sin(yaw) * 40, y, z - Math.cos(yaw) * 40);
  cam.updateMatrixWorld(true);
  const frustum = new THREE.Frustum();
  frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  return frustum;
}
const inFrustum = (frustum, obj) => {
  let hit = false;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (frustum.intersectsObject(o)) hit = true;
  });
  return hit;
};
// stub de canvas 2D (mesmo dos testes de marcos — buildScene precisa de document)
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
const SEED = 555;
const cigkvScene = () => buildScene(SEED, 'CIGKV', null, 'low').scene;
const ckesalthScene = () => buildScene(SEED, 'Ckesalth', null, 'low').scene;

// ══════════════════════════════════════════════════════════════════════════
// 1. YAW PARA O CENTRO — a fórmula (regressão da inversão)
// ══════════════════════════════════════════════════════════════════════════

test('BUG 2 · yaw: faceCenterYaw olha para o centro (0,0) a partir de qualquer spawn', () => {
  for (const s of Object.values(SCENARIOS)) {
    const yaw = faceCenterYaw(s.playerSpawn.x, s.playerSpawn.z);
    const off = offAxis(s.playerSpawn, yaw, { x: 0, z: 0 });
    assert.ok(off < 1, `${s.id}: off-axis ao centro ${off.toFixed(2)}° (<1°)`);
    // a fórmula antiga invertida olhava para fora (regressão pinada):
    const oldYaw = Math.atan2(-s.playerSpawn.x, -s.playerSpawn.z);
    const oldOff = offAxis(s.playerSpawn, oldYaw, { x: 0, z: 0 });
    if (Math.hypot(s.playerSpawn.x, s.playerSpawn.z) > 1) {
      assert.ok(oldOff > 170, `${s.id}: a fórmula antiga olhava para fora (${oldOff.toFixed(0)}°)`);
    }
  }
});

test('BUG 2 · yaw: poses do trem (salto/desembarque) olham para o centro em qualquer seed', () => {
  const spawn = SCENARIOS.CIGKV.playerSpawn;
  const safeR = arenaRingStartFor('CIGKV') - 15;
  for (let sh = 0; sh < 360; sh += 30) {
    const route = trainRoute(spawn, sh);
    for (const t of [8000, 12000, 16000]) {
      const pose = safeJumpPose(t, route, 0, safeR);
      assert.ok(offAxis(pose, pose.yaw, { x: 0, z: 0 }) < 1, `safeJumpPose t=${t} seedHash=${sh}: yaw olha p/ o centro`);
      const dj = trainDoorJumpPose(t, route);
      assert.ok(offAxis(dj, dj.yaw, { x: 0, z: 0 }) < 1, `trainDoorJumpPose t=${t} seedHash=${sh}: yaw olha p/ o centro`);
    }
    const slot = platformSlotPose(route, wagonOfIndex(0), wagonSeatOfIndex(0), 0);
    assert.ok(offAxis(slot, slot.yaw, { x: 0, z: 0 }) < 1, `platformSlotPose seedHash=${sh}: yaw olha p/ o centro`);
  }
});

test('BUG 2 · yaw: o jogador nasce olhando para o centro em cada mundo (sim)', () => {
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const sim = new KhaaosSim3D({ seed: 'yaw-spawn', botCount: 0, scenarioId: id });
    const p = sim.player;
    const yaw = faceCenterYaw(p.x, p.z);
    assert.ok(Math.abs(p.yaw - yaw) < 1e-9, `${id}: spawn yaw = faceCenterYaw (${p.yaw.toFixed(3)} vs ${yaw.toFixed(3)})`);
    assert.ok(offAxis(p, p.yaw, { x: 0, z: 0 }) < 1, `${id}: olhar inicial para o centro`);
  }
});

test('BUG 2 · yaw: salto de porta aos 8 s pousa olhando para o centro (sim real)', () => {
  for (const seed of ['seed-1', 'seed-7', 'seed-42', 'seed-99']) {
    const sim = new KhaaosSim3D({ seed, botCount: 0 });
    sim.start('rush');
    let jumped = false;
    for (let i = 0; i < 30 * 20 && !jumped; i++) { jumped = sim.doorJump(); if (!jumped) sim.step(idle(), DT); }
    assert.ok(jumped, `${seed}: salto de porta aconteceu`);
    // ler o yaw IMEDIATAMENTE: o próximo step sobrescreve com input.yaw
    const p = sim.player;
    assert.ok(offAxis(p, p.yaw, { x: 0, z: 0 }) < 2, `${seed}: pouso (${p.x.toFixed(0)},${p.z.toFixed(0)}) olha p/ o centro (off ${offAxis(p, p.yaw, { x: 0, z: 0 }).toFixed(1)}°)`);
  }
});

// ══════════════════════════════════════════════════════════════════════════
// 2. CIGKV — VITRINE VISTA DO POUSO REAL (não só do spawn)
// ══════════════════════════════════════════════════════════════════════════

test('BUG 2 · vitrine: anel cruzado + holowall cruzada existem, perpendiculares, ciano', () => {
  const scene = cigkvScene();
  scene.updateMatrixWorld(true);
  const ring = scene.getObjectByName('cigkv-vitrine-ring');
  const cross = scene.getObjectByName('cigkv-vitrine-ring-cross');
  assert.ok(ring && cross, 'anel + anel cruzado presentes');
  assert.ok(Math.abs(Math.abs(cross.rotation.y - ring.rotation.y) - Math.PI / 2) < 1e-6, 'anel cruzado a 90° do anel');
  assert.equal(cross.material, ring.material, 'mesmo material ciano (sem textura nova)');
  assert.equal(cross.material.emissive?.getHexString?.(), '00e5ff', 'anel cruzado CIANO #00E5FF');
  assert.ok(Math.abs(cross.position.y - 10) < 1e-9 && Math.abs(cross.position.x - ring.position.x) < 1e-9, 'anel cruzado no mesmo centro do anel');
  const holo = scene.getObjectByName('cigkv-vitrine-holowall');
  const holoCross = scene.getObjectByName('cigkv-vitrine-holowall-cross');
  assert.ok(holo && holoCross, 'holowall + holowall cruzada presentes');
  assert.ok(Math.abs(Math.abs(holoCross.rotation.y - holo.rotation.y) - Math.PI / 2) < 1e-6, 'holowall cruzada a 90°');
  assert.equal(holoCross.material, holo.material, 'mesmo material holográfico (pulsa junto)');
  assert.equal(scene.userData.worldMarks.counts.vitrineRingCross, 1, 'contagem vitrineRingCross = 1 (a original segue 1)');
  assert.equal(scene.userData.worldMarks.counts.vitrineHolowallCross, 1, 'contagem vitrineHolowallCross = 1');
  assert.equal(scene.userData.worldMarks.counts.vitrineRing, 1, 'vitrineRing original intacta');
});

test('BUG 2 · vitrine: do pouso real (salto 8 s, olhar p/ o centro) o anel NUNCA é um fio', () => {
  const scene = cigkvScene();
  scene.updateMatrixWorld(true);
  const ring = scene.getObjectByName('cigkv-vitrine-ring');
  const cross = scene.getObjectByName('cigkv-vitrine-ring-cross');
  const safeR = arenaRingStartFor('CIGKV') - 15;
  const spawn = SCENARIOS.CIGKV.playerSpawn;
  // largura aparente = 20 m × |cos(ângulo entre a visada e a normal do anel)|
  const apparent = (from, normal) => {
    const d = { x: ring.position.x - from.x, z: ring.position.z - from.z };
    const dl = Math.hypot(d.x, d.z) || 1;
    const nl = Math.hypot(normal.x, normal.z) || 1;
    return 20 * Math.abs((d.x * normal.x + d.z * normal.z) / (dl * nl));
  };
  let worst = Infinity;
  for (let sh = 0; sh < 360; sh += 10) {
    const route = trainRoute(spawn, sh);
    const pose = safeJumpPose(8000, route, 0, safeR);
    const n1 = { x: -Math.sin(ring.rotation.y), z: -Math.cos(ring.rotation.y) };
    const n2 = { x: -Math.sin(cross.rotation.y), z: -Math.cos(cross.rotation.y) };
    worst = Math.min(worst, Math.max(apparent(pose, n1), apparent(pose, n2)));
  }
  assert.ok(worst >= 14, `pior largura aparente do anel (anel ou cruzado) no pouso 8 s: ${worst.toFixed(1)} m (≥14 m — nunca um fio)`);
});

test('BUG 2 · vitrine: do pouso real e do desembarque, com o olhar p/ o centro, o anel está no frustum', () => {
  const scene = cigkvScene();
  scene.updateMatrixWorld(true);
  const ring = scene.getObjectByName('cigkv-vitrine-ring');
  const seeds = ['seed-1', 'seed-7', 'seed-42', 'seed-99', 'seed-123', 'seed-2026', 'seed-5', 'seed-11', 'seed-17', 'seed-23', 'seed-31', 'seed-77'];
  let jumpHits = 0, disembarkHits = 0;
  for (const seed of seeds) {
    // salto de porta aos 8 s (o pouso do jogo real)
    const sim = new KhaaosSim3D({ seed, botCount: 0 });
    sim.start('rush');
    let jumped = false;
    for (let i = 0; i < 30 * 20 && !jumped; i++) { jumped = sim.doorJump(); if (!jumped) sim.step(idle(), DT); }
    assert.ok(jumped, `${seed}: salto aconteceu`);
    const p = sim.player;
    const yaw = faceCenterYaw(p.x, p.z); // o olhar que o cliente aplica no pouso
    if (inFrustum(frustumAt(p.x, 1.62, p.z, yaw), ring)) jumpHits++;
    // desembarque do vagão 0 (16 s, sem saltar)
    const sim2 = new KhaaosSim3D({ seed, botCount: 0 });
    sim2.start('rush');
    for (let i = 0; i < 30 * 25 && sim2.player.trainOnboard; i++) sim2.step(idle(), DT);
    const p2 = sim2.player;
    const yaw2 = faceCenterYaw(p2.x, p2.z);
    if (inFrustum(frustumAt(p2.x, 1.62, p2.z, yaw2), ring)) disembarkHits++;
  }
  assert.ok(jumpHits >= 8, `anel no frustum no salto 8 s: ${jumpHits}/${seeds.length} (≥8)`);
  assert.equal(disembarkHits, seeds.length, `anel no frustum no desembarque: ${disembarkHits}/${seeds.length}`);
});

// ══════════════════════════════════════════════════════════════════════════
// 3. CKESALTH — MARCOS DO ANEL SEM CULLING + HERÓIS NO OLHAR INICIAL
// ══════════════════════════════════════════════════════════════════════════

test('BUG 2 · ckesalth: TODOS os marcos do mundo são noCull (o anel não some mais)', () => {
  const scene = ckesalthScene();
  scene.updateMatrixWorld(true);
  const group = scene.getObjectByName('world-marks:Ckesalth');
  assert.ok(group, 'grupo world-marks:Ckesalth presente');
  const missing = [];
  group.traverse((o) => { if (o.isMesh && !o.userData.noCull) missing.push(o.name); });
  assert.deepEqual(missing, [], `nenhum mesh do grupo sem noCull (faltando: ${missing.join(', ') || 'nenhum'})`);
  for (const name of ['ckesalth-mesa-bases', 'ckesalth-mesa-tops', 'ckesalth-distillation-columns', 'ckesalth-dunes']) {
    const o = scene.getObjectByName(name);
    assert.ok(o, `${name} presente`);
    assert.ok(o.userData.noCull, `${name} noCull (antes: culled a >118 m do centro)`);
  }
});

test('BUG 2 · ckesalth: do spawn, com o olhar p/ o centro, vila/lagoa/refinaria/resort estão no frustum', () => {
  const scene = ckesalthScene();
  scene.updateMatrixWorld(true);
  const spawn = SCENARIOS.CKESALTH.playerSpawn; // (125,-80)
  const yaw = faceCenterYaw(spawn.x, spawn.z);
  const frustum = frustumAt(spawn.x, 1.62, spawn.z, yaw);
  for (const name of ['ckesalth-bedouin-village', 'ckesalth-oil-lagoon', 'ckesalth-refinery', 'ckesalth-resort']) {
    const o = scene.getObjectByName(name);
    assert.ok(o, `${name} presente`);
    assert.ok(inFrustum(frustum, o), `${name} no frustum do olhar inicial p/ o centro`);
  }
  // o vilarejo (54 m) é o marco mais próximo: quase no eixo do olhar
  const village = scene.getObjectByName('ckesalth-bedouin-village');
  const wp = new THREE.Vector3();
  village.getWorldPosition(wp);
  assert.ok(offAxis(spawn, yaw, wp) < 5, `vilarejo a ${offAxis(spawn, yaw, wp).toFixed(1)}° do eixo do olhar (<5°)`);
});

test('BUG 2 · ckesalth: chamas da lagoa maiores (5 m) e vivas', () => {
  const scene = ckesalthScene();
  const flames = [];
  scene.traverse((o) => { if (o.name === 'ckesalth-oil-lagoon-flame') flames.push(o); });
  assert.equal(flames.length, 3, '3 chamas sobre a lagoa');
  for (const f of flames) {
    assert.equal(f.geometry.parameters.height, 5, 'chama de 5 m (era 3,2 m — invisível a 221 m)');
    assert.equal(f.geometry.parameters.radius, 1.4, 'chama de 1,4 m de raio');
    assert.equal(f.material.emissive?.getHexString?.(), 'ff6a00', 'chama laranja-chama #FF6A00');
  }
});

// ══════════════════════════════════════════════════════════════════════════
// 4. CLIENTE — o snap de olhar no pouso existe no código (fonte)
// ══════════════════════════════════════════════════════════════════════════

test('BUG 2 · cliente: main3d aplica o olhar p/ o centro no pouso e no spawn', () => {
  const src = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  assert.ok(src.includes('yaw: faceCenterYaw(this.scenario.playerSpawn.x, this.scenario.playerSpawn.z)'), 'input inicial nasce olhando p/ o centro');
  assert.ok(src.includes('this.input.yaw = faceCenterYaw(p.x, p.z);'), 'salto de porta aplica o olhar p/ o centro');
  assert.ok(src.includes('this.input.yaw = faceCenterYaw(this.sim.player.x, this.sim.player.z);'), 'desembarque aplica o olhar p/ o centro');
  assert.ok(src.includes('faceCenterYaw'), 'faceCenterYaw importado no cliente');
});
