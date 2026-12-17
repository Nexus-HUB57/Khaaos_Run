// Khaaos Run — Fase 72 — VIAGEM HABITADA: anatomia do passageiro SENTADO + POV interior.
//
// Fonte única: src/shared/zuRideFx.js (FUNÇÃO PURA de (seat, elapsedMs) —
// determinístico cliente ↔ apresentação, MESMA gramática da SSOT zuTrain/zuRideFx).
//
// Contratos pinados:
//   • OS 10 LUGARES: CAMERA_WAGON_SEATS é a FONTE ÚNICA (5 fileira −Z face +1,
//     5 lado da porta face −1, FRENTE A FRENTE) — trainRide3d não tem cópia local;
//   • ANATOMIA SENTADA (gramática Fase 9): pelve elíptica, coxas quase
//     horizontais, canelas verticais, pés no piso, braços pendendo à frente,
//     antebraços repousando na altura do braço da poltrona — 12 partes puras;
//   • DETERMINISMO: mesma entrada → mesmas matrizes; lugares NUNCA sincronizados;
//   • SEM NaN e DENTRO do vagão: todas as partes no envelope do salão;
//   • CONTRATOS F70 PRESERVADOS: _torsoIM (bob) e _headIM (yaw) intactos;
//   • CUSTO: 7 InstancedMesh novos (pelve/coxa/canela/pé/braço/antebraço/mão),
//     malha total dentro do orçamento ≤ 140 draw calls;
//   • POV INTERIOR: câmera nos olhos do lugar 0 (âmbar), olhar cruza o salão e
//     sai pela banda de janelas +Z; default permanece 'cinema' (contrato Task 53).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ZU_SEAT_ANATOMY, CAMERA_WAGON_SEATS, seatFacingOf, seatAnatomyPose, interiorEyeLocal,
} from '../src/shared/zuRideFx.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';
import { TrainRide } from '../src/game3d/trainRide3d.js';

const FLOOR = 4.2; // piso do vagão (trainRide3d FLOOR_Y)
const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const WAGON = { xHalf: 8.2, zHalf: 1.75 }; // envelope do salão (carcaça 16×3.4)

function makeScene() { return new THREE.Scene(); }

function collect(ride) {
  const meshes = [], instanced = [];
  ride.group.traverse((o) => {
    if (o.isInstancedMesh) instanced.push(o);
    else if (o.isMesh) meshes.push(o);
  });
  return { meshes, instanced };
}

// ---------- SSOT: os 10 lugares (fonte única) ----------

test('F72 — CAMERA_WAGON_SEATS: 10 lugares canônicos (5−Z face+1, 5+Z face−1), congelados', () => {
  assert.equal(CAMERA_WAGON_SEATS.length, ZU_TRAIN.WAGON_CAPACITY, '10 lugares do protocolo');
  for (let s = 0; s < 5; s++) {
    assert.equal(CAMERA_WAGON_SEATS[s].sz, -1.05, `lugar ${s} na fileira −Z`);
    assert.equal(CAMERA_WAGON_SEATS[s].face, 1, `lugar ${s} encara a porta (+Z)`);
  }
  for (let s = 5; s < 10; s++) {
    assert.equal(CAMERA_WAGON_SEATS[s].sz, 1.0, `lugar ${s} no lado da porta`);
    assert.equal(CAMERA_WAGON_SEATS[s].face, -1, `lugar ${s} encara a fileira −Z`);
  }
  assert.equal(seatFacingOf(0), 1);
  assert.equal(seatFacingOf(9), -1);
  assert.equal(seatFacingOf(-3), 1, 'clamp no primeiro lugar');
  assert.equal(seatFacingOf(42), -1, 'clamp no último lugar');
});

// ---------- SSOT: anatomia sentada (pura, determinística) ----------

