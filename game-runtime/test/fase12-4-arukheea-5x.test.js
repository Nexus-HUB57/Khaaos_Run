// Khaaos Run — Fase 12.4 — Arukheea 5× em área + identidade + realismo
// na mesma frente (padrão 12.1/12.2/12.3, PRs #518/#533/#549). Lucas
// priorizou em 2026-12-17 ("Ok então prioriza Arukheea"). Escala sem
// realismo repete o veredito "Roblox" (lição Priadus): este arquivo prova
// escala/primeiro quadro/colisão/orçamento; arukheea-realismo.test.js e
// arukheea-fauna.test.js provam superfície e fauna. Comboio preservado
// (5 caminhões × 20), sem portal, prisão sem painéis/jardim/geradores
// (errata), luz perpétua LOCAL, maré/tsunami e Pulso inalterados.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  WORLD_AREA_SCALE, linearScaleFor, arenaRingStartFor, arenaRingFloorFor, scheduleFor,
} from '../src/game3d/safeZone.js';
import { SCENARIOS, resolveScenario } from '../src/game3d/scenarios.js';
import { getWorldLayout, PLAYER_R } from '../src/game3d/sim3d.js';
import { buildScene } from '../src/game3d/world3d.js';
import { flatFor } from '../src/game3d/terrain3d.js';
import { tacticalWorldFor } from '../src/game3d/tacticalmap3d.js';
import { deriveSolidColliders } from '../src/game3d/colliders3d.js';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import { LandingRide } from '../src/game3d/landingRide3d.js';
import {
  planTrainRoute, tallFootprints, seedHashOf, faceCenterYaw, trainRoute,
} from '../src/shared/zuTrain.js';
import { ZU_LANDING, landingSlotPose, craftOfIndex, craftSeatOfIndex } from '../src/shared/zuLanding.js';

const SQRT5 = Math.sqrt(5);
const SEED = 'CIGKV-3D-01'; // seed padrão do cliente (main3d)
const SPAWN = SCENARIOS.ARUKHEEA.playerSpawn;
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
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

test('Fase 12.4 SSOT: os cinco mundos 5× área; Arukheea anel 380, colapso 94', () => {
  assert.deepEqual(WORLD_AREA_SCALE, { CIGKV: 5, Barburhen: 5, Priadus: 5, Ckesalth: 5, Arukheea: 5 });
  assert.ok(Math.abs(linearScaleFor('Arukheea') - SQRT5) < 1e-9, 'linear Arukheea = √5');
  assert.equal(arenaRingStartFor('Arukheea'), 380, 'anel 170 → 380 m');
  assert.equal(arenaRingFloorFor('Arukheea'), 94, 'colapso 42 → 94 m');
});

test('Fase 12.4 anel: schedule projeta o cânon W4 sobre [94, 380], tempos/dps intactos', () => {
  const sched = scheduleFor('Arukheea');
  // frações canônicas 2250/1500/900/450/70 sobre [94,380]
  assert.deepEqual(sched.map((p) => Math.round(p.radius)), [380, 285, 208, 151, 103]);
  assert.deepEqual(sched.map((p) => p.seconds), [120, 120, 120, 120, 120], '5 fases de 120 s intactas');
  assert.deepEqual(sched.map((p) => p.dps), [2.5, 5, 10, 18, 40], 'dps canônico W4 intacto');
  assert.equal(sched[4].name, 'Prisão do Sol da Noite');
});

