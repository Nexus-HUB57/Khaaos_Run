// Khaaos Run — CIGKV REALISMO (veredito Lucas 2026-12-14: "meio Roblox").
// Gramática de Barburhen com identidade própria do campo de instrução:
// reboco pintado gasto em dia claro, Torre/casas com relevo, chão de
// terra/lama/poça-espelho, grama no desembarque e fauna dedo-duro mínima
// presente no primeiro quadro — sem inventar fauna hero (Bíblia P1.1) e
// sem gaivota (errata: fundo costeiro de Arukheea).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene, centralPlazaMaterial } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { faunaPlacements, FAUNA_REAL_SIZE } from '../src/game3d/fauna3d.js';
import { roadMaterial, windowsTexture } from '../src/game3d/textures3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { planTrainRoute, platformSlotPose, seedHashOf, tallFootprints } from '../src/shared/zuTrain.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
  bezierCurveTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

function sceneStats(scene) {
  let meshes = 0, tris = 0;
  const materials = new Set(), textured = new Set(), relief = new Set(), flat = new Set();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    const base = o.geometry.index
      ? o.geometry.index.count / 3
      : (o.geometry.attributes.position?.count ?? 0) / 3;
    tris += base * (o.isInstancedMesh ? o.count : 1);
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m) continue;
      materials.add(m.uuid);
      if (m.map) textured.add(m.uuid); else flat.add(m.uuid);
      if (m.normalMap || m.bumpMap) relief.add(m.uuid);
    }
  });
  return { meshes, tris: Math.round(tris), materials: materials.size,
    textured: textured.size, relief: relief.size, flat: flat.size };
}

function groupMaterials(root) {
  const mats = new Set();
  root?.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m) mats.add(m);
  });
  return [...mats];
}

test('CIGKV Low: envelhecimento próprio mensurável dentro do teto embarcado', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  assert.deepEqual(scene.userData.weathering,
    { world: 'CIGKV', size: 256, variants: 4, featureScale: 1 });
  assert.equal(scene.userData.ghostTown, undefined, 'sem identidade de cidade fantasma');
  const stats = sceneStats(scene);
  assert.ok(stats.textured >= 140, `materiais texturizados ${stats.textured} ≥ 140`);
  assert.ok(stats.relief >= 110, `materiais com normal/bump ${stats.relief} ≥ 110`);
  assert.ok(stats.flat <= 125, `materiais chapados ${stats.flat} ≤ 125`);
  assert.ok(stats.meshes <= 2217, `Low ${stats.meshes} meshes ≤ 2217`);
  assert.ok(stats.tris <= 182000, `Low ${stats.tris} tris ≤ 182000`);
});

test('CIGKV: casas de oficiais e Torre com textura/relevo, não caixa chapada', () => {
  const { scene } = buildScene('CIGKV-3D-01', 'CIGKV', null, 'low');
  for (const name of ['cigkv-foreground-officer-house', 'cigkv-vitrine-command-tower']) {
    const mats = groupMaterials(scene.getObjectByName(name));
    assert.ok(mats.length >= 4, `${name}: ${mats.length} materiais`);
    assert.ok(mats.filter((m) => m.map).length >= 4, `${name}: materiais com mapa`);
    assert.ok(mats.filter((m) => m.normalMap || m.bumpMap).length >= 4,
      `${name}: materiais com relevo`);
  }
  const puddle = scene.getObjectByName('cigkv-puddle');
  assert.ok(puddle?.isInstancedMesh, 'poças instanciadas');
  assert.equal(puddle.material.userData.surfaceTag, 'cigkv-clear-day-puddle');
  assert.ok(puddle.material.roughness <= .1, 'poça-espelho de dia claro');
  assert.ok(scene.getObjectByName('cigkv-mud-patch')?.isInstancedMesh, 'lama instanciada');
});

