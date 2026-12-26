// Khaaos Run — DRONE MILITAR DE EXTRAÇÃO (veredito do Lucas 2026-12-22:
// "parece que os jogadores são abduzidos"). Trava o que separa guincho de
// resgate de abdução: drone paira alto, cabo desce, cinta abraça, operativo
// sobe pendurado metros abaixo com balanço, rotor audível ancorado — e as
// regras (janela de resgate 120 s, canal 4 s) intactas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import {
  EXTRACTION, EXTRACTION_DRONE, dronePose, droneRotorProfile,
} from '../src/game3d/extraction3d.js';
import { buildExtractionDrone, measureDrone, DRONE_VISUAL } from '../src/game3d/extractionDrone3d.js';
import { GameAudio } from '../src/game3d/audio3d.js';

test('drone: pose é guincho — paira, solta cabo, engata e sobe pendurado', () => {
  const start = dronePose(0);
  const hover = dronePose(0.35);
  const hook = dronePose(0.549);
  const lift = dronePose(1);
  assert.equal(start.phase, 'descend');
  assert.equal(hook.phase, 'hook');
  assert.equal(lift.phase, 'lift');
  // paira alto: nunca desce na cabeça do operativo
  assert.ok(hover.droneY >= 7, `paira a ${hover.droneY}m`);
  assert.ok(lift.droneY - lift.actorLift >= 6.5,
    `separação drone↔operativo no lift: ${(lift.droneY - lift.actorLift).toFixed(1)}m (antes: 2,6m)`);
  // cabo desce até o peito no engate e fica tauto na subida
  assert.ok(Math.abs(hook.hookY - EXTRACTION_DRONE.harnessY) < 0.25,
    `gancho chega ao peito (${hook.hookY.toFixed(2)}m)`);
  assert.equal(lift.cable, EXTRACTION_DRONE.cableTaut);
  assert.equal(lift.cableTautK, 1);
  assert.ok(hook.cable > start.cable + 4, 'cabo é solto pelo guincho, não levitação');
  // cinta e pegada só no engate; balanço de peso na subida
  assert.equal(start.harnessK, 0);
  assert.equal(lift.harnessK, 1);
  assert.equal(lift.gripK, 1);
  const sways = [0.6, 0.7, 0.8, 0.9].map((p) => dronePose(p).actorSwayX);
  assert.ok(Math.max(...sways) - Math.min(...sways) > 0.3, 'operativo balança pendurado');
  assert.ok(lift.downwash < hook.downwash, 'downwash forte na pairagem, fraco alto');
  assert.ok(hook.downwash >= 0.99);
  // regras intactas
  assert.equal(EXTRACTION.windowSeconds, 120);
  assert.equal(EXTRACTION.channelSeconds, 4);
  assert.equal(EXTRACTION.padRadius, 16);
});

test('drone: visual militar com cabo, cinta, rotores e luzes — custo medido', () => {
  for (const low of [false, true]) {
    const { draws, tris } = measureDrone(THREE, { low });
    assert.ok(draws <= DRONE_VISUAL.maxDraws, `draws ${draws} <= ${DRONE_VISUAL.maxDraws} (low=${low})`);
    assert.ok(tris <= DRONE_VISUAL.maxTris, `tris ${tris} <= ${DRONE_VISUAL.maxTris} (low=${low})`);
    assert.ok(tris > 900, `escultura real, não caixa (${tris} tris)`);
  }
  const { group, update, parts } = buildExtractionDrone(THREE, {});
  const names = [];
  group.traverse((o) => names.push(o.name));
  for (const n of ['droneHull', 'droneWinch', 'rotorBlur', 'rotorBlades', 'cable', 'hookBlock', 'harness', 'downwash', 'navPort', 'navStarboard', 'navStrobe']) {
    assert.ok(names.includes(n), `peça ${n} presente`);
  }
  // fuselagem de drone pesado, não caixa de 1,5 m
  const box = new THREE.Box3().setFromObject(parts.hull);
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.z >= 3.2, `comprimento ${size.z.toFixed(1)}m`);
  assert.ok(size.x >= 3.2, `envergadura dos braços ${size.x.toFixed(1)}m`);
  // update: cabo estica até o operativo e a cinta aparece no engate
  update(dronePose(0.1), 0);
  assert.equal(parts.harness.visible, false, 'sem cinta antes do engate');
  const cableShort = parts.cable.scale.y;
  update(dronePose(0.549), 0.5);
  assert.ok(parts.cable.scale.y > cableShort + 4, 'cabo solto pelo guincho');
  assert.equal(parts.harness.visible, true, 'cinta abraça no engate');
  assert.ok(parts.dust.visible, 'downwash visível na pairagem');
  // blur de rotor é escuro translúcido, não disco brilhante do mundo
  assert.ok(parts.blur.material.opacity < 0.45);
  assert.ok(parts.blur.material.color.getHex() < 0x333333, 'blur escuro');
});

test('drone: som de rotor ancorado por distância e carga, silêncio longe', () => {
  const near = droneRotorProfile(6, 1);
  const mid = droneRotorProfile(45, 1);
  const far = droneRotorProfile(EXTRACTION_DRONE.rotorAudibleM + 5, 1);
  assert.ok(near.gain > mid.gain && mid.gain > 0, 'ganho cai com a distância');
  assert.equal(far.gain, 0);
  assert.equal(far.audible, false);
  assert.ok(droneRotorProfile(10, 1.18).chopHz > droneRotorProfile(10, 0.8).chopHz,
    'motor força sob carga no lift');
  // GameAudio headless registra o estado ancorado e desliga limpo
  const audio = new GameAudio();
  const st = audio.droneRotor({ on: true, distance: 12, pan: 0.4, load: 1.1 });
  assert.ok(st && st.gain > 0 && st.pan === 0.4, 'estado do rotor ancorado');
  assert.equal(audio.droneRotor({ on: false }), null);
  assert.equal(audio.droneRotorState, null);
});

test('drone: main não gira o drone nem usa disco brilhante (anti-abdução)', () => {
  const main = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  assert.ok(!main.includes('drone.rotation.y +='), 'sem giro de disco voador');
  assert.ok(main.includes('buildExtractionDrone'), 'builder militar ligado');
  assert.ok(main.includes('droneRotor'), 'som de rotor ligado no sync');
  const beam = main.match(/extractionBeam'\)[\s\S]{0,300}opacity = active \? ([\d.]+)/);
  assert.ok(beam && Number(beam[1]) <= 0.08, `feixe fraco (${beam?.[1]}), não cone de abdução`);
});
