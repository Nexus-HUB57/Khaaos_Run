// Khaaos Run — Fase 71 — PARTIDA REAL DO COMBOIO + ESTEIRA DA VIA + VIDRO REAL.
//
// Fim do "evaporizar" no handover: o comboio segue o protocolo PÓS-HANDOVER
// (quem salta vê o trem terminar a viagem; na estação ele PERMANECE no dwell
// canônico e PARTE para frente) e o viaduto deixa de ser um DIORAMA colado ao
// trem — travessas deslizam e pilares/mastros se ENROLAM no deck (paralaxe
// real). Fonte única: src/shared/zuRideFx.js (F71), consumida por trainRide3d.
//
// Contratos pinados:
//   • PARTIDA PURA: dwell → rampa QUADRÁTICA → VMAX = pico da rota
//     (2·len/ARRIVAL_S); integral analítica (paridade numérica); gone() =
//     via total ≥ max(1.3·len, 210 m) — o ÚLTIMO vagão limpa a estação;
//   • ESTEIRA DA VIA: trackShiftAt = −(via mod passo) e trackWrapAt enrola
//     DENTRO do deck; frame 0 = posições do build (shift 0 idêntico);
//   • TREM: departStep move PARA FRENTE além do fim da rota, rodas continuam
//     o rolamento da via TOTAL, via desliza sob o comboio, sway ∝ partida;
//   • SOM: apito de partida 1× (após o dwell), rumble volta ∝ velocidade,
//     clack continua, solta do freio no início do dwell — mock-safe;
//   • SALTADOR: end('jumped') NÃO descarta o trem — departStep o leva até a
//     estação e a partida; onDo fired UMA vez; gone() só no fim.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ZU_RIDE_FX, departSpeedAt, departTraveledAt, departNormAt, departGoneMs,
  trackShiftAt, trackWrapAt, traveledAt,
} from '../src/shared/zuRideFx.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';
import { TrainRide } from '../src/game3d/trainRide3d.js';

const LEN = 150; // rota canônica do protocolo
const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const VMAX = (2 * LEN) / (ZU_TRAIN.ARRIVAL_MS / 1000); // 18.75 m/s
const DWELL = ZU_RIDE_FX.DEPART_DWELL_MS;
const ACCEL = ZU_RIDE_FX.DEPART_ACCEL_MS;

function makeScene() { return new THREE.Scene(); }
function makeAudio(calls = []) {
  return {
    trainRumble: (on, i) => calls.push(['rumble', on, i]),
    railClack: (i) => calls.push(['clack', i]),
    trainWhistle: () => calls.push(['whistle']),
    door: (...a) => calls.push(['door', ...a]),
    brakeHiss: () => calls.push(['brake']),
  };
}

// ---------- SSOT F71: partida (funções puras) ----------

test('F71 — partida PURA: 0 no dwell, rampa QUADRÁTICA monotônica até a VMAX da rota', () => {
  assert.equal(departSpeedAt(-1, LEN), 0, 'tempo negativo = parado');
  assert.equal(departSpeedAt(0, LEN), 0, 'arranque começa em 0');
  assert.equal(departSpeedAt(1, 0), 0, 'rota inválida → 0 (sem NaN)');
  assert.equal(departSpeedAt(1, -5), 0, 'rota negativa → 0');
  // monotônica não decrescente na rampa
  let prev = -1;
  for (let t = 0; t <= ACCEL; t += 250) {
    const v = departSpeedAt(t, LEN);
    assert.ok(v >= prev - 1e-9, `rampa monotônica em t=${t}`);
    prev = v;
  }
  // quadrática: metade da rampa = ¼ da VMAX (ease-in k²)
  assert.ok(Math.abs(departSpeedAt(ACCEL / 2, LEN) - VMAX / 4) < 1e-9, 'k=½ → k²=¼ da VMAX');
  assert.ok(Math.abs(departSpeedAt(ACCEL, LEN) - VMAX) < 1e-9, 'fim da rampa = VMAX');
  assert.ok(Math.abs(departSpeedAt(ACCEL * 3, LEN) - VMAX) < 1e-9, 'cruzeiro mantém a VMAX');
  assert.ok(Math.abs(departSpeedAt(ACCEL / 2, 300) - (2 * 300 / (ZU_TRAIN.ARRIVAL_MS / 1000)) / 4) < 1e-9, 'VMAX escala com a rota (k²=¼ em len 300)');
});

