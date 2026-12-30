// Lucas, G100 2026-12-29: "CIGKV bugado" + "Depois do Live Action ...
// apareceu a entrada Roblox ainda".
//
// Causa provada: o filme do CIGKV dura 10 s e o trem só chega aos 16 s
// (ZU_TRAIN.ARRIVAL_MS). O onDone do overlay derrubava a cobertura aos
// 10 s e a câmera voltava ao interior com passageiros procedurais pelos
// 6 s restantes — pulando o filme após 2 s, eram 14 s de vitrine.
//
// Correção pinada aqui:
//   • `_liveActionShown` é o latch anti-resíduo da partida; o fim do
//     overlay (`_liveActionCover = false`) NÃO o derruba — só o
//     desembarque (handover) limpa os dois.
//   • Com live action nesta partida, a câmera do trem pós-filme é
//     'exterior' (chegada vista de fora, lado da porta), nunca o
//     interior/cinema a bordo.
//   • Sem filme (Barburhen/Priadus), a vitrine a bordo segue intacta até
//     a cena deles pousar — o modo exterior é opt-in pelo latch.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import { liveActionSceneFor } from '../src/game3d/liveActionEntry3d.js';
import { ZU_TRAIN, trainPoseAt } from '../src/shared/zuTrain.js';

const here = dirname(fileURLToPath(import.meta.url));
const main3d = readFileSync(resolve(here, '../src/game3d/main3d.js'), 'utf8');
const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };

test('CIGKV: só live action completa de 15 s, sem vagão, nasce na estação (Lucas 2026-12-30)', () => {
  const scene = liveActionSceneFor('CIGKV');
  assert.equal(scene.enabled, true);
  assert.equal(scene.durationMs, 15000, 'entrada completa de 15 s');
  assert.equal(scene.skipAfterMs, 15000, 'sem pular antes do fim');
  // Sem TrainRide no CIGKV: estação nasce, vagão Roblox não.
  assert.match(main3d, /this\._stationStart = true;/);
  assert.match(main3d, /new ZuStation\(\{ scene: this\.scene, route, scenarioId: 'CIGKV' \}\)/);
  const stationBlock = main3d.match(/if \(\(this\.scenario\?\.id \?\? 'CIGKV'\) === 'CIGKV'\) \{[\s\S]*?\n      \}/)?.[0] ?? '';
  assert.doesNotMatch(stationBlock, /new TrainRide/, 'nenhum vagão instanciado no CIGKV');
  // Jogador no slot exato da plataforma desde o primeiro quadro
  // (sim + autoridade): desembarque pousa no mesmo lugar, sem
  // teletransporte para lugar aleatório.
  const sim = readFileSync(resolve(here, '../src/game3d/sim3d.js'), 'utf8');
  const room = readFileSync(resolve(here, '../server/room3d.js'), 'utf8');
  assert.match(sim, /stationStart = true;/);
  assert.match(sim, /platformSlotPose\(this\.trainRoutePts, this\.player\.wagon, this\.player\.zuSeat, 0\)/);
  assert.match(room, /stationStart = true;/);
  assert.match(room, /platformSlotPose\(this\.trainRoutePts, h\.wagon \?\? 0, h\.zuSeat \?\? 0, 0\)/);
});

test('latch anti-resíduo: fim do overlay não derruba _liveActionShown; só o desembarque limpa', () => {
  // showLiveActionCover arma os dois; o onDone do overlay só fecha a tela.
  assert.match(main3d, /this\._liveActionShown = !!this\.liveActionEntry;/);
  const onDone = main3d.match(/onDone: \(\) => \{[^}]*\}/)?.[0] ?? '';
  assert.match(onDone, /_liveActionCover = false/);
  assert.doesNotMatch(onDone, /_liveActionShown/,
    'onDone do filme NÃO pode limpar o latch (era o bug dos 6 s Roblox)');
  // Pós-filme com latch: câmera exterior; sem latch: comportamento antigo.
  assert.match(main3d,
    /this\.trainRide\.cameraPose\(this\.camera, this\._liveActionShown \? 'exterior' : undefined\);/);
  // Handover (desembarque/salto) limpa cover + latch nos dois transportes.
  const clears = main3d.match(/this\._liveActionShown = false;/g) ?? [];
  assert.ok(clears.length >= 2, `latch limpo no handover (trem + comboio): ${clears.length}`);
});

test('cameraPose exterior: fora do vagão, lado da porta, olhando o comboio em toda a viagem', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  assert.equal(ride.setCameraMode('exterior'), 'exterior');
  const camera = new THREE.PerspectiveCamera(70, 9 / 16, 0.1, 1000);
  const { ux, uz, rx, rz } = ride.routeFrame;
  for (let t = 0; t <= ZU_TRAIN.ARRIVAL_MS; t += 500) {
    ride.elapsedMs = t;
    ride.cameraPose(camera, 'exterior');
    const pose = trainPoseAt(t, ROUTE);
    const dx = camera.position.x - pose.x;
    const dz = camera.position.z - pose.z;
    const along = dx * ux + dz * uz;   // +X local (frente do trem)
    const lateral = dx * rx + dz * rz; // +Z local (lado da porta)
    assert.ok(Number.isFinite(along) && Number.isFinite(lateral), `t=${t}: pose finita`);
    assert.ok(Math.abs(along - 24) < 0.01, `t=${t}: câmera à frente do vagão 0 (${along.toFixed(2)} m)`);
    assert.ok(Math.abs(lateral - 18) < 0.01, `t=${t}: câmera fora do vagão, lado da porta (${lateral.toFixed(2)} m)`);
    assert.ok(camera.position.y > 4.2 + 2.55, `t=${t}: olho acima do teto do vagão, sem interior no quadro`);
    // Olhar converge para o comboio (direção olho→alvo aponta -lateral).
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    assert.ok(dir.x * rx + dir.z * rz < 0, `t=${t}: olhar de fora para o trem`);
  }
  ride.dispose();
});

test('controle negativo: cinema a bordo fica colado à porta — exterior é outro lugar', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 1000);
  const { rx, rz } = ride.routeFrame;
  ride.elapsedMs = 12000; // pós-filme, pré-chegada: o instante da foto do Lucas
  ride.cameraPose(camera); // cinema (default, comportamento antigo)
  const pose = trainPoseAt(12000, ROUTE);
  const lateralCinema = (camera.position.x - pose.x) * rx + (camera.position.z - pose.z) * rz;
  assert.ok(Math.abs(lateralCinema) < 2,
    `cinema a bordo colado à porta (${lateralCinema.toFixed(2)} m) — era a entrada Roblox`);
  ride.cameraPose(camera, 'exterior');
  const lateralExterior = (camera.position.x - pose.x) * rx + (camera.position.z - pose.z) * rz;
  assert.ok(lateralExterior > 10, `exterior longe do interior (${lateralExterior.toFixed(2)} m)`);
  ride.dispose();
});
