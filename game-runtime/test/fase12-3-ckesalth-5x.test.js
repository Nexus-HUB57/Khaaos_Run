// Khaaos Run — Fase 12.3 — Ckesalth 5× em área (worker A: escala +
// primeiro quadro + colisão). Padrão Priadus 12.2 (PR #533): virar a chave
// WORLD_AREA_SCALE, escalar posições hardcoded ×√5 com geometria intacta,
// vitrine relativa ao spawn. Comboio preservado (5 caminhões × 20), sem
// portal, resort sem mar/montanhas, nenhuma mesa nova (Fase 4b),
// velocidade/Pulso inalterados. Realismo de material é outra frente.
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
import { hazardPlanFor } from '../src/game3d/hazards3d.js';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import {
  planTrainRoute, tallFootprints, seedHashOf, faceCenterYaw, trainRoute,
} from '../src/shared/zuTrain.js';
import { ZU_CONVOY, convoySlotPose, truckOfIndex, truckSeatOfIndex } from '../src/shared/zuConvoy.js';

const SQRT5 = Math.sqrt(5);
const SEED = 'CIGKV-3D-01'; // seed padrão do cliente (main3d)
const SPAWN = SCENARIOS.CKESALTH.playerSpawn;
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

test('Fase 12.3 SSOT: Ckesalth 5× área; anel 380, colapso 94; Arukheea 5× (12.4)', () => {
  assert.deepEqual(WORLD_AREA_SCALE, { CIGKV: 5, Barburhen: 5, Priadus: 5, Ckesalth: 5, Arukheea: 5 });
  assert.ok(Math.abs(linearScaleFor('Ckesalth') - SQRT5) < 1e-9);
  assert.equal(arenaRingStartFor('Ckesalth'), 380, 'anel 170 → 380 m');
  assert.equal(arenaRingFloorFor('Ckesalth'), 94, 'colapso 42 → 94 m');
  assert.ok(Math.abs(linearScaleFor('Arukheea') - Math.sqrt(5)) < 1e-9, 'Arukheea linear √5 (12.4)');
  assert.equal(getWorldLayout('F123', 'Arukheea').size, 894, 'Arukheea arena 894 m (12.4)');
});

test('Fase 12.3 anel: schedule projeta o cânon W3 sobre [94, 380], tempos/dps intactos', () => {
  const sched = scheduleFor('Ckesalth');
  assert.deepEqual(sched.map((p) => Math.round(p.radius)), [380, 287, 208, 151, 103]);
  assert.deepEqual(sched.map((p) => p.seconds), [120, 120, 120, 120, 120], '5 fases de 120 s intactas');
  assert.deepEqual(sched.map((p) => p.dps), [2, 4, 8, 15, 30], 'dps canônico W3 intacto');
  assert.equal(sched[4].name, 'Vila Sombria Suffocada');
});

test('Fase 12.3 layout: arena 894, distritos ×√5, spawn/ringFinal canônicos', () => {
  const layout = getWorldLayout(SEED, 'Ckesalth');
  assert.equal(layout.size, 894, 'arena 400 → 894 m');
  assert.deepEqual(layout.districts.map((d) => [d.cx, d.cz, d.r]), [
    [-212, -212, 139], [212, -212, 139], [-224, 212, 148], [224, 212, 148], [0, 0, 89],
  ]);
  assert.deepEqual(layout.playerSpawn, { x: 280, z: -179 }, 'spawn (125,-80) → (280,-179)');
  assert.ok(Math.hypot(280, -179) < 380, 'spawn dentro do anel inicial');
  assert.deepEqual({ ...SCENARIOS.CKESALTH.ringFinal }, { x: 212, z: -212, name: 'Vila Sombria' },
    'fecho (95,-95) → (212,-212), centro do distrito do Vilarejo');
  assert.equal(flatFor('Ckesalth'), 441, 'flat 197 → 441 m');
  assert.equal(tacticalWorldFor('Ckesalth'), 939, 'janela tática 420 → 939 m');
  // transporte e Pulso intocados: comboio (sem portal), fumaça tóxica igual
  assert.equal(SCENARIOS.CKESALTH.zuIngress.mode, 'convoy', 'Ckesalth segue no comboio');
  assert.equal(SCENARIOS.CKESALTH.survival.type, 'TOXIC_SMOKE');
  assert.equal(SCENARIOS.CKESALTH.survival.intervalSeconds, 140, 'Pulso: intervalo intacto');
  assert.equal(SCENARIOS.CKESALTH.survival.damagePerSecond, 9, 'Pulso: dps intacto');
});

