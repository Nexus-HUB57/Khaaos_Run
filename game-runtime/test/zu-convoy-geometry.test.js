// Comboio de caminhões de guerra — geometria e orçamento de draw calls.
// O comboio SUBSTITUI o trem em Ckesalth/Arukheea (nunca coexiste): o teto
// de 147 draw calls vale para a cena do comboio inteira. A carroceria é
// ABERTA: torso e cabeça do operativo ficam ACIMA da mureta de 0,45 m.
import test from 'node:test';
import assert from 'node:assert/strict';

import * as THREE from 'three';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import {
  ZU_CONVOY, CONVOY_BED_SEATS,
  convoyPoseAt, convoyTruckPoseAt, convoySeatAnatomyPose, convoyEyeLocal,
} from '../src/shared/zuConvoy.js';
import { ZU_SEAT_ANATOMY } from '../src/shared/zuRideFx.js';
import { convoyEventOf } from '../src/shared/zuConvoy.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const FLOOR_Y = ZU_CONVOY.BED_FLOOR_Y; // 1,35
const MURETA_TOP = FLOOR_Y + ZU_CONVOY.BED_WALL_H_M; // 1,80

const makeRide = (opts = {}) => {
  const scene = new THREE.Scene();
  const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20, ...opts });
  return { scene, ride };
};
const collect = (root) => {
  const out = [];
  root.traverse((o) => out.push(o));
  return out;
};
const instancePos = (im, i) => {
  const m = new THREE.Matrix4();
  im.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixPosition(m);
};
const dispose = (ride) => { ride?.dispose(); };

// ---------- 1. orçamento de draw calls ----------

test('orçamento: a cena do comboio fica abaixo do teto de 147 draw calls', () => {
  const { scene, ride } = makeRide();
  try {
    const all = collect(ride.group);
    const instanced = all.filter((o) => o.isInstancedMesh);
    const meshes = all.filter((o) => o.isMesh && !o.isInstancedMesh);
    assert.ok(instanced.length >= 30, `31 coletores instanciados (medido ${instanced.length})`);
    assert.equal(meshes.length, 0, 'nenhum Mesh solto no grupo (tudo é InstancedMesh)');
    assert.ok(all.length <= 147, `total no grupo ≤ 147 (medido ${all.length})`);
    // 1 draw call por coletor + 2 luzes (não contam como mesh no traverse do grupo)
    assert.equal(instanced.length, 41, '41 coletores = 31 + 10 herói P1.1 (teto de 147 intacto)');
    assert.ok(collect(scene).length - all.length >= 1, 'a faixa de terra é mesh de cena (fora do grupo)');
  } finally {
    dispose(ride);
  }
});

// ---------- 2. formação e assentos ----------

