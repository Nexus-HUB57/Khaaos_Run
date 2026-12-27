// Khaaos Run — Comboio OFFLINE: o despacho da viagem a bordo no startMatch.
// Regressão ao vivo 2026-12-10 (achado 1 — "sem caminhão", Arukheea): a sim,
// a sala e a classe ConvoyRide estavam certas e testadas, e o caminho ONLINE
// já despachava (online3d.syncTrainWithServer) — mas o caminho OFFLINE
// (main3d.startMatch) chamava SÓ startTrainRide(), que retorna cedo para o
// modo 'convoy' ("comboio tem a sua própria apresentação"). Resultado:
// ConvoyRide nunca instanciado, nenhum caminhão em 3D, câmera parada no
// spawn durante o transporte e chegada "de paraquedas" (só os saltos com
// dropPhase 'chute' eram visíveis — o airdrop legado NUNCA foi o culpado:
// ele é default-off e nenhum caminho do modo convoy põe dropPhase 'sky').
// main3d.js é DOM/WebGL-bound e não pode ser importado no node — o despacho
// é pinado aqui sobre a fonte (o único call site da viagem), por ordem de
// posição no arquivo; o comportamento da viagem em Arukheea é pinado na
// classe (node-safe, THREE real).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as THREE from 'three';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import { ZU_CONVOY } from '../src/shared/zuConvoy.js';
import { trainRoute, seedHashOf } from '../src/shared/zuTrain.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

// Posição da primeira ocorrência; falha legível quando o marcador some.
function at(src, marker, label) {
  const i = src.indexOf(marker);
  assert.ok(i >= 0, `${label}: marcador não encontrado — ${marker}`);
  return i;
}

test('offline: startMatch despacha o comboio (startConvoyRide) no modo convoy', () => {
  const src = read('src/game3d/main3d.js');
  const startMatchAt = at(src, 'startMatch(entry)', 'main3d.startMatch');
  const dispatchAt = at(src, "if (this.sim.zuIngress?.mode === 'convoy') this.startConvoyRide();", 'despacho do comboio');
  const trainRideDefAt = at(src, 'startTrainRide(startAt = 0)', 'main3d.startTrainRide');
  // O despacho vive DENTRO do startMatch (antes da definição do startTrainRide,
  // que é o próximo método) — não basta existir em algum lugar do arquivo.
  assert.ok(startMatchAt < dispatchAt && dispatchAt < trainRideDefAt,
    'o despacho do comboio está dentro do startMatch');
  assert.match(src, /else\s+this\.startTrainRide\(\);/, 'demais modos → startTrainRide()');
  // A música a bordo reconhece a viagem do comboio como transporte (faixa do trem).
  assert.match(src, /\(this\.trainRide\s*\?\?\s*this\.convoyRide\)\s*\?\s*'train'/,
    'música a bordo vale para trem OU comboio');
});

test('offline: startTrainRide continua retornando cedo no modo convoy (trem e comboio nunca coexistem)', () => {
  const src = read('src/game3d/main3d.js');
  const defAt = at(src, 'startTrainRide(startAt = 0)', 'main3d.startTrainRide');
  const convoyRideDefAt = at(src, 'startConvoyRide(startAt = 0)', 'main3d.startConvoyRide');
  const guardAt = at(src, "if (this.sim.zuIngress?.mode === 'convoy' || this.sim.zuIngress?.mode === 'landing') return;",
    'guarda do modo convoy');
  assert.ok(defAt < guardAt && guardAt < convoyRideDefAt,
    'a guarda do modo convoy está dentro do startTrainRide');
});

test('online: syncTrainWithServer despacha o comboio (já correto — pinado)', () => {
  const src = read('src/game3d/online3d.js');
  assert.match(src, /if \(train\.mode === 'convoy'\) this\.startConvoyRide\(/,
    'online: modo convoy → startConvoyRide');
});

test('Ckesalth: a viagem do comboio constrói os 5 caminhões e põe a câmera na carroceria (Arukheea é desembarque naval)', () => {
  const route = trainRoute(SCENARIOS.CKESALTH.playerSpawn, seedHashOf('ARUKHEEA-3D-01'));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 1.6, 0.1, 2000);
  const ride = new ConvoyRide({ scene, route, startAt: 0, worldId: 'Ckesalth', operativeCount: 20 });
  try {
    assert.ok(scene.children.includes(ride.group), 'grupo do comboio na cena');
    assert.equal(ride.collectors.cab.count, 5, '5 cabines');
    assert.equal(ride.collectors.wheel.count, 30, '30 rodas (6 por caminhão)');
    ride.update(4); // em rota
    ride.cameraPose(camera);
    assert.ok(camera.position.y > ZU_CONVOY.BED_FLOOR_Y,
      `câmera acima do piso da carroceria (${camera.position.y.toFixed(2)} m > ${ZU_CONVOY.BED_FLOOR_Y} m)`);
    // A câmera viaja COM o comboio (não fica parada no spawn).
    const p0 = camera.position.clone();
    ride.update(4);
    ride.cameraPose(camera);
    assert.ok(camera.position.distanceTo(p0) > 1,
      `câmera avança com o comboio ao longo da rota (${camera.position.distanceTo(p0).toFixed(1)} m em 4 s)`);
  } finally {
    ride.dispose();
  }
});
