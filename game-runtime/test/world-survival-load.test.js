import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { MatchRoom3D } from '../server/room3d.js';
import { disembarcarSim, disembarcarSala } from './helpers/zuProtocolo.js'; // Task 53 — fixture do protocolo do trem

// Fase 42 — sobrevivências 1:1 com o README:
//   Ckesalth (W3) — TOXIC_SMOKE  "Assassino Silencioso" (fumaça até smokeTopY 180)
//   CIGKV         — KHAOS_GRAVITY "Pulso Khaaos" (Protocolo CIGKV, 4 pilões)
//   Arukheea (W4) — TSUNAMI_WAVE  "Tsunami" (mar até submergeBelowY 90)

test('Ckesalth toxic smoke floods low terrain and preserves high exploration routes', () => {
  const sim = new KhaaosSim3D({ seed: 'CKESALTH-SMOKE', botCount: 0, airdrop: false, scenarioId: 'Ckesalth' });
  sim.start('belt');
  disembarcarSim(sim); // Task 53 — protocolo do trem cumprido antes do teste
  sim.player.x = 0;
  sim.player.z = 0;
  sim.smokeTimer = 139.99;
  sim.step(DEFAULT_INPUT, 0.02);
  assert.equal(sim.smokeActive, true);
  assert.ok(sim.player.life < 100);
  assert.ok(sim.events.some((event) => event.type === 'toxicSmokeStart'));

  const high = new KhaaosSim3D({ seed: 'CKESALTH-FORGE', botCount: 0, airdrop: false, scenarioId: 'Ckesalth' });
  high.start('belt');
  disembarcarSim(high); // Task 53 — protocolo do trem cumprido antes do teste
  high.player.x = 0;
  high.player.z = 0;
  high.player.y = 220;
  high.smokeTimer = 139.99;
  high.step(DEFAULT_INPUT, 0.02);
  const lifeAtStart = high.player.life;
  high.step(DEFAULT_INPUT, 1);
  assert.equal(high.player.life, lifeAtStart);
});

test('CIGKV Pulso Khaaos drains exposed shields while quantum anchors protect explorers', () => {
  const exposed = new KhaaosSim3D({ seed: 'CIGKV-EXPOSED', botCount: 0, airdrop: false, scenarioId: 'CIGKV' });
  exposed.start('belt');
  disembarcarSim(exposed); // Task 53 — protocolo do trem cumprido antes do teste
  exposed.player.x = 160;
  exposed.player.z = -90;
  exposed.player.vy = 6;
  exposed.player.onGround = false;
  const exposedArmor = exposed.player.armor;
  exposed.quantumTimer = SCENARIOS.CIGKV.survival.intervalSeconds - 0.01;
  exposed.step(DEFAULT_INPUT, 0.02);
  assert.equal(exposed.quantumActive, true);
  assert.equal(exposed.player.gravityScale, 0.35);
  assert.ok(exposed.player.armor < exposedArmor, 'operador fora da âncora deve perder escudo');
  assert.ok(exposed.player.y > 0, 'gravidade reduzida deve manter o operador no ar por mais tempo');
  assert.ok(exposed.events.some((event) => event.type === 'gravityAnomalyStart'));

  const anchored = new KhaaosSim3D({ seed: 'CIGKV-ANCHOR', botCount: 0, airdrop: false, scenarioId: 'CIGKV' });
  anchored.start('belt');
  disembarcarSim(anchored); // Task 53 — protocolo do trem cumprido antes do teste
  anchored.player.x = 0;
  anchored.player.z = 0;
  const anchoredArmor = anchored.player.armor;
  anchored.quantumTimer = SCENARIOS.CIGKV.survival.intervalSeconds - 0.01;
  anchored.step(DEFAULT_INPUT, 0.02);
  assert.equal(anchored.player.armor, anchoredArmor, 'Nexus deve proteger o escudo durante o Pulso Khaaos');
  assert.deepEqual(anchored.world.quantumAnchors.map((anchor) => anchor.id), ['NEXUS', 'NORTH', 'EAST', 'WEST']);
});

