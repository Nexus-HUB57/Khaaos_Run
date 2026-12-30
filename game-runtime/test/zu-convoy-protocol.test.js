// Comboio de caminhões de guerra — protocolo (SSOT + autoridade sim/room).
// O comboio REUSA o relógio do trem (embarque 3,4 s / mureta 8 s / chegada
// 16 s / desbloqueio 31 s) com 5 caminhões em coluna (pitch 20 m) e 20
// lugares por carroceria. Paridade sim↔sala: mesma seed → mesma rota,
// mesma alocação, mesmo salto, mesmo evento.
import test from 'node:test';
import assert from 'node:assert/strict';

import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import {
  ZU_CONVOY, ZU_CONVOY_ACCIDENTS, LAST_TRUCK_STOP_MS,
  zuConvoyPhase, convoyDoorWindowOpen,
  truckOfIndex, truckSeatOfIndex, truckStopMs, truckStopped, truckJumpWindowOpen,
  convoyRoute, convoyPoseAt, convoyTruckPoseAt, CONVOY_COLUMN_LEN_M,
  safeConvoyJumpPose, convoySlotPose, CONVOY_BED_SEATS,
  zuConvoyAnnouncement,
} from '../src/shared/zuConvoy.js';
import { ZU_TRAIN, COMBAT_UNLOCK_MS, trainRoute } from '../src/shared/zuTrain.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const DT = 1 / 30;
const step = (sim, seconds, input = {}) => {
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i += 1) sim.step(input, DT);
};

// ---------- 1. SSOT — alocação 5 × 20 ----------

test('SSOT: 5 caminhões × 20 lugares — alocação determinística dos 100 operativos', () => {
  assert.equal(ZU_CONVOY.TRUCKS, 5);
  assert.equal(ZU_CONVOY.TRUCK_CAPACITY, 20);
  assert.equal(ZU_CONVOY.TRUCKS * ZU_CONVOY.TRUCK_CAPACITY, 100);
  assert.equal(CONVOY_BED_SEATS.length, 20);
  // ordem de entrada: índice 0 = jogador (caminhão 0, lugar 0)
  assert.equal(truckOfIndex(0), 0);
  assert.equal(truckSeatOfIndex(0), 0);
  assert.equal(truckOfIndex(19), 0);
  assert.equal(truckSeatOfIndex(19), 19);
  assert.equal(truckOfIndex(20), 1);
  assert.equal(truckSeatOfIndex(20), 0);
  assert.equal(truckOfIndex(99), 4);
  assert.equal(truckSeatOfIndex(99), 19);
  // cada caminhão lota antes de abrir o próximo (sem buracos)
  for (let t = 0; t < 5; t += 1) {
    const seats = Array.from({ length: 100 }, (_, i) => i).filter((i) => truckOfIndex(i) === t);
    assert.equal(seats.length, 20, `caminhão ${t + 1} lota com 20`);
    assert.deepEqual(seats.map((i) => truckSeatOfIndex(i)), Array.from({ length: 20 }, (_, s) => s));
  }
});

// ---------- 2. SSOT — formação ----------

test('SSOT: formação em coluna — pitch 20 m, coluna de 88 m, sem desvio lateral', () => {
  assert.equal(ZU_CONVOY.CONVOY_PITCH_M, 20);
  assert.equal(CONVOY_COLUMN_LEN_M, 88); // 4 intervalos de 20 m + 8 m de caminhão
  const leader = convoyTruckPoseAt(8000, ROUTE, 0);
  const tail = convoyTruckPoseAt(8000, ROUTE, 4);
  const gap = Math.hypot(tail.x - leader.x, tail.z - leader.z);
  assert.ok(Math.abs(gap - 80) < 1e-6, `líder→cauda = 80 m (4 × 20), medido ${gap}`);
  // todos na MESMA linha da rota (coluna única, sem desvio lateral)
  const routeDir = { x: ROUTE.x1 - ROUTE.x0, z: ROUTE.z1 - ROUTE.z0 };
  const len = Math.hypot(routeDir.x, routeDir.z);
  for (let t = 1; t < 5; t += 1) {
    const p = convoyTruckPoseAt(8000, ROUTE, t);
    const cross = Math.abs((p.x - leader.x) * routeDir.z - (p.z - leader.z) * routeDir.x) / len;
    assert.ok(cross < 1e-9, `caminhão ${t + 1} na linha da rota (desvio ${cross})`);
  }
  // a pose do comboio é a pose do trem (mesma rota, mesmo relógio)
  assert.deepEqual(convoyRoute('seed-x'), trainRoute('seed-x'));
  const pose = convoyPoseAt(8000, ROUTE);
  assert.ok(Math.abs(pose.x - (-45)) < 1e-9 && Math.abs(pose.z - 83) < 1e-9, 'meio da rota aos 8 s');
  assert.equal(pose.progress, 0.5);
});

