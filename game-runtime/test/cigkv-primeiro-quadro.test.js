// Khaaos Run — CIGKV: critério de PRIMEIRO QUADRO (correção do gate
// visual de 2026-12-13).
//
// O teste antigo media frustum a partir do spawn canônico. Isso provou
// geometria, não leitura: do slot REAL de desembarque a Torre de Comando
// ficava a 45,0 m e 20,8° fora do eixo, fina e com primeiro plano vazio.
// Este teste substitui/complementa aquele critério para o CIGKV medindo o
// que o jogador vê ao pousar: slot real (vagão 0, assento 0), câmera TPS
// exata do main3d (4,4 m atrás, ombro 0,75 m, pitch 0, yaw p/ o centro),
// retrato 9:16 e raycast de oclusão incluindo estação Zu, trem em dwell,
// estruturas e dressing da cena.
//
// DECISÃO EXPLÍCITA — salto precoce aos 8 s: o critério de identidade vale
// para o desembarque obrigatório. No salto precoce o pouso depende do
// ângulo livre da rota (seedHash % 360); garantir o POI em quadro para
// todo salto exige a decisão estrutural de rota da Fase 12.1 (SSOT do
// orquestrador), fora desta frente. O teste mede e registra o salto de
// 8 s na seed padrão sem fingir que ele já cumpre o critério.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { ZuStation } from '../src/game3d/station3d.js';
import { propPlacements } from '../src/game3d/detail3d.js';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import {
  faceCenterYaw, planTrainRoute, platformSlotPose, safeJumpPose,
  seedHashOf, tallFootprints,
} from '../src/shared/zuTrain.js';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const SEED = 'CIGKV-3D-01';
const SPAWN = SCENARIOS.CIGKV.playerSpawn;

function firstFrameRig() {
  const layout = getWorldLayout(SEED, 'CIGKV');
  const route = planTrainRoute(SPAWN, seedHashOf(SEED), tallFootprints(layout.baseColliders));
  const slot = platformSlotPose(route, 0, 0, 0);
  const yaw = faceCenterYaw(slot.x, slot.z);
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const eye = new THREE.Vector3(slot.x, 1.62, slot.z);
  // TPS exata do main3d: ombro 0,75 m, recuo 4,4 m, olhar do ombro p/ frente.
  const shoulder = eye.clone().addScaledVector(right, .75);
  const tps = shoulder.clone().addScaledVector(forward, -4.4);
  const lookTarget = shoulder.clone().addScaledVector(forward, 30);
  return { route, slot, yaw, forward, eye, tps, lookTarget };
}

function angleDeg(from, forward, to) {
  const dir = to.clone().sub(from); dir.y = 0; dir.normalize();
  return Math.acos(Math.max(-1, Math.min(1, dir.dot(forward)))) * 180 / Math.PI;
}

function isOpaqueBlocker(object, tower) {
  if (!object.isMesh || !object.visible) return false;
  let node = object;
  while (node) { if (node === tower) return false; node = node.parent; }
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  return materials.some((m) => m && (!m.transparent || (m.opacity ?? 1) >= .85));
}

