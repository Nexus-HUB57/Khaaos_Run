// Forge3D barril — instancing + LOD por distância (ciclo seguinte ao #564).
// Antes: 1 clone do GLB por placement, LOD0 sempre (CIGKV 26 draws ×
// 1.592 tris), custo pós-load invisível ao gate da Fase 11 (que mede o
// procedural instanciado do buildScene). Agora: 1 InstancedMesh por
// banda LOD do próprio GLB (≤4 draws), LOD0 idêntico de perto, some no
// mesmo raio do cull de prop (110 m + histerese 8 m), colisão sólida
// dos placements intocada em todos os presets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as THREE from 'three';
import {
  BARREL_LOD_BANDS, barrelLodBand, buildBarrelLodField,
} from '../src/game3d/barrelLod3d.js';
import { buildScene } from '../src/game3d/world3d.js';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { propPlacements } from '../src/game3d/detail3d.js';
import { PERF_BUDGETS, PERF_BUDGET_SEED } from '../src/game3d/perfBudget3d.js';
import { extractGltfLods } from '../src/game3d/assets3d.js';

const here = dirname(fileURLToPath(import.meta.url));

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

// Tris reais da cadeia LOD do barrel.glb (contrato em forge3d-barril-cigkv).
function glbLodTris() {
  const bytes = readFileSync(join(here, '..', 'public', 'assets', 'models', 'barrel.glb'));
  const jsonLen = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + jsonLen).toString('utf8'));
  return doc.meshes.map((mesh) => doc.accessors[mesh.primitives[0].indices].count / 3);
}

test('Forge3D barril LOD: bandas, histerese e raio de cull do prop', () => {
  assert.deepEqual(BARREL_LOD_BANDS.map((b) => b.maxDist), [34, 64, 92, 110]);
  // Cluster hero do pouso (21–30 m da câmera TPS) sempre LOD0.
  assert.equal(barrelLodBand(25), 0);
  assert.equal(barrelLodBand(34), 0);
  assert.equal(barrelLodBand(50), 1);
  assert.equal(barrelLodBand(80), 2);
  assert.equal(barrelLodBand(110), 3);
  assert.equal(barrelLodBand(111), -1, 'além do cull de prop (110 m) some, como o clone');
  // Histerese de banda (±3 m): oscilando na fronteira não flicka.
  assert.equal(barrelLodBand(36, 0), 0, 'sai do LOD0 só depois de 37 m');
  assert.equal(barrelLodBand(38, 0), 1);
  assert.equal(barrelLodBand(33, 1), 1, 'volta ao LOD0 só antes de 31 m');
  assert.equal(barrelLodBand(30, 1), 0);
  // Histerese igual à do cullDecide (sinal corrigido 2026-12-31):
  // escondido reabre só ≤102 m (110 − folga 8); visível some >110 m.
  // Na banda 102–110 m o estado anterior fica — passes repetidos em
  // distância fixa não alternam (antes flickava em 110–118 m).
  assert.equal(barrelLodBand(119, -1), -1);
  assert.equal(barrelLodBand(117, -1), -1, 'escondido NÃO reabre na antiga banda do flicker');
  assert.equal(barrelLodBand(110, -1), -1, 'escondido não reabre no raio');
  assert.equal(barrelLodBand(102, -1), 3, 'reabre em 110 − folga 8 m');
  assert.equal(barrelLodBand(106, 3), 3, 'visível persiste na banda');
  assert.equal(barrelLodBand(111, 3), -1, 'visível some além de 110 m');
  for (const dist of [106, 114]) {
    for (const start of [-1, 3]) {
      let band = start;
      for (let pass = 0; pass < 8; pass++) {
        const next = barrelLodBand(dist, band);
        assert.equal(barrelLodBand(dist, next), next, `dist ${dist} alternou`);
        band = next;
      }
    }
  }
  assert.equal(barrelLodBand(Number.NaN), 0, 'defensivo: NaN nunca apaga o barril');
});

