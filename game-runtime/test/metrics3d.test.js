import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { applyHumanoidCosmeticTier, dressHumanoid, resolveIdentityLook } from '../src/game3d/humanoidCosmetics3d.js';
import { syncHumanoidGear } from '../src/game3d/humanoid3d.js';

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

test('métricas 3D: breakdown opcional separa categorias e grupos de material', () => {
  const root = new THREE.Group();
  const terrain = new THREE.Group();
  terrain.userData.perfCategory = 'terrain';
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.clearGroups();
  geo.addGroup(0, Infinity, 0);
  geo.addGroup(0, Infinity, 1);
  terrain.add(new THREE.Mesh(geo, [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]));
  root.add(terrain);
  const metrics = collect3dMetrics(root, { breakdown: true });
  assert.equal(metrics.drawCallsByCategory.terrain, 1);
  assert.equal(metrics.trianglesByCategory.terrain, 12);
  assert.equal(metrics.materialGroupsByCategory.terrain, 2);
  assert.equal(metrics.instancesByCategory.terrain, 0);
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

test('Fase 11 · poda cosmética Low sobrevive ao syncHumanoidGear do fluxo real (dress → sync)', () => {
  // Regressão #537: dressHumanoid(tier low) podava os microdetalhes e o
  // syncHumanoidGear chamado logo depois (main3d) religava tudo na
  // reconciliação de gear, anulando a poda. Sem gear F28 é o caso pior:
  // nenhum cosmético é substituído, então só a poda pode esconder.
  const root = new THREE.Group();
  const bones = {};
  for (const name of ['head', 'spine1', 'spine2', 'leftshoulder', 'rightshoulder']) {
    bones[name] = new THREE.Object3D();
    bones[name].name = name;
    root.add(bones[name]);
  }
  const body = { root, bones };
  dressHumanoid(body, resolveIdentityLook('OP_MALE_VANGUARD'), { tier: 'low' });
  const parts = { head: new THREE.Group(), torso: new THREE.Group() };
  syncHumanoidGear(body, parts);
  const byName = (n) => root.getObjectByName(n);
  assert.equal(byName('faction_trim').visible, false, 'faixa podada no Low após sync');
  assert.equal(byName('pack_front_pouch').visible, false, 'bolso podado no Low após sync');
  assert.equal(byName('pack_webbing_l').visible, false, 'webbing podado no Low após sync');
  assert.equal(byName('pack_body').visible, true, 'mochila (identidade) permanece');
  // Troca adaptativa p/ High restaura e o sync seguinte não volta a podar.
  applyHumanoidCosmeticTier(body, 'high');
  syncHumanoidGear(body, parts);
  assert.equal(byName('faction_trim').visible, true, 'High restaura a faixa');
  assert.equal(byName('pack_front_pouch').visible, true, 'High restaura o bolso');
});
