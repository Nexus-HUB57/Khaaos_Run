// Khaaos Run — Chuva ácida × safe zone (rebase pós-#519).
// O #519 já entregou: exposição SSOT em hazards3d (cortina na borda),
// emissor gated, dano sim, EQ base/patter/sizzle. Este teste trava o
// DELTA que faltava: dano no SERVIDOR (room3d) em paridade, drizzle do
// evento vetado por posição da gota, estrutura do EQ (cascata/loop/swell)
// e ganho espacial nascendo em 0. Sem regredir o aprovado no #519.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { isOutsideSafeZone } from '../src/game3d/safeZone.js';
import { buildAmbientHazards, acidRainExposureAt, acidRainDropOutside } from '../src/game3d/hazards3d.js';
import { SurvivalFX } from '../src/game3d/survivalfx3d.js';
import { KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import {
  AmbienceEngine, WORLD_AMBIENCE, AMBIENCE_HISS_GUARD, RAIN_EQ,
} from '../src/game3d/ambience3d.js';
import { ACID_SURVIVAL_GAIN } from '../src/game3d/audio3d.js';
import { disembarcarSim, disembarcarSala } from './helpers/zuProtocolo.js';

const RING = { x: 0, z: 0, radius: 100 };

test('exposição SSOT (#519): 0 fundo dentro, cortina na borda, 1 fora', () => {
  assert.equal(acidRainExposureAt(0, 0, RING), 0, 'centro: céu limpo');
  assert.equal(acidRainExposureAt(50, 0, RING), 0, 'dentro longe da borda: zero');
  const edge = acidRainExposureAt(90, 0, RING);
  assert.ok(edge > 0 && edge < 1, `perto da borda por dentro: cortina legível (${edge.toFixed(2)})`);
  assert.equal(acidRainExposureAt(110, 0, RING), 1, 'fora: pleno');
  assert.equal(acidRainDropOutside(99, 0, RING), false, 'gota nunca nasce dentro');
  assert.equal(acidRainDropOutside(101, 0, RING), true);
  assert.equal(isOutsideSafeZone(100, 0, RING), false);
  assert.equal(isOutsideSafeZone(100.1, 0, RING), true);
  assert.equal(acidRainExposureAt(500, 0, null), 0, 'sem ring: sem chuva (fail-safe)');
});

function rainScene(tier, playerX, seconds = 5) {
  const scene = { userData: {}, add() {} };
  scene.userData.playerFocus = { x: playerX, z: 0 };
  scene.userData.ringState = { ...RING };
  const hz = buildAmbientHazards(scene, { seed: 7, playerSpawn: { x: playerX, z: 0 } },
    { id: 'Barburhen' }, tier);
  for (let i = 0; i < seconds * 60; i++) for (const fn of hz.animators) fn(1 / 60, i / 60);
  const snap = scene.userData.particles.snapshot();
  return {
    hz,
    drops: snap.filter((p) => p.shape === 1),
    splashes: snap.filter((p) => p.shape === 2),
    pool: scene.userData.particles.activeCount,
  };
}

test('emissor: dentro da safe zone não cai gota nem respingo (todos os tiers)', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const { drops, splashes, hz } = rainScene(tier, 0);
    assert.equal(drops.length, 0, `${tier}: 0 gotas no centro`);
    assert.equal(splashes.length, 0, `${tier}: 0 respingos no centro`);
    assert.equal(hz.rainExposure, 0, `${tier}: exposição 0`);
  }
});

test('emissor: fora chove pleno e nenhuma gota nasce dentro', () => {
  const fora = rainScene('high', 160);
  assert.ok(fora.drops.length > 100, `fora: chuva plena (${fora.drops.length})`);
  assert.ok(fora.drops.every((p) => Math.hypot(p.x, p.z) > RING.radius),
    'toda gota fora do círculo');
  const low = rainScene('low', 160);
  assert.ok(low.drops.length > 30 && low.drops.length < fora.drops.length,
    `low fora (${low.drops.length}) < high fora (${fora.drops.length}), preset-scaled`);
});

test('drizzle do evento acidRain também só cai na área de risco', () => {
  const run = (playerX) => {
    const scene = new THREE.Scene();
    scene.userData.playerFocus = { x: playerX, z: 0 };
    scene.userData.ringState = { ...RING };
    const spawned = [];
    const fx = new SurvivalFX(scene, { id: 'Barburhen' }, {
      particles: { spawn: (cfg) => spawned.push(cfg) },
    });
    fx.handleEvent({ type: 'acidRain', damage: 1, intervalSeconds: 10 });
    for (let i = 0; i < 60; i++) fx.update(1 / 60, i / 60);
    return spawned;
  };
  assert.equal(run(0).length, 0, 'dentro: pulso sem gota');
  const fora = run(160);
  assert.ok(fora.length > 40, `fora: drizzle do pulso (${fora.length})`);
  assert.ok(fora.every((p) => Math.hypot(p.x, p.z) > RING.radius), 'toda gota fora');
  // jogador na borda por dentro: gota que cairia dentro é vetada
  const borda = run(95);
  assert.ok(borda.every((p) => Math.hypot(p.x, p.z) > RING.radius),
    `borda: nenhuma gota dentro (${borda.length} fora)`);
});