test('Fase 12.3 heróis × colliders em par (visual 5×, sólido 5× — sem fantasma)', () => {
  const layout = getWorldLayout(SEED, 'Ckesalth');
  const solids = deriveSolidColliders(layout, resolveScenario('Ckesalth')).colliders;
  const near = (x, z, kind) => solids.some((c) => String(c.kind).endsWith(kind)
    && x >= c.minX - 10 && x <= c.maxX + 10 && z >= c.minZ - 10 && z <= c.maxZ + 10);
  assert.ok(near(-70 * SQRT5, -130 * SQRT5, 'resortMain'), 'resort sólido na posição 5×');
  assert.ok(near(-118 * SQRT5 - 9, 108 * SQRT5, 'flareStack'), 'refinaria sólida na posição 5× (-9 m de colisão)');
  assert.ok(near(80 * SQRT5, -50 * SQRT5, 'bedouinTent'), 'vilarejo sólido na posição 5×');
  assert.ok(near(95 * SQRT5, 130 * SQRT5, 'gravestone'), 'areia movediça sólida na posição 5×');
  assert.ok(!near(-70, -130, 'resortMain'), 'sem parede invisível na posição 1× antiga');
  assert.ok(!near(-118, 108, 'flareStack'), 'sem parede invisível na refinaria 1× antiga');
  // vitrine: colliders no corredor spawn→centro (along 77, lateral 0)
  const len = Math.hypot(SPAWN.x, SPAWN.z);
  const vx = SPAWN.x + (-SPAWN.x / len) * 77, vz = SPAWN.z + (-SPAWN.z / len) * 77;
  assert.ok(near(vx, vz, 'refineryColumn'), 'colunas da vitrine sólidas no corredor');
  assert.ok(near(vx, vz, 'refineryChimney'), 'chaminé da vitrine sólida no corredor');
  assert.ok(!near(72, -20, 'refineryColumn'), 'sem collider da vitrine na posição 1× antiga');
});

test('Fase 12.3 hazards: coluna de fumaça ancora no flare do herói 5×', () => {
  const plan = hazardPlanFor('Ckesalth', 'high', SEED);
  const column = plan.emitters.find((e) => e.kind === 'smokeColumn');
  assert.ok(column, 'coluna de fumaça presente');
  // centro do herói ×√5 (-9 m de colisão) + offset local (10,6) intacto
  assert.ok(Math.abs(column.origin.x - (-118 * SQRT5 + 1)) < 1e-9,
    `flare x≈-262,9, não ${column.origin.x.toFixed(1)}`);
  assert.ok(Math.abs(column.origin.z - (108 * SQRT5 + 6)) < 1e-9,
    `flare z≈247,5, não ${column.origin.z.toFixed(1)}`);
  assert.equal(column.origin.y, 13, 'altura da boca intacta');
});

test('Fase 12.3 yaw do comboio: slot olha p/ o CENTRO (Ckesalth + Arukheea)', () => {
  // Regressão: convoySlotPose usava atan2(-x,-z) (p/ fora); o correto é
  // faceCenterYaw(x,z)=atan2(x,z) na convenção frente=(-sin,-cos).
  for (const spawn of [SPAWN, SCENARIOS.ARUKHEEA.playerSpawn]) {
    const route = trainRoute(spawn, seedHashOf(SEED));
    for (let i = 0; i < 100; i++) {
      const slot = convoySlotPose(route, truckOfIndex(i), truckSeatOfIndex(i), i === 0 ? 0 : 35);
      assert.ok(Math.abs(slot.yaw - faceCenterYaw(slot.x, slot.z)) < 1e-12,
        `slot ${i}: yaw = faceCenterYaw`);
      const fx = -Math.sin(slot.yaw), fz = -Math.cos(slot.yaw);
      const r = Math.hypot(slot.x, slot.z) || 1;
      const dot = fx * (-slot.x / r) + fz * (-slot.z / r);
      assert.ok(dot > 0.999, `slot ${i}: frente p/ o centro (dot ${dot.toFixed(3)})`);
    }
  }
  // comboio intacto: 5 caminhões × 20 por caçamba
  assert.equal(ZU_CONVOY.TRUCKS, 5);
  assert.equal(ZU_CONVOY.TRUCK_CAPACITY, 20);
});