// ---------- 3. SSOT — relógio ----------

test('SSOT: relógio idêntico ao trem — embarque 3,4 s / mureta 8 s / chegada 16 s / último 36 s / desbloqueio 31 s', () => {
  assert.equal(ZU_CONVOY.EMBARQUE_MS, ZU_TRAIN.EMBARQUE_MS);
  assert.equal(ZU_CONVOY.DOOR_OPEN_MS, ZU_TRAIN.DOOR_OPEN_MS);
  assert.equal(ZU_CONVOY.ARRIVAL_MS, ZU_TRAIN.ARRIVAL_MS);
  assert.equal(ZU_CONVOY.GRACE_S, ZU_TRAIN.GRACE_S);
  assert.equal(ZU_CONVOY.COMBAT_UNLOCK_MS, COMBAT_UNLOCK_MS);
  assert.equal(ZU_CONVOY.COMBAT_UNLOCK_MS, 31000);
  assert.equal(LAST_TRUCK_STOP_MS, 36000);
  assert.equal(truckStopMs(0), 16000);
  assert.equal(truckStopMs(4), 36000);
  assert.equal(truckStopMs(2), 26000);
  assert.equal(truckStopped(15999, 0), false);
  assert.equal(truckStopped(16000, 0), true);
  assert.equal(truckStopped(35999, 4), false);
  assert.equal(truckStopped(36000, 4), true);
  assert.equal(zuConvoyPhase(0), 'embarque');
  assert.equal(zuConvoyPhase(3400), 'em_rota');
  assert.equal(zuConvoyPhase(8000), 'portas');
  assert.equal(zuConvoyPhase(16000), 'grace');
  assert.equal(zuConvoyPhase(30999), 'grace');
  assert.equal(zuConvoyPhase(31000), 'combate');
  // nuance do comboio: o ÚLTIMO caminhão para aos 36 s — JÁ em fase de
  // combate (o desbloqueio global é aos 31 s; o caminhão tardio chega sob
  // fogo, protegido só pelo escudo de pouso de 15 s)
  assert.equal(zuConvoyPhase(36000), 'combate');
  // janela da mureta: abre aos 8 s, fecha na parada do ÚLTIMO caminhão
  assert.equal(convoyDoorWindowOpen(7999), false);
  assert.equal(convoyDoorWindowOpen(8000), true);
  assert.equal(convoyDoorWindowOpen(35999), true);
  assert.equal(convoyDoorWindowOpen(36000), false);
  // janela por caminhão: fecha na parada do PRÓPRIO caminhão
  assert.equal(truckJumpWindowOpen(15999, 0), true);
  assert.equal(truckJumpWindowOpen(16000, 0), false);
  assert.equal(truckJumpWindowOpen(35000, 4), true);
  assert.equal(truckJumpWindowOpen(36000, 4), false);
});

// ---------- 4. SSOT — salto ----------

