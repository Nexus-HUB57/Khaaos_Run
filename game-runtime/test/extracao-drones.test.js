// Khaaos Run — EXTRAÇÃO POR DRONES (decisão do Lucas, 2026-12-18):
// relógio zerado OU último sobrevivente NÃO encerram o Rings — abre a
// extração no último espaço da Safe Zone de cada mundo (marcada com KR no
// mapa); o drone retira quem chega ao pátio; quem não extrai não vence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import {
  EXTRACTION, extractionZoneFor, extractionTrigger, createExtractionState,
  stepExtraction, dronePose,
} from '../src/game3d/extraction3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { arenaRadiusFor, PHASE_COUNT } from '../src/game3d/safeZone.js';
import { tacticalMarkers } from '../src/game3d/tacticalmap3d.js';
import { disembarcarSim, disembarcarSala } from './helpers/zuProtocolo.js';

const STEP = 1 / 30;
const DT = 1 / 20;
const idle = (seq) => ({ seq, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, ads: false, sprint: false, jump: false, interact: false, reload: false, medkit: false, throw: false, gloo: false, crouch: false, slot: 0 });

function startedSim(opts = {}) {
  const s = new KhaaosSim3D({ seed: 'EXTRACAO', botCount: 3, airdrop: false, ...opts });
  s.start('belt');
  disembarcarSim(s);
  s.consumeEvents();
  return s;
}
function stepN(s, n, from = 1) {
  const events = [];
  for (let i = 0; i < n; i++) { s.step(idle(from + i), STEP); events.push(...s.consumeEvents()); }
  return events;
}

test('extração: zona de cada mundo é o último círculo da Safe Zone, com identidade própria', () => {
  const expected = {
    CIGKV: [0, 0, 'Pátio Nexus'],
    Barburhen: [-224, 212, 'Clareira de Extração'],
    Priadus: [224, 212, 'Pátio do Templo'],
    Ckesalth: [212, -212, 'Pátio da Vila'],
    Arukheea: [212, -212, 'Pátio da Prisão'],
  };
  for (const [id, [x, z, name]] of Object.entries(expected)) {
    const zone = extractionZoneFor(resolveScenario(id));
    assert.equal(zone.x, x, `${id} centro x`);
    assert.equal(zone.z, z, `${id} centro z`);
    assert.equal(zone.name, name, `${id} identidade`);
    assert.equal(zone.finalRadius, Math.round(arenaRadiusFor(id, PHASE_COUNT - 1) * 10) / 10, `${id} raio = última fase`);
    assert.ok(zone.padRadius < zone.finalRadius, `${id} pátio dentro do círculo final`);
  }
});

test('extração: gatilho só com sobrevivente em campo', () => {
  assert.equal(extractionTrigger({ time: 0, aliveInField: 3 }), 'time');
  assert.equal(extractionTrigger({ time: 500, aliveInField: 1 }), 'last_alive');
  assert.equal(extractionTrigger({ time: 500, aliveInField: 2 }), null);
  assert.equal(extractionTrigger({ time: 0, aliveInField: 0 }), null);
});

test('extração: canal do drone retira, sair do pátio decai, janela fecha com falha', () => {
  const state = createExtractionState(resolveScenario('Barburhen'), 'time');
  const a = { id: 'a', name: 'A', alive: true, x: state.zone.x, z: state.zone.z };
  const b = { id: 'b', name: 'B', alive: true, x: state.zone.x + 200, z: state.zone.z };
  let events = stepExtraction(state, [a, b], 1);
  assert.ok(events.some((e) => e.type === 'actorExtracting' && e.id === 'a'), 'drone desce p/ quem chegou');
  a.x += 100; // sai do pátio: progresso decai, não zera de uma vez
  stepExtraction(state, [a, b], 1);
  assert.ok(a.extractT > 0 && a.extractT < 1, `decaiu sem zerar (${a.extractT})`);
  a.x = state.zone.x;
  events = stepExtraction(state, [a, b], EXTRACTION.channelSeconds);
  assert.equal(a.extractedOut, true, 'retirado pelo drone');
  assert.ok(events.some((e) => e.type === 'actorExtracted'));
  assert.equal(state.resolved, false, 'b ainda em campo: fase segue');
  events = stepExtraction(state, [a, b], EXTRACTION.windowSeconds);
  assert.equal(state.resolved, true);
  assert.equal(b.extractionFailed, true, 'quem não extrai fica para trás');
  assert.ok(events.some((e) => e.type === 'extractionResolved'));
});

test('extração: pose do drone desce, engata e sobe com o operativo', () => {
  assert.ok(dronePose(0).droneY > dronePose(0.45).droneY, 'desce');
  assert.equal(dronePose(0.45).actorLift, 0);
  assert.ok(dronePose(1).actorLift > 5, 'sobe com o operativo');
  assert.ok(dronePose(1).droneY > dronePose(0.45).droneY);
});

