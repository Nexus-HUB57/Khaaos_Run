// Flora GLB — biblioteca de árvores-herói por mundo (missão 2027-01-01).
// Trava: manifesto × arquivos (bytes/tris/sha), orçamentos LOD, contrato
// LOD nomeado que extractGltfLods consome, origem no chão e flag da vitrine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const modelsDir = path.join(here, '..', 'public', 'assets', 'models');
const manifest = JSON.parse(
  readFileSync(path.join(modelsDir, 'flora-glb-manifest.json'), 'utf8'));

function parseGlb(buf) {
  assert.equal(buf.readUInt32LE(0), 0x46546c67, 'magic glTF');
  assert.equal(buf.readUInt32LE(4), 2, 'versão 2');
  assert.equal(buf.readUInt32LE(8), buf.length, 'comprimento total');
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.readUInt32LE(16), 0x4e4f534a, 'chunk JSON');
  return JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
}

test('manifesto cobre os cinco mundos, herói + sub-bosque + solo por mundo', () => {
  assert.equal(manifest.species.length, 15);
  for (const tier of ['hero', 'understory', 'ground']) {
    assert.deepEqual(
      manifest.species.filter((s) => s.tier === tier).map((s) => s.world).sort(),
      ['Arukheea', 'Barburhen', 'CIGKV', 'Ckesalth', 'Priadus'], tier);
  }
  // Orçamento do sub-bosque é mais apertado que o do herói (plantio em
  // número maior quando a troca vier) — nunca afrouxar p/ caber espécie.
  assert.deepEqual(manifest.understory_budgets,
    { tris: [1800, 700, 260], bytes: 220000 });
  assert.deepEqual(manifest.budgets, { tris: [4500, 1600, 550], bytes: 500000 });
  // Solo é o estrato mais numeroso do plantio futuro: teto mais apertado.
  assert.deepEqual(manifest.ground_budgets,
    { tris: [1100, 480, 200], bytes: 200000 });
});

for (const entry of manifest.species) {
  test(`${entry.file}: bytes/tris/sha do manifesto e orçamentos LOD`, () => {
    const file = path.join(modelsDir, entry.file);
    assert.ok(existsSync(file), 'arquivo versionado');
    const buf = readFileSync(file);
    assert.equal(buf.length, entry.bytes, 'bytes do manifesto');
    const budget = entry.tier === 'understory'
      ? manifest.understory_budgets
      : entry.tier === 'ground' ? manifest.ground_budgets : manifest.budgets;
    assert.ok(buf.length <= budget.bytes, 'teto de bytes do tier');
    assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256,
      'sha256 do manifesto (regenerar exige atualizar o manifesto)');

    const doc = parseGlb(buf);
    // Contrato extractGltfLods: nodes *_LOD0..2 sem transform, cena só LOD0.
    assert.deepEqual(doc.scenes[0].nodes, [0], 'cena só com LOD0');
    assert.equal(doc.nodes.length, 3, 'cadeia de 3 LODs');
    doc.nodes.forEach((node, lod) => {
      assert.ok(node.name.endsWith(`_LOD${lod}`), `node LOD${lod} nomeado`);
      assert.equal(node.translation, undefined);
      assert.equal(node.rotation, undefined);
      assert.equal(node.scale, undefined);
      const prim = doc.meshes[node.mesh].primitives[0];
      const tris = doc.accessors[prim.indices].count / 3;
      assert.equal(tris, entry.tris[lod], `tris LOD${lod} do manifesto`);
      assert.ok(tris <= budget.tris[lod], `teto tris LOD${lod} do tier`);
      assert.ok(prim.attributes.POSITION !== undefined);
      assert.ok(prim.attributes.NORMAL !== undefined);
      assert.ok(prim.attributes.TEXCOORD_0 !== undefined);
    });
    // Origem no chão: min.y do LOD0 ~0 (pivô da base, Y-up, metros).
    const posAcc = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
    assert.ok(Math.abs(posAcc.min[1]) < 0.05, `min.y=${posAcc.min[1]}`);
    if (entry.tier === 'understory') {
      assert.ok(posAcc.max[1] > 0.8 && posAcc.max[1] < 3.2,
        `sub-bosque 1–2 m, altura=${posAcc.max[1]}`);
    } else if (entry.tier === 'ground') {
      assert.ok(posAcc.max[1] > 0.3 && posAcc.max[1] < 1.3,
        `solo aos pés do jogador, altura=${posAcc.max[1]}`);
    } else {
      assert.ok(posAcc.max[1] > 5, 'porte adulto, não arbusto de jardim');
    }
    // 1 material alpha-MASK double-sided com atlas embutido.
    assert.equal(doc.materials.length, 1);
    assert.equal(doc.materials[0].alphaMode, 'MASK');
    assert.equal(doc.materials[0].doubleSided, true);
    assert.equal(doc.images[0].mimeType, 'image/png');
    assert.ok(Number.isInteger(doc.images[0].bufferView), 'atlas embutido');
    assert.equal(doc.extras.world, entry.world);
    assert.equal(doc.extras.tier, entry.tier);
  });
}