test('CIGKV authoritative room replicates anomaly events and anchor protection', () => {
  const room = new MatchRoom3D({ id: 'cigkv-survival', seed: 'CIGKV-ROOM', capacity: 2, botFill: 0, airdrop: false, scenarioId: 'CIGKV' });
  assert.ok(room.addPlayer('exposed', 'EXPOSED'));
  assert.ok(room.addPlayer('anchored', 'ANCHORED'));
  assert.ok(room.start('exposed', 'belt'));
  disembarcarSala(room, 'exposed'); // Task 53 — protocolo do trem cumprido antes do teste
  room.humans.get('exposed').x = 160;
  room.humans.get('exposed').z = -90;
  room.humans.get('anchored').x = 0;
  room.humans.get('anchored').z = 0;
  room.quantumTimer = SCENARIOS.CIGKV.survival.intervalSeconds - 0.01;
  room.tick(0.02);
  const exposedEvents = room.drainEvents('exposed');
  const anchoredEvents = room.drainEvents('anchored');
  assert.ok(exposedEvents.some((event) => event.type === 'gravityAnomalyStart'));
  assert.ok(exposedEvents.some((event) => event.type === 'shieldDrain'));
  assert.ok(anchoredEvents.some((event) => event.type === 'gravityAnomalyStart'));
  assert.equal(room.humans.get('anchored').armor, 35);
  assert.equal(room.snapshot('anchored').survival.active, true);
});

test('Arukheea tsunami integrates 60 players and remains within the simulation budget', () => {
  // Fase 42 — o tsunami canônico (README W4) mora no Arukheea
  const room = new MatchRoom3D({ id: 'arukheea-load', seed: 'ARUKHEEA-60P', region: 'sa-east', capacity: 60, botFill: 0, airdrop: false, scenarioId: 'Arukheea' });
  for (let i = 0; i < 60; i++) assert.ok(room.addPlayer(`p${i}`, `OPERADOR-${i}`));
  assert.ok(room.start('p0', 'belt'));
  disembarcarSala(room, 'p0'); // Task 53 — protocolo do trem cumprido antes do teste
  // REFÚGIO PISÁVEL (Fase 24): floors são a mecânica de superfícies altas
  // (mezaninos); uma plataforma em y=95 (> submergeBelowY 90) abriga 12 atores
  // que CAEM de 120m e pousam (pouso varrido) — o tsunami completa o ciclo
  // porque a partida não acaba (sobreviventes > 1).
  room.physicsWorld.floors.push({ minX: -500, maxX: 500, minZ: -500, maxZ: 500, yMax: 95 }); // Fase 12.4: refúgio cobre a arena 894 m
  for (const [index, actor] of [...room.humans.values()].entries()) actor.y = index % 5 === 0 ? 120 : 0;
  room.tsunamiTimer = 179.99;

  const started = performance.now();
  room.tick(0.02);
  for (let i = 0; i < 800; i++) room.tick(0.05);
  const elapsedMs = performance.now() - started;
  const events = [...room.humans.keys()].flatMap((id) => room.drainEvents(id));

  assert.ok(events.filter((event) => event.type === 'tsunamiStart').length >= 60);
  assert.ok(events.some((event) => event.type === 'tsunamiEnd'));
  // refúgio: os 12 que caíram de 120m pousaram em y=95 (acima da submersão)
  const survivors = [...room.humans.values()].filter((a) => a.alive);
  assert.ok(survivors.length === 12, `sobreviventes no refúgio: ${survivors.length}`);
  for (const a of survivors) assert.ok(Math.abs(a.y - 95) < 1e-6, `y do refugiado: ${a.y}`);
  assert.ok([...room.humans.values()].some((actor) => actor.life < 100));
  assert.ok(elapsedMs < 2500, `60 jogadores × 40s simulados excederam 2500ms: ${elapsedMs.toFixed(1)}ms`);
});