test('F71 — integral ANALÍTICA da partida: paridade com a quadratura numérica da velocidade', () => {
  assert.equal(departTraveledAt(0, LEN), 0, 'sem via na parada');
  assert.equal(departTraveledAt(1, 0), 0, 'rota inválida → 0');
  // quadratura fina (step 10 ms) da departSpeedAt ≈ integral analítica
  const step = 10;
  for (const T of [2000, ACCEL / 2, ACCEL, ACCEL + 4000, departGoneMs(LEN)]) {
    let acc = 0;
    for (let t = 0; t < T; t += step) acc += departSpeedAt(t, LEN) * (step / 1000);
    const exact = departTraveledAt(T, LEN);
    assert.ok(Math.abs(acc - exact) < 0.35, `∫v ≈ analítica em T=${T} (num ${acc.toFixed(2)} vs ${exact.toFixed(2)})`);
  }
  // continuidade analítica no fim da rampa: vmax·accel³/(3accel²) = vmax·accel/3
  assert.ok(Math.abs(departTraveledAt(ACCEL, LEN) - VMAX * (ACCEL / 1000) / 3) < 1e-9, 'traveled(ACCEL) = vmax·accel/3');
});

test('F71 — norm da partida 0..1 e departGoneMs cobre o ÚLTIMO vagão (via total ≥ max(1.3·len, 210))', () => {
  assert.equal(departNormAt(0, LEN), 0);
  assert.ok(Math.abs(departNormAt(ACCEL, LEN) - 1) < 1e-9, '1 na VMAX');
  assert.ok(departNormAt(ACCEL / 2, LEN) > 0 && departNormAt(ACCEL / 2, LEN) < 1, '0 < norm < 1 na rampa');
  // gone: via total de PARTIDA ≥ alvo — e pouco acima (inversão exata)
  const target = Math.max(ZU_RIDE_FX.DEPART_GONE_LEN * LEN, ZU_RIDE_FX.DEPART_GONE_M_MIN);
  const gone = departGoneMs(LEN);
  assert.ok(departTraveledAt(gone, LEN) >= target - 1e-9, `via(gone) ≥ alvo ${target} (${departTraveledAt(gone, LEN).toFixed(2)})`);
  assert.ok(departTraveledAt(gone - 1, LEN) < target, 'um ms antes ainda NÃO atingiu o alvo (inversão exata)');
  // rota curta: o PISO ABSOLUTO garante que o comboio (~197 m) limpa a estação
  assert.ok(departTraveledAt(departGoneMs(90), 90) >= ZU_RIDE_FX.DEPART_GONE_M_MIN - 1e-9, 'rota 90 m → alvo = piso 210 m');
  assert.equal(departGoneMs(0), 0, 'rota inválida → 0');
});

// ---------- SSOT F71: esteira da via (shift + wrap) ----------