test('Forge3D barril LOD: campo instanciado ≤4 draws, pose e sombra dos clones', () => {
  const tris = glbLodTris();
  assert.deepEqual(tris, [1592, 1135, 458, 148], 'cadeia LOD real do GLB forjado');
  const material = new THREE.MeshStandardMaterial();
  const lods = tris.map((t, lod) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(t * 3), 1));
    return { lod, geometry, material };
  });
  const placements = [
    { x: 2, z: 312, rot: .4, s: 1 }, { x: 3.1, z: 310.7, rot: 2.2, s: .95 },
    { x: 1.2, z: 310.2, rot: 4.1, s: 1.05 }, { x: 60, z: 260, rot: 0, s: 1 },
    { x: 0, z: 0, rot: 0, s: 1 }, { x: -300, z: -300, rot: 0, s: 1 },
  ];
  const field = buildBarrelLodField(lods, placements);
  assert.ok(field, 'campo montado');
  assert.equal(field.meshes.length, 4, '1 InstancedMesh por banda');
  assert.ok(field.group.userData.noCull, 'fora do cull por mesh (update decide)');
  for (const im of field.meshes) {
    assert.ok(im.isInstancedMesh && im.castShadow && im.receiveShadow, 'sombra igual ao clone');
    assert.equal(im.material, material, 'mesmo material/textura em todas as bandas');
  }
  // Nasce tudo em LOD0 (idêntico ao clone até o primeiro update).
  assert.deepEqual(field.stats(), { counts: [6, 0, 0, 0], draws: 1, triangles: 6 * 1592, visible: 6 });
  // Câmera no spawn CIGKV (0,335): hero em LOD0, resto por distância/cull.
  assert.equal(field.update(0, 335), true);
  const spawn = field.stats();
  assert.equal(spawn.counts[0], 3, 'cluster hero em LOD0 no primeiro quadro');
  assert.equal(spawn.visible, 4, 'barril a 335 m e a 424 m fora do raio de cull');
  assert.ok(spawn.draws <= 4 && spawn.triangles < 6 * 1592);
  // Pose da instância = pose do placement (posição/rotação/escala do clone).
  const m = new THREE.Matrix4();
  field.meshes[0].getMatrixAt(0, m);
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scale = new THREE.Vector3();
  m.decompose(pos, quat, scale);
  assert.ok(Math.abs(pos.x - 2) < 1e-6 && Math.abs(pos.y) < 1e-6 && Math.abs(pos.z - 312) < 1e-6);
  assert.ok(Math.abs(scale.x - 1) < 1e-6);
  // Câmera parada: zero rebucket/upload.
  assert.equal(field.update(0.2, 335), false);
  // Banda vazia não submete draw.
  field.update(1000, 1000);
  assert.deepEqual(field.stats(), { counts: [0, 0, 0, 0], draws: 0, triangles: 0, visible: 0 });
  assert.ok(field.meshes.every((im) => !im.visible));
  // Sem cadeia LOD completa não monta (chamador cai no clone histórico).
  assert.equal(buildBarrelLodField(lods.slice(0, 1), placements), null);
  assert.equal(buildBarrelLodField(null, placements), null);
});

for (const world of ['CIGKV', 'Barburhen']) {
  test(`Forge3D barril LOD: ${world} pior câmera dentro do orçamento Fase 11 (Low)`, () => {
    const tris = glbLodTris();
    const { scene } = buildScene(PERF_BUDGET_SEED, world, null, 'low');
    scene.updateMatrixWorld(true);
    const base = collect3dMetrics(scene); // procedural (o que o gate Fase 11 mede)
    const barrels = scene.userData.propPlacements.filter((p) => p.type === 'barrel');
    assert.ok(barrels.length >= 10, `${world}: barris presentes (${barrels.length})`);
    // Procedural em pé que o GLB substitui: 1 draw, cilindro 10 lados = 40 tris/barril.
    const procedural = { draws: 1, triangles: 40 * barrels.length };
    let worstNew = { triangles: 0, draws: 0 };
    let worstOld = { triangles: 0, draws: 0 };
    for (let x = -450; x <= 450; x += 10) {
      for (let z = -450; z <= 450; z += 10) {
        const counts = [0, 0, 0, 0];
        let clones = 0;
        for (const p of barrels) {
          const d = Math.hypot(p.x - x, p.z - z);
          const band = barrelLodBand(d);
          if (band >= 0) counts[band]++;
          if (d <= 110) clones++; // clone visível dentro do cull de prop
        }
        const tri = counts.reduce((sum, c, i) => sum + c * tris[i], 0);
        const draws = counts.filter((c) => c > 0).length;
        if (tri > worstNew.triangles) worstNew = { triangles: tri, draws };
        if (clones * tris[0] > worstOld.triangles) {
          worstOld = { triangles: clones * tris[0], draws: clones };
        }
      }
    }
    const budget = PERF_BUDGETS[world].low;
    const totalTris = base.triangles - procedural.triangles + worstNew.triangles;
    const totalDraws = base.drawCalls - procedural.draws + worstNew.draws;
    assert.ok(worstNew.draws <= 4, `${world}: barril ≤4 draws (pior câmera ${worstNew.draws})`);
    assert.ok(worstNew.triangles < worstOld.triangles,
      `${world}: tris pior câmera ${worstOld.triangles} (clones) → ${worstNew.triangles} (LOD)`);
    assert.ok(worstNew.draws < worstOld.draws,
      `${world}: draws pior câmera ${worstOld.draws} (clones) → ${worstNew.draws} (LOD)`);
    assert.ok(totalTris <= budget.triangles,
      `${world}/low pós-GLB pior câmera: ${totalTris} tris ≤ orçamento ${budget.triangles} `
      + `(antes ${base.triangles - procedural.triangles + worstOld.triangles})`);
    assert.ok(totalDraws <= budget.drawCalls,
      `${world}/low pós-GLB pior câmera: ${totalDraws} draws ≤ orçamento ${budget.drawCalls}`);
  });

  test(`Forge3D barril LOD: ${world} colisão sólida 1:1 com placements, invariante por preset`, () => {
    const layout = getWorldLayout(String(PERF_BUDGET_SEED), world);
    const barrels = propPlacements(layout, { density: 1 }).filter((p) => p.type === 'barrel');
    const colliders = layout.colliders.filter((c) => c.kind === 'props:barrel');
    assert.equal(colliders.length, barrels.length,
      `${world}: ${colliders.length} colisores p/ ${barrels.length} barris`);
    for (const p of barrels) {
      assert.ok(colliders.some((c) => Math.abs((c.minX + c.maxX) / 2 - p.x) < .01
        && Math.abs((c.minZ + c.maxZ) / 2 - p.z) < .01 && c.yMin === 0 && c.yMax > .8),
      `${world}: colisor sólido no placement (${p.x}, ${p.z})`);
    }
    // Sólido não escala por preset: Low e High têm os mesmos barris.
    for (const tier of ['low', 'high']) {
      const { scene } = buildScene(PERF_BUDGET_SEED, world, null, tier);
      const inScene = scene.userData.propPlacements.filter((p) => p.type === 'barrel');
      assert.equal(inScene.length, barrels.length, `${world}/${tier}: barris invariantes`);
    }
  });
}

