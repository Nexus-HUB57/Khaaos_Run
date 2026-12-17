// Khaaos Run — Missão CIGKV E1 (Onda 1, frente 4) — chunking de instanciados.
//
// Bug medido na auditoria 2026-12-16: o passe de cull mede distância até a
// ORIGEM do InstancedMesh; chunkInstancedFields só rodava em
// Barburhen/Priadus. No CIGKV low, spawn: 96 de 4.363 instâncias visíveis
// (2,2%) — árvores/arbustos/props somiam a >110 m do centro e pipocavam de
// uma vez ao cruzar o raio; no centro, 138,6k tris visíveis (campo inteiro
// submetido). Correção: células de 100 m + esfera da nuvem (cloudCull) +
// raio de chunk 135 m no CIGKV (dia claro/névoa fraca: pop a 110 m é
// visível), generalizado p/ Ckesalth/Arukheea; Barburhen/Priadus mantêm
// 150 m/sem nuvem (célula 100+nuvem piora o spawn deles — ver cull3d).
//
// Medição = réplica do frame real (main3d): #cullPass → grassLOD.update →
// contagem do estado final visível (sem frustum da câmera; frustum por
// célula só reduz o submit real). Seed canônica dos testes de orçamento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { CULL, chunkPolicyFor, cullRadiusFor, cullEffectiveDist, cullDecide } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';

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
const SEED = 'CIGKV-3D-01';

// Réplica do #cullPass do main3d + grassLOD.update (ordem real do frame).
function frameMeasure(scene, scenarioId, cam) {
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
      shellM: Math.round(CULL.shellM * linearScaleFor(scenarioId)),
      shellDetail: !!u.shellDetail, shellDetailM: CULL.shellDetailM,
      overrideM: u.cullRadiusM ?? null,
    });
    if (radius == null) { o.visible = true; return; }
    const dist = cullEffectiveDist({ camX: cam.x, camY: cam.y, camZ: cam.z, cx: c.x, cy: c.y, cz: c.z, r: bs.radius * scale });
    o.visible = cullDecide({ dist, radius, baseVisible: true, hidden: !o.visible });
  });
  scene.userData.grassLOD?.update(cam.x, cam.z);
  let draws = 0, visTris = 0, instVis = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.count === 0) return;
    let anc = o, vis = true;
    while (anc) { if (anc.visible === false) { vis = false; break; } anc = anc.parent; }
    if (!vis) return;
    draws++;
    visTris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
    if (o.isInstancedMesh) instVis += o.count;
  });
  return { draws, visTris: Math.round(visTris), instVis };
}

test('E1 política: CIGKV célula ≤100 m + nuvem + raio 135; desconhecido sem chunking', () => {
  const cigkv = chunkPolicyFor('CIGKV');
  assert.ok(cigkv.cellSize <= 100, `célula CIGKV ${cigkv.cellSize} ≤ 100`);
  assert.equal(cigkv.cloudCull, true);
  assert.equal(cigkv.cullRadiusM, CULL.chunkRadiusCigkvM);
  for (const w of ['Ckesalth', 'Arukheea']) {
    assert.equal(chunkPolicyFor(w).cellSize, 100, `${w} generalizado em 100 m`);
    assert.equal(chunkPolicyFor(w).cloudCull, true);
  }
  for (const w of ['Barburhen', 'Priadus']) {
    assert.equal(chunkPolicyFor(w).cellSize, 150, `${w} mantém 150 (draws do spawn)`);
    assert.equal(chunkPolicyFor(w).cloudCull, false);
  }
  assert.equal(chunkPolicyFor('Narnia'), null);
});

test('E1 cullRadiusFor: override do chunk vence, inválido cai na regra', () => {
  assert.equal(cullRadiusFor({ name: 'crate', worldY: 1, overrideM: 135 }), 135);
  assert.equal(cullRadiusFor({ name: 'grassLOD', worldY: 1, overrideM: 135 }), 135);
  assert.equal(cullRadiusFor({ name: 'crate', worldY: 1, overrideM: 0 }), CULL.propM);
  assert.equal(cullRadiusFor({ name: 'crate', worldY: 1, overrideM: NaN }), CULL.propM);
  assert.equal(cullRadiusFor({ name: 'crate', worldY: 99, overrideM: 135 }), null, 'céu nunca');
});