test('F72 — seatAnatomyPose: determinística, sem NaN, 12 partes do lugar', () => {
  const a = seatAnatomyPose(3, 2500, FLOOR);
  const b = seatAnatomyPose(3, 2500, FLOOR);
  assert.deepEqual(a, b, 'mesma entrada → mesma pose');
  const expected = ['pelvis', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR',
    'upperArmL', 'upperArmR', 'forearmL', 'forearmR', 'handL', 'handR'];
  for (const key of expected) {
    assert.ok(a.parts[key], `parte ${key} presente`);
    for (const f of ['x', 'y', 'z', 'rx', 'ry', 'rz']) {
      assert.ok(Number.isFinite(a.parts[key][f]), `${key}.${f} finito`);
    }
  }
  assert.ok(a.breath && Number.isFinite(a.breath.bobY), 'respiração da SSOT embutida');
});

test('F72 — anatomia SENTADA: coxa quase horizontal, canela vertical, pé no piso, antebraço na altura do braço da poltrona', () => {
  for (let s = 0; s < 10; s++) {
    const { parts } = seatAnatomyPose(s, 4000, FLOOR);
    // coxas: rotação ≈ ±(π/2 + inclinação) — quase horizontais apontando à frente
    for (const k of ['thighL', 'thighR']) {
      assert.ok(Math.abs(Math.abs(parts[k].rx) - Math.PI / 2) < 0.6, `${k} de ${s} quase horizontal`);
    }
    // canelas: quase verticais
    for (const k of ['shinL', 'shinR']) {
      assert.ok(Math.abs(parts[k].rx) < 0.6, `${k} de ${s} quase vertical`);
    }
    // pés NO PISO
    for (const k of ['footL', 'footR']) {
      assert.ok(parts[k].y >= FLOOR && parts[k].y <= FLOOR + ZU_SEAT_ANATOMY.FOOT_H + 1e-9, `${k} de ${s} no piso`);
    }
    // pelve sentada sobre o coxim (não flutuando)
    assert.ok(parts.pelvis.y > FLOOR + .3 && parts.pelvis.y < FLOOR + .75, `pelve de ${s} assentada`);
    // antebraços: na altura do braço da poltrona (topo ≈ FLOOR+.59)
    for (const k of ['forearmL', 'forearmR']) {
      assert.ok(parts[k].y > FLOOR + .45 && parts[k].y < FLOOR + .75, `${k} de ${s} no apoio`);
    }
    // mãos à frente dos antebraços (direção face)
    const face = seatFacingOf(s);
    assert.ok(Math.sign(parts.handL.z - parts.forearmL.z) === face, `mão L de ${s} à frente (face ${face})`);
    // lugares do lado +Z (face −1) têm joelhos apontando −Z
    const knee = parts.shinL;
    assert.ok(Math.sign(knee.z - parts.thighL.z) === face, `joelho de ${s} aponta para a face`);
  }
});

test('F72 — respiração aplicada ao corpo superior; lugares NUNCA sincronizados', () => {
  const t0 = 2100;
  const pelvisY = (s) => seatAnatomyPose(s, t0, FLOOR).parts.pelvis.y;
  const thighY = (s) => seatAnatomyPose(s, t0, FLOOR).parts.thighL.y;
  const p0 = seatAnatomyPose(0, t0, FLOOR);
  const p0b = seatAnatomyPose(0, t0 + 1000 / ZU_SEAT_ANATOMY.BREATH_PHASE_STEP, FLOOR);
  // corpo superior respira (pelve acompanha o bob)
  const set = new Set();
  for (let s = 0; s < 10; s++) set.add(pelvisY(s).toFixed(6));
  assert.equal(set.size, 10, '10 pelves em fases distintas (nunca sincronizadas)');
  // pernas NÃO respiram (a coxa não sobe com o peito)
  assert.equal(thighY(0), seatAnatomyPose(0, t0 + 500, FLOOR).parts.thighL.y, 'pernas estáticas');
  assert.ok(Math.abs(p0.parts.pelvis.y - p0b.parts.pelvis.y) > 0, 'fase de respiração distinta entre amostras');
});

test('F72 — todas as partes DENTRO do envelope do salão (sem atravessar paredes/assentos)', () => {
  for (let s = 0; s < 10; s++) {
    for (const t of [0, 8000, ZU_TRAIN.ARRIVAL_MS]) {
      const { parts } = seatAnatomyPose(s, t, FLOOR);
      for (const [key, p] of Object.entries(parts)) {
        assert.ok(Math.abs(p.x) <= WAGON.xHalf, `${key} de ${s} dentro em X`);
        assert.ok(Math.abs(p.z) <= WAGON.zHalf + .35, `${key} de ${s} dentro em Z (${p.z})`);
        assert.ok(p.y >= FLOOR && p.y <= FLOOR + 1.62, `${key} de ${s} dentro em Y`);
      }
    }
  }
});