test('SSOT: salto da carroceria — altura 1,5 m, clamp dentro do raio seguro, fluxos nunca colidem', () => {
  // rota longe do centro: o salto cru seria fora do raio seguro (155 m)
  const far = { x0: 298, z0: 0, x1: 148, z1: 0 };
  const raw = safeConvoyJumpPose(8000, far, 0, 1e9); // sem clamp: referência
  assert.equal(raw.y, ZU_CONVOY.JUMP_HEIGHT);
  assert.equal(raw.y, 1.5);
  assert.ok(Math.hypot(raw.x, raw.z) > 155, 'salto cru estaria fora do raio seguro');
  const clamped = safeConvoyJumpPose(8000, far, 0, 155);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= 155, 'clamp traz o pouso p/ dentro do raio');
  assert.ok(clamped.x < raw.x, 'o clamp AVANÇA pela rota (nunca volta)');
  assert.ok(Math.abs(Math.abs(clamped.z) - Math.abs(raw.z)) < 1e-9, 'o clamp mantém o desvio lateral');
  assert.deepEqual(clamped.prevented, ZU_CONVOY_ACCIDENTS);
  // raio de mundo ampliado (CIGKV 5× = 365 m): sem clamp no mesmo ponto
  const wide = safeConvoyJumpPose(8000, far, 0, 365);
  assert.deepEqual({ x: wide.x, z: wide.z }, { x: raw.x, z: raw.z });
  // fluxos por caminhão nunca colidem: 5 laterais distintas, ≥ 0,45 m entre si
  const jumps = [0, 1, 2, 3, 4].map((t) => safeConvoyJumpPose(8000, ROUTE, t, 1e9));
  let minGap = Infinity;
  for (let a = 0; a < jumps.length; a += 1) {
    for (let b = a + 1; b < jumps.length; b += 1) {
      minGap = Math.min(minGap, Math.hypot(jumps[a].x - jumps[b].x, jumps[a].z - jumps[b].z));
    }
  }
  assert.ok(minGap >= 0.44, `fluxos separados por ≥ 0,45 m (mín ${minGap.toFixed(2)} m)`);
});

// ---------- 5. SSOT — desembarque ----------

test('SSOT: desembarque — 100 slots sem sobreposição, bots +35 m, jogador no slot 0', () => {
  const slots = Array.from({ length: 100 }, (_, i) => convoySlotPose(ROUTE, truckOfIndex(i), truckSeatOfIndex(i)));
  let minGap = Infinity;
  for (let a = 0; a < slots.length; a += 1) {
    for (let b = a + 1; b < slots.length; b += 1) {
      minGap = Math.min(minGap, Math.hypot(slots[a].x - slots[b].x, slots[a].z - slots[b].z));
    }
  }
  assert.ok(minGap >= 1.79, `slots separados por ≥ 1,8 m (mín ${minGap.toFixed(2)} m)`);
  // bots pousam 35 m à frente do slot do jogador (evita emboscada no spawn)
  const botSlot = convoySlotPose(ROUTE, 0, 0, 35);
  const playerSlot = convoySlotPose(ROUTE, 0, 0, 0);
  assert.ok(Math.abs(Math.hypot(botSlot.x - playerSlot.x, botSlot.z - playerSlot.z) - 35) < 1e-9);
  // slot do jogador: 17,76 m do ponto de chegada, dentro da área jogável
  assert.ok(Math.hypot(playerSlot.x - ROUTE.x1, playerSlot.z - ROUTE.z1) < 36);
  assert.equal(playerSlot.y, 0);
});

// ---------- 6. SSOT — anúncio ----------

test('SSOT: anúncio do comboio — vocabulário trucks, sem "vagão"', () => {
  const a = zuConvoyAnnouncement(0);
  assert.equal(a.mode, 'convoy');
  assert.equal(a.protocol, 'zu_convoy_v1'); // anúncio interno do veículo; o evento zuIngress usa o contrato público canônico
  assert.equal(a.trucks, 5);
  assert.equal(a.truckCapacity, 20);
  assert.equal(a.truckGapMs, 5000);
  assert.equal(a.lastTruckStopMs, 36000);
  assert.equal(a.combatLockedUntil, 31000, 'desbloqueio aos 31 s (epoch 0 + COMBAT_UNLOCK_MS)');
  assert.ok(JSON.stringify(a).indexOf('vagão') === -1, 'o anúncio do comboio não fala em vagão');
});

// ---------- 7. autoridade offline (sim3d) ----------

test('sim: Ckesalth embarca a bordo — jogador no caminhão 0, lugar 0, relógio ativo', () => {
  const sim = new KhaaosSim3D({ seed: 'ZU-CONVOY-A', botCount: 99, scenarioId: 'Ckesalth' });
  sim.start('belt');
  assert.equal(sim.entryProtocol, 'ZU_VEHICLE_ENTRY_V1');
  assert.equal(sim.trainT, 0);
  assert.equal(sim.player.trainOnboard, true);
  assert.equal(sim.player.wagon, 0);
  assert.equal(sim.player.zuSeat, 0);
  const actors = [sim.player, ...sim.bots];
  assert.equal(actors.length, 100);
  for (let t = 0; t < 5; t += 1) {
    assert.equal(actors.filter((a) => a.wagon === t).length, 20, `caminhão ${t + 1}: 20 a bordo`);
  }
  assert.equal(sim.zuEvent?.kind !== undefined, true, 'o evento do ring já foi sorteado no embarque');
});