test('Fase 12.4 layout: arena 894, distritos ×√5, spawn/ringFinal canônicos', () => {
  const layout = getWorldLayout(SEED, 'Arukheea');
  assert.equal(layout.size, 894, 'arena 400 → 894 m');
  assert.deepEqual(layout.districts.map((d) => [d.cx, d.cz, d.r]), [
    [-212, -212, 139], [212, -212, 139], [-224, 212, 148], [224, 212, 148], [0, 0, 89],
  ]);
  assert.deepEqual(layout.playerSpawn, { x: -224, z: -134 }, 'spawn (-100,-60) → (-224,-134)');
  assert.ok(Math.hypot(-224, -134) < 380, 'spawn dentro do anel inicial');
  assert.deepEqual({ ...SCENARIOS.ARUKHEEA.ringFinal }, { x: 212, z: -212, name: 'Prisão do Sol da Noite' },
    'fecho (95,-95) → (212,-212), centro do distrito da Prisão');
  assert.equal(flatFor('Arukheea'), 441, 'flat 197 → 441 m');
  assert.equal(tacticalWorldFor('Arukheea'), 939, 'janela tática 420 → 939 m');
  // transporte e Pulso intocados: comboio (sem portal), tsunami igual
  assert.equal(SCENARIOS.ARUKHEEA.zuIngress.mode, 'landing', 'Arukheea no desembarque naval (2026-12-26)');
  assert.equal(SCENARIOS.ARUKHEEA.survival.type, 'TSUNAMI_WAVE');
  assert.equal(SCENARIOS.ARUKHEEA.survival.intervalSeconds, 180, 'Pulso: intervalo intacto');
  assert.equal(SCENARIOS.ARUKHEEA.survival.durationSeconds, 40, 'Pulso: duração intacta');
  assert.equal(SCENARIOS.ARUKHEEA.survival.damagePerSecond, 6, 'Pulso: dps intacto');
});

test('Fase 12.4 yaw do desembarque: slot olha p/ o CENTRO nos 100 slots (regressão #549)', () => {
  const route = trainRoute(SPAWN, seedHashOf(SEED));
  for (let i = 0; i < 100; i++) {
    const slot = landingSlotPose(route, craftOfIndex(i), craftSeatOfIndex(i), i === 0 ? 0 : 35);
    assert.ok(Math.abs(slot.yaw - faceCenterYaw(slot.x, slot.z)) < 1e-12,
      `slot ${i}: yaw = faceCenterYaw`);
    const fx = -Math.sin(slot.yaw), fz = -Math.cos(slot.yaw);
    const r = Math.hypot(slot.x, slot.z) || 1;
    const dot = fx * (-slot.x / r) + fz * (-slot.z / r);
    assert.ok(dot > 0.999, `slot ${i}: frente p/ o centro (dot ${dot.toFixed(3)})`);
  }
  assert.equal(ZU_LANDING.CRAFT, 10, '10 lanchas');
  assert.equal(ZU_LANDING.CRAFT_CAPACITY, 10, '10 por lancha');
});

test('Fase 12.4 slots livres: desembarque completo sem colisão (3 seeds)', () => {
  const insideSolid = (layout, x, z) => layout.colliders.some((b) =>
    b.yMin < 1 && b.yMax > 0.55 &&
    x > b.minX - PLAYER_R && x < b.maxX + PLAYER_R &&
    z > b.minZ - PLAYER_R && z < b.maxZ + PLAYER_R);
  for (const seed of [SEED, 'colisao-spawn', 'seed-42']) {
    const layout = getWorldLayout(seed, 'Arukheea');
    const route = planTrainRoute(layout.playerSpawn, seedHashOf(layout.seed),
      tallFootprints(layout.baseColliders));
    assert.equal(insideSolid(layout, layout.playerSpawn.x, layout.playerSpawn.z), false,
      `${seed}: playerSpawn livre`);
    for (const p of layout.botSpawns) {
      assert.equal(insideSolid(layout, p.x, p.z), false, `${seed}: botSpawn livre`);
    }
    let blocked = 0;
    for (let w = 0; w < 10; w++) for (let s = 0; s < 10; s++) {
      const pose = landingSlotPose(route, w, s, w === 0 && s === 0 ? 0 : 35);
      if (insideSolid(layout, pose.x, pose.z)) blocked++;
    }
    assert.equal(blocked, 0, `${seed}: 0/100 slots bloqueados`);
  }
});

