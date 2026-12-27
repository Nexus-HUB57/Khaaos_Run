// Khaaos Run — APACHE NO RESGATE FINAL DE ARUKHEEA (Lucas 2026-12-26):
// aposenta os drones SÓ em Arukheea; os outros 4 mundos seguem com drone.
// Regra de extração intacta (gatilho/janela 120 s (rings 7 min + resgate 2 min)/pátio 16 m/canal 4 s/
// decay/DBNO/só vence quem sai) — só o veículo visual/sonoro muda.
// Um Apache por operativo em canal, guincho lateral + cinta + subida
// pendurado, rotor legível (blur + pás girando sobre o rotor fundido do
// GLB), som de aeronave pesada, fallback procedural sem travar o canal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import {
  EXTRACTION, EXTRACTION_APACHE, extractionZoneFor, apachePose, dronePose,
  apacheRotorProfile, droneRotorProfile, rotorProfileFor,
  createExtractionState, stepExtraction,
} from '../src/game3d/extraction3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import {
  buildExtractionApache, measureApache, APACHE_VISUAL,
} from '../src/game3d/extractionApache3d.js';
import { GameAudio } from '../src/game3d/audio3d.js';

test('apache resgate: zona expõe veículo por mundo (Arukheea apache, demais drone)', () => {
  assert.equal(extractionZoneFor(resolveScenario('Arukheea')).vehicle, 'apache');
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth']) {
    assert.equal(extractionZoneFor(resolveScenario(id)).vehicle, 'drone', id);
  }
  // snapshot da fase carrega o veículo (offline/online leem a mesma zona)
  const state = createExtractionState(resolveScenario('Arukheea'), 'last_alive');
  assert.equal(state.zone.vehicle, 'apache');
});

test('apache resgate: regra intacta — janela/canal/pátio e canal de 4 s', () => {
  assert.equal(EXTRACTION.windowSeconds, 120);
  assert.equal(EXTRACTION.channelSeconds, 4);
  assert.equal(EXTRACTION.padRadius, 16);
  assert.equal(EXTRACTION.decayPerSecond, 0.5);
  const state = createExtractionState(resolveScenario('Arukheea'), 'time');
  const actor = {
    id: 'player', name: 'Lucas', alive: true, knocked: false,
    x: state.zone.x, z: state.zone.z, extractT: 0,
  };
  let events = [];
  for (let i = 0; i < 4; i++) events = stepExtraction(state, [actor], 1);
  assert.equal(actor.extractedOut, true, 'extrai em 4 s parado no pátio');
  assert.ok(events.some((e) => e.type === 'actorExtracted'));
  // DBNO não extrai
  const s2 = createExtractionState(resolveScenario('Arukheea'), 'time');
  const down = { ...actor, id: 'p2', knocked: true, extractT: 0, extractedOut: false };
  stepExtraction(s2, [down], 1);
  assert.equal(down.extractT, 0);
});

test('apache resgate: pose pura — paira alto, guincho, cinta, subida e saída p/ frente', () => {
  const start = apachePose(0);
  const hook = apachePose(0.549);
  const lift = apachePose(1);
  assert.equal(start.phase, 'descend');
  assert.equal(hook.phase, 'hook');
  assert.equal(lift.phase, 'lift');
  assert.equal(start.vehicle, 'apache');
  // aeronave pesada paira mais alto que o drone (12–14 m, desenho)
  assert.ok(EXTRACTION_APACHE.hoverY >= 12 && EXTRACTION_APACHE.hoverY <= 14);
  assert.ok(hook.vehicleY >= 12, `paira a ${hook.vehicleY}m`);
  assert.ok(hook.vehicleY > dronePose(0.549).droneY + 4, 'bem acima do drone');
  assert.ok(start.vehicleY > hook.vehicleY, 'desce na aproximação');
  // frenagem inclinada de frente; saída acelera p/ frente e sobe
  assert.ok(apachePose(0.18).tiltX > 0.08, 'nariz baixo na frenagem');
  assert.ok(lift.forward > 8, `sai p/ frente (${lift.forward.toFixed(1)}m), não elevador`);
  assert.ok(lift.tiltX > 0.1, 'nariz baixo acelerando na saída');
  // cabo lateral solto até o peito, tauto na subida, operativo pendurado
  assert.ok(Math.abs(hook.hookY - EXTRACTION_APACHE.harnessY) < 0.3,
    `gancho no peito (${hook.hookY.toFixed(2)}m)`);
  assert.equal(lift.cable, EXTRACTION_APACHE.cableTaut);
  assert.equal(lift.cableTautK, 1);
  assert.ok(lift.vehicleY - lift.actorLift >= 11,
    `separação Apache↔operativo ${(lift.vehicleY - lift.actorLift).toFixed(1)}m — pendurado, nunca colado`);
  assert.equal(start.harnessK, 0);
  assert.equal(lift.harnessK, 1);
  assert.equal(lift.gripK, 1);
  // pêndulo maior que o do drone e downwash mais forte na pairagem
  const sway = [0.6, 0.7, 0.8, 0.9].map((p) => apachePose(p).actorSwayX);
  assert.ok(Math.max(...sway) - Math.min(...sway) > 0.5, 'pêndulo de peso');
  assert.ok(hook.downwash > dronePose(0.549).downwash, 'downwash de aeronave pesada');
  // determinística: mesmo progresso, mesmos valores (offline = online)
  assert.deepEqual(apachePose(0.73), apachePose(0.73));
});

