// Forge3D 2º ciclo — tanque e Hummer velhos/apodrecidos do CIGKV
// (repo KR_In-Gamers-3D, previews aprovados por Lucas 2026-12-18).
// Contrato: orçamento G100 por asset, hero determinístico no PRIMEIRO
// QUADRO do slot real de desembarque (retrato TPS, sem girar a câmera,
// sem ocluir a Torre), colisor sólido SSOT invariante por preset e
// teto Low 182k tris contando o GLB que substitui o fallback.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { propPlacements, SOLID_PROP_TYPES } from '../src/game3d/detail3d.js';
import {
  faceCenterYaw, planTrainRoute, platformSlotPose, seedHashOf, tallFootprints,
} from '../src/shared/zuTrain.js';

const here = dirname(fileURLToPath(import.meta.url));
const modelsDir = join(here, '..', 'public', 'assets', 'models');
const SEED = 'CIGKV-3D-01';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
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

function parseGlb(name) {
  const bytes = readFileSync(join(modelsDir, `${name}.glb`));
  assert.equal(bytes.readUInt32LE(0), 0x46546c67, `${name}: magic glTF`);
  assert.equal(bytes.readUInt32LE(8), bytes.length, `${name}: tamanho total confere`);
  const jsonLen = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + jsonLen).toString('utf8'));
  const binHeader = 20 + jsonLen;
  const bin = bytes.subarray(binHeader + 8, binHeader + 8 + bytes.readUInt32LE(binHeader));
  return { doc, bin };
}

const ASSETS = [
  { name: 'tank', tris: 1544, height: [2.5, 2.65], width: [3.3, 3.55] },
  { name: 'hummer', tris: 896, height: [1.8, 1.95], width: [2.3, 2.55] },
];

test('Forge3D tanque/Hummer: orçamento G100 (tris, material, textura, LOD, pivô)', () => {
  for (const asset of ASSETS) {
    const { doc, bin } = parseGlb(asset.name);
    assert.equal(doc.asset.generator, 'forge3d-glb-export', asset.name);
    assert.equal(doc.materials.length, 1, `${asset.name}: 1 material (1 draw/clone)`);
    assert.equal(doc.images.length, 1, asset.name);
    const imgView = doc.bufferViews[doc.images[0].bufferView];
    const png = bin.subarray(imgView.byteOffset, imgView.byteOffset + imgView.byteLength);
    assert.equal(png.readUInt32BE(16), 512, `${asset.name}: textura 512 largura`);
    assert.equal(png.readUInt32BE(20), 512, `${asset.name}: textura 512 altura`);
    const tris = doc.meshes.map((mesh) => doc.accessors[mesh.primitives[0].indices].count / 3);
    assert.equal(tris[0], asset.tris, `${asset.name}: LOD0 ${tris[0]} tris`);
    assert.ok(tris[0] <= 2000, `${asset.name}: LOD0 dentro do teto G100`);
    for (let i = 1; i < tris.length; i += 1) assert.ok(tris[i] <= tris[i - 1], `${asset.name}: LOD monotônica ${tris}`);
    assert.deepEqual(doc.scenes[0].nodes, [0], `${asset.name}: cena só LOD0`);
    const pos = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
    assert.ok(pos.min[1] >= -0.03 && pos.min[1] <= 0.001, `${asset.name}: pivô na base (y=${pos.min[1]})`);
    assert.ok(pos.max[1] >= asset.height[0] && pos.max[1] <= asset.height[1],
      `${asset.name}: altura real ${pos.max[1].toFixed(2)} m (sem escala vitrine)`);
    const width = pos.max[0] - pos.min[0];
    assert.ok(width >= asset.width[0] && width <= asset.width[1], `${asset.name}: largura real ${width.toFixed(2)} m`);
  }
  const loader = readFileSync(join(here, '..', 'src', 'game3d', 'assets3d.js'), 'utf8');
  // Inclusão, não texto exato (Validate 9 testes, 2026-12-25): o set cresce
  // com assets forjados novos (ossadas EVA da Forge #69) sem quebrar o
  // contrato — o que importa é tank/hummer estarem registrados.
  const glbSet = loader.match(/GLB_MODELS = new Set\(\[([^\]]*)\]\)/)?.[1] ?? '';
  assert.ok(glbSet.includes("'tank'") && glbSet.includes("'hummer'"),
    'tank/hummer registrados no loader');
  const world = readFileSync(join(here, '..', 'src', 'game3d', 'world3d.js'), 'utf8');
  assert.match(world, /'barrel', 'crate', 'cone', 'barrierprop', 'tank', 'hummer'/, 'tipos GLTF na cena');
});

