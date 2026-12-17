// Khaaos Run — Fase 70 — REALISMO DA VIAGEM DO ZU: FX FÍSICOS da viagem a bordo.
//
// Fonte única: src/shared/zuRideFx.js (FUNÇÃO PURA de (elapsedMs, rota) —
// determinístico cliente ↔ autoridade, MESMA gramática da SSOT zuTrain).
//
// Contratos pinados:
//   • VELOCIDADE: derivada ANALÍTICA da pose pura (easeInOutQuad) — pico
//     2·len/ARRIVAL_S no MEIO da rota, simétrica, 0 nas pontas, norm 0..1;
//   • RODAMENTO: spin = distância percorrida / raio (sem deslizamento) —
//     paridade 1:1 com o progress da pose; sinal canônico WHEEL_SPIN_SIGN = −1;
//   • CLACK: juntas de trilho a cada RAIL_JOINT_M de via — índice monotônico,
//     período = JOINT/velocidade;
//   • PASSAGEIROS VIVOS: respiração/olhar determinísticos por lugar (10×10),
//     lugares nunca sincronizados, amplitude canônica;
//   • PANTÓGRAFO: faísca determinística por HASH de janela (nunca Math.random);
//   • FAROL: fade-in canônico + intensidade constante durante a viagem;
//   • TREM REAL: rodas/lugs girando por frame, passageiros respirando, luzes
//     (farol SpotLight + cone volumétrico + cabine), via realista (travessas +
//     catenária + fio), sway/bounce ∝ velocidade e SOM PROCEDURAL (mock-safe).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ZU_RIDE_FX, routeLengthOf, trainSpeedAt, trainSpeedNormAt, wheelSpinAt,
  railJointIndex, traveledAt, seatBreathAt, pantographFlashAt, headlightIntensityAt,
} from '../src/shared/zuRideFx.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';
import { GameAudio } from '../src/game3d/audio3d.js';
import { TrainRide } from '../src/game3d/trainRide3d.js';

const LEN = 150; // rota canônica do protocolo (trainRoute dist)
const ARRIVAL_S = ZU_TRAIN.ARRIVAL_MS / 1000;
const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };

// ---------- velocidade (derivada analítica da pose pura) ----------

test('F70 — velocidade: 0 nas pontas, PICO 2·len/ARRIVAL no meio da rota, simétrica', () => {
  assert.equal(trainSpeedAt(0, LEN), 0, 'parada no embarque');
  assert.equal(trainSpeedAt(ZU_TRAIN.ARRIVAL_MS, LEN), 0, 'parada na chegada');
  assert.equal(trainSpeedAt(-100, LEN), 0, 'clamp no passado');
  const peak = trainSpeedAt(ZU_TRAIN.ARRIVAL_MS / 2, LEN);
  assert.ok(Math.abs(peak - (2 * LEN) / ARRIVAL_S) < 1e-9, `pico analítico (${peak} = 2·150/16)`);
  // simetria do easeInOutQuad: v(ARRIVAL−t) = v(t)
  for (const t of [1000, 4000, 7000, 9500]) {
    assert.ok(Math.abs(trainSpeedAt(t, LEN) - trainSpeedAt(ZU_TRAIN.ARRIVAL_MS - t, LEN)) < 1e-9, `simétrica em t=${t}`);
  }
  // sobe [0, meio] e desce [meio, fim] — sem NaN em varredura fina
  let prev = 0;
  for (let t = 0; t <= ARRIVAL_S / 2 + 1e-6; t += .1) {
    const v = trainSpeedAt(t * 1000, LEN);
    assert.ok(Number.isFinite(v) && v >= prev - 1e-9, `monótona subindo até ${t}s`);
    prev = v;
  }
  for (let t = ARRIVAL_S / 2; t <= ARRIVAL_S; t += .1) {
    assert.ok(Number.isFinite(trainSpeedAt(t * 1000, LEN)), `finita descendo em ${t}s`);
  }
});

