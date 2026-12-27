// Khaaos Run — Trem do Zu em Barburhen e Priadus (decisão do Lucas, 2026-12-09)
//
// O projeto inicial já definia: todos os mundos embarcam no trem do Zu.
// Barburhen e Priadus ganham o trem (mesmo `zuIngress` do CIGKV).
// Ckesalth e Arukheea ficam no comboio de guerra (zu_convoy_v1, #472,
// já na main) — o trem não os toca mais; o comboio é o transporte deles,
// com o mesmo relógio e o mesmo evento aleatório do ring. Até aqui só o
// CIGKV tinha `zuIngress` com mode 'train'; Barburhen e Priadus caíam no
// fallback `zu_portal_v1` (sim3d.js e room3d.js) e nunca viam o trem, o
// salto, o escudo de pouso nem o evento aleatório do ring — e os temas
// por mundo da #454 (zuTrainTheme.js, só cor e luz) nunca apareciam ao
// vivo fora do CIGKV.
//
// A mudança é a config por mundo (scenarios.js): Barburhen e Priadus
// ganham o mesmo `zuIngress` do CIGKV. O protocolo é genérico (SSOT
// zuTrain.js): rota derivada do playerSpawn do mundo, raio seguro do
// salto do anel DO MUNDO (arenaRingStartFor − 15 m), tema resolvido do
// worldId (o bug da #462 — tema do parâmetro, nulo no caminho real — já
// está corrigido no TrainRide: `resolveTrainTheme(worldId)`).
//
// A limpeza pós-#473 removeu o fallback do portal (sim3d.js/room3d.js) e os
// ramos de exibição em main3d.js — nenhum caminho volta a entrada em solo.
// O contrato do ingresso é pino por test/zu-ingress-contract.test.js
// (5 mundos, trem ou comboio, protocolo/evento/duração coerentes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { resolveTrainTheme, ZU_TRAIN_THEMES } from '../src/shared/zuTrainTheme.js';
import { ZU_TRAIN, trainRoute, safeJumpPose, platformSlotPose, seedHashOf } from '../src/shared/zuTrain.js';
import { arenaRingStartFor } from '../src/game3d/safeZone.js';

const WORLDS = ['Barburhen', 'Priadus']; // Trem: só Barburhen e Priadus — Ckesalth/Arukheea ficam no comboio (#472).

// Sim offline: os 4 mundos entram de trem — protocolo, evento, rota e
// snapshot idênticos ao CIGKV, só muda o mundo (e o tema).
test('trem-4-mundos: sim offline entra de trem em Barburhen e Priadus (protocolo + evento + rota)', () => {
  for (const scenarioId of WORLDS) {
    const sim = new KhaaosSim3D({ seed: `TREM-4W-${scenarioId}`, botCount: 2, scenarioId });
    sim.start('belt');
    const ingress = sim.events.find((event) => event.type === 'zuIngress');
    assert.equal(sim.entryProtocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: protocolo do trem`);
    assert.equal(ingress.protocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: evento do trem`);
    assert.equal(ingress.mode, 'train', `${scenarioId}: modo trem (portal aposentado)`);
    assert.equal(ingress.durationMs, 3400, `${scenarioId}: duração do embarque`);
    assert.equal(sim.trainT, 0, `${scenarioId}: viagem a bordo desde o start`);
    assert.ok(sim.trainRoutePts, `${scenarioId}: rota do trem definida`);
    assert.equal(sim.player.trainOnboard, true, `${scenarioId}: jogador a bordo`);
    assert.ok(sim.bots.every((b) => b.trainOnboard), `${scenarioId}: bots a bordo`);
    assert.equal(sim.player.wagon, 0, `${scenarioId}: jogador no vagão 0`);
    assert.equal(sim.player.zuSeat, 0, `${scenarioId}: jogador no lugar 0`);
    // Fase 9a — evento aleatório do ring sorteado no start (determinístico
    // por seed) e anunciado no zuIngress, como no CIGKV.
    assert.ok(sim.zuEvent, `${scenarioId}: evento do Zu sorteado`);
    assert.ok(['acidente', 'incendio', 'bomba'].includes(sim.zuEvent.kind), `${scenarioId}: evento válido (${sim.zuEvent.kind})`);
    assert.equal(ingress.zuEvent?.kind, sim.zuEvent.kind, `${scenarioId}: evento anunciado no zuIngress`);
    assert.ok(sim.zuEvent.totalDamageVL <= 10, `${scenarioId}: evento nunca mata sozinho (≤10 VL)`);
    // Snapshot: há trem desde o start (phase embarque, escudo zerado — o
    // escudo de pouso só entra em vigor no pouso, como no CIGKV).
    const snap = sim.snapshot();
    assert.ok(snap.train !== null, `${scenarioId}: snapshot tem trem`);
    assert.equal(snap.train.phase, 'embarque', `${scenarioId}: fase embarque no start`);
    assert.equal(snap.train.shieldS, 0, `${scenarioId}: escudo zerado no embarque`);
    assert.equal(snap.train.wagon, 0, `${scenarioId}: vagão do jogador no snapshot`);
  }
});