test('Forge3D tanque/Hummer: hero no primeiro quadro do slot real, colisor SSOT', () => {
  const layout = getWorldLayout(SEED, 'CIGKV');
  for (const density of [0.45, 1]) {
    const props = propPlacements(layout, { density });
    for (const type of ['tank', 'hummer']) {
      assert.equal(props.filter((p) => p.type === type).length, 1, `${type}: 1 hero (density ${density})`);
      assert.ok(SOLID_PROP_TYPES.has(type), `${type}: sólido invariante por preset`);
    }
  }
  for (const type of ['tank', 'hummer']) {
    const boxes = layout.solidColliders.filter((c) => c.kind === `props:${type}`);
    assert.ok(boxes.length >= 4, `${type}: colisor SSOT derivado (${boxes.length} AABBs)`);
    assert.ok(boxes.every((c) => c.yMin === 0 && c.yMax > 1.8), `${type}: colisor do chão ao teto do veículo`);
  }
  // Nenhum outro mundo ganha os veículos do CIGKV.
  for (const world of ['Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const props = propPlacements(getWorldLayout(SEED, world));
    assert.equal(props.filter((p) => p.type === 'tank' || p.type === 'hummer').length, 0, `${world}: sem tanque/Hummer`);
  }

  // Rig exata do cigkv-primeiro-quadro: slot real + TPS, retrato 9:16.
  const route = planTrainRoute(SCENARIOS.CIGKV.playerSpawn, seedHashOf(SEED), tallFootprints(layout.baseColliders));
  const slot = platformSlotPose(route, 0, 0, 0);
  const yaw = faceCenterYaw(slot.x, slot.z);
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const eye = new THREE.Vector3(slot.x, 1.62, slot.z);
  const shoulder = eye.clone().addScaledVector(right, .75);
  const tps = shoulder.clone().addScaledVector(forward, -4.4);
  const cam = new THREE.PerspectiveCamera(62, 9 / 16, .1, 1200);
  cam.position.copy(tps);
  cam.lookAt(shoulder.clone().addScaledVector(forward, 30));
  cam.updateMatrixWorld(true);

  const props = propPlacements(layout);
  for (const type of ['tank', 'hummer']) {
    const p = props.find((item) => item.type === type);
    const point = new THREE.Vector3(p.x, 1.2, p.z);
    const ndc = point.clone().project(cam);
    assert.ok(Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1,
      `${type} (${p.x}, ${p.z}) em retrato TPS NDC (${ndc.x.toFixed(2)}, ${ndc.y.toFixed(2)})`);
    const dir = point.clone().sub(eye); dir.y = 0; dir.normalize();
    const off = Math.acos(Math.max(-1, Math.min(1, dir.dot(forward)))) * 180 / Math.PI;
    assert.ok(off <= 18, `${type} a ${off.toFixed(1)}° do eixo do olho (≤18°)`);
  }
});

test('Forge3D tanque/Hummer: cena Low + GLBs dentro do teto 182k, fallback presente', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  scene.updateMatrixWorld(true);
  let tris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    tris += (g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  // Fallback multi-parte registrado p/ troca (applyGltfProps remove a família).
  for (const type of ['tank', 'hummer']) {
    assert.ok(scene.userData.gltfPropTypes.includes(type), `${type}: tipo GLTF`);
    assert.ok((scene.userData.propInstances[type] ?? []).length >= 1, `${type}: fallback fundido registrado`);
    assert.equal(scene.userData.propPlacements.filter((p) => p.type === type).length, 1, `${type}: placement na cena`);
  }
  // Conta honesta: cena Low (com fallback) + LOD0 dos dois GLBs que o
  // substituem continua sob o teto embarcado — sem afrouxar o gate.
  const glbTris = ASSETS.reduce((sum, a) => sum + a.tris, 0);
  assert.ok(tris + glbTris <= 182000,
    `Low ${Math.round(tris)} + GLBs ${glbTris} = ${Math.round(tris + glbTris)} ≤ 182k`);
});