test('F70 — velocidade normalizada 0..1 e routeLengthOf em paridade com o frame da rota', () => {
  assert.equal(trainSpeedNormAt(ZU_TRAIN.ARRIVAL_MS / 2, LEN), 1, 'norm 1 no pico');
  assert.equal(trainSpeedNormAt(0, LEN), 0);
  for (let t = 0; t <= ZU_TRAIN.ARRIVAL_MS; t += 333) {
    const n = trainSpeedNormAt(t, LEN);
    assert.ok(n >= 0 && n <= 1, `norm ∈ [0,1] em t=${t}`);
  }
  assert.equal(trainSpeedNormAt(8000, 0), 0, 'rota vazia → 0 (sem NaN)');
  const hypot = Math.hypot(ROUTE.x1 - ROUTE.x0, ROUTE.z1 - ROUTE.z0);
  assert.ok(Math.abs(routeLengthOf(ROUTE) - hypot) < 1e-9, 'routeLengthOf = hypot (mesma matemática do routeFrame)');
});

// ---------- rolamento (spin = distância / raio) ----------

test('F70 — rolamento REAL: spin(ARRIVAL) = len/raio, monotônico e em PARIDADE com a via percorrida', () => {
  const R = ZU_RIDE_FX.WHEEL_R_DEFAULT;
  assert.equal(wheelSpinAt(0, LEN, R), 0, 'rodas paradas no embarque');
  const spinEnd = wheelSpinAt(ZU_TRAIN.ARRIVAL_MS, LEN, R);
  assert.ok(Math.abs(spinEnd - LEN / R) < 1e-9, `spin final = ${LEN}/${R} rad (${spinEnd})`);
  assert.equal(ZU_RIDE_FX.WHEEL_SPIN_SIGN, -1, 'sinal canônico: topo da roda avança com o trem (eixo +Z)');
  let prev = 0;
  for (let t = 0; t <= ZU_TRAIN.ARRIVAL_MS; t += 500) {
    const s = wheelSpinAt(t, LEN, R);
    assert.ok(s >= prev - 1e-9, `spin monotônico em t=${t}`);
    // PARIDADE com a SSOT: spin·raio = via percorrida (progress da pose × len)
    assert.ok(Math.abs(s * R - traveledAt(t, LEN)) < 1e-9, `paridade spin↔via em t=${t}`);
    prev = s;
  }
  assert.equal(wheelSpinAt(8000, LEN, 0), 0, 'raio inválido → 0 (sem NaN)');
});

// ---------- clack dos juntas dos trilhos ----------

test('F70 — clack: junta a cada 24 m de via, índice monotônico e período = JOINT/velocidade', () => {
  assert.equal(ZU_RIDE_FX.RAIL_JOINT_M, 24, 'junta canônica a cada 24 m');
  assert.equal(railJointIndex(0), 0);
  assert.equal(railJointIndex(23.9), 0);
  assert.equal(railJointIndex(24), 1);
  assert.equal(railJointIndex(-5), 0, 'clamp negativo');
  let prev = 0;
  for (let t = 0; t <= ZU_TRAIN.ARRIVAL_MS; t += 250) {
    const idx = railJointIndex(traveledAt(t, LEN));
    assert.ok(idx >= prev, `índice monotônico em t=${t}`);
    prev = idx;
  }
  assert.equal(prev, Math.floor(LEN / ZU_RIDE_FX.RAIL_JOINT_M), 'juntas totais = len/JOINT');
  // período no pico: 24 m / 18,75 m/s ≈ 1,28 s
  const peak = (2 * LEN) / ARRIVAL_S;
  assert.ok(Math.abs(ZU_RIDE_FX.RAIL_JOINT_M / peak - 1.28) < 1e-9, `período do clack no pico (${(ZU_RIDE_FX.RAIL_JOINT_M / peak).toFixed(3)} s)`);
});

// ---------- passageiros vivos (protocolo 10×10) ----------

