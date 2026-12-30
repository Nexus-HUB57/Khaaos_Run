// Aceite visual portátil das trincheiras: geometria e visibilidade/culling do runtime.
// Não é render Unreal nem teste de oclusão por z-buffer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { CULL, cullRadiusFor, cullEffectiveDist, cullDecide } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';

const SEED = 'CIGKV-3D-01';
const GROUP_PREFIX = 'cigkv-trench-';
const LINE_IDS = ['acesso-sul', 'proving-flank', 'proving-perimeter', 'patio-perimeter', 'parque-perimeter', 'urbano-perimeter'];
const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; }, createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

// Replicação local do passe de frame do runtime usada pelo teste funcional:
// preserva baseVisible por pose e chama as mesmas funções de decisão cull3d.
function measureTrenches(scene, cam) {
  scene.traverse((o) => {
    if (!o.isMesh || !o.userData?.trench || o.userData.noCull) return;
    const u = o.userData;
    if (u._v0 === undefined) u._v0 = o.visible;
    o.visible = u._v0;
  });
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const u = o.userData;
    if (u.noCull) return;
    if (u._v0 === undefined) u._v0 = o.visible;
    if (!u._v0) return;
    if (!o.geometry?.boundingSphere) o.geometry?.computeBoundingSphere?.();
    const bs = (u.cloudCull && o.boundingSphere) ? o.boundingSphere : o.geometry?.boundingSphere;
    if (!bs) return;
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    const e = o.matrixWorld.elements;
    const scale = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    let cullName = o.parent?.name || o.name || '';
    if (u.shellDetail && !String(cullName).startsWith('shell:')) {
      let p = o.parent;
      while (p) { if (String(p.name || '').startsWith('shell:')) { cullName = p.name; break; } p = p.parent; }
    }
    const radius = cullRadiusFor({
      name: cullName, worldY: c.y,
      shellM: Math.round(CULL.shellM * linearScaleFor('CIGKV')),
      shellDetail: !!u.shellDetail, shellDetailM: CULL.shellDetailM,
      overrideM: u.cullRadiusM ?? null,
    });
    if (radius == null) { o.visible = true; return; }
    const dist = cullEffectiveDist({ camX: cam.x, camY: cam.y, camZ: cam.z, cx: c.x, cy: c.y, cz: c.z, r: bs.radius * scale });
    o.visible = cullDecide({ dist, radius, baseVisible: true, hidden: !o.visible });
  });
  let trenchDraws = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.userData?.trench || !o.geometry || o.count === 0) return;
    let ancestor = o, visible = true;
    while (ancestor) { if (ancestor.visible === false) { visible = false; break; } ancestor = ancestor.parent; }
    if (visible) trenchDraws++;
  });
  return trenchDraws;
}

function inspectScene(quality) {
  const { scene } = buildScene(SEED, 'CIGKV', null, quality);
  scene.updateMatrixWorld(true);
  const groups = [];
  scene.traverse((o) => { if (o.isGroup && o.name.startsWith(GROUP_PREFIX)) groups.push(o); });
  assert.equal(groups.length, 6, `${quality}: seis grupos de trincheira`);
  assert.deepEqual(groups.map((g) => g.name.slice(GROUP_PREFIX.length)).sort(), [...LINE_IDS].sort(), `${quality}: IDs canônicos`);
  let trisTotal = 0;
  for (const group of groups) {
    const meshes = group.children.filter((o) => o.isMesh && o.userData?.trench);
    assert.equal(meshes.length, 3, `${quality}/${group.name}: três meshes por linha`);
    const bounds = new Box3().setFromObject(group);
    assert.ok(!bounds.isEmpty(), `${quality}/${group.name}: bounding box não vazia`);
    for (const value of [...bounds.min.toArray(), ...bounds.max.toArray()]) {
      assert.ok(Number.isFinite(value), `${quality}/${group.name}: coordenada world-space finita`);
    }
    assert.ok(bounds.max.x > bounds.min.x && bounds.max.y > bounds.min.y && bounds.max.z > bounds.min.z,
      `${quality}/${group.name}: bounding box world-space não degenerada`);
    for (const mesh of meshes) {
      assert.ok(!mesh.userData.noCull, `${quality}/${mesh.name}: mesh cullável`);
      const count = mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count;
      trisTotal += count / 3;
    }
  }
  assert.ok(trisTotal > 1500, `${quality}: família ${Math.round(trisTotal)} tris > 1500`);
  assert.ok(trisTotal <= 2200, `${quality}: família ${Math.round(trisTotal)} tris ≤ 2200`);

  const spawn = getWorldLayout(SEED, 'CIGKV').playerSpawn;
  const poses = [
    ['spawn', { x: spawn.x, y: 2, z: spawn.z }],
    ['acesso-sul', { x: 30, y: 2, z: 260 }],
    ['proving', { x: 212, y: 2, z: -212 }],
    ['centro', { x: 0, y: 2, z: 0 }],
  ];
  const visibility = Object.fromEntries(poses.map(([name, cam]) => [name, measureTrenches(scene, cam)]));
  assert.ok(visibility.spawn > 0, `${quality}: família observável na chegada`);
  assert.equal(visibility.centro, 0, `${quality}: centro sem draws pagos da família`);
  return visibility;
}

test('trincheiras visuais CIGKV seed fixa: geometria e culling Low/High', () => {
  for (const quality of ['low', 'high']) {
    const visibility = inspectScene(quality);
    assert.ok(visibility['acesso-sul'] > 0, `${quality}: acesso sul observável na pose local`);
    assert.ok(Number.isInteger(visibility.proving) && visibility.proving <= 18,
      `${quality}: pose Proving Grounds medida dentro da família de 18 draws`);
  }
});