test('vitrine ?floraGlb=1: flag exata, espécies e fileira determinística', async () => {
  const mod = await import('../src/game3d/floraGlbPreview3d.js');
  assert.equal(mod.floraGlbFlagEnabled('?floraGlb=1'), true);
  assert.equal(mod.floraGlbFlagEnabled('?floraGlb=0'), false);
  assert.equal(mod.floraGlbFlagEnabled(''), false);
  assert.equal(mod.floraGlbFlagEnabled(null), false);
  assert.equal(mod.FLORA_GLB_SPECIES.length, 15);
  // vitrine espelha o manifesto: mesmos arquivos, mundos e tiers
  assert.deepEqual(
    mod.FLORA_GLB_SPECIES.map((s) => `${s.model}.glb`).sort(),
    manifest.species.map((s) => s.file).sort());
  const poses = mod.floraGlbRowPoses({ x: 120, z: -40 }, 'Priadus');
  assert.equal(poses.length, 15, '5 trios herói+sub-bosque+solo');
  // trio do mundo atual no centro da fileira
  assert.equal(poses[6].world, 'Priadus');
  assert.equal(poses[6].tier, 'hero');
  assert.equal(poses[7].world, 'Priadus');
  assert.equal(poses[7].tier, 'understory');
  assert.equal(poses[8].world, 'Priadus');
  assert.equal(poses[8].tier, 'ground');
  // heróis vizinhos a 8 m; sub-bosque perto do seu herói (par legível)
  const heroes = poses.filter((p) => p.tier === 'hero');
  for (let i = 1; i < heroes.length; i++) {
    const d = Math.hypot(heroes[i].x - heroes[i - 1].x, heroes[i].z - heroes[i - 1].z);
    assert.ok(Math.abs(d - 8) < 1e-6, `heróis vizinhos a ${d} m`);
  }
  for (let i = 0; i < poses.length; i += 3) {
    const d = Math.hypot(poses[i + 1].x - poses[i].x, poses[i + 1].z - poses[i].z);
    assert.ok(d > 2 && d < 4, `sub-bosque a ${d} m do herói`);
    const g = Math.hypot(poses[i + 2].x - poses[i].x, poses[i + 2].z - poses[i].z);
    assert.ok(g > 2 && g < 4, `solo a ${g} m do herói`);
  }
});