test('F70 — respiração por lugar: determinística, limitada e NUNCA sincronizada', () => {
  const a0 = seatBreathAt(0, 0);
  assert.equal(a0.bobY, 0, 'lugar 0 parte do repouso (fase 0)');
  const b0 = seatBreathAt(0, 500);
  assert.deepEqual(seatBreathAt(0, 500), b0, 'determinística: mesma chamada → mesmo valor');
  // amplitude canônica
  for (let s = 0; s < ZU_TRAIN.WAGON_CAPACITY; s++) {
    for (let t = 0; t <= 12000; t += 137) {
      const br = seatBreathAt(s, t);
      assert.ok(Math.abs(br.bobY) <= ZU_RIDE_FX.BREATH_BOB_M + 1e-9, `bob ≤ ${ZU_RIDE_FX.BREATH_BOB_M} m (s=${s}, t=${t})`);
      assert.ok(Math.abs(br.headYaw) <= ZU_RIDE_FX.BREATH_HEAD_YAW + 1e-9, `olhar ≤ ${ZU_RIDE_FX.BREATH_HEAD_YAW} rad`);
      assert.ok(Number.isFinite(br.bobY) && Number.isFinite(br.headYaw));
    }
  }
  // lugares DIFERENTES nunca em fase (separação áurea): em nenhum instante da
  // varredura os 10 lugares têm bob idêntico em sequência
  const distinct = new Set();
  for (let s = 0; s < ZU_TRAIN.WAGON_CAPACITY; s++) distinct.add(seatBreathAt(s, 2100).bobY.toFixed(6));
  assert.ok(distinct.size >= 9, `10 lugares com fases próprias (${distinct.size} valores distintos em t=2.1s)`);
  // período ≈ 1/BREATH_HZ (zero-crossing com subida em t e t+1/HZ)
  const hz = ZU_RIDE_FX.BREATH_HZ;
  const t0 = (Math.PI / 2) / (2 * Math.PI * hz) * 1000; // pico do bob do lugar 0
  const b1 = seatBreathAt(0, t0).bobY;
  const b2 = seatBreathAt(0, t0 + 1000 / hz).bobY;
  assert.ok(Math.abs(b1 - b2) < 1e-9, `período da respiração = ${1000 / hz} ms`);
});

// ---------- faísca do pantógrafo (hash determinístico) ----------

test('F70 — pantógrafo: faísca determinística por janela, ≤1 por janela e intensidade limitada', () => {
  // determinismo
  const f1 = pantographFlashAt(9000);
  assert.deepEqual(pantographFlashAt(9000), f1, 'mesma chamada → mesmo padrão');
  // varredura: ao menos 3 flashes em 30 s, cada um ≤ FLASH_MS e dentro da janela
  let flashes = 0;
  const win = ZU_RIDE_FX.PANTO_WINDOW_MS;
  for (let w = 0; w < Math.floor(30000 / win); w++) {
    let inWindow = 0;
    for (let t = w * win; t < (w + 1) * win; t += 10) {
      const fl = pantographFlashAt(t);
      if (fl.on) {
        inWindow++;
        flashes++;
        assert.ok(fl.intensity > 0 && fl.intensity <= 1.0000001, `intensidade ∈ (0,1] em t=${t}`);
        assert.ok(fl.atMs >= w * win && fl.atMs < (w + 1) * win, 'flash dentro da própria janela');
      }
    }
    assert.ok(inWindow <= ZU_RIDE_FX.PANTO_FLASH_MS / 10 + 1, `≤ 1 flash por janela (janela ${w}: ${inWindow})`);
  }
  assert.ok(flashes >= 3, `faíscas recorrentes na viagem (${flashes} em ~4 janelas)`);
});

// ---------- farol ----------