test('F71 — esteira da via: shift = −(via mod passo) em (−passo, 0] e wrap SEMPRE dentro do deck', () => {
  assert.equal(trackShiftAt(0, ZU_RIDE_FX.SLEEPER_PITCH_M), 0, 'frame 0 = build (shift 0)');
  assert.equal(trackShiftAt(0, 24), 0, 'pilares idem');
  for (const [d, pitch] of [[1.3, .65], [149.94, .65], [150, .65], [150.1, .65], [172, 24], [61000 / 1000, 24]]) {
    const s = trackShiftAt(d, pitch);
    assert.ok(s <= 0 && s > -pitch, `shift ∈ (−passo, 0] para via=${d}/passo=${pitch} (${s})`);
    assert.ok(Math.abs((d % pitch) + s) < 1e-9, `shift = −(via mod passo) para ${d}`);
  }
  assert.equal(trackShiftAt(-5, .65), 0, 'via negativa → 0');
  assert.equal(trackShiftAt(10, 0), 0, 'passo inválido → 0');
  // wrap: resultado sempre dentro do deck; em shift 0 devolve a base EXATA
  const min = -183.2, span = 212;
  assert.equal(trackWrapAt(21, min, span, 0), 21, 'shift 0 = base exata');
  assert.equal(trackWrapAt(min + 5, min, span, 0), min + 5, 'base no início do deck preservada');
  for (const base of [21, -3, -75, -171, min, min + span]) {
    for (const shift of [0, -3.5, -12, -23.999]) {
      const x = trackWrapAt(base, min, span, shift);
      assert.ok(x >= min - 1e-9 && x <= min + span + 1e-9, `wrap(${base}, ${shift}) ∈ deck (${x})`);
    }
  }
  // enrolamento conservativo: x(shift) ≡ (base + shift) módulo span
  const x0 = trackWrapAt(21, min, span, 0);
  const x1 = trackWrapAt(21, min, span, -3.5);
  const phase = (x0 - 3.5 - x1) % span;
  assert.ok(Math.abs(phase) < 1e-9 || Math.abs(Math.abs(phase) - span) < 1e-9, 'wrap ≡ base+shift (mod span)');
});

// ---------- TREM: partida pós-handover ----------

test('F71 — PÓS-HANDOVER: dwell PARADO na estação e depois partida PARA FRENTE além do fim da rota', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  // viagem completa a 60 fps até o handover da chegada (drain determinístico)
  for (let i = 0; i < Math.ceil((ZU_TRAIN.ARRIVAL_MS + 900) / (1000 / 60)); i++) ride.update(1 / 60);
  while (!ride.done) ride.update(1 / 60);
  assert.equal(ride.done, true, 'handover da chegada');
  const endX = ride.group.position.x, endZ = ride.group.position.z;
  assert.ok(Math.abs(endX - ROUTE.x1) < 1e-6 && Math.abs(endZ - ROUTE.z1) < 1e-6, 'comboio parado NO FIM da rota');
  // DWELL: comboio permanece parado (4.5 s) — rodas vivas mas sem avanço
  for (let i = 0; i < Math.ceil(DWELL / (1000 / 60)); i++) ride.departStep(1 / 60);
  assert.ok(Math.abs(ride.group.position.x - endX) < 1e-9 && Math.abs(ride.group.position.z - endZ) < 1e-9, 'dwell: comboio IMÓVEL na estação');
  assert.equal(ride._speedNorm, 0, 'dwell: velocidade 0');
  assert.equal(ride.gone(), false, 'dwell: ainda não id');
  // PARTIDA: movimento PARA FRENTE ao longo do eixo da rota (u = direção UNITÁRIA)
  const dx = ROUTE.x1 - ROUTE.x0, dz = ROUTE.z1 - ROUTE.z0;
  const u = { x: dx / ride.routeFrame.len, z: dz / ride.routeFrame.len };
  ride.departStep(1 / 60); // primeiro ms pós-dwell: avança ~0
  for (let i = 0; i < 60 * 10; i++) ride.departStep(1 / 60); // 10 s de rampa
  const advX = ride.group.position.x - ROUTE.x1, advZ = ride.group.position.z - ROUTE.z1;
  const adv = Math.hypot(advX, advZ);
  assert.ok(adv > 1, `comboio AVANÇOU na partida (${adv.toFixed(2)} m)`);
  // avanço AO LONGO do eixo da rota (sem desvio lateral)
  const along = advX * u.x + advZ * u.z;
  const cross = Math.abs(advX * -u.z + advZ * u.x);
  assert.ok(Math.abs(along - adv) < 1e-6, 'avanço colinear com a rota');
  assert.ok(cross < 1e-6, 'sem desvio lateral na partida');
  // avanço = integral pura da SSOT (paridade exata: mesmo nº de steps)
  const dt0 = ride._departT - DWELL;
  assert.ok(Math.abs(departTraveledAt(dt0, ride.routeFrame.len) - adv) < 1e-6, `avanço = departTraveledAt (SSOT) (${adv.toFixed(4)})`);
  assert.ok(ride._speedNorm > 0 && ride._speedNorm <= 1, 'norm da partida no contrato');
  ride.dispose();
});

