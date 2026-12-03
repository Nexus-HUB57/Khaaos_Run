// Fase 56 — Avatares GLB (rigs reais Tripo): catálogo ↔ disco, normalização e
// contrato de falha deliberada (asset opcional — o jogo NUNCA quebra sem ele).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import * as THREE from 'three';
import {
  AVATAR_GLB_LIBRARY, AVATAR_TIERS, AVATAR_TARGET_HEIGHT,
  AVATAR_FACIAL_MORPHS, setAvatarFacialWeights,
  avatarById, avatarGlbUrl, normalizeAvatarScale, fitAvatarToGround,
  loadAvatarGlb, resetAvatarCache,
} from '../src/game3d/avatars3d.js';
import { loadHeroOperative, resetHeroAssetCache } from '../src/game3d/hero3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const avatarsDir = join(here, '..', 'public', 'assets', 'avatars');

function parseGlb(path) {
  const bytes = readFileSync(path);
  const chunks = [];
  let offset = 12;
  while (offset < bytes.length) {
    const length = bytes.readUInt32LE(offset);
    const type = bytes.readUInt32LE(offset + 4);
    offset += 8;
    chunks.push({ type, data: bytes.subarray(offset, offset + length) });
    offset += length;
  }
  const jsonChunk = chunks.find((chunk) => chunk.type === 0x4e4f534a);
  const binChunk = chunks.find((chunk) => chunk.type === 0x004e4942);
  assert.ok(jsonChunk && binChunk, `${path}: JSON and BIN chunks exist`);
  const json = JSON.parse(jsonChunk.data.toString('utf8').trimEnd());
  return { json, bin: binChunk.data.subarray(0, json.buffers[0].byteLength) };
}

function readFloatVec3(json, bin, accessorIndex) {
  const accessor = json.accessors[accessorIndex];
  const view = json.bufferViews[accessor.bufferView];
  assert.equal(accessor.componentType, 5126);
  assert.equal(accessor.type, 'VEC3');
  const stride = view.byteStride ?? 12;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  return Array.from({ length: accessor.count }, (_, vertex) => [0, 1, 2].map((component) => (
    bin.readFloatLE(start + vertex * stride + component * 4)
  )));
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

test('catálogo: 10 avatares, ids únicos, tiers/sexos válidos', () => {
  assert.equal(AVATAR_GLB_LIBRARY.length, 10);
  const ids = AVATAR_GLB_LIBRARY.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length, 'ids únicos');
  for (const a of AVATAR_GLB_LIBRARY) {
    assert.ok(AVATAR_TIERS.includes(a.tier), `tier válido: ${a.id}`);
    assert.ok(['M', 'F'].includes(a.sex), `sexo válido: ${a.id}`);
    assert.match(a.file, /\.glb$/, `arquivo .glb: ${a.id}`);
  }
  // composição canônica: 4 estáticos + 5 rigged + 1 animated
  const tiers = Object.fromEntries(AVATAR_TIERS.map((t) => [t, 0]));
  for (const a of AVATAR_GLB_LIBRARY) tiers[a.tier] += 1;
  assert.deepEqual(tiers, { static: 4, rigged: 5, animated: 1 });
});

test('todo GLB do catálogo EXISTE no disco e é glTF 2.0 real (binário)', () => {
  for (const a of AVATAR_GLB_LIBRARY) {
    const path = join(avatarsDir, a.file);
    const st = statSync(path); // lança se ausente — o catálogo não mente
    assert.ok(st.size > 1_000_000, `${a.id} tem conteúdo real (>1 MB)`);
    const head = readFileSync(path).subarray(0, 4).toString('ascii');
    assert.equal(head, 'glTF', `${a.id} é binário glTF`);
    assert.equal(readFileSync(path).subarray(4, 6).readUInt16LE(0), 2, `${a.id} é glTF 2.0`);
  }
});