test('sim: sem salto do comboio — desembarque na parada, escudo 15 s', () => {
  const sim = new KhaaosSim3D({ seed: 'ZU-CONVOY-B', botCount: 2, scenarioId: 'Ckesalth' });
  sim.start('belt');
  step(sim, 9);
  assert.equal(sim.doorJump(), false, 'salto controlado abolido (Lucas, 2026-12-29)');
  assert.equal(sim.player.trainOnboard, true, 'segue a bordo em movimento');
  step(sim, 8); // parada do caminhão 0 (16 s)
  assert.equal(sim.player.trainOnboard, false, 'desembarcou na parada');
  assert.equal(sim.player.dropPhase, null, 'sem paraquedas/queda');
  assert.ok(sim.player.zuShieldT > 14, 'escudo de 15 s no desembarque');
  assert.equal(sim.events.some((e) => e.type === 'zuEarlyJump' || e.type === 'botDoorJump'), false, 'nenhum salto registrado');
});

test('sim: desembarque escalonado — caminhão 0 aos 16 s, último aos 36 s, escudo renovado no desbloqueio', () => {
  const sim = new KhaaosSim3D({ seed: 'ZU-CONVOY-C', botCount: 5, spectate: true, scenarioId: 'Ckesalth' });
  sim.start('belt');
  const route = sim.trainRoutePts;
  step(sim, 16.5);
  assert.equal(sim.player.trainOnboard, false, 'jogador desembarca na parada do caminhão 0');
  assert.ok(sim.player.zuShieldT > 0, 'escudo de pouso ativo');
  const slot = convoySlotPose(route, 0, 0, 0);
  assert.ok(Math.hypot(sim.player.x - slot.x, sim.player.z - slot.z) < 0.01, 'jogador no slot 0 do caminhão 0');
  step(sim, 15); // ~31,5 s — desbloqueio de combate
  assert.equal(sim.combatUnlockedAnnounced, true);
  assert.ok(sim.player.zuShieldT > 14, 'escudo RENOVADO no desbloqueio (+15 s)');
  step(sim, 5.5); // ~37 s — último caminhão parou
  assert.equal(sim.lastWagonArrived, 4);
  assert.equal(sim.trainArrived, true);
  assert.ok(sim.bots.every((b) => !b.trainOnboard), 'todos os bots desembarcaram até os 36 s');
});

test('sim: a bordo após o desbloqueio — caminhão tardio fora de alcance de ataques', () => {
  const sim = new KhaaosSim3D({ seed: 'ZU-CONVOY-D', botCount: 2, spectate: true, scenarioId: 'Ckesalth' });
  sim.start('belt');
  const bot = sim.bots[1]; // i%3 !== 0 → não salta; segue até a parada do caminhão
  bot.wagon = 4; bot.zuSeat = 0; // último caminhão: parada em 36 s
  step(sim, 16.5); // jogador desembarca do caminhão 0
  assert.equal(sim.player.trainOnboard, false);
  assert.equal(bot.trainOnboard, true, 'bot segue a bordo do caminhão 5');
  step(sim, 16.5); // ~33 s — combate livre, bot AINDA a bordo
  assert.equal(sim.combatUnlockedAnnounced, true);
  assert.equal(bot.trainOnboard, true);
  bot.x = sim.player.x; bot.z = sim.player.z - 3; bot.y = 0; // alvo alcançável
  const life0 = bot.life;
  step(sim, 2, { fire: true, yaw: 0 });
  assert.equal(bot.life, life0, 'quem está a bordo não pode ser atacado (não pode agir)');
  step(sim, 3.5); // ~38,5 s — caminhão 5 parou: desembarque obrigatório
  assert.equal(bot.trainOnboard, false);
  assert.ok(bot.zuShieldT > 0 && bot.zuShieldT <= ZU_CONVOY.GRACE_S, 'desembarque tardio recebe o escudo de 15 s (já em decaimento)');
});

// ---------- 8. autoridade online (room3d) — paridade ----------