test('vitrine monta LODs injetados e dispose remove da cena', async () => {
  const THREE = await import('three');
  const mod = await import('../src/game3d/floraGlbPreview3d.js');
  const scene = new THREE.Scene();
  const chain = [0, 1, 2].map(() => ({
    geometry: new THREE.BoxGeometry(1, 2, 1),
    material: new THREE.MeshBasicMaterial(),
  }));
  const loadCalls = [];
  const handle = mod.createFloraGlbPreview({
    scene, spawn: { x: 50, z: 50 }, worldId: 'CIGKV',
    loadLods: async (model) => { loadCalls.push(model); return chain; },
    groundY: 0, document: null,
  });
  await handle.ready;
  assert.equal(handle.status, 'ready');
  assert.equal(handle.group.children.length, 21, '15 espécies + 6 variantes');
  // custo zero provado: 15 modelos únicos carregados, variantes reusam
  assert.equal(loadCalls.length, 15, 'variantes não baixam nada extra');
  assert.equal(new Set(loadCalls).size, 15);
  const variantNodes = handle.group.children.filter(
    (c) => c.userData.floraGlbPreview.variant);
  assert.equal(variantNodes.length, 6, 'seis variantes anti-clone');
  const scales = new Set(variantNodes.map((c) => c.scale.y.toFixed(6)));
  assert.ok(scales.size > 1, 'variantes diferem em escala (não é clone)');
  for (const node of variantNodes) {
    const mat = node.levels[0].object.material;
    assert.notEqual(mat, chain[0].material, 'tint em material clonado');
  }
  for (const lod of handle.group.children) {
    assert.equal(lod.levels.length, 3, 'cadeia LOD 0/1/2 montada');
  }
  handle.dispose();
  assert.equal(handle.status, 'disposed');
  assert.equal(scene.children.length, 0, 'dispose remove a vitrine');
});

test('vitrine sem GLB falha honesta, sem substituto', async () => {
  const THREE = await import('three');
  const mod = await import('../src/game3d/floraGlbPreview3d.js');
  const scene = new THREE.Scene();
  const handle = mod.createFloraGlbPreview({
    scene, spawn: { x: 0, z: 10 }, worldId: 'Arukheea',
    loadLods: async () => null, groundY: 0, document: null,
  });
  await handle.ready;
  assert.equal(handle.status, 'failed');
  assert.equal(scene.children.length, 0);
});

test('variante anti-clone: pura, determinística, faixas sãs, seeds diferem', async () => {
  const mod = await import('../src/game3d/floraGlbPreview3d.js');
  assert.deepEqual(mod.floraGlbVariant(57001), mod.floraGlbVariant(57001),
    'mesmo seed = mesma variante');
  const seen = new Set();
  for (let seed = 0; seed < 500; seed++) {
    const v = mod.floraGlbVariant(seed * 7919 + 57001);
    assert.ok(v.yaw >= 0 && v.yaw < Math.PI * 2, `yaw=${v.yaw}`);
    assert.ok(v.scaleXZ >= 0.86 && v.scaleXZ <= 1.14, `scaleXZ=${v.scaleXZ}`);
    assert.ok(v.scaleY >= 0.90 && v.scaleY <= 1.12, `scaleY=${v.scaleY}`);
    for (const ch of ['r', 'g', 'b']) {
      assert.ok(v.tint[ch] >= 0.92 && v.tint[ch] <= 1.06, `tint.${ch}=${v.tint[ch]}`);
    }
    seen.add(`${v.yaw.toFixed(6)}/${v.scaleXZ.toFixed(6)}/${v.scaleY.toFixed(6)}`);
  }
  assert.equal(seen.size, 500, 'seeds distintos = variantes distintas');
  // fileira de variantes: mesmo modelo do herói do mundo (zero GLB novo)
  const poses = mod.floraGlbVariantPoses({ x: 120, z: -40 }, 'Arukheea');
  assert.equal(poses.length, mod.FLORA_GLB_VARIANT_COUNT);
  assert.ok(poses.every((p) => p.model === 'flora-arukheea-palmeira'));
  assert.ok(poses.every((p) => p.variant === true));
  assert.equal(new Set(poses.map((p) => p.seed)).size, poses.length);
  // manifesto não ganha espécie por variante: segue 15
  assert.equal(manifest.species.length, 15);
  assert.equal(mod.FLORA_GLB_SPECIES.length, 15);
});