const shrinkZone = (sim) => {
  sim.zone = sim.zone.map((p) => ({ ...p, radius: 50, radiusFrom: 50, dps: .001 }));
};

test('dano sim: pulso ácido só fere fora da safe zone', () => {
  const mk = (x) => {
    const sim = new KhaaosSim3D({ seed: 'CHUVA-SAFE', botCount: 0, airdrop: false, scenarioId: 'Barburhen' });
    sim.start('belt');
    disembarcarSim(sim);
    shrinkZone(sim);
    sim.acidTimer = 9.5;
    sim.player.x = x; sim.player.z = 0;
    for (let i = 0; i < 31; i++) sim.step(DEFAULT_INPUT, 1 / 30);
    return sim;
  };
  assert.equal(mk(0).player.life, 100, 'dentro: pulso não fere');
  const fora = mk(120);
  assert.ok(Math.abs(fora.player.life - 99) < .01, `fora: 1 de dano ácido (${fora.player.life})`);
});

test('dano servidor: paridade com a sim (gap do #519 fechado)', () => {
  const mk = (x) => {
    const room = new MatchRoom3D({
      id: `chuva-${x}`, seed: 'CHUVA-SAFE', capacity: 4, botFill: 3,
      airdrop: false, scenarioId: 'Barburhen',
    });
    room.addPlayer('p1', 'JOGADOR-1');
    room.start('p1', 'belt');
    disembarcarSala(room, 'p1');
    shrinkZone(room);
    room.acidTimer = 9.5;
    const actor = room.humans.get('p1');
    actor.x = x; actor.z = 0;
    for (let i = 0; i < 3; i++) room.tick(0.5);
    return actor;
  };
  assert.equal(mk(0).life, 100, 'servidor dentro: sem dano ácido');
  assert.ok(Math.abs(mk(120).life - 99) < .01, 'servidor fora: 1 de dano ácido');
});

test('áudio: ganho espacial nasce 0 e segue a exposição SSOT', () => {
  const e = new AmbienceEngine('Barburhen', { weather: 'rain' });
  assert.equal(e.state.rainExposure, 0, 'nasce sem som de chuva (spawn dentro)');
  assert.equal(e.state.layerGains.rain ?? 0, 0, 'ganho inicial 0');
  e.tick(1 / 60, { x: 0, z: 0, yaw: 0, rainExposure: 0 });
  assert.equal(e.state.layerGains.rain, 0, 'dentro: silêncio');
  e.tick(1 / 60, { x: 160, z: 0, yaw: 0, rainExposure: 1 });
  assert.equal(e.state.layerGains.rain, WORLD_AMBIENCE.Barburhen.layers.rain.base,
    'fora: ganho pleno equalizado');
  const aru = new AmbienceEngine('Arukheea', { weather: 'rain' });
  aru.tick(1 / 60, { x: 0, z: 0, yaw: 0, rainExposure: 0 });
  aru.setPhase(0);
  assert.ok(aru.state.layerGains.rain > 0, 'Arukheea: chuva comum não é gated');
});

test('áudio equalizado: ganhos do #519 + estrutura anti-chiado', () => {
  assert.ok(WORLD_AMBIENCE.Barburhen.layers.rain.base <= .13, 'base do #519 preservada');
  assert.ok(RAIN_EQ.patterGain <= .16 && RAIN_EQ.sizzleGain <= .045, 'ganhos do #519');
  assert.ok(AMBIENCE_HISS_GUARD.acidSizzle <= .045, 'sizzle mínimo');
  assert.ok(RAIN_EQ.bodyFactor <= .45 && RAIN_EQ.bodyCut <= .45, 'corpo grave fechado');
  assert.equal(RAIN_EQ.bodyStages, 2, 'dois lowpass em cascata');
  assert.ok(RAIN_EQ.loopSeconds >= 3, 'loop longo, sem estática cíclica');
  assert.ok(RAIN_EQ.dripPeak <= .045, 'goteja discreto');
  assert.ok(ACID_SURVIVAL_GAIN <= .1, 'pulso ácido baixo (antes .24 highpass)');
  assert.ok(RAIN_EQ.swell.length >= 2, 'modulação lenta presente');
  for (const [hz, depth] of RAIN_EQ.swell) {
    assert.ok(hz > 0 && hz <= .2 && depth > 0 && depth <= .25, `swell ${hz}Hz/${depth}`);
  }
});