test('todos os GLBs expõem cinco morph targets faciais válidos e neutros por padrão', () => {
  for (const avatar of AVATAR_GLB_LIBRARY) {
    const { json, bin } = parseGlb(join(avatarsDir, avatar.file));
    const mesh = json.meshes[0];
    const primitive = mesh.primitives[0];
    assert.deepEqual(mesh.extras?.targetNames, AVATAR_FACIAL_MORPHS, avatar.id);
    assert.deepEqual(mesh.weights, AVATAR_FACIAL_MORPHS.map(() => 0), `${avatar.id}: neutral defaults`);
    assert.equal(primitive.targets.length, AVATAR_FACIAL_MORPHS.length, `${avatar.id}: target count`);
    const vertexCount = json.accessors[primitive.attributes.POSITION].count;
    const positions = readFloatVec3(json, bin, primitive.attributes.POSITION);
    const minY = Math.min(...positions.map((point) => point[1]));
    const maxY = Math.max(...positions.map((point) => point[1]));
    const height = maxY - minY;
    const headMedianX = median(positions.filter((point) => point[1] > maxY - 0.15 * height).map((point) => point[0]));
    for (const [targetIndex, target] of primitive.targets.entries()) {
      const accessorIndex = target.POSITION;
      const accessor = json.accessors[accessorIndex];
      const view = json.bufferViews[accessor.bufferView];
      assert.equal(accessor.min?.length, 3, `${avatar.id}/${AVATAR_FACIAL_MORPHS[targetIndex]}: accessor min`);
      assert.equal(accessor.max?.length, 3, `${avatar.id}/${AVATAR_FACIAL_MORPHS[targetIndex]}: accessor max`);
      assert.equal(accessor.count, vertexCount, `${avatar.id}/${AVATAR_FACIAL_MORPHS[targetIndex]}: vertex count`);
      assert.equal(view.byteLength, vertexCount * 12, `${avatar.id}/${AVATAR_FACIAL_MORPHS[targetIndex]}: packed deltas`);
      assert.equal(view.byteOffset % 4, 0, `${avatar.id}/${AVATAR_FACIAL_MORPHS[targetIndex]}: alignment`);
      const deltas = readFloatVec3(json, bin, accessorIndex);
      let changed = 0;
      let maxDelta = 0;
      const affectedX = [];
      const affectedY = [];
      for (const [vertex, delta] of deltas.entries()) {
        assert.ok(delta.every(Number.isFinite), `${avatar.id}/${AVATAR_FACIAL_MORPHS[targetIndex]}: finite deltas`);
        const magnitude = Math.hypot(...delta);
        if (magnitude > 1e-6) {
          changed += 1;
          affectedX.push(positions[vertex][0]);
          affectedY.push(positions[vertex][1]);
        }
        maxDelta = Math.max(maxDelta, magnitude);
      }
      assert.ok(changed >= 4, `${avatar.id}/${AVATAR_FACIAL_MORPHS[targetIndex]}: non-empty face region`);
      assert.ok(maxDelta <= 0.02, `${avatar.id}/${AVATAR_FACIAL_MORPHS[targetIndex]}: conservative delta (${maxDelta})`);
      if (targetIndex === 0) {
        assert.ok(median(affectedX) > headMedianX + 0.005, `${avatar.id}: blink lies on the +X facial surface`);
        assert.ok(Math.abs(median(affectedY) - (maxY - 0.075 * height)) < 0.02 * height, `${avatar.id}: blink is near eye height`);
      }
    }
  }
});

test('setAvatarFacialWeights: dirige por nome, limita 0–1 e ignora canais indisponíveis', () => {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  mesh.morphTargetDictionary = { blink_left: 0, smile: 2 };
  mesh.morphTargetInfluences = [0, 0, 0];
  root.add(mesh);
  assert.equal(setAvatarFacialWeights(root, { blink_left: 0.65, smile: 3, jaw_open: 1 }), 1);
  assert.deepEqual(mesh.morphTargetInfluences, [0.65, 0, 1]);
  assert.equal(setAvatarFacialWeights(root, { blink_left: Number.NaN, unknown: 1 }), 0);
  assert.equal(setAvatarFacialWeights(null, { smile: 0.5 }), 0);
});

test('avatarById/avatarGlbUrl: id válido resolve; inválido → null (sem throw)', () => {
  assert.equal(avatarById('rigged-avatar-f-01')?.tier, 'rigged');
  assert.equal(avatarById('nao-existe'), null);
  assert.match(avatarGlbUrl('avatar-m-01'), /assets\/avatars\/avatar-m-01\.glb$/);
  assert.equal(avatarGlbUrl('nao-existe'), null);
});

test('normalizeAvatarScale: altura da bounding box → 1.8 m (mesma raiz)', () => {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 1));
  mesh.position.y = 0.25;
  g.add(mesh);
  const out = normalizeAvatarScale(g);
  assert.equal(out, g, 'retorna a mesma raiz (encadeável)');
  g.updateMatrixWorld(true);
  const size = new THREE.Vector3();
  new THREE.Box3().setFromObject(g).getSize(size);
  assert.ok(Math.abs(size.y - AVATAR_TARGET_HEIGHT) < 1e-4, `altura ≈ 1.8 (obtido ${size.y.toFixed(4)})`);
});

test('normalizeAvatarScale: raiz inválida e bbox degenerada não explodem', () => {
  assert.equal(normalizeAvatarScale(null), null);
  const empty = new THREE.Group();
  normalizeAvatarScale(empty); // sem mesh → sem scale change
  assert.equal(empty.scale.x, 1);
});

test('fitAvatarToGround: pés no solo (bbox min.y → 0)', () => {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, 1));
  mesh.position.y = 2.4; // flutuando 1.5 m acima do solo
  g.add(mesh);
  g.updateMatrixWorld(true);
  fitAvatarToGround(g);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  assert.ok(Math.abs(box.min.y) < 1e-4, `min.y ≈ 0 (obtido ${box.min.y.toFixed(4)})`);
});

test('loadAvatarGlb headless: resolve null SEM quebrar (sem window/fetch real)', async () => {
  resetAvatarCache();
  const out = await loadAvatarGlb('rigged-avatar-m-01');
  assert.equal(out, null, 'falha deliberada — fallback procedural é o contrato');
});

test('loadAvatarGlb: id inválido → null imediato', async () => {
  assert.equal(await loadAvatarGlb('nao-existe'), null);
});

test('contrato do hero3d preservado: FBX ausente resolve null (fallback procedural)', async () => {
  resetHeroAssetCache();
  assert.equal(await loadHeroOperative(), null);
});