test('Fase 12.4 primeiro quadro: prisão do slot real + TPS, retrato/paisagem, sem oclusão', () => {
  const layout = getWorldLayout(SEED, 'Arukheea');
  const route = planTrainRoute(SPAWN, seedHashOf(SEED), tallFootprints(layout.baseColliders));
  const slot = landingSlotPose(route, 0, 0, 0); // slot real do jogador (rampa da lancha 0)
  const yaw = faceCenterYaw(slot.x, slot.z);
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const eye = new THREE.Vector3(slot.x, 1.62, slot.z);
  // TPS exata do main3d (padrão cigkv-primeiro-quadro): ombro 0,75, recuo 4,4
  const shoulder = eye.clone().addScaledVector(right, .75);
  const tps = shoulder.clone().addScaledVector(forward, -4.4);
  const lookTarget = shoulder.clone().addScaledVector(forward, 30);
  const angleDeg = (from, to) => {
    const dir = to.clone().sub(from); dir.y = 0; dir.normalize();
    return Math.acos(Math.max(-1, Math.min(1, dir.dot(forward)))) * 180 / Math.PI;
  };

  const { scene } = buildScene(SEED, 'Arukheea', null, 'low');
  // frota em dwell entra no raycast (oclusão real do primeiro quadro)
  const ride = new LandingRide({
    scene, route, startAt: 16.9, worldId: 'Arukheea', operativeCount: 100, jumpSafeRadius: 365,
  });
  ride.departStep(0);
  scene.updateMatrixWorld(true);

  const prison = scene.getObjectByName('arukheea-vitrine-prison');
  assert.ok(prison, 'vitrine da prisão presente no Low');
  const bbox = new THREE.Box3().setFromObject(prison);
  const center = bbox.getCenter(new THREE.Vector3());
  const size = bbox.getSize(new THREE.Vector3());
  const distSlot = Math.hypot(center.x - slot.x, center.z - slot.z);
  // Medido 2026-12-17: slot→centro da prisão 69,0 m, 7,3° fora do eixo.
  assert.ok(distSlot <= 70, `slot→prisão ${distSlot.toFixed(1)} m ≤ 70 m`);
  assert.ok(size.y >= 18, `assinatura vertical: altura ${size.y.toFixed(1)} m (keep+coroa+mastro)`);
  assert.equal(scene.userData.worldMarks.counts.vitrineSearchlights, 2, '2 holofotes (luz perpétua local)');
  assert.equal(scene.userData.worldMarks.counts.vitrineCellWings, 2, '2 alas de celas');

  for (const [label, from] of [['olho no slot', eye], ['câmera TPS', tps]]) {
    const offAxis = angleDeg(from, center);
    assert.ok(offAxis <= 15, `${label}: centro da prisão a ${offAxis.toFixed(1)}° do eixo (≤15°)`);
  }
  // retrato 9:16 e paisagem 16:9, FOV TPS real (62°): centro no quadro
  for (const [label, aspect] of [['retrato 9:16', 9 / 16], ['paisagem 16:9', 16 / 9]]) {
    const cam = new THREE.PerspectiveCamera(62, aspect, .1, 1200);
    cam.position.copy(tps);
    cam.lookAt(lookTarget);
    cam.updateMatrixWorld(true);
    const ndc = center.clone().project(cam);
    assert.ok(Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1,
      `${label}: centro NDC (${ndc.x.toFixed(2)}, ${ndc.y.toFixed(2)})`);
  }

  // Oclusão: nenhum bloqueador de CENÁRIO (estruturas, dressing, fauna,
  // shells/estações) entre slot/TPS e a prisão. O único cruzamento
  // permitido é o próprio comboio em dwell (primeiro plano do transporte
  // que parte após o dwell; a prisão de ~19 m lê acima dele).
  const convoyMeshes = new Set();
  ride.group.traverse((o) => { if (o.isMesh) convoyMeshes.add(o); });
  const isOpaque = (o) => {
    if (!o.isMesh || !o.visible) return false;
    let n = o; while (n) { if (n === prison) return false; n = n.parent; }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    return mats.some((m) => m && (!m.transparent || (m.opacity ?? 1) >= .85));
  };
  const targets = [
    ['centro', center],
    ['topo', new THREE.Vector3(center.x, bbox.max.y - .2, center.z)],
    ['meio', new THREE.Vector3(center.x, 8, center.z)],
  ];
  for (const [viewLabel, from] of [['slot', eye], ['TPS', tps]]) {
    for (const [targetLabel, target] of targets) {
      const dir = target.clone().sub(from);
      const dist = dir.length(); dir.normalize();
      const ray = new THREE.Raycaster(from, dir, .1, dist - .05);
      const hits = ray.intersectObjects(scene.children, true).filter((h) => isOpaque(h.object));
      const scenarioBlockers = hits.filter((h) => !convoyMeshes.has(h.object));
      assert.equal(scenarioBlockers.length, 0,
        `${viewLabel}→${targetLabel} sem oclusão de cenário (bloqueador: ${scenarioBlockers[0]?.object?.name || 'sem nome'} a ${scenarioBlockers[0]?.distance?.toFixed(1)} m)`);
      assert.ok(hits.length <= 1,
        `${viewLabel}→${targetLabel}: no máximo o graze do comboio em dwell (${hits.length} hits)`);
    }
  }

  // mar fora do anel inicial: anel 425–805 m (190–360 ×√5), nunca dentro
  const sea = scene.getObjectByName('arukheea-sea-ring');
  assert.ok(sea, 'anel do mar presente');
  const seaBox = new THREE.Box3().setFromObject(sea);
  const seaSize = seaBox.getSize(new THREE.Vector3());
  assert.ok(Math.abs(seaSize.x - 1610) < 30, `mar Ø ${seaSize.x.toFixed(0)} m (raio externo 805 m)`);
});

