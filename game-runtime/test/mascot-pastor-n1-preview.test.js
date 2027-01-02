// Khaaos Run — PASTOR ALEMÃO N1 atrás de flag (?mascotPastor=1, Barburhen).
// Este guarda trava:
//   1. os 3 GLBs refinados pousados byte a byte (bytes/SHA-256 do receipt),
//      node base_shepherd, tris 4.955/2.600/1.300, pivô no chão (Ymin=0);
//   2. flag explícita: só "1" liga; sem flag nenhum caminho de carga;
//   3. presença estática via loader injetado (cadeia LOD, pose determinística
//      perto do spawn), falha honesta sem placeholder, dispose idempotente
//      que cancela aplicação tardia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { PASTOR_N1_MODELS } from '../src/game3d/assets3d.js';
import {
  mascotPastorFlagEnabled, pastorPreviewPose, createPastorPreview,
  PASTOR_PREVIEW_BUDGET, PASTOR_PREVIEW_LOD_DISTANCES,
} from '../src/game3d/mascotPastorPreview3d.js';

const EXPECTED = [
  { bytes: 1637128, tris: 4955, sha256: '62c037323c57bcdb16e284929640a994f152d27a1c0d49cbf5bdcda7093bb18f' },
  { bytes: 431640, tris: 2600, sha256: '22c1e9d1a9aaa400fe309919d27dc298881904131f00fa4cbca8ae99130e412c' },
  { bytes: 209308, tris: 1300, sha256: '2086ff3293c3261fdbc9472fbb501b79ffeae62f07f41d07c139d874967ef7fc' },
];

function parseGlb(buf) {
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', 'GLB binário');
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.subarray(16, 20).toString('ascii'), 'JSON', 'chunk JSON');
  return JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
}

test('Pastor N1 · GLBs refinados byte a byte, base_shepherd, tris e pivô no chão', () => {
  assert.deepEqual([...PASTOR_N1_MODELS], [
    'mascot-pastor-n1-lod0', 'mascot-pastor-n1-lod1', 'mascot-pastor-n1-lod2',
  ]);
  PASTOR_N1_MODELS.forEach((name, i) => {
    const buf = readFileSync(new URL(`../public/assets/models/${name}.glb`, import.meta.url));
    assert.equal(buf.length, EXPECTED[i].bytes, `${name} bytes do receipt`);
    assert.equal(createHash('sha256').update(buf).digest('hex'), EXPECTED[i].sha256, `${name} SHA-256`);
    const doc = parseGlb(buf);
    assert.ok(doc.nodes.some((n) => n.name === 'base_shepherd'), `${name} node base_shepherd`);
    assert.equal(doc.animations?.length ?? 0, 0, `${name} sem clipe fingido`);
    assert.equal(doc.skins?.length ?? 0, 0, `${name} sem rig fingido`);
    let tris = 0;
    let ymin = Infinity;
    for (const mesh of doc.meshes) {
      for (const prim of mesh.primitives) {
        tris += doc.accessors[prim.indices].count / 3;
        ymin = Math.min(ymin, doc.accessors[prim.attributes.POSITION].min[1]);
      }
    }
    assert.equal(tris, EXPECTED[i].tris, `${name} triângulos`);
    assert.ok(Math.abs(ymin) < 1e-6, `${name} pivô no chão (Ymin=0), veio ${ymin}`);
  });
  assert.deepEqual([...PASTOR_PREVIEW_BUDGET.trisByLod], EXPECTED.map((e) => e.tris));
  assert.equal(PASTOR_PREVIEW_BUDGET.draws, 1, '1 mesh visível por vez');
});

test('Pastor N1 · flag explícita: só ?mascotPastor=1 liga', () => {
  assert.equal(mascotPastorFlagEnabled('?mascotPastor=1'), true);
  assert.equal(mascotPastorFlagEnabled('?scenario=Barburhen&mascotPastor=1'), true);
  for (const off of ['', '?mascotPastor=0', '?mascotPastor=true', '?mascotPastor=', '?mascots=1']) {
    assert.equal(mascotPastorFlagEnabled(off), false, `desligado: ${off || '(vazio)'}`);
  }
});

test('Pastor N1 · pose determinística à frente do spawn de Barburhen', () => {
  const spawn = { x: 179, z: 280 };
  const pose = pastorPreviewPose(spawn);
  const dist = Math.hypot(pose.x - spawn.x, pose.z - spawn.z);
  assert.ok(dist > 4 && dist < 5.2, `perto do spawn p/ primeiro olhar (${dist.toFixed(2)} m)`);
  // rumo ao centro: distância ao centro menor que a do spawn
  assert.ok(Math.hypot(pose.x, pose.z) < Math.hypot(spawn.x, spawn.z));
  assert.deepEqual(pastorPreviewPose(spawn), pose, 'determinística');
});

function fakeScene() {
  const scene = new THREE.Scene();
  return scene;
}
const fakeModel = () => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()));
  return g;
};

test('Pastor N1 · monta cadeia LOD estática e dispose remove tudo', async () => {
  const scene = fakeScene();
  const asked = [];
  const handle = createPastorPreview({
    scene,
    spawn: { x: 179, z: 280 },
    groundY: 0,
    document: null,
    loadModel: async (name) => { asked.push(name); return fakeModel(); },
  });
  await handle.ready;
  assert.equal(handle.status, 'ready');
  assert.deepEqual(asked, [...PASTOR_N1_MODELS], 'carrega LOD0/1/2 pelo loader');
  assert.equal(scene.children.length, 1);
  const lod = scene.children[0];
  assert.equal(lod.name, 'mascot-pastor-n1-preview');
  assert.equal(lod.levels.length, 3);
  assert.deepEqual(lod.levels.map((l) => l.distance), [...PASTOR_PREVIEW_LOD_DISTANCES]);
  assert.equal(lod.userData.mascotPastorPreview.static, true);
  assert.equal(lod.userData.mascotPastorPreview.rig, false);
  assert.equal(lod.userData.mascotPastorPreview.gameplay, false);
  handle.dispose();
  handle.dispose(); // idempotente
  assert.equal(scene.children.length, 0, 'dispose remove da cena');
  assert.equal(handle.status, 'disposed');
});

test('Pastor N1 · falha de carga é honesta: nada em cena, sem placeholder', async () => {
  const scene = fakeScene();
  const handle = createPastorPreview({
    scene, spawn: { x: 179, z: 280 }, groundY: 0, document: null,
    loadModel: async () => null,
  });
  await handle.ready;
  assert.equal(handle.status, 'failed');
  assert.equal(scene.children.length, 0, 'nenhum substituto procedural');
});

test('Pastor N1 · dispose durante a carga cancela aplicação tardia', async () => {
  const scene = fakeScene();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const handle = createPastorPreview({
    scene, spawn: { x: 179, z: 280 }, groundY: 0, document: null,
    loadModel: async () => { await gate; return fakeModel(); },
  });
  handle.dispose();
  release();
  await handle.ready;
  assert.equal(scene.children.length, 0, 'carga tardia não ressuscita a preview');
  assert.equal(handle.status, 'disposed');
});
