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

test('métricas 3D: grupo LOD oculto suprime descendentes e includeHidden mantém auditoria completa', () => {
  const root = new THREE.Group();
  const visible = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  const lod = new THREE.Group();
  const hiddenDetail = new THREE.Group();
  const hiddenMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  hiddenDetail.add(hiddenMesh);
  lod.add(hiddenDetail);
  lod.visible = false;
  root.add(visible, lod);

  const submitted = collect3dMetrics(root);
  assert.equal(submitted.meshes, 2, 'a auditoria estrutural ainda vê o mesh descendente');
  assert.equal(submitted.visibleMeshes, 1, 'grupo LOD oculto remove o descendente da composição');
  assert.equal(submitted.drawCalls, 1);

  const complete = collect3dMetrics(root, { includeHidden: true });
  assert.equal(complete.visibleMeshes, 2, 'includeHidden permite auditar todos os estados LOD');
  assert.equal(complete.drawCalls, 2);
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