test('F70 — farol: fade-in canônico no embarque e aceso durante TODA a viagem', () => {
  assert.equal(headlightIntensityAt(0), 0, 'apagado no instante 0');
  assert.equal(headlightIntensityAt(-1), 0, 'clamp no passado');
  const full = headlightIntensityAt(ZU_RIDE_FX.HEADLIGHT_WARMUP_MS + 1);
  assert.equal(full, ZU_RIDE_FX.HEADLIGHT_INTENSITY, 'intensidade canônica após o warmup');
  for (let t = ZU_RIDE_FX.HEADLIGHT_WARMUP_MS; t <= ZU_TRAIN.ARRIVAL_MS; t += 1500) {
    assert.equal(headlightIntensityAt(t), ZU_RIDE_FX.HEADLIGHT_INTENSITY, `aceso em t=${t}`);
  }
  // fade-in é MONOTÔNICO no warmup
  let prev = 0;
  for (let t = 0; t <= ZU_RIDE_FX.HEADLIGHT_WARMUP_MS; t += 40) {
    const i = headlightIntensityAt(t);
    assert.ok(i >= prev - 1e-9, `fade-in monotônico em t=${t}`);
    prev = i;
  }
});

// ---------- TREM REAL: integração do spin/respiração/luzes/via/som ----------

function makeScene() { return new THREE.Scene(); }
function collect(ride) {
  const meshes = [], instanced = [];
  ride.group.traverse((o) => {
    if (o.isInstancedMesh) instanced.push(o);
    else if (o.isMesh) meshes.push(o);
  });
  return { meshes, instanced };
}

test('F70 — TREM REAL: rodas/lugs GIRAM por frame na velocidade da SSOT (96 rodas + 96 lugs)', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const wheelIM = ride._wheelIM, hubIM = ride._hubIM;
  assert.equal(wheelIM.count, 96, '96 rodas instanciadas');
  assert.equal(hubIM.count, 96, '96 lugs (rotação visível em TODO o comboio)');
  const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
  const h0 = new THREE.Matrix4(), h1 = new THREE.Matrix4();
  wheelIM.getMatrixAt(0, m0); hubIM.getMatrixAt(0, h0);
  ride.update(8); // meio da rota — pico de velocidade
  wheelIM.getMatrixAt(0, m1); hubIM.getMatrixAt(0, h1);
  assert.ok(!m1.equals(m0), 'roda 0 girou (spin aplicado por frame)');
  assert.ok(!h1.equals(h0), 'lug 0 orbitou (rotação VISÍVEL)');
  // paridade numérica: spin do frame = fórmula pura da SSOT (por QUATERNION —
  // Euler cai no gimbal lock com x=π/2)
  const spinExpected = wheelSpinAt(ride.elapsedMs, ride.routeFrame.len) * ZU_RIDE_FX.WHEEL_SPIN_SIGN;
  const qExpected = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 0, 1), spinExpected)
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
  const qActual = new THREE.Quaternion().setFromRotationMatrix(m1);
  assert.ok(qActual.angleTo(qExpected) < 1e-6, 'rotação aplicada = spin puro (rolamento sem deslizamento)');
  const pos0 = new THREE.Vector3(), pos1 = new THREE.Vector3();
  m0.decompose(pos0, new THREE.Quaternion(), new THREE.Vector3());
  m1.decompose(pos1, new THREE.Quaternion(), new THREE.Vector3());
  assert.ok(pos0.distanceTo(pos1) < 1e-9, 'roda permanece NO TRILHO (spin gira, posição intacta)');
  ride.dispose();
});