test('F71 — RODAS + VIA: rolamento continua pela via TOTAL e a ESTEIRA desliza sob o comboio', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  for (let i = 0; i < Math.ceil((ZU_TRAIN.ARRIVAL_MS + 900) / (1000 / 60)); i++) ride.update(1 / 60);
  while (!ride.done) ride.update(1 / 60);
  const wheelIM = ride._wheelIM;
  const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
  wheelIM.getMatrixAt(0, m0);
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
  m0.decompose(p0, new THREE.Quaternion(), new THREE.Vector3());
  // partida: 6 s além do dwell
  for (let i = 0; i < Math.ceil(DWELL / (1000 / 60)) + 360; i++) ride.departStep(1 / 60);
  wheelIM.getMatrixAt(0, m1);
  m1.decompose(p1, new THREE.Quaternion(), new THREE.Vector3());
  assert.ok(p0.distanceTo(p1) < 1e-9, 'roda permanece NO TRILHO durante a partida');
  // paridade: spin do frame = via TOTAL / raio (rota + partida), sinal canônico
  const spinQ = new THREE.Quaternion().setFromRotationMatrix(m1);
  const total = ride.routeFrame.len + departTraveledAt(ride._departT - DWELL, ride.routeFrame.len);
  const expected = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 0, 1), (total / ZU_RIDE_FX.WHEEL_R_DEFAULT) * ZU_RIDE_FX.WHEEL_SPIN_SIGN)
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
  assert.ok(spinQ.angleTo(expected) < 2e-3, 'spin = via TOTAL / raio (rota + partida; precisão Float32 do buffer)');
  ride.dispose();
});

test('F71 — ESTEIRA na PRÁTICA: travessa desloca −(via mod 0.65) e pilar se ENROLA no deck', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  // ossos registrados no build (F71)
  assert.ok(ride._trackUniform.length === 1, '1 coletor uniforme (travessas)');
  assert.ok(ride._trackUniform[0].xs.length === Math.floor(212 / .65), '326 travessas registradas');
  assert.ok(ride._trackWrapped.length === 4, '4 coletores enrolados (pilar/capitel/mastro/braço)');
  const { im: sleeperIM, xs: sleeperXs } = ride._trackUniform[0];
  const { im: pillarIM, xs: pillarXs, min, span } = ride._trackWrapped[0];
  const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
  const pp = new THREE.Vector3();
  sleeperIM.getMatrixAt(0, m0);
  // via um pouco além do alinhamento: shift muda com a via TOTAL
  ride.elapsedMs = ZU_TRAIN.ARRIVAL_MS; // pose final (via = len)
  ride.update(1 / 60);
  sleeperIM.getMatrixAt(0, m1);
  m1.decompose(pp, new THREE.Quaternion(), new THREE.Vector3());
  const shift = trackShiftAt(traveledAt(ride.elapsedMs, ride.routeFrame.len), ZU_RIDE_FX.SLEEPER_PITCH_M);
  assert.ok(Math.abs(pp.x - (sleeperXs[0] + shift)) < 1e-3, `travessa 0 deslocou −(via mod 0.65) (${pp.x.toFixed(3)} = base+${shift.toFixed(3)})`);
  // partida: 3 s após o dwell — pilar continua DENTRO do deck e enrolado
  for (let i = 0; i < Math.ceil(DWELL / (1000 / 60)) + 180; i++) ride.departStep(1 / 60);
  const shiftP = trackShiftAt(ride.routeFrame.len + departTraveledAt(ride._departT - DWELL, ride.routeFrame.len), ZU_RIDE_FX.PIER_PITCH_M);
  let wrapped = 0;
  for (let i = 0; i < pillarIM.count; i++) {
    pillarIM.getMatrixAt(i, m1);
    m1.decompose(pp, new THREE.Quaternion(), new THREE.Vector3());
    assert.ok(pp.x >= min - 1e-6 && pp.x <= min + span + 1e-6, `pilar ${i} dentro do deck (${pp.x.toFixed(2)})`);
    const expect = trackWrapAt(pillarXs[i], min, span, shiftP);
    if (Math.abs(pp.x - expect) < 1e-3) wrapped++;
  }
  assert.equal(wrapped, pillarIM.count, 'TODOS os pilares na fórmula de enrolamento da SSOT');
  ride.dispose();
});