test('CIGKV: chão modelado, grama no desembarque e praça sem vazar p/ ruas', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  const terrain = scene.getObjectByName('terrain');
  assert.equal(terrain.material.userData.groundDetail, 'cigkv-micro');
  assert.equal(terrain.material.userData.groundProfile, 'training-field-compacted-lanes');
  assert.ok(terrain.material.roughnessMap && terrain.material.bumpMap,
    'chão com roughness+bump (micro-relevo)');
  const spawn = SCENARIOS.CIGKV.playerSpawn;
  const nearLanding = scene.userData.grassSpots.filter((s) =>
    Math.hypot(s.x - spawn.x, s.z - spawn.z) <= 110 && Math.abs(s.x - spawn.x) <= 50);
  assert.ok(nearLanding.length >= 80,
    `grama no desembarque/corredor (${nearLanding.length} tufos)`);
  const plaza = centralPlazaMaterial('CIGKV');
  const road = roadMaterial({ worn: true });
  assert.notEqual(plaza, road, 'praça clona o material memoizado das ruas');
  assert.notEqual(plaza.map, road.map, 'praça clona a textura antes do repeat');
  assert.equal(plaza.map.repeat.x, 12); // A1: repeat 7 lia ladrilho gigante (auditoria 2026-12-18)
  assert.notEqual(road.map.repeat.x, 12, 'repeat da praça não vaza para a rede viária');
  assert.ok(windowsTexture({ mode: 'abandoned', seed: 'cigkv:test' }),
    'janelas abandonadas de dia claro geradas');
});

test('CIGKV: fauna mínima canônica presente no primeiro quadro, tamanho natural', () => {
  for (const seed of [555, 'CIGKV-3D-01']) {
    const layout = getWorldLayout(seed, 'CIGKV');
    const fauna = faunaPlacements(layout, 'CIGKV', { density: .7 });
    assert.equal(fauna.counts.seagull ?? 0, 0, 'sem gaivota no CIGKV (errata)');
    assert.equal(fauna.counts.rat, 9, 'ratos Low: vitrine 3 + bindáveis 6');
    assert.equal(fauna.counts.locust, 4, 'enxames Low: vitrine 1 + bindáveis 3');
    // bind caça↔visual: showcase não é bindável; o restante cobre a sim
    // (6 ratos + 3 enxames caçáveis) sem animal de caça invisível.
    const bindable = fauna.items.filter((i) => !i.showcase && !i.band);
    assert.equal(bindable.filter((i) => i.kind === 'rat').length, 6);
    assert.equal(bindable.filter((i) => i.kind === 'locust').length, 3);
    const route = planTrainRoute(SCENARIOS.CIGKV.playerSpawn, seedHashOf(seed),
      tallFootprints(layout.baseColliders));
    const slot = platformSlotPose(route, 0, 0, 0);
    const len = Math.hypot(slot.x, slot.z) || 1;
    const ux = -slot.x / len, uz = -slot.z / len, vx = -uz, vz = ux;
    const view = fauna.items.map((item) => {
      const dx = item.x - slot.x, dz = item.z - slot.z;
      const along = dx * ux + dz * uz, lateral = dx * vx + dz * vz;
      return { ...item, along, lateral,
        angle: Math.atan2(Math.abs(lateral), along) * 180 / Math.PI,
        dist: Math.hypot(dx, dz) };
    });
    const firstFrame = view.filter((i) => i.along > 0 && i.angle <= 15.5 && i.dist <= 80);
    assert.ok(firstFrame.length >= 4,
      `${seed}: ${firstFrame.length} animais no primeiro quadro retrato`);
    assert.ok(firstFrame.some((i) => i.kind === 'rat'));
    assert.ok(firstFrame.some((i) => i.kind === 'locust'));
    assert.equal(FAUNA_REAL_SIZE.rat, .58, 'rato em tamanho natural com cauda (medido 2026-12-21)');
    assert.equal(FAUNA_REAL_SIZE.locust, .07, 'gafanhoto em tamanho natural');
    const corridor = view.filter((i) => i.along > 0 && i.along <= 160 && Math.abs(i.lateral) <= 40);
    assert.ok(corridor.length >= 5, `${seed}: presença no corredor (${corridor.length})`);
  }
});