test('CIGKV primeiro quadro: Torre reconhecível do slot real + TPS, em retrato, sem oclusão', () => {
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  const rig = firstFrameRig();
  // Estação Zu e trem em dwell entram no raycast: são oclusão real do
  // primeiro quadro, não cenário abstrato.
  new ZuStation({ scene, route: rig.route, scenarioId: 'CIGKV' });
  const train = new TrainRide({ scene, route: rig.route, startAt: 16.9, worldId: 'CIGKV' });
  train.departStep(0); // dwell na estação, grupo no fim da rota
  scene.updateMatrixWorld(true);

  const tower = scene.getObjectByName('cigkv-vitrine-command-tower');
  assert.ok(tower, 'Torre de Comando presente no Low');
  const bbox = new THREE.Box3().setFromObject(tower);
  const size = bbox.getSize(new THREE.Vector3());
  const center = bbox.getCenter(new THREE.Vector3());
  const slotDistance = Math.hypot(center.x - rig.slot.x, center.z - rig.slot.z);
  assert.ok(slotDistance <= 70, `slot→Torre ${slotDistance.toFixed(1)} m ≤ 70 m`);
  assert.ok(size.x >= 9.5 && size.z >= 9.5, `massa da Torre ${size.x.toFixed(1)}×${size.z.toFixed(1)} m`);
  assert.ok(size.y >= 17, `altura da Torre ${size.y.toFixed(1)} m`);

  for (const [label, from] of [['olho no slot', rig.eye], ['câmera TPS', rig.tps]]) {
    const offAxis = angleDeg(from, rig.forward, center);
    assert.ok(offAxis <= 15, `${label}: centro do POI a ${offAxis.toFixed(1)}° do eixo (≤15°)`);
  }

  // Retrato 9:16 com o FOV TPS real (62°): centro do POI dentro do quadro.
  const cam = new THREE.PerspectiveCamera(62, 9 / 16, .1, 1200);
  cam.position.copy(rig.tps);
  cam.lookAt(rig.lookTarget);
  cam.updateMatrixWorld(true);
  const ndc = center.clone().project(cam);
  assert.ok(Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1,
    `centro do POI em retrato NDC (${ndc.x.toFixed(2)}, ${ndc.y.toFixed(2)})`);

  // Barril forjado (Forge3D) no primeiro quadro — veredito Lucas
  // 2026-12-16: asset ao vivo, mas nenhum barril no caminho do pouso.
  // O cluster hero determinístico (3 barris) precisa estar em quadro
  // em retrato a partir da TPS e do olho, sem ocluir a Torre (raycast
  // abaixo cobre a oclusão com a cena completa, props incluídos).
  const heroBarrels = propPlacements(getWorldLayout(SEED, 'CIGKV'))
    .filter((p) => p.type === 'barrel' && p.x >= -1 && p.x <= 5 && p.z >= 308 && p.z <= 315);
  assert.equal(heroBarrels.length, 3, `cluster hero: 3 barris no pouso (${heroBarrels.length})`);
  for (const barrel of heroBarrels) {
    const point = new THREE.Vector3(barrel.x, .44, barrel.z);
    const ndcB = point.clone().project(cam);
    assert.ok(Math.abs(ndcB.x) <= 1 && Math.abs(ndcB.y) <= 1 && ndcB.z < 1,
      `barril (${barrel.x}, ${barrel.z}) em retrato TPS NDC (${ndcB.x.toFixed(2)}, ${ndcB.y.toFixed(2)})`);
    const offB = angleDeg(rig.eye, rig.forward, point);
    assert.ok(offB <= 18, `barril (${barrel.x}, ${barrel.z}) a ${offB.toFixed(1)}° do eixo do olho (≤18°)`);
  }

  const targets = [
    ['centro', center],
    ['topo', new THREE.Vector3(center.x, bbox.max.y - .2, center.z)],
    ['meio', new THREE.Vector3(center.x, 6, center.z)],
  ];
  for (const [viewLabel, from] of [['slot', rig.eye], ['TPS', rig.tps]]) {
    for (const [targetLabel, target] of targets) {
      const dir = target.clone().sub(from);
      const dist = dir.length(); dir.normalize();
      const ray = new THREE.Raycaster(from, dir, .1, dist - .05);
      const blockers = ray.intersectObjects(scene.children, true)
        .filter((hit) => isOpaqueBlocker(hit.object, tower));
      assert.equal(blockers.length, 0,
        `${viewLabel}→${targetLabel} sem oclusão (bloqueador: ${blockers[0]?.object?.name || 'sem nome'} a ${blockers[0]?.distance?.toFixed(1)} m)`);
    }
  }

  // Salto precoce de 8 s: medido e registrado; a garantia depende da
  // decisão de rota da Fase 12.1 (ver cabeçalho) — não é PASS maquiado.
  const jump = safeJumpPose(8000, rig.route, 0, 365) // raio seguro do CIGKV 5× (sim.jumpSafeRadius);
  const jumpForward = new THREE.Vector3(-Math.sin(jump.yaw), 0, -Math.cos(jump.yaw));
  const jumpAngle = angleDeg(new THREE.Vector3(jump.x, 1.62, jump.z), jumpForward, center);
  assert.ok(Number.isFinite(jumpAngle), `salto 8 s medido: POI a ${jumpAngle.toFixed(1)}° do eixo na seed padrão`);
});