test('geometria: 5 caminhões × 20 lugares — cabines a 80 m de ponta a ponta, rodas r 0,5 m', () => {
  const { ride } = makeRide();
  try {
    assert.equal(ride.collectors.cab.count, 5, '5 cabines');
    assert.equal(ride.collectors.wheel.count, 30, '30 rodas (6 por caminhão)');
    assert.equal(ride.collectors.wheel.geometry.parameters.radiusTop, ZU_CONVOY.WHEEL_R);
    assert.equal(ride.collectors.wheel.geometry.parameters.radiusTop, 0.5);
    assert.equal(ride.collectors.benchMarker.count, 100, '100 marcadores de lugar');
    // o coletor tem capacidade 100 (todos os lugares têm matriz; os vazios
    // ficam com escala 0,001 fora da vista) — os OCUPADOS são 20
    assert.equal(ride.collectors.torso.count, 100, 'torso: capacidade 100');
    assert.equal(ride._occupiedSeats.length, 20, '20 torsos ocupados com operativeCount 20');
    assert.equal(ride._wheels.length, 30);
    assert.ok(ride._wheels.every((w) => w.y === ZU_CONVOY.WHEEL_R), 'rodas no chão (y = raio)');
    // formação: a cabine do último caminhão está 80 m atrás da do líder
    // (tolerância de matriz float32 — 1e-4 m, não 1e-6)
    ride.update(8);
    const cab0 = instancePos(ride.collectors.cab, 0);
    const cab4 = instancePos(ride.collectors.cab, 4);
    assert.ok(Math.abs(Math.hypot(cab4.x - cab0.x, cab4.z - cab0.z) - 80) < 1e-4, 'líder→cauda = 80 m');
    assert.equal(cab0.y, 1.75);
    // pose do grupo = pose pura da SSOT (idêntica à autoridade)
    const pose = convoyPoseAt(8000, ROUTE);
    assert.ok(Math.abs(ride.group.position.x - pose.x) < 1e-9 && Math.abs(ride.group.position.z - pose.z) < 1e-9);
    // centro do caminhão 4 = pose do líder − 80 m na rota
    const t4 = convoyTruckPoseAt(8000, ROUTE, 4);
    const leader = convoyTruckPoseAt(8000, ROUTE, 0);
    assert.ok(Math.abs(Math.hypot(t4.x - leader.x, t4.z - leader.z) - 80) < 1e-9);
  } finally {
    dispose(ride);
  }
});

test('geometria: grade da carroceria — 2 fileiras de 10, passo 0,55 m, dentro da caçamba', () => {
  assert.equal(CONVOY_BED_SEATS.length, 20);
  const rows = { '-1': [], '1': [] };
  for (const s of CONVOY_BED_SEATS) rows[String(s.face)].push(s);
  assert.equal(rows['-1'].length, 10, 'fileira −Z: 10 lugares');
  assert.equal(rows['1'].length, 10, 'fileira +Z: 10 lugares');
  for (const face of [-1, 1]) {
    const row = CONVOY_BED_SEATS.filter((s) => s.face === face);
    for (let i = 1; i < row.length; i += 1) {
      assert.ok(Math.abs((row[i].sx - row[i - 1].sx) - 0.55) < 1e-9, 'passo de 0,55 m entre bancos');
    }
    assert.ok(row.every((s) => Math.abs(s.sz) === 0.81), 'bancos a ±0,81 m do eixo');
  }
  // dentro da caçamba (x −4,0..+1,6) e com a cabine livre (x +1,8..+4,0)
  const xs = CONVOY_BED_SEATS.map((s) => s.sx);
  assert.ok(Math.min(...xs) >= -4.0 && Math.max(...xs) <= 1.6, 'assentos dentro da caçamba');
  assert.ok(Math.max(...xs) < 1.8, 'nenhum assento invade a cabine');
});

// ---------- 3. visibilidade acima da mureta ----------

test('geometria: torso e cabeça VISÍVEIS acima da mureta de 0,45 m (carroceria aberta)', () => {
  const { ride } = makeRide();
  try {
    // anatomia pura: torso e cabeça acima do topo da mureta
    const an = convoySeatAnatomyPose(0, 0);
    const torsoY = FLOOR_Y + 0.65; // centro do torso (contrato da ride)
    const headY = FLOOR_Y + ZU_SEAT_ANATOMY.HEAD_Y;
    assert.ok(torsoY > MURETA_TOP, `torso (${torsoY.toFixed(2)} m) acima da mureta (${MURETA_TOP.toFixed(2)} m)`);
    assert.ok(headY > MURETA_TOP, `cabeça (${headY.toFixed(2)} m) acima da mureta`);
    assert.ok(headY - MURETA_TOP > 0.5, 'cabeça bem acima da mureta (> 0,5 m)');
    assert.ok(an.parts.pelvis.y > FLOOR_Y, 'pelve sobre o banco, não no piso');
    assert.ok(an.parts.footL.y >= FLOOR_Y - 0.01, 'pé no piso da carroceria');
    // instâncias reais da ride: torso 0 e cabeça 0 acima da mureta
    const torsoPos = instancePos(ride.collectors.heroTorso, 0); // P1.1: lugar 0 é tier herói
    const headPos = instancePos(ride.collectors.heroHead, 0);
    assert.ok(torsoPos.y > MURETA_TOP, `instância do torso a ${torsoPos.y.toFixed(2)} m`);
    assert.ok(headPos.y > MURETA_TOP, `instância da cabeça a ${headPos.y.toFixed(2)} m`);
    // lugar vazio = escala 0, fora da vista (não há fantasma na carroceria)
    const empty = instancePos(ride.collectors.torso, 50);
    assert.ok(empty.y < -90, 'lugar vazio escondido (y −100)');
  } finally {
    dispose(ride);
  }
});