// ---------- Integração TrainRide ----------

test('F72 — TrainRide: 7 InstancedMesh novos com contagens canônicas (100/200) e cores de identidade', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  assert.equal(ride._pelvisIM.count, 100, '100 pelves (um por lugar do protocolo 10×10)');
  for (const im of [ride._thighIM, ride._shinIM, ride._footIM, ride._upperArmIM, ride._forearmIM, ride._handIM]) {
    assert.equal(im.count, 200, '2 instâncias por membro par × 100 lugares');
  }
  assert.ok(ride.collectors.heroUpperArm.instanceColor, 'braços com IDENTIDADE (colete do operativo)'); // P1.1: ocupados são herói
  assert.ok(ride.collectors.heroForearm.instanceColor, 'antebraços com IDENTIDADE (pele)');
  // geometria anatômica: tronco cônico elíptico, crânio oval, membros em cápsula
  // Upgrade avatares (2026-12-14): tronco FUNDIDO de operativo (peito +
  // colete + ombreiras + cinto + coldre) — não é mais o cilindro liso
  // metálico que lia como boneco; envelope humano preservado.
  ride._geo.torso.computeBoundingBox();
  const tb = ride._geo.torso.boundingBox;
  assert.ok(tb.max.x - tb.min.x > .7 && tb.max.x - tb.min.x < .85, 'tronco com ombreiras (largura de operativo equipado)');
  assert.ok(tb.max.y - tb.min.y > .8, 'tronco com gola/pescoço (altura além do cilindro)');
  assert.ok(ride.collectors.torso.material.metalness <= .1, 'tronco fosco de tecido/colete (não tubo metálico)');
  assert.equal(ride._geo.head.type, 'SphereGeometry', 'fim da cabeça-caixa');
  assert.equal(ride._geo.thigh.type, 'CapsuleGeometry', 'membros em cápsula (gramática Fase 9)');
  const { instanced } = collect(ride);
  assert.ok(instanced.length >= 35, `≥ 35 InstancedMesh (28 do F71 + 7 novos) — ${instanced.length}`);
  assert.ok(instanced.length + collect(ride).meshes.length <= 147, 'orçamento ≤ 147 draw calls (+7 F72 documentado)');
  ride.dispose();
});

test('F72 — update por frame: anatomia acompanha a respiração (matrizes mudam) e paridade numérica com a SSOT', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
  ride.collectors.heroPelvis.getMatrixAt(2, m0); // P1.1: lugar 2 é tier herói
  ride.update(1.0); ride.update(1 / 60);
  ride.collectors.heroPelvis.getMatrixAt(2, m1);
  assert.ok(!m1.equals(m0), 'pelve do lugar 2 respira (matriz por frame)');
  // paridade: matriz escrita = pose pura da SSOT
  const ride2 = new TrainRide({ scene: makeScene(), route: ROUTE });
  ride2.elapsedMs = 4000;
  ride2.update(1 / 60);
  const an = seatAnatomyPose(2, ride2.elapsedMs, FLOOR);
  const m2 = new THREE.Matrix4();
  ride2.collectors.heroHand.getMatrixAt(2 * 2 + 1, m2);
  const pos = new THREE.Vector3();
  m2.decompose(pos, new THREE.Quaternion(), new THREE.Vector3());
  const hp = an.parts.handR;
  assert.ok(Math.abs(pos.x - hp.x) < 1e-6 && Math.abs(pos.y - hp.y) < 1e-6 && Math.abs(pos.z - hp.z) < 1e-6,
    'matriz da mão = função pura (paridade 1e-6)');
  ride2.dispose();
  // contratos F70 preservados: tronco e cabeça continuam respirando/olhando
  const torso0 = new THREE.Matrix4(), torso1 = new THREE.Matrix4();
  ride._heroTorsoIM.getMatrixAt(3, torso0);
  ride.update(1 / 60);
  ride._heroTorsoIM.getMatrixAt(3, torso1);
  assert.ok(!torso1.equals(torso0), 'contrato F70: tronco do lugar 3 respira');
  ride.dispose();
});

