// Flora GLB — plantio nas partidas (Lucas aprovou a vitrine e designou
// o plantio, 2027-01-02). Trava: trio só do mundo atual, contagem por
// preset, determinismo, presença contada no 1º quadro Low, teto de tris
// submetidos no spawn, ≤9 draws instanciados e escape ?floraPlant=0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(path.join(
  here, '..', 'public', 'assets', 'models', 'flora-glb-manifest.json'), 'utf8'));

const SPAWNS = {
  CIGKV: { x: 0, z: 335 },
  Barburhen: { x: 179, z: 280 },
  Priadus: { x: -179, z: 280 },
  Ckesalth: { x: 280, z: -179 },
  Arukheea: { x: -224, z: -134 },
};
const DISTRICTS = [{ cx: 0, cz: 0, r: 80 }, { cx: 100, cz: -50, r: 60 }];

test('plantio: padrão ligado, ?floraPlant=0 desliga (A/B do veredito)', async () => {
  const mod = await import('../src/game3d/floraGlbPlanting3d.js');
  assert.equal(mod.floraPlantEnabled(''), true);
  assert.equal(mod.floraPlantEnabled('?q=low'), true);
  assert.equal(mod.floraPlantEnabled('?floraPlant=0'), false);
  assert.equal(mod.floraPlantEnabled('?floraPlant=1'), true);
});

test('plantio: trio só do mundo atual, contagem por preset, determinístico', async () => {
  const mod = await import('../src/game3d/floraGlbPlanting3d.js');
  for (const [worldId, spawn] of Object.entries(SPAWNS)) {
    for (const quality of ['low', 'medium', 'high']) {
      const poses = mod.floraPlantPoses({
        seed: 42, worldId, spawn, quality, districts: DISTRICTS,
      });
      const counts = mod.FLORA_PLANT_COUNTS[quality];
      assert.equal(poses.length,
        counts.hero + counts.understory + counts.ground, `${worldId}/${quality}`);
      assert.ok(poses.every((p) => p.world === worldId), 'só o trio do mundo');
      assert.equal(new Set(poses.map((p) => p.model)).size, 3, '3 GLBs baixados');
      const again = mod.floraPlantPoses({
        seed: 42, worldId, spawn, quality, districts: DISTRICTS,
      });
      assert.deepEqual(
        poses.map((p) => [p.model, p.x, p.z]),
        again.map((p) => [p.model, p.x, p.z]), 'mesma seed = mesmo plantio');
    }
  }
  // download do plantio = trio do mundo, nunca a biblioteca inteira
  for (const worldId of Object.keys(SPAWNS)) {
    const bytes = manifest.species
      .filter((s) => s.world === worldId)
      .reduce((sum, s) => sum + s.bytes, 0);
    assert.ok(bytes <= 800000, `${worldId}: trio ${bytes} B`);
  }
});

test('plantio Low: presença contada no 1º quadro e teto de tris no spawn', async () => {
  const mod = await import('../src/game3d/floraGlbPlanting3d.js');
  for (const [worldId, spawn] of Object.entries(SPAWNS)) {
    const poses = mod.floraPlantPoses({
      seed: 42, worldId, spawn, quality: 'low', districts: DISTRICTS,
    });
    // cone do 1º quadro (retrato 55°, rumo ao centro, raio de cull 118 m)
    const yaw = Math.atan2(spawn.x, spawn.z);
    const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const visible = poses.filter((p) => {
      const dx = p.x - spawn.x, dz = p.z - spawn.z;
      const d = Math.hypot(dx, dz);
      return d > 0 && d <= mod.FLORA_PLANT_CULL_M
        && (dx * fwd.x + dz * fwd.z) / d > Math.cos(55 / 2 * Math.PI / 180);
    });
    assert.ok(visible.length >= 10,
      `${worldId}: ${visible.length} instâncias GLB no 1º quadro Low`);
    assert.ok(visible.some((p) => p.tier === 'understory'),
      `${worldId}: sub-bosque presente (camada que faltava no baseline)`);
    const { tris } = mod.floraPlantTrisAt(poses, spawn);
    assert.ok(tris <= 12000, `${worldId}: ${tris} tris submetidos no spawn Low`);
    // longe de tudo: cull total, nada submetido
    assert.equal(mod.floraPlantTrisAt(poses, { x: 5000, z: 5000 }).tris, 0);
  }
});

test('plantio: tris espelham o manifesto e LOD por distância fecha no cull', async () => {
  const mod = await import('../src/game3d/floraGlbPlanting3d.js');
  for (const entry of manifest.species) {
    const model = entry.file.replace(/\.glb$/, '');
    assert.deepEqual(mod.FLORA_PLANT_TRIS[model], entry.tris, model);
  }
  assert.equal(mod.floraPlantLodAt(10), 0);
  assert.equal(mod.floraPlantLodAt(50), 1);
  assert.equal(mod.floraPlantLodAt(100), 2);
  assert.equal(mod.floraPlantLodAt(200), null);
});

test('plantio monta ≤9 InstancedMesh e repartição LOD segue a câmera', async () => {
  const THREE = await import('three');
  const mod = await import('../src/game3d/floraGlbPlanting3d.js');
  const scene = new THREE.Scene();
  const chain = [0, 1, 2].map(() => ({
    geometry: new THREE.BoxGeometry(1, 2, 1),
    material: new THREE.MeshBasicMaterial(),
  }));
  const loadCalls = [];
  const handle = mod.createFloraGlbPlanting({
    scene, seed: 42, worldId: 'CIGKV', spawn: SPAWNS.CIGKV,
    quality: 'low', districts: DISTRICTS,
    loadLods: async (model) => { loadCalls.push(model); return chain; },
    groundY: 0,
  });
  await handle.ready;
  assert.equal(handle.status, 'ready');
  assert.equal(loadCalls.length, 3, 'só o trio do mundo baixa');
  assert.equal(handle.group.children.length, 9, '3 tiers × 3 LODs instanciados');
  assert.ok(handle.group.children.every((c) => c.isInstancedMesh));
  const submitted = () => handle.group.children.reduce((s, c) => s + c.count, 0);
  assert.ok(submitted() > 0 && submitted() < handle.stats.planted,
    'cull por distância já no spawn');
  handle.update({ x: 5000, z: 5000 });
  assert.equal(submitted(), 0, 'longe: nada submetido');
  handle.dispose();
  assert.equal(scene.children.length, 0, 'dispose remove o plantio');
});

test('plantio sem GLB falha honesta, sem substituto procedural', async () => {
  const THREE = await import('three');
  const mod = await import('../src/game3d/floraGlbPlanting3d.js');
  const scene = new THREE.Scene();
  const handle = mod.createFloraGlbPlanting({
    scene, seed: 42, worldId: 'Arukheea', spawn: SPAWNS.Arukheea,
    quality: 'low', districts: DISTRICTS,
    loadLods: async () => null, groundY: 0,
  });
  await handle.ready;
  assert.equal(handle.status, 'failed');
  assert.equal(scene.children.length, 0);
});