test('geometria: POV interior — o olhar do lugar 0 sai POR CIMA da mureta', () => {
  const eye = convoyEyeLocal(8000, 0);
  assert.ok(eye.eye.y > MURETA_TOP, 'olho acima da mureta');
  assert.ok(eye.look.y < eye.eye.y, 'olhar desce para a paisagem');
  assert.ok(Math.abs(eye.look.z - eye.eye.z) > 2, 'olhar cruza a lateral (LOOK_AHEAD_M)');
  const { scene, ride } = makeRide();
  try {
    ride.update(8);
    const cam = new THREE.PerspectiveCamera(70, 1, 0.1, 1000);
    ride.setCameraMode('interior');
    ride.cameraPose(cam);
    assert.ok(cam.position.y > MURETA_TOP, `câmera interior a ${cam.position.y.toFixed(2)} m`);
  } finally {
    dispose(ride);
  }
});

// ---------- 4. salto, partida e dispose ----------

test('geometria: tryJump só na janela da mureta — 1,5 m, recibo do comboio', () => {
  const { ride } = makeRide();
  try {
    assert.equal(ride.tryJump(), null, 'mureta trancada antes dos 8 s');
    ride.update(10);
    const jump = ride.tryJump();
    assert.ok(jump, 'janela aberta aos 10 s');
    assert.equal(jump.y, 1.5);
    assert.deepEqual(jump.prevented, ['capotamento', 'colisao', 'atropelamento', 'queda']);
    assert.equal(jump.truck, 0);
  } finally {
    dispose(ride);
  }
});

test('geometria: departStep/gone — o comboio parte e some (dispose remove grupo + faixa)', () => {
  const { scene, ride } = makeRide();
  try {
    ride.update(17); // chegada: 16 s + 900 ms de dwell
    ride.end('arrived');
    assert.equal(ride.done, true);
    let guard = 0;
    while (!ride.gone() && guard < 10000) { ride.departStep(1 / 30); guard += 1; }
    assert.ok(ride.gone(), 'comboio partiu (gone)');
    assert.ok(guard < 10000, 'partida conclui sem travar');
    const group = ride.group;
    const strip = ride._dirtStrip;
    assert.ok(scene.children.includes(group), 'grupo na cena antes do dispose');
    assert.ok(scene.children.includes(strip), 'faixa de terra na cena antes do dispose');
    dispose(ride);
    assert.ok(!scene.children.includes(group), 'dispose remove o grupo');
    assert.ok(!scene.children.includes(strip), 'dispose remove a faixa de terra');
  } finally {
    dispose(ride);
  }
});

test('geometria: eventState segue o evento do ring (warn → active)', () => {
  const ev = convoyEventOf('ZU-CONVOY-GEO', 0);
  const { ride } = makeRide({ zuEvent: ev });
  try {
    assert.equal(ride.eventState(), 'idle', 'antes do aviso: idle');
    ride.update(ev.warnAtMs / 1000);
    assert.equal(ride.eventState(), 'warn', 'no aviso: warn');
    ride.update((ev.atMs - ev.warnAtMs) / 1000 + 0.1);
    assert.equal(ride.eventState(), 'active', 'no disparo: active');
  } finally {
    dispose(ride);
  }
});