test('F71 — SALTADOR: o trem NÃO evaporiza — termina a viagem, permanece e PARTE; onDo UMA vez', () => {
  const scene = makeScene();
  const reasons = [];
  const ride = new TrainRide({ scene, route: ROUTE, onDone: (r) => reasons.push(r) });
  // salto na janela das portas (t = 9 s): handover imediato, trem AINDA em rota
  ride.elapsedMs = 9000;
  ride.update(1 / 60);
  ride.end('jumped');
  assert.deepEqual(reasons, ['jumped'], 'onDone UMA vez com reason do salto');
  const poseAtJump = ride.group.position.x;
  // departStep continua a viagem canônica (o trem segue SEM a câmera)
  for (let i = 0; i < Math.ceil((ZU_TRAIN.ARRIVAL_MS + 900 - 9017) / (1000 / 60)); i++) ride.departStep(1 / 60);
  assert.ok(ride.group.position.x > poseAtJump, `trem do saltador continuou a rota (${(ride.group.position.x - poseAtJump).toFixed(1)} m além)`);
  assert.equal(reasons.length, 1, 'end() não dispara de novo (idempotente)');
  assert.equal(ride.done, true);
  // estação: dwell → partida → gone()
  for (let i = 0; i < Math.ceil(DWELL / (1000 / 60)); i++) ride.departStep(1 / 60);
  assert.equal(ride.gone(), false, 'dwell: não id');
  for (let i = 0; i < Math.ceil((departGoneMs(ride.routeFrame.len) + 50) / (1000 / 60)); i++) ride.departStep(1 / 60);
  assert.equal(ride.gone(), true, 'partida completa: ÚLTIMO vagão limpou a estação');
  // após gone, scene segue limpa após dispose (nada do comboio sobra)
  ride.dispose();
  let leftovers = 0;
  scene.traverse((o) => { if (o.userData?.noCamBlock) leftovers++; });
  assert.equal(leftovers, 0, 'dispose removeu TODO o comboio (sem evaporizar antes: só após gone)');
});