test('Forge3D barril LOD: extração da cadeia *_LOD<n> do documento GLB', async () => {
  const material = new THREE.MeshStandardMaterial();
  const fakeGltf = (nodes) => ({
    parser: {
      json: { meshes: nodes.map((n) => ({ name: n.name })), nodes },
      getDependency: async (kind, idx) => {
        assert.equal(kind, 'mesh');
        const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
        mesh.name = nodes[idx].name;
        return mesh;
      },
    },
  });
  const chain = [0, 1, 2, 3].map((i) => ({ name: `SM_Barril_CIGKV_LOD${i}`, mesh: i }));
  const lods = await extractGltfLods(fakeGltf(chain));
  assert.deepEqual(lods.map((l) => l.lod), [0, 1, 2, 3]);
  assert.ok(lods.every((l) => l.geometry && l.material === material));
  // Legado sem cadeia nomeada → null (clone histórico assume).
  assert.equal(await extractGltfLods(fakeGltf([{ name: 'barrel', mesh: 0 }])), null);
  // Transform no node invalida (pose é do placement).
  const moved = chain.map((n, i) => (i === 2 ? { ...n, translation: [0, .475, 0] } : n));
  assert.equal(await extractGltfLods(fakeGltf(moved)), null);
  // Cadeia com buraco → null.
  assert.equal(await extractGltfLods(fakeGltf(chain.filter((_, i) => i !== 2))), null);
  assert.equal(await extractGltfLods(null), null);
});

test('Forge3D barril LOD: fiação loader → campo → update por frame', () => {
  const assets = readFileSync(join(here, '..', 'src', 'game3d', 'assets3d.js'), 'utf8');
  assert.match(assets, /export function loadGltfLods/, 'loader expõe a cadeia LOD');
  assert.match(assets, /_LOD\(\\d\+\)/, 'extrai nodes *_LOD<n> fora da cena do GLB');
  const world = readFileSync(join(here, '..', 'src', 'game3d', 'world3d.js'), 'utf8');
  assert.match(world, /buildBarrelLodField\(lods, list\)/, 'applyGltfProps monta o campo');
  assert.match(world, /scene\.userData\.barrelLOD = field/, 'handle p/ o main3d');
  assert.match(world, /clonePath\(type, asset\)/, 'fallback clone sem cadeia LOD');
  const main = readFileSync(join(here, '..', 'src', 'game3d', 'main3d.js'), 'utf8');
  assert.match(main, /barrelLOD\.update\(this\.camera\.position\.x, this\.camera\.position\.z\)/,
    'main3d rebucketta pela câmera (padrão grassLOD)');
  const chunks = JSON.parse(readFileSync(join(here, '..', 'vite.game-chunks.json'), 'utf8'));
  assert.equal(chunks['barrelLod3d.js'], 'game-pack-01', 'chunk explícito (sem game-other)');
});