test('room: paridade sim↔sala — mesma rota, mesma alocação, mesmo salto, mesmo evento', () => {
  const seed = 'ZU-CONVOY-PARITY';
  const sim = new KhaaosSim3D({ seed, botCount: 3, scenarioId: 'Ckesalth' });
  sim.start('belt');
  const room = new MatchRoom3D({ id: 'zu-convoy-parity', seed, capacity: 5, botFill: 3, scenarioId: 'Ckesalth' });
  room.addPlayer('human');
  assert.equal(room.start('human', 'belt'), true);
  assert.equal(room.entryProtocol, 'ZU_VEHICLE_ENTRY_V1');
  assert.deepEqual(room.trainRoutePts, sim.trainRoutePts, 'mesma rota, mesma seed');
  const roomActors = [...room.humans.values(), ...room.bots];
  const simActors = [sim.player, ...sim.bots];
  assert.equal(roomActors.length, simActors.length);
  roomActors.forEach((a, i) => {
    assert.equal(a.wagon, simActors[i].wagon, `ator ${i}: mesmo caminhão`);
    assert.equal(a.zuSeat, simActors[i].zuSeat, `ator ${i}: mesmo lugar`);
  });
  assert.equal(room.zuEvent.kind, sim.zuEvent.kind, 'mesmo evento do ring');
  assert.equal(room.zuEvent.atMs, sim.zuEvent.atMs, 'mesmo instante do evento');
  assert.equal(room.zuEvent.totalDamageVL, sim.zuEvent.totalDamageVL, 'mesmo dano do evento');
  const snap = room.snapshot('human');
  assert.equal(snap.zuTrain.mode, 'convoy');
  assert.equal(snap.zuTrain.trucks, 5);
  assert.equal(snap.zuTrain.truckCapacity, 20);
  assert.equal(snap.zuTrain.lastTruckStopMs, 36000);
  assert.equal(snap.zuTrain.zuEvent.kind, sim.zuEvent.kind);
  // salto: relógio congelado aos 10 s — a pose da sala é a pose da sim
  const realNow = Date.now;
  try {
    const FROZEN = realNow();
    Date.now = () => FROZEN;
    room.trainStartedAtEpoch = FROZEN - 10000;
    assert.equal(room.doorJump('human'), false, 'salto abolido na autoridade');
    const human = room.humans.get('human');
    assert.equal(human.trainOnboard, true, 'segue a bordo em movimento');
    room.trainStartedAtEpoch = FROZEN - 17000; // caminhão 0 parou (16 s)
    room.tick(1 / 20);
    assert.equal(human.trainOnboard, false, 'desembarcou na parada');
    assert.equal(human.dropPhase, null, 'sem paraquedas');
    assert.ok(human.zuShieldT > 14, 'escudo de 15 s (decaimento do tick)');
  } finally {
    Date.now = realNow;
  }
});

test('room: desembarque escalonado do comboio no snapshot', () => {
  const room = new MatchRoom3D({ id: 'zu-convoy-room2', seed: 'ZU-CONVOY-E', capacity: 4, botFill: 3, scenarioId: 'Ckesalth' }); // Arukheea virou desembarque naval (2026-12-26); comboio = Ckesalth
  room.addPlayer('human');
  room.start('human', 'belt');
  const realNow = Date.now;
  try {
    const FROZEN = realNow();
    Date.now = () => FROZEN;
    room.trainStartedAtEpoch = FROZEN - 16100; // caminhão 0 parou
    room.tick(1 / 20);
    const human = room.humans.get('human');
    assert.equal(human.trainOnboard, false, 'humano desembarca na parada do caminhão 0');
    assert.ok(human.zuShieldT > 14.9 && human.zuShieldT <= 15, 'escudo de pouso ativo (15 s, já em decaimento no tick)');
    assert.equal(room.lastWagonArrived, 0);
    room.trainStartedAtEpoch = FROZEN - 36500; // último caminhão parou
    room.tick(1 / 20);
    assert.equal(room.lastWagonArrived, 4);
    assert.equal(room.trainArrived, true);
    assert.ok([...room.humans.values(), ...room.bots].every((a) => !a.trainOnboard), 'todos desembarcaram até os 36 s');
    const snap = room.snapshot('human');
    assert.equal(snap.zuTrain.mode, 'convoy');
  } finally {
    Date.now = realNow;
  }
});