// ---------- POV INTERIOR ----------

test('F72 — interiorEyeLocal: determinística, olhos dentro do salão, olhar SAI pela banda de janelas +Z', () => {
  const v0 = interiorEyeLocal(3000, 0, FLOOR);
  assert.deepEqual(v0, interiorEyeLocal(3000, 0, FLOOR), 'determinística');
  for (const f of ['x', 'y', 'z']) {
    assert.ok(Number.isFinite(v0.eye[f]) && Number.isFinite(v0.look[f]), `eye/look.${f} finitos`);
  }
  assert.ok(v0.eye.y > FLOOR + 1.2 && v0.eye.y < FLOOR + 1.7, 'olhos na altura de passageiro sentado');
  assert.ok(Math.abs(v0.eye.z) <= 1.2, 'olhos dentro do salão');
  assert.ok(v0.look.z > v0.eye.z, 'olhar cruza o salão para a banda de janelas +Z');
  assert.ok(v0.look.z > 1.7, 'olhar ULTRAPASSA a parede de vidro (paisagem passando)');
  assert.ok(Math.abs(v0.look.x - v0.eye.x) < 1.0, 'micro-olhar contido');
});

test('F72 — cameraPose interior: olho no LUGAR 0 no mundo (paridade SSOT), sem NaN em toda a viagem', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, .1, 1000);
  for (let t = 0; t <= ZU_TRAIN.ARRIVAL_MS + 900; t += 500) {
    ride.elapsedMs = t;
    ride.cameraPose(camera, 'interior');
    assert.ok(Number.isFinite(camera.position.x) && Number.isFinite(camera.position.y) && Number.isFinite(camera.position.z), `câmera finita em t=${t}`);
  }
  // paridade com a SSOT no meio da rota: reconstrói o mundo pela MESMA gramática
  ride.elapsedMs = 8000;
  ride.update(1 / 60);
  ride.cameraPose(camera, 'interior');
  const v = interiorEyeLocal(ride.elapsedMs, 0, FLOOR);
  const { ux, uz, rx, rz } = ride.routeFrame;
  const poseXZ = ride.group.position; // pose do frame escrita no update
  const expectedX = poseXZ.x + ux * v.eye.x + rx * v.eye.z;
  const expectedZ = poseXZ.z + uz * v.eye.x + rz * v.eye.z;
  const expectedY = v.eye.y + ride.sway + ride.bounceY * .6;
  assert.ok(Math.abs(camera.position.x - expectedX) < 1e-6, 'X do olho = SSOT transformada');
  assert.ok(Math.abs(camera.position.z - expectedZ) < 1e-6, 'Z do olho = SSOT transformada');
  assert.ok(Math.abs(camera.position.y - expectedY) < 1e-6, 'altura do olho = SSOT + sway/bounce');
  ride.dispose();
});

test('F72 — toggle de modo: default cinema preservado bit a bit; interior alterna; volta ao cinema idêntico', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  assert.equal(ride.cameraMode, 'cinema', 'contrato: default cinema');
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, .1, 1000);
  ride.elapsedMs = 6000;
  ride.cameraPose(camera);
  const cinemaEye = camera.position.clone();
  ride.setCameraMode('interior');
  ride.cameraPose(camera);
  const interiorEye = camera.position.clone();
  assert.ok(interiorEye.distanceTo(cinemaEye) > 2, 'POV interior é OUTRO ponto de vista');
  ride.toggleCameraMode();
  assert.equal(ride.cameraMode, 'cinema');
  ride.cameraPose(camera);
  assert.ok(camera.position.distanceTo(cinemaEye) < 1e-9, 'retorno ao cinema = matriz original (determinismo)');
  // modo inválido é ignorado (contrato restrito)
  ride.setCameraMode('livre');
  assert.equal(ride.cameraMode, 'cinema');
  ride.dispose();
});