test('Fase 12.4 cena Low: orçamento medido (seed padrão)', () => {
  const { scene } = buildScene(SEED, 'Arukheea', null, 'low');
  scene.updateMatrixWorld(true);
  let meshes = 0, tris = 0, textured = 0, flat = 0, normal = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    const g = o.geometry;
    tris += ((g.index ? g.index.count : g.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    // Fusão estática (2026-12-19): mesh fundida representa mergedCount
    // peças do mesmo material — inventário de identidade conta peças,
    // não submits (draws caem, peças/tris não).
    const pieces = o.userData?.staticMerged ? (o.userData.mergedCount ?? 1) : 1;
    if (mats.some((m) => m?.map)) textured += pieces; else flat += pieces;
    if (mats.some((m) => m?.normalMap || m?.bumpMap)) normal += pieces;
  });
  // Medido 2026-12-17 (seed CIGKV-3D-01, Low): antes (1×) 1.300 meshes /
  // 110.806 tris / 292 texturizados / 1.008 chapados / 78 normal; depois
  // (5×+realismo+fauna) 1.729 meshes / 132.128 tris / 1.178 texturizados /
  // 551 chapados / 602 normal (critério da sonda; pelo critério deste
  // teste, com instâncias, 141.964 tris). Meshes = inventário c/ células
  // (chunking E1); tris na faixa do Ckesalth 5× (130.684). Tetos com
  // margem documentada; leveza/FPS é o veredito do Lucas no moto g100.
  assert.ok(meshes <= 1800, `Low ${meshes} meshes ≤ 1800 (inventário c/ células de cull)`);
  assert.ok(tris <= 145000, `Low ${Math.round(tris)} tris ≤ 145.000 (teto Barburhen 147.228)`) ;
  assert.ok(tris >= 90000, `Low ${Math.round(tris)} tris: identidade não apagada p/ FPS`);
  assert.ok(textured >= 1000, `Low ${textured} texturizados ≥ 1000 (antes 292)`);
  assert.ok(flat <= 650, `Low ${flat} chapados ≤ 650 (antes 1.008)`);
  assert.ok(normal >= 500, `Low ${normal} com normal/bump ≥ 500 (antes 78)`);
});

test('Fase 12.4 colisão sólida: sólidos derivam no 5× (sem fantasma 1×)', () => {
  const layout = getWorldLayout(SEED, 'Arukheea');
  const solids = deriveSolidColliders(layout, resolveScenario('Arukheea')).colliders;
  assert.ok(solids.length >= 900, `sólidos derivados ${solids.length} ≥ 900 (1×: 725)`);
  // vitrine sólida no corredor spawn→centro (prisão along 55)
  const len = Math.hypot(SPAWN.x, SPAWN.z);
  const vx = SPAWN.x + (-SPAWN.x / len) * 55, vz = SPAWN.z + (-SPAWN.z / len) * 55;
  const nearPrison = solids.some((c) => vx >= c.minX - 12 && vx <= c.maxX + 12
    && vz >= c.minZ - 12 && vz <= c.maxZ + 12 && (c.yMax ?? 0) > 6);
  assert.ok(nearPrison, 'prisão da vitrine sólida no corredor 5×');
});