test('Fase 12.3 slots livres: desembarque completo sem colisão (3 seeds)', () => {
  const insideSolid = (layout, x, z) => layout.colliders.some((b) =>
    b.yMin < 1 && b.yMax > 0.55 &&
    x > b.minX - PLAYER_R && x < b.maxX + PLAYER_R &&
    z > b.minZ - PLAYER_R && z < b.maxZ + PLAYER_R);
  for (const seed of [SEED, 'colisao-spawn', 'seed-42']) {
    const layout = getWorldLayout(seed, 'Ckesalth');
    const route = planTrainRoute(layout.playerSpawn, seedHashOf(layout.seed),
      tallFootprints(layout.baseColliders));
    assert.equal(insideSolid(layout, layout.playerSpawn.x, layout.playerSpawn.z), false,
      `${seed}: playerSpawn livre`);
    for (const p of layout.botSpawns) {
      assert.equal(insideSolid(layout, p.x, p.z), false, `${seed}: botSpawn livre`);
    }
    for (let w = 0; w < 5; w++) for (let s = 0; s < 20; s++) {
      const pose = convoySlotPose(route, w, s, w === 0 && s === 0 ? 0 : 35);
      assert.equal(insideSolid(layout, pose.x, pose.z), false, `${seed}: slot ${w}/${s} livre`);
    }
  }
});