test('E1 CIGKV low: gate da auditoria no spawn e no centro', () => {
  const spawn = getWorldLayout(SEED, 'CIGKV').playerSpawn;
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  assert.ok(scene.userData.instancedChunks > 400, `chunks criados (${scene.userData.instancedChunks})`);

  // estrutura dos chunks: célula ≤100, nuvem, frustum ligado, esfera presente
  let chunks = 0, chunkInst = 0;
  scene.traverse((o) => {
    if (!o.userData?.instancedChunk) return;
    chunks++; chunkInst += o.count;
    assert.ok(o.userData.cellSize <= 100, `célula ${o.userData.cellSize} ≤ 100`);
    assert.equal(o.userData.cloudCull, true);
    assert.equal(o.userData.cullRadiusM, CULL.chunkRadiusCigkvM);
    assert.equal(o.frustumCulled, true, 'frustum por célula ligado');
    assert.ok(o.boundingSphere?.radius > 0, 'esfera da nuvem presente');
  });
  assert.ok(chunkInst > 3000, `instâncias fatiadas (${chunkInst})`);

  // campos dinâmicos NÃO fatiados: update() por frame escreve no original
  const band = scene.userData.dressingBandShadows;
  if (band?.mesh) {
    assert.ok(band.mesh.parent, 'sombra em banda segue na cena');
    assert.ok(!band.mesh.userData.instancedChunk, 'sombra em banda não virou chunk');
  }
  assert.ok(scene.userData.grassLOD.impostors.parent, 'impostores de grama intactos');

  // Medido 2026-12-16 (antes → depois): spawn inst 253→404 (método frame
  // real; 96 pelo método sem grassLOD da auditoria), draws 296→353,
  // tris 35,9k→42,5k; centro inst 3.568→849, draws 321→439,
  // tris 138,7k→50,9k. Gates: inst spawn ≥400, draws low ≤450,
  // tris visíveis ≤70k spawn / ≤160k centro (orçamento frente E).
  const atSpawn = frameMeasure(scene, 'CIGKV', { x: spawn.x, y: 2, z: spawn.z });
  assert.ok(atSpawn.instVis >= 400, `instâncias visíveis no spawn ${atSpawn.instVis} ≥ 400`);
  assert.ok(atSpawn.draws <= 450, `draws visíveis no spawn ${atSpawn.draws} ≤ 450`);
  assert.ok(atSpawn.visTris <= 70000, `tris visíveis no spawn ${atSpawn.visTris} ≤ 70k`);

  const atCenter = frameMeasure(scene, 'CIGKV', { x: 0, y: 2, z: 0 });
  assert.ok(atCenter.draws <= 450, `draws visíveis no centro ${atCenter.draws} ≤ 450`);
  assert.ok(atCenter.visTris <= 70000, `tris visíveis no centro ${atCenter.visTris} ≤ 70k (era 138,6k)`);
});

test('E1 generalização: Arukheea (5×, Fase 12.4) também fatia em células de 100 m', () => {
  const { scene } = buildScene(SEED, 'Arukheea', null, 'low');
  assert.ok(scene.userData.instancedChunks > 50, `chunks Arukheea (${scene.userData.instancedChunks})`);
  assert.equal(scene.userData.chunkPolicy.cellSize, 100);
  const spawn = getWorldLayout(SEED, 'Arukheea').playerSpawn;
  const atSpawn = frameMeasure(scene, 'Arukheea', { x: spawn.x, y: 2, z: spawn.z });
  // 1×: 201 → 440 instâncias visíveis no spawn (2026-12-16). Fase 12.4
  // (5×): o spawn abre p/ a costa e a natureza espalha pela área — medido
  // 215 instâncias / 502 draws / 33.066 tris visíveis no spawn (antes
  // 440/564/59.318): frame MAIS leve, identidade no primeiro quadro
  // provada em fase12-4-arukheea-5x. Pin re-registrado com teto de frame.
  assert.ok(atSpawn.instVis >= 200, `instâncias visíveis no spawn Arukheea ${atSpawn.instVis} ≥ 200`);
  assert.ok(atSpawn.draws <= 560, `draws visíveis no spawn Arukheea ${atSpawn.draws} ≤ 560`);
  assert.ok(atSpawn.visTris <= 45000, `tris visíveis no spawn Arukheea ${atSpawn.visTris} ≤ 45k`);
});
