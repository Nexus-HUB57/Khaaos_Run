import test from 'node:test';
import assert from 'node:assert/strict';
import { KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { arenaRingStartFor } from '../src/game3d/safeZone.js'; // Fase 12 — anel inicial por mundo (170 na escala 1×; 380 no CIGKV 5×)

test('ZU entry: CIGKV starts grounded and emits synchronized train ingress', () => {
  const sim = new KhaaosSim3D({ seed: 'ZU-ENTRY-1', botCount: 2 });
  sim.start('belt');
  const ingress = sim.events.find((event) => event.type === 'zuIngress');
  assert.equal(sim.entryProtocol, 'ZU_VEHICLE_ENTRY_V1');
  assert.equal(sim.player.dropPhase, null);
  assert.equal(sim.player.onGround, true);
  assert.equal(ingress.protocol, 'ZU_VEHICLE_ENTRY_V1');
  assert.equal(ingress.mode, 'train');
  assert.equal(ingress.durationMs, 3400);
});

test('ZU entry online: CIGKV emits authoritative train clock and no airborne actor', () => {
  const room = new MatchRoom3D({ id: 'zu-entry-room', seed: 'ZU-ENTRY-2', capacity: 2, botFill: 1 });
  room.addPlayer('human');
  assert.equal(room.start('human', 'belt'), true);
  assert.equal(room.entryProtocol, 'ZU_VEHICLE_ENTRY_V1');
  const actors = [...room.humans.values(), ...room.bots];
  assert.ok(actors.every((actor) => actor.dropPhase === null && actor.onGround));
  const ingress = room.drainEvents('human').find((event) => event.type === 'zuIngress');
  assert.equal(ingress.protocol, 'ZU_VEHICLE_ENTRY_V1');
  assert.equal(ingress.mode, 'train');
});

// Decisão do Lucas (2026-12-09): trem nos mundos sem transporte — o modo
// portal sai. Barburhen e Priadus embarcam no Zu; Ckesalth e Arukheea
// ficam no comboio (zu_convoy_v1, #472). A limpeza pós-#473 removeu o
// fallback do portal (sim3d.js/room3d.js) — o contrato do ingresso é pino
// por test/zu-ingress-contract.test.js.
test('ZU entry: Barburhen e Priadus entram de trem (decisão 09-12 — portal aposentado)', () => {
  for (const scenarioId of ['Barburhen', 'Priadus']) {
    const sim = new KhaaosSim3D({ seed: 'ZU-ENTRY-4W', botCount: 0, scenarioId });
    sim.start('belt');
    const ingress = sim.events.find((event) => event.type === 'zuIngress');
    assert.equal(sim.entryProtocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: protocolo do trem`);
    assert.equal(ingress.protocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: evento do trem`);
    assert.equal(ingress.mode, 'train', `${scenarioId}: modo trem`);
    assert.equal(ingress.durationMs, 3400, `${scenarioId}: duração do embarque`);
    assert.equal(sim.trainT, 0, `${scenarioId}: viagem a bordo desde o start`);
  }
});

// Comboio — Ckesalth e Arukheea deixam o portal: o esquadrão chega em 5
// caminhões de guerra (zu_convoy_v1), com o mesmo relógio do trem.
test('ZU entry: Ckesalth entra de comboio (zu_convoy_v1)', () => {
  for (const scenarioId of ['Ckesalth']) {
    const sim = new KhaaosSim3D({ seed: 'ZU-ENTRY-CONVOY', botCount: 0, scenarioId });
    sim.start('belt');
    const ingress = sim.events.find((event) => event.type === 'zuIngress');
    assert.equal(sim.entryProtocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: protocolo do comboio`);
    assert.equal(ingress.protocol, 'ZU_VEHICLE_ENTRY_V1', `${scenarioId}: evento do comboio`);
    assert.equal(ingress.mode, 'convoy', `${scenarioId}: modo comboio`);
    assert.equal(ingress.durationMs, 3400, `${scenarioId}: embarque de 3,4 s`);
    assert.equal(ingress.trucks, 5, `${scenarioId}: 5 caminhões`);
    assert.equal(ingress.truckCapacity, 20, `${scenarioId}: 20 lugares por caminhão`);
    assert.equal(ingress.lastTruckStopMs, 36000, `${scenarioId}: último caminhão aos 36 s`);
    assert.notEqual(sim.trainT, null, `${scenarioId}: relógio do transporte ativo`);
    assert.equal(sim.player.trainOnboard, true, `${scenarioId}: jogador a bordo`);
  }
});

test('ZU entry: Arukheea entra de desembarque naval (zu_landing_v1, 2026-12-26)', () => {
  const sim = new KhaaosSim3D({ seed: 'ZU-ENTRY-LANDING', botCount: 0, scenarioId: 'Arukheea' });
  sim.start('belt');
  const ingress = sim.events.find((event) => event.type === 'zuIngress');
  assert.equal(ingress.mode, 'landing');
  assert.equal(ingress.vehicle, 'landing-craft');
  assert.equal(ingress.craft, 10);
  assert.equal(ingress.craftCapacity, 10);
  assert.equal(ingress.lastCraftStopMs, 35800);
  assert.equal(sim.player.trainOnboard, true, 'jogador a bordo da lancha');
  assert.equal(sim.player.wagon, 0, 'jogador na lancha 0');
});

test('ZU entry online: Ckesalth emite relógio autoritativo do comboio', () => {
  const room = new MatchRoom3D({ id: 'zu-entry-convoy-room', seed: 'ZU-ENTRY-CONVOY-2', capacity: 2, botFill: 1, scenarioId: 'Ckesalth' });
  room.addPlayer('human');
  assert.equal(room.start('human', 'belt'), true);
  assert.equal(room.entryProtocol, 'ZU_VEHICLE_ENTRY_V1');
  const ingress = room.drainEvents('human').find((event) => event.type === 'zuIngress');
  assert.equal(ingress.protocol, 'ZU_VEHICLE_ENTRY_V1');
  assert.equal(ingress.mode, 'convoy');
  assert.equal(ingress.trucks, 5);
  assert.equal(room.trainAnnounce.mode, 'convoy');
  assert.equal(room.trainAnnounce.trucks, 5);
});

// Fase 2.1 (item 5) — reteste ao vivo: em Priadus a VL caía 100→66 antes de
// qualquer salto porque o spawn (-90,150) estava a 174.9 m do centro do anel,
// FORA do raio inicial de 170 m — o jogador nascia fora da zona segura e
// tomava dano de anel desde o 1º segundo (modo portal: sem trem, sem escudo).
test('ZU entry: spawn de todo mundo nasce dentro do anel inicial', () => {
  for (const scenarioId of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const sim = new KhaaosSim3D({ seed: 'ZU-SPAWN-RING', botCount: 0, scenarioId });
    sim.start('belt');
    const s = sim.world.playerSpawn;
    const dist = Math.hypot(s.x, s.z);
    const ringStart = arenaRingStartFor(scenarioId);
    assert.ok(dist < ringStart, `${scenarioId}: spawn a ${dist.toFixed(1)} m do centro — dentro do anel inicial (${ringStart} m)`);
    for (let i = 0; i < 30; i++) sim.step({ ...DEFAULT_INPUT }, 1 / 30); // 1 s parado no spawn
    assert.equal(sim.player.life, 100, `${scenarioId}: sem dano de anel parado no spawn`);
  }
});
