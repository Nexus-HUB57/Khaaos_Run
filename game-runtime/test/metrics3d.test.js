import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { applyHumanoidCosmeticTier } from '../src/game3d/humanoidCosmetics3d.js';

test('métricas 3D: contabiliza meshes, instâncias, triângulos, materiais e memória', () => {
  const root = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  root.add(new THREE.Mesh(geo, mat));
  const inst = new THREE.InstancedMesh(geo, mat, 4);
  inst.count = 3;
  root.add(inst);
  const m = collect3dMetrics(root);
  assert.equal(m.drawCalls, 2);
  assert.equal(m.instancedMeshes, 1);
  assert.equal(m.instances, 3);
  assert.equal(m.triangles, 12 + 12 * 3);
  assert.equal(m.geometryCount, 1, 'geometria compartilhada conta uma vez na memória');
  assert.equal(m.materialCount, 1);
  assert.ok(m.estimatedGeometryBytes > 0);
});

test('cosméticos GLB: low poda apenas microdetalhes e high restaura tudo', () => {
  const root = new THREE.Group();
  for (const name of ['faction_trim', 'pack_webbing_l', 'pack_front_pouch', 'pack_body', 'hg_visor']) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .1), new THREE.MeshBasicMaterial());
    mesh.name = name;
    mesh.userData.avatarCosmetic = true;
    root.add(mesh);
  }
  const body = { root };
  applyHumanoidCosmeticTier(body, 'low');
  assert.equal(root.getObjectByName('faction_trim').visible, false);
  assert.equal(root.getObjectByName('pack_webbing_l').visible, false);
  assert.equal(root.getObjectByName('pack_front_pouch').visible, false);
  assert.equal(root.getObjectByName('pack_body').visible, true);
  assert.equal(root.getObjectByName('hg_visor').visible, true);
  applyHumanoidCosmeticTier(body, 'high');
  assert.equal(root.getObjectByName('faction_trim').visible, true);
  assert.equal(root.userData.cosmeticTier, 'high');
});