test('F70 — PASSAGEIROS VIVOS: respiração e olhar aplicados aos 10 lugares por frame', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const torso0 = new THREE.Matrix4(), torso1 = new THREE.Matrix4();
  const head0 = new THREE.Matrix4(), head1 = new THREE.Matrix4();
  ride._heroTorsoIM.getMatrixAt(3, torso0); // P1.1: lugar 3 é tier herói
  ride._heroHeadIM.getMatrixAt(3, head0);
  ride.update(1.0); ride.update(1 / 60);
  ride._heroTorsoIM.getMatrixAt(3, torso1);
  ride._heroHeadIM.getMatrixAt(3, head1);
  assert.ok(!torso1.equals(torso0), 'tronco do lugar 3 RESPIRA (bob por frame)');
  assert.ok(!head1.equals(head0), 'cabeça do lugar 3 olha em volta (yaw por frame)');
  // determinismo: mesma elapsed → mesma pose do passageiro
  const ride2 = new TrainRide({ scene: makeScene(), route: ROUTE });
  ride2.elapsedMs = 4000;
  ride2.update(1 / 60);
  const br = seatBreathAt(3, ride2.elapsedMs);
  const m2 = new THREE.Matrix4();
  ride2._heroTorsoIM.getMatrixAt(3, m2);
  const pos = new THREE.Vector3();
  m2.decompose(pos, new THREE.Quaternion(), new THREE.Vector3());
  assert.ok(Math.abs(pos.y - (4.2 + .65 + br.bobY)) < 1e-5, 'altura do tronco = fórmula pura (SSOT zuRideFx; buffer Float32)');
  ride.dispose();
});

test('F70 — LUZ REAL: farol SpotLight + cone volumétrico no nariz e 2 PointLights de cabine', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  assert.ok(ride.headlight?.isSpotLight, 'SpotLight do farol presente');
  assert.equal(ride.headlight.intensity, 0, 'apagado antes do primeiro frame');
  ride.update(1);
  assert.ok(ride.headlight.intensity > 0, 'farol ACESO após o fade-in');
  const locoMeshes = [];
  ride.loco.traverse((o) => { if (o.isMesh) locoMeshes.push(o); });
  const beam = locoMeshes.find((m) => m.userData.headlightBeam);
  assert.ok(beam, 'cone volumétrico do farol (fascia adiante)');
  assert.equal(beam.material.blending, THREE.AdditiveBlending, 'cone aditivo (fake volumétrico)');
  const cabLights = [];
  ride.wagons[0].traverse((o) => { if (o.isPointLight) cabLights.push(o); });
  assert.equal(cabLights.length, 2, '2 PointLights quentes da cabine');
  // faísca do pantógrafo existe e nunca fica negativa
  assert.ok(ride._pantoGlow, 'glow da captação presente');
  ride.elapsedMs = 9000; ride.update(1 / 60);
  assert.ok(ride._pantoGlow.material.emissiveIntensity >= 0, 'intensidade da faísca ≥ 0');
  ride.dispose();
});

test('F70 — VIA REALISTA: travessas sob os trilhos + catenária (mastros, braços, fio de contato)', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const { meshes, instanced } = collect(ride);
  const sleeper = instanced.find((im) => im.geometry?.parameters?.width === .26);
  assert.ok(sleeper && sleeper.count === Math.floor(212 / .65), `326 travessas (dormantes) sob os trilhos`);
  const mast = instanced.find((im) => im.geometry?.parameters?.width === .18 && im.geometry?.parameters?.height === 5.3);
  assert.ok(mast && mast.count === 9, '9 mastros de catenária alinhados aos pilares');
  const arm = instanced.find((im) => im.geometry?.parameters?.width === 2.55);
  assert.ok(arm && arm.count === 9, '9 braços cantilever');
  const wire = meshes.find((m) => m.geometry?.parameters?.width === 212 && m.geometry?.parameters?.height === .05);
  assert.ok(wire, 'fio de contato contínuo (212 m) — pantógrafo toca por baixo');
  assert.ok(Math.abs(wire.position.y - 8.1) < 1e-9, 'fio a 8,10 m (cabeça do pantógrafo 8,08)');
  ride.dispose();
});