test('CIGKV primeiro plano do desembarque: identidade em todo tier, detalhe preset-scaled', () => {
  const expected = {
    low: { foregroundRoad: 1, foregroundHouses: 2, foregroundTents: 2, foregroundMasts: 4, foregroundBarriers: 6, foregroundCrates: 6, foregroundMudPatches: 3, foregroundPuddles: 4 }, // sólido invariante (colisão); lama/poça escalam
    medium: { foregroundRoad: 1, foregroundHouses: 2, foregroundTents: 2, foregroundMasts: 4, foregroundBarriers: 6, foregroundCrates: 6, foregroundMudPatches: 4, foregroundPuddles: 5 },
    high: { foregroundRoad: 1, foregroundHouses: 2, foregroundTents: 2, foregroundMasts: 4, foregroundBarriers: 6, foregroundCrates: 6, foregroundMudPatches: 4, foregroundPuddles: 6 },
  };
  for (const tier of ['low', 'medium', 'high']) {
    const { scene } = buildScene(SEED, 'CIGKV', null, tier);
    const counts = scene.userData.worldMarks.counts;
    for (const [key, value] of Object.entries(expected[tier])) {
      assert.equal(counts[key], value, `${tier} ${key}=${value}`);
    }
    assert.equal(counts.commandTower, 1, `${tier}: Torre presente (marco nunca some no Low)`);
  }
});

test('CIGKV Low continua leve: meshes dentro do teto embarcado', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  scene.updateMatrixWorld(true);
  let meshes = 0; let tris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    const g = o.geometry;
    const base = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
    tris += base * (o.isInstancedMesh ? o.count : 1);
  });
  assert.ok(meshes <= 2217, `Low ${meshes} meshes ≤ teto embarcado 2217`);
  assert.ok(tris <= 182000, `Low ${Math.round(tris)} tris dentro do envelope pós-colisão (sólido invariante; medido 178098, era 128564)`);
});

test('pouso zera o pitch da viagem e título da aba segue o mundo', () => {
  const src = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  const wagon = src.slice(src.indexOf("case 'wagonArrived':"), src.indexOf("case 'zuEarlyJump':"));
  assert.ok(wagon.includes('e.wagon === (this.sim.player.wagon ?? 0)'), 'snap só no veículo do jogador');
  assert.ok(wagon.includes('this.input.yaw = faceCenterYaw(this.sim.player.x, this.sim.player.z);'));
  assert.ok(wagon.includes('this.input.pitch = 0;'), 'desembarque na parada zera pitch');
  const doorJump = src.slice(src.indexOf('#requestDoorJump()'), src.indexOf('#endTrainRide'));
  assert.ok(!doorJump.includes('this.input.pitch = 0;'), 'sem salto: nenhum snap fora do desembarque');
  // Boot vivo (2026-12-15): o título nasce no populateBootSelectors
  // (boot3d.js), antes da construção do mundo — mesmo texto por mundo.
  const boot = readFileSync(new URL('../src/game3d/boot3d.js', import.meta.url), 'utf8');
  assert.ok(boot.includes('doc.title = `Khaaos Run // Battle Royale 3D — ${scenario.label}`;'),
    'título da aba por mundo');
});