// O evento é determinístico por seed em todo mundo (cliente e autoridade
// chegam ao MESMO evento sem trocar mensagem).
test('trem-4-mundos: evento do Zu determinístico por seed em Barburhen e Priadus', () => {
  for (const scenarioId of WORLDS) {
    const a = new KhaaosSim3D({ seed: 'TREM-4W-DET', botCount: 0, scenarioId });
    const b = new KhaaosSim3D({ seed: 'TREM-4W-DET', botCount: 0, scenarioId });
    a.start('belt'); b.start('belt');
    assert.deepEqual(a.zuEvent, b.zuEvent, `${scenarioId}: mesmo seed, mesmo evento`);
  }
});

// Sala online: os 4 mundos entram de trem — relógio autoritativo, trava
// de combate e snapshot com phase embarque.
test('trem-4-mundos: sala online entra de trem em Barburhen e Priadus', () => {
  for (const scenarioId of WORLDS) {
    const room = new MatchRoom3D({ id: `trem-4w-${scenarioId}`, seed: 'TREM-4W-ROOM', region: 'sa-east', capacity: 16, botFill: 1, airdrop: false, scenarioId });
    room.addPlayer('p1', 'JOGADOR-1');
    assert.ok(room.start('p1', 'belt'), `${scenarioId}: start da sala`);
    assert.equal(room.entryProtocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: protocolo do trem na sala`);
    assert.ok(room.trainStartedAtEpoch !== null, `${scenarioId}: relógio do trem ligado`);
    assert.ok(room.combatLockedUntil > Date.now(), `${scenarioId}: combate travado até a chegada + 15 s`);
    assert.equal(room.spawnProtectUntil, 0, `${scenarioId}: proteção de spawn só liga no desbloqueio (não no start)`);
    // drainEvents ANTES do snapshot: o snapshot consome a fila de eventos.
    const ingress = room.drainEvents('p1').find((event) => event.type === 'zuIngress');
    assert.ok(ingress, `${scenarioId}: evento zuIngress emitido pela sala`);
    assert.equal(ingress.mode, 'train', `${scenarioId}: evento zuIngress da sala é trem`);
    const snap = room.snapshot('p1');
    assert.ok(snap.zuTrain !== null, `${scenarioId}: snapshot traz zuTrain`);
    assert.equal(snap.zuTrain.phase, 'embarque', `${scenarioId}: phase embarque no start`);
    assert.equal(snap.zuTrain.shieldS, 0, `${scenarioId}: escudo zerado no embarque`);
    assert.equal(snap.zuTrain.wagon, 0, `${scenarioId}: vagão do jogador no snapshot`);
    assert.equal(snap.zuTrain.combatLocked, true, `${scenarioId}: combate travado no snapshot`);
  }
});

// Temas por mundo (#454): cada mundo veste o SEU tema — o trem, a estação
// e o interior resolvem do worldId (nunca do parâmetro theme, que é nulo
// no caminho real — bug da #462). Nenhum mundo herda o tema do CIGKV.
test('trem-4-mundos: cada mundo veste o seu tema (nunca o do CIGKV)', () => {
  const seen = new Set();
  for (const id of ['CIGKV', ...WORLDS]) {
    const t = resolveTrainTheme(id);
    assert.equal(t.worldId, id, `${id}: tema resolvido do worldId`);
    assert.ok(!seen.has(t.livery), `${id}: lituraria própria (não repete outro mundo)`);
    seen.add(t.livery);
    assert.ok(t.stripe !== ZU_TRAIN_THEMES.CIGKV.stripe || id === 'CIGKV', `${id}: stripe próprio`);
  }
});

// Geometria do protocolo nos 4 mundos (escala 1×, anel 170 m): o salto
// controlado NUNCA pousa fora da zona segura (clamp do safeJumpPose com
// o raio DO MUNDO), em várias seeds e vagões.
test('trem-4-mundos: salto controlado pousa dentro do anel em todo mundo', () => {
  for (const scenarioId of WORLDS) {
    const sim = new KhaaosSim3D({ seed: `TREM-4W-GEO-${scenarioId}`, botCount: 0, scenarioId });
    const spawn = sim.world.playerSpawn;
    const safeR = arenaRingStartFor(scenarioId) - 15; // 155 m na escala 1×
    for (const seed of ['S1', 'S2', 'S3', 'S4', 'S5']) {
      const route = trainRoute(spawn, seedHashOf(`${scenarioId}:${seed}`));
      for (const elapsed of [8000, 9000, 12000, 15500]) {
        for (const wagon of [0, 5, 9]) {
          const pose = safeJumpPose(elapsed, route, wagon, safeR);
          const d = Math.hypot(pose.x, pose.z);
          assert.ok(d <= safeR, `${scenarioId}/${seed} t=${elapsed} vagão ${wagon}: pouso a ${d.toFixed(1)} m — dentro do anel (${safeR} m)`);
        }
      }
    }
  }
});

// Desembarque na plataforma: os 100 lugares pousam na grade da estação
// (plataforma ±8,1 m × ±10,8 m ao redor do spawn + folga de 35 m dos
// bots ao longo da rota). O envelope é limitado: ninguém pousa além do
// anel + folga (o escudo de pouso de 15 s cobre quem pousa fora da zona).
test('trem-4-mundos: desembarque dos 100 lugares fica no envelope da estação', () => {
  for (const scenarioId of WORLDS) {
    const sim = new KhaaosSim3D({ seed: `TREM-4W-PLAT-${scenarioId}`, botCount: 0, scenarioId });
    const spawn = sim.world.playerSpawn;
    const route = trainRoute(spawn, seedHashOf(`TREM-4W-PLAT-${scenarioId}`));
    const ringStart = arenaRingStartFor(scenarioId);
    let maxD = 0;
    for (let wagon = 0; wagon < ZU_TRAIN.WAGONS; wagon++) {
      for (let seat = 0; seat < ZU_TRAIN.WAGON_CAPACITY; seat++) {
        const slot = platformSlotPose(route, wagon, seat, wagon === 0 && seat === 0 ? 0 : ZU_TRAIN.PLATFORM_BOT_CLEARANCE_M);
        maxD = Math.max(maxD, Math.hypot(slot.x, slot.z));
      }
    }
    // Envelope: spawn (≤148,7 m do centro) + folga 35 m + grade ±10,8 m.
    assert.ok(maxD <= ringStart + 60, `${scenarioId}: lugar mais distante a ${maxD.toFixed(1)} m — dentro do envelope (anel ${ringStart} m + 60 m)`);
  }
});

// Comboio (#472, já na main): Ckesalth e Arukheea NÃO entram de trem —
// o transporte deles é o comboio de 5 caminhões (zu_convoy_v1). Este pin
// trava a divisão final: trem em Barburhen/Priadus, comboio em
// Ckesalth/Arukheea, trem no CIGKV.
test('trem-4-mundos: Ckesalth no comboio, Arukheea no desembarque naval (2026-12-26)', () => {
  for (const scenarioId of ['Ckesalth']) {
    const sim = new KhaaosSim3D({ seed: `TREM-4W-CONVOY-${scenarioId}`, botCount: 0, scenarioId });
    sim.start('belt');
    const ingress = sim.events.find((event) => event.type === 'zuIngress');
    assert.equal(sim.entryProtocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: protocolo do comboio (não do trem)`);
    assert.equal(ingress.protocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: evento do comboio`);
    assert.equal(ingress.mode, 'convoy', `${scenarioId}: modo comboio`);
    assert.equal(ingress.trucks, 5, `${scenarioId}: 5 caminhões`);
    assert.equal(ingress.truckCapacity, 20, `${scenarioId}: 20 lugares por caminhão`);
  }
  const sim = new KhaaosSim3D({ seed: 'TREM-4W-LANDING-Arukheea', botCount: 0, scenarioId: 'Arukheea' });
  sim.start('belt');
  const ingress = sim.events.find((event) => event.type === 'zuIngress');
  assert.equal(ingress.mode, 'landing', 'Arukheea: modo desembarque naval');
  assert.equal(ingress.craft, 10, 'Arukheea: 10 lanchas');
  assert.equal(ingress.craftCapacity, 10, 'Arukheea: 10 lugares por lancha');
});