test('extração sim: relógio zera abre a fase (não encerra) e o drone retira o jogador no pátio', () => {
  const s = startedSim();
  const zone = extractionZoneFor(s.scenario);
  s.player.x = zone.x; s.player.z = zone.z;
  for (const b of s.bots) { b.x = zone.x + 60; b.z = zone.z; }
  s.zoneElapsed = s.matchDurationSeconds - 0.01; s.time = 0.01;
  const events = stepN(s, 2);
  assert.ok(events.some((e) => e.type === 'extractionOpen' && e.reason === 'time'), 'extração abre no relógio zero');
  assert.equal(s.over, false, 'partida NÃO encerra no relógio zero');
  assert.ok(s.snapshot().extraction?.active, 'snapshot carrega a fase');
  const later = stepN(s, Math.ceil(EXTRACTION.channelSeconds / STEP) + 5, 100);
  assert.equal(s.player.extractedOut, true, 'drone retirou o jogador');
  assert.ok(later.some((e) => e.type === 'victory' && e.extracted === true), 'vitória só depois da extração');
  assert.equal(s.over, true);
});

test('extração sim: último sobrevivente abre a fase; não extrair na janela não vence', () => {
  const s = startedSim();
  for (const b of s.bots) b.alive = false;
  s.player.x = 300; s.player.z = 300; // longe do pátio (Nexus 0,0)
  const events = stepN(s, 2);
  assert.ok(events.some((e) => e.type === 'extractionOpen' && e.reason === 'last_alive'));
  assert.equal(s.over, false, 'último sobrevivente não encerra na hora');
  s.extraction.remaining = 0.05;
  const later = stepN(s, 5, 100);
  assert.equal(s.player.extractionFailed, true);
  assert.ok(!later.some((e) => e.type === 'victory'), 'sem extração, sem vitória');
  assert.ok(later.some((e) => e.type === 'matchEnd' && e.reason === 'extraction_failed'));
  assert.equal(s.over, true);
});

test('extração sim: bots buscam o pátio e são retirados', () => {
  const s = startedSim({ botCount: 2 });
  const zone = extractionZoneFor(s.scenario);
  s.player.x = zone.x + 250; s.player.z = zone.z; // jogador longe, vivo
  s.bots[0].x = zone.x + 40; s.bots[0].z = zone.z + 10;
  s.bots[1].x = zone.x - 40; s.bots[1].z = zone.z - 10;
  for (const b of s.bots) { b.y = 0; b.dropPhase = null; }
  s.zoneElapsed = s.matchDurationSeconds - 0.01; s.time = 0.01;
  stepN(s, 2);
  assert.ok(s.extraction?.active);
  const d0 = Math.hypot(s.bots[0].x - zone.x, s.bots[0].z - zone.z);
  let guard = 0;
  while (guard++ < 30 * 60 && !s.bots.every((b) => b.extractedOut)) s.step(idle(1000 + guard), STEP);
  const d1 = Math.hypot(s.bots[0].x - zone.x, s.bots[0].z - zone.z);
  assert.ok(d1 < d0, `bot aproximou do pátio (${d0.toFixed(0)}m → ${d1.toFixed(0)}m)`);
  assert.ok(s.bots.every((b) => b.extractedOut), 'bots retirados pelo drone');
});

test('extração room: online abre, retira humano e recompensa só quem extraiu', () => {
  const ended = [];
  const room = new MatchRoom3D({
    id: 'ring3d-extr', seed: 'EXTRACAO-ROOM', region: 'sa-east', capacity: 4, botFill: 1,
    airdrop: false, onMatchEnd: (p) => ended.push(p),
  });
  room.addPlayer('p1', 'JOGADOR-1');
  room.addPlayer('p2', 'JOGADOR-2');
  assert.ok(room.start('p1', 'belt'));
  disembarcarSala(room, 'p1');
  const zone = extractionZoneFor(room.scenario);
  const p1 = room.humans.get('p1'), p2 = room.humans.get('p2');
  p1.x = zone.x; p1.z = zone.z;
  p2.x = zone.x + 300; p2.z = zone.z;
  for (const b of room.bots) b.alive = false;
  room.zoneElapsed = 10_799.99; room.time = 0.01;
  room.tick(DT);
  assert.equal(room.state, 'IN_PROGRESS', 'relógio zero não encerra a sala');
  assert.ok(room.extraction?.active, 'extração aberta online');
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'extractionOpen'));
  assert.ok(room.snapshot('p1').extraction?.active, 'snapshot online carrega a fase');
  for (let i = 0; i < Math.ceil(EXTRACTION.channelSeconds / DT) + 3; i++) room.tick(DT);
  assert.equal(p1.extractedOut, true, 'humano retirado pelo drone');
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'victory' && e.extracted === true) || room.state === 'IN_PROGRESS');
  room.extraction.remaining = 0.01;
  room.tick(DT); room.tick(DT);
  assert.equal(room.state, 'FINISHED', 'janela fechada encerra');
  assert.equal(p2.extractionFailed, true);
  assert.equal(ended.length, 1, 'recompensa uma vez');
  const r1 = ended[0].results.find((r) => r.id === 'p1');
  const r2 = ended[0].results.find((r) => r.id === 'p2');
  assert.equal(r1.survived, true, 'extraído conta como sobrevivente');
  assert.equal(r2.survived, false, 'quem ficou não conta');
  assert.equal(r2.winner, false);
});

test('extração: área marcada com KR no mapa tático', () => {
  const zone = extractionZoneFor(resolveScenario('Priadus'));
  const markers = tacticalMarkers({ extraction: zone });
  const m = markers.find((x) => x.kind === 'extraction');
  assert.ok(m, 'marcador de extração existe');
  assert.equal(m.label, 'KR');
  assert.equal(m.x, 224); assert.equal(m.z, 212);
  assert.ok(m.finalR > m.r, 'círculo final + pátio');
});