test('Fase 12.3 primeiro quadro: assinatura do slot real + TPS, retrato, sem oclusão de cenário', () => {
  const layout = getWorldLayout(SEED, 'Ckesalth');
  const route = planTrainRoute(SPAWN, seedHashOf(SEED), tallFootprints(layout.baseColliders));
  const slot = convoySlotPose(route, 0, 0, 0); // slot real do jogador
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

  const { scene } = buildScene(SEED, 'Ckesalth', null, 'low');
  // comboio em dwell entra no raycast (oclusão real do primeiro quadro)
  const ride = new ConvoyRide({
    scene, route, startAt: 16.9, worldId: 'Ckesalth', operativeCount: 100, jumpSafeRadius: 365,
  });
  ride.departStep(0);
  scene.updateMatrixWorld(true);

  const vitrine = scene.getObjectByName('ckesalth-vitrine-refinery');
  assert.ok(vitrine, 'vitrine presente no Low');
  const bbox = new THREE.Box3().setFromObject(vitrine);
  const center = bbox.getCenter(new THREE.Vector3());
  const size = bbox.getSize(new THREE.Vector3());
  const distSpawn = Math.hypot(vitrine.position.x - SPAWN.x, vitrine.position.z - SPAWN.z);
  assert.ok(Math.abs(distSpawn - 77) < 1, `vitrine a ${distSpawn.toFixed(1)} m do spawn (along 77 preservado)`);
  const distSlot = Math.hypot(center.x - slot.x, center.z - slot.z);
  assert.ok(distSlot <= 100, `slot→vitrine ${distSlot.toFixed(1)} m ≤ 100 m`);
  assert.ok(size.y >= 20, `assinatura vertical: altura ${size.y.toFixed(1)} m (colunas/chaminé)`);
  assert.equal(scene.userData.worldMarks.counts.vitrineColumns, 3, '3 colunas de destilação');
  assert.equal(scene.userData.worldMarks.counts.vitrineChimney, 1, 'chaminé com fumaça');
  assert.equal(scene.userData.worldMarks.counts.vitrineOilLagoon, 1, 'lagoa em chamas');
  assert.equal(scene.userData.worldMarks.counts.mesas, 4, 'mesas do anel = 4 (nenhuma nova)');

  for (const [label, from] of [['olho no slot', eye], ['câmera TPS', tps]]) {
    const offAxis = angleDeg(from, center);
    assert.ok(offAxis <= 15, `${label}: centro da vitrine a ${offAxis.toFixed(1)}° do eixo (≤15°)`);
  }
  // retrato 9:16, FOV TPS real (62°): centro dentro do quadro
  const cam = new THREE.PerspectiveCamera(62, 9 / 16, .1, 1200);
  cam.position.copy(tps);
  cam.lookAt(lookTarget);
  cam.updateMatrixWorld(true);
  const ndc = center.clone().project(cam);
  assert.ok(Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1,
    `centro em retrato NDC (${ndc.x.toFixed(2)}, ${ndc.y.toFixed(2)})`);

  // Oclusão: nenhum bloqueador de CENÁRIO (hangar do Vilarejo escalado,
  // estruturas, dressing, fauna) entre slot/TPS e a assinatura. O único
  // cruzamento permitido é o próprio comboio em dwell (cabine do
  // caminhão 1 a ~3,6 m do slot, primeiro plano do transporte que parte
  // após o dwell de 4,5 s; a assinatura de 12–24 m lê acima dele).
  const convoyMeshes = new Set();
  ride.group.traverse((o) => { if (o.isMesh) convoyMeshes.add(o); });
  const isOpaque = (o) => {
    if (!o.isMesh || !o.visible) return false;
    let n = o; while (n) { if (n === vitrine) return false; n = n.parent; }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    return mats.some((m) => m && (!m.transparent || (m.opacity ?? 1) >= .85));
  };
  const at = (name, y) => scene.getObjectByName(name).getWorldPosition(new THREE.Vector3()).setY(y);
  const targets = [
    ['centro', center],
    ['topo', new THREE.Vector3(center.x, bbox.max.y - .2, center.z)],
    ['meio', new THREE.Vector3(center.x, 6, center.z)],
    ['chaminé', at('ckesalth-vitrine-chimney', 15)],
    ['coluna', at('ckesalth-vitrine-column', 12)],
    ['lagoa', at('ckesalth-vitrine-oil-lagoon', 2)],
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

  // marcos do anel escalados (mesas em r 458–760 m, fora da área jogável)
  const mesas = scene.getObjectByName('ckesalth-mesa-bases');
  assert.ok(mesas?.isInstancedMesh && mesas.count === 4, '4 mesas instanciadas');
  for (let i = 0; i < mesas.count; i++) {
    const e = mesas.instanceMatrix.array;
    const r = Math.hypot(e[i * 16 + 12], e[i * 16 + 14]);
    assert.ok(r >= 450 && r <= 770, `mesa ${i} no anel 5× (r=${r.toFixed(0)} m)`);
  }
  // skyline canônico: sem mar, sem montanhas (errata)
  let mountains = 0, seas = 0;
  scene.traverse((o) => {
    if (o.name === 'skyline-mountain') mountains++;
    if (o.name === 'arukheea-sea-ring' || o.name === 'priadus-water-ring') seas++;
  });
  assert.equal(mountains, 0, 'sem montanhas');
  assert.equal(seas, 0, 'sem mar');
});

test('Fase 12.3 cena Low: orçamento medido (seed padrão)', () => {
  const { scene } = buildScene(SEED, 'Ckesalth', null, 'low');
  scene.updateMatrixWorld(true);
  let meshes = 0, tris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    const g = o.geometry;
    tris += ((g.index ? g.index.count : g.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  // Medido 2026-12-15 (seed CIGKV-3D-01): antes 1082 meshes / 96.742 tris;
  // depois 1080 meshes / 114.236 tris (natureza/detalhe escalam com a área).
  // Teto com margem; FPS final é o veredito no moto g100.
  // Integração 12.3: realismo+fauna somam meshes (1266 medidos); teto
  // re-pinado 1150→1300 documentado — draw calls reais caem com culling.
  // Missão CIGKV E1 (2026-12-16): chunking de instanciados em células de
  // 100 m (432 chunks) sobe o INVENTÁRIO p/ 1684 meshes, mas é o visível
  // que submete: centro low tris visíveis 82,9k→36,8k, spawn instâncias
  // visíveis 216→293 (test/cigkv-chunking-e1.test.js). Teto re-pinado
  // 1300→1750 documentado, mesma gramática do Barburhen (inventário ≠ draw).
  assert.ok(meshes <= 1750, `Low ${meshes} meshes ≤ 1750 (inventário c/ células de cull)`);
  // Integração 12.3: escala+realismo+fauna somam 130.684 medidos; teto
  // re-pinado 130k→135k documentado (5× mais leve; veredito Lucas no G100).
  assert.ok(tris <= 135000, `Low ${Math.round(tris)} tris ≤ 135.000`);
  assert.ok(tris >= 90000, `Low ${Math.round(tris)} tris: identidade não apagada p/ FPS`);
});