test('F71 — SOM da partida: solta do freio no dwell, apito 1× pós-dwell, rumble volta e clack continua', () => {
  const scene = makeScene();
  const calls = [];
  const ride = new TrainRide({ scene, route: ROUTE, audio: makeAudio(calls) });
  // viagem completa onboard (rumble/clack/apito/porta/freio do contrato F70)
  for (let i = 0; i < Math.ceil((ZU_TRAIN.ARRIVAL_MS + 900) / (1000 / 60)); i++) ride.update(1 / 60);
  while (!ride.done) ride.update(1 / 60);
  const preWhistles = calls.filter((c) => c[0] === 'whistle').length;
  const preBrakes = calls.filter((c) => c[0] === 'brake').length;
  const preRumbleOff = calls.filter((c) => c[0] === 'rumble' && c[1] === false).length;
  assert.equal(preWhistles, 1, 'onboard: apito de partida 1×');
  assert.equal(preBrakes, 1, 'onboard: freio na chegada 1×');
  // departStep: solta do freio no INÍCIO do dwell
  ride.departStep(1 / 60);
  assert.equal(calls.filter((c) => c[0] === 'brake').length, preBrakes + 1, 'solta do freio ANTES da partida');
  const preRumbleOn = calls.filter((c) => c[0] === 'rumble' && c[1] === true).length;
  // dwell: sem apito novo, sem rumble novo
  for (let i = 0; i < Math.ceil((DWELL - 100) / (1000 / 60)); i++) ride.departStep(1 / 60);
  assert.equal(calls.filter((c) => c[0] === 'whistle').length, preWhistles, 'dwell: sem apito');
  assert.equal(calls.filter((c) => c[0] === 'rumble' && c[1] === true).length, preRumbleOn, 'dwell: sem rumble (parado)');
  // partida: apito 1× + rumble volta + clacks continuam
  for (let i = 0; i < 60 * 4; i++) ride.departStep(1 / 60);
  assert.equal(calls.filter((c) => c[0] === 'whistle').length, preWhistles + 1, 'apito de PARTIDA 1× (pós-dwell)');
  const rumblesOn = calls.filter((c) => c[0] === 'rumble' && c[1] === true);
  assert.ok(rumblesOn.length >= 1, 'rumble VOLTA na partida');
  assert.ok(Math.abs(rumblesOn[rumblesOn.length - 1][2] - (ZU_RIDE_FX.RUMBLE_BASE + ZU_RIDE_FX.RUMBLE_SPEED_GAIN)) < 1e-9 || rumblesOn[rumblesOn.length - 1][2] >= ZU_RIDE_FX.RUMBLE_BASE, 'rumble com intensidade ∝ partida');
  assert.ok(calls.filter((c) => c[0] === 'clack').length > 0, 'clack continua nos juntas da partida');
  ride.dispose();
});

test('F71 — VIDRO REAL: janelas do vagão da câmera TRANSPARENTES com brilho quente interno', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const wagon0 = ride.wagons[0];
  const meshes = [];
  wagon0.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const windows = meshes.filter((m) => m.geometry?.parameters?.height === .85);
  assert.ok(windows.length >= 14, `janelas individuais nas 2 faces (${windows.length})`);
  for (const w of windows) {
    assert.equal(w.material.transparent, true, 'janela TRANSPARENTe (vidro real)');
    assert.ok(w.material.opacity < 1 && w.material.opacity >= .2, `opacidade de vidro (${w.material.opacity})`);
    assert.ok(w.material.emissiveIntensity > .4, 'brilho quente interno preservado (pin)');
  }
  // vagões traseiros: janelas instanciadas também de vidro
  const probe = [];
  ride.group.traverse((o) => { if (o.isInstancedMesh && o.geometry?.parameters?.height === .85) probe.push(o); });
  assert.ok(probe.length >= 1, 'janelas instanciadas dos traseiros presentes');
  for (const im of probe) assert.equal(im.material.transparent, true, 'vidro instanciado TRANSPARENTe');
  ride.dispose();
});

test('F71/F72 — BUDGET: malha total ≤ 147 (F72: +7 anatomia sentada) e custos por frame sem explosão', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  let total = 0;
  ride.group.traverse((o) => { if (o.isMesh || o.isInstancedMesh) total++; });
  assert.ok(total <= 147, `malha total ≤ 147 (${total}) — F72 acrescenta APENAS os 7 coletores da anatomia`);
  // orçamento por frame: via inalterada (dwell) = ZERO escritas de esteira
  for (let i = 0; i < 30; i++) ride.update(1 / 60);
  ride.elapsedMs = ZU_TRAIN.ARRIVAL_MS + 900; // chegada: via total estabiliza
  ride.update(1 / 60);
  const last = ride._lastTrackTotal;
  ride.update(1 / 60);
  assert.equal(ride._lastTrackTotal, last, 'esteira com SKIP honesto (via inalterada = 0 escritas)');
  ride.dispose();
});