test('F70 — MOTION: sway ∝ velocidade, bounce no clack e pose de câmera sem NaN', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  ride.update(.2); // embarque: velocidade ~0 → sway mínimo
  const sway0 = Math.abs(ride.sway);
  ride.update(7.6); // cruza o pico (t=8 s): juntas cruzados → bounce + sway cheio
  assert.ok(ride._speedNorm > .5, 'velocidade normalizada no pico da rota');
  assert.ok(ride._bounce > 0, 'impulso vertical do CLACK registrado');
  assert.ok(Math.abs(ride.bounceY) <= .035 + 1e-9, 'bounce limitado pela constante canônica');
  assert.ok(Number.isFinite(ride.group.position.y), 'grupo com bounce finito');
  assert.ok(Math.abs(ride.sway) <= .023 + 1e-9, 'sway limitado');
  assert.ok(sway0 <= Math.abs(ride.sway) + .01, 'sway cresce com a velocidade');
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, .1, 1000);
  for (let t = 0; t <= ZU_TRAIN.ARRIVAL_MS + 900; t += 250) {
    ride.elapsedMs = t;
    ride.cameraPose(camera);
    assert.ok(Number.isFinite(camera.position.y), `câmera finita em t=${t}`);
  }
  ride.dispose();
});

test('F70 — SOM PROCEDURAL da viagem: rumble ∝ velocidade, clack nos juntas, apito, porta e freio', () => {
  const scene = makeScene();
  const calls = [];
  const audio = {
    trainRumble: (on, i) => calls.push(['rumble', on, i]),
    railClack: (i) => calls.push(['clack', i]),
    trainWhistle: () => calls.push(['whistle']),
    door: (...a) => calls.push(['door', ...a]),
    brakeHiss: () => calls.push(['brake']),
  };
  const ride = new TrainRide({ scene, route: ROUTE, audio });
  // viagem completa a 60 fps (0 → 62 s: embarque, rota, portas, chegada)
  for (let i = 0; i < 62 * 60; i++) ride.update(1 / 60);
  const rumbleOn = calls.filter((c) => c[0] === 'rumble' && c[1] === true);
  const rumbleOff = calls.filter((c) => c[0] === 'rumble' && c[1] === false);
  const clacks = calls.filter((c) => c[0] === 'clack');
  const whistles = calls.filter((c) => c[0] === 'whistle');
  const doors = calls.filter((c) => c[0] === 'door');
  const brakes = calls.filter((c) => c[0] === 'brake');
  assert.ok(rumbleOn.length >= 2, `rumble contínuo com atualizações de intensidade (${rumbleOn.length})`);
  assert.ok(rumbleOn[0][2] === ZU_RIDE_FX.RUMBLE_BASE, 'intensidade inicial = RUMBLE_BASE');
  assert.ok(rumbleOn.some((c) => c[2] > ZU_RIDE_FX.RUMBLE_BASE), 'intensidade sobe com a velocidade');
  assert.equal(rumbleOff.length, 1, 'rumble PARA exatamente uma vez (handover da chegada)');
  assert.ok(clacks.length >= 4, `clack-duplo nos juntas da via (${clacks.length} juntas cruzados)`);
  assert.ok(clacks.every((c) => c[1] > .12), 'clack só em velocidade perceptível');
  assert.equal(whistles.length, 1, 'apito de partida UMA vez (em_rota)');
  assert.equal(doors.length, 1, 'porta metálica UMA vez (janela das portas)');
  assert.equal(brakes.length, 1, 'hiss do freio UMA vez (chegada)');
  ride.dispose();
});

test('F70 — áudio3d headless: railClack/trainWhistle/brakeHiss registram estado sem ctx (mock-safe)', () => {
  const a = new GameAudio();
  assert.doesNotThrow(() => {
    a.railClack(.6);
    a.trainWhistle();
    a.brakeHiss();
    a.trainRumble(true, .4);
    a.trainRumble(false);
  });
  assert.ok(a.lastRailClack && Math.abs(a.lastRailClack.intensity - .6) < 1e-9, 'estado do clack registrado');
  assert.ok(a.lastTrainWhistle?.at, 'estado do apito registrado');
  assert.ok(a.lastBrakeHiss?.at, 'estado do freio registrado');
  assert.equal(a.trainRumbleOn, null, 'rumble desligado');
});