test('apache resgate: som pesado — batida grave/lenta, alcance maior, silêncio longe', () => {
  const apache = apacheRotorProfile(20, 1);
  const drone = droneRotorProfile(20, 1);
  assert.ok(apache.chopHz < drone.chopHz, `chop ${apache.chopHz} < ${drone.chopHz}`);
  assert.ok(apache.bodyHz < drone.bodyHz, `corpo ${apache.bodyHz} < ${drone.bodyHz}`);
  assert.ok(EXTRACTION_APACHE.rotorAudibleM > 95, 'ouve-se de mais longe (aviso tático)');
  assert.ok(apacheRotorProfile(120, 1).audible, 'audível a 120 m');
  assert.equal(droneRotorProfile(120, 1).audible, false, 'drone já silenciou a 120 m');
  assert.equal(apacheRotorProfile(EXTRACTION_APACHE.rotorAudibleM + 5, 1).gain, 0);
  assert.deepEqual(rotorProfileFor('apache', 20, 1), apache);
  assert.deepEqual(rotorProfileFor('drone', 20, 1), drone);
  assert.deepEqual(rotorProfileFor(undefined, 20, 1), drone, 'default drone (outros mundos)');
  // GameAudio ancora o perfil do veículo e desliga limpo
  const audio = new GameAudio();
  const st = audio.droneRotor({ on: true, distance: 30, pan: -0.3, load: 1.1, vehicle: 'apache' });
  assert.equal(st.vehicle, 'apache');
  assert.ok(st.chopHz < droneRotorProfile(30, 1.1).chopHz);
  assert.equal(audio.droneRotor({ on: false }), null);
});

test('apache resgate: fallback procedural completo sem GLB — canal nunca trava', () => {
  for (const low of [false, true]) {
    const { draws, tris } = measureApache(THREE, { low });
    assert.ok(draws <= APACHE_VISUAL.maxDraws, `draws ${draws} <= ${APACHE_VISUAL.maxDraws} (low=${low})`);
    assert.ok(tris <= APACHE_VISUAL.maxTris, `tris ${tris} <= ${APACHE_VISUAL.maxTris} (low=${low})`);
    assert.ok(tris > 900, `helicóptero de ataque real, não caixa (${tris} tris)`);
  }
  const entry = buildExtractionApache(THREE, {});
  const names = [];
  entry.group.traverse((o) => names.push(o.name));
  for (const n of ['apacheFallback', 'apacheRotorBlur', 'apacheRotorBlades', 'apacheWinch',
    'cable', 'hookBlock', 'harness', 'downwash', 'navPort', 'navStarboard', 'navStrobe']) {
    assert.ok(names.includes(n), `peça ${n} presente`);
  }
  assert.equal(entry.isGlbApplied(), false);
  assert.equal(entry.applyGlbModel(null), false, 'sem GLB: fallback permanece');
  assert.equal(entry.parts.fallback.visible, true);
  // escala de aeronave: fuselagem ~8,4 m, rotor Ø ~7,1 m
  const box = new THREE.Box3().setFromObject(entry.parts.fallback);
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.z >= 7, `comprimento ${size.z.toFixed(1)}m`);
  assert.ok(APACHE_VISUAL.rotorDiameterM >= 6.5 && APACHE_VISUAL.rotorDiameterM <= 7.6);
  // rotor legível em voo: pás giram de verdade + blur escuro translúcido
  const a0 = entry.parts.rotorBlades.rotation.y;
  entry.update(apachePose(0.45), 0.5, 1 / 30);
  assert.notEqual(entry.parts.rotorBlades.rotation.y, a0, 'pás girando');
  assert.ok(entry.parts.rotorBlur.material.opacity < 0.5, 'blur translúcido (alpha radial desvanecido)');
  assert.ok(entry.parts.rotorBlur.material.color.getHex() < 0x333333, 'blur escuro');
  // cabo/cinta do guincho
  entry.update(apachePose(0.1), 0);
  assert.equal(entry.parts.harness.visible, false);
  const short = entry.parts.cable.scale.y;
  entry.update(apachePose(0.549), 0.5);
  assert.ok(entry.parts.cable.scale.y > short + 8, 'cabo solto pelo guincho lateral');
  assert.equal(entry.parts.harness.visible, true, 'cinta abraça no engate');
  assert.ok(entry.parts.dust.visible, 'downwash visível');
});

test('apache resgate: GLB pousa sobre o fallback e o rotor em voo continua legível', () => {
  const entry = buildExtractionApache(THREE, {});
  // modelo fake com bbox do GLB real (14,07 × 4,35 × 16,56, pivô nas rodas)
  const fake = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(14.07, 4.35, 16.56));
  mesh.position.y = 4.35 / 2;
  fake.add(mesh);
  assert.equal(entry.applyGlbModel(fake, 8.4), true);
  assert.equal(entry.isGlbApplied(), true);
  assert.equal(entry.parts.fallback.visible, false, 'fallback some só com GLB pousado');
  const box = new THREE.Box3().setFromObject(fake);
  const size = box.getSize(new THREE.Vector3());
  assert.ok(Math.abs(Math.max(size.x, size.z) - 8.4) < 0.05, `normalizado p/ 8,4m (${size.z.toFixed(2)})`);
  // blur + pás procedurais seguem visíveis sobre o rotor fundido do GLB
  assert.equal(entry.parts.rotorBlur.visible, true);
  assert.equal(entry.parts.rotorBlades.visible, true);
  const a0 = entry.parts.rotorBlades.rotation.y;
  entry.update(apachePose(0.8), 1, 1 / 30);
  assert.notEqual(entry.parts.rotorBlades.rotation.y, a0);
  // teto Low: aeronave some além do cap, mas cabo/cinta seguem (canal intacto)
  entry.setAircraftVisible(false);
  assert.equal(entry.parts.aircraft.visible, false);
  assert.equal(entry.parts.cable.visible, true);
  assert.equal(entry.parts.harness.visible, true);
  entry.setAircraftVisible(true);
  assert.equal(entry.parts.aircraft.visible, true);
  assert.ok(APACHE_VISUAL.maxVisibleLow >= 1 && APACHE_VISUAL.maxVisibleLow <= 2);
  assert.ok(APACHE_VISUAL.maxVisible >= APACHE_VISUAL.maxVisibleLow);
});

test('apache resgate: main escolhe veículo pela zona — Arukheea nunca instancia drone', () => {
  const main = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  const sync = main.slice(main.indexOf('syncExtraction()'));
  const body = sync.slice(0, sync.indexOf('\n  syncEntities'));
  assert.ok(body.includes('zone.vehicle'), 'veículo lido da zona (SSOT), sem segunda cópia');
  assert.ok(body.includes('buildExtractionApache'), 'Apache ligado no canal');
  assert.ok(body.includes('apachePose'), 'pose do Apache ligada');
  assert.ok(body.includes('buildExtractionDrone'), 'drone segue nos outros mundos');
  assert.ok(body.includes('loadGltfModel(APACHE_MODEL)'), 'pré-carrega o GLB quando a fase abre');
  assert.ok(body.includes('vehicle'), 'som ancorado recebe o veículo');
  // nenhum colisor/arma no Apache de resgate: sync não cria collider p/ ele
  assert.ok(!body.includes('collider'), 'Apache não bloqueia tiro nem é alvo');
});

test('apache resgate: HUD nomeia Apache em Arukheea e drone nos demais', () => {
  const hud = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');
  assert.ok(hud.includes('EXTRAÍDO PELO APACHE'));
  assert.ok(hud.includes('O Apache te retirou'));
  assert.ok(hud.includes('EXTRAÍDO PELO DRONE'), 'outros mundos permanecem drone');
  assert.ok(hud.includes("zone?.vehicle === 'apache'") || hud.includes('zone?.vehicle'),
    'texto lê o veículo da zona');
});
