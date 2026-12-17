// Khaaos Run — Cânone CIGKV frente F5 (2026-12-17): VILA DOS OFICIAIS
// COMO RUA (gap G6 da auditoria do cânone RTF).
//
// Antes: as 10 casas dos oficiais nasciam por scatter aleatório no
// distrito 3 (rotação livre, gap 14 m) — a referência nº 1 do RTF (rua de
// lama com poças espelhadas, casas pastéis/vermelha alinhadas, cercas
// remendadas, torre de vigia de sucata) não era um lugar atravessável.
// Agora: placement dirigido por plano puro (CIGKV_OFFICER_VILLAGE_PLAN) —
// duas fileiras frente a frente ao longo de mudlane contínua rumo ao
// canto SE (perímetro povoado, refino de Lucas), cercas contínuas + torre
// de sucata fundidas em 3 draws culláveis, colliders da torre/portão.
//
// Orçamento low medido (seed CIGKV-3D-01, método frame real do teste de
// chunking, spawn→centro sequencial): draws spawn 367→367, centro
// 443→444 (família cullada a 110 m; +1 é célula de chunk), vila (330,330) 372 ≤450; tris totais 177.806→177.664
// (líquido −142) e seed 555 181.770→181.628 ≤182k; família nova 4 draws /
// 890 tris, zero PointLight novo. Financiamento: rearranjo do scatter +
// planos cruzados nas cercas/torre, nas torres do anel e em
// vidro/porta/beiral das casas da vitrine + segmentos menores (a seed
// 555 tinha só 230 tris de
// margem; a soma com o Hub da F1 também cabe). O distrito 3 (224,212)
// cai de 458→418 draws visíveis com as casas fora do miolo industrial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import {
  districtDressing, CIGKV_OFFICER_VILLAGE_PLAN, cigkvVillagePoint, DRESSING_SCALE,
} from '../src/game3d/districtsPlan.js';
import { deriveSolidColliders } from '../src/game3d/colliders3d.js';
import { CULL, cullRadiusFor, cullEffectiveDist, cullDecide } from '../src/game3d/cull3d.js';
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
const plan = CIGKV_OFFICER_VILLAGE_PLAN;

// réplica do frame real (main3d), mesmo método do teste de chunking E1
function frameMeasure(scene, cam) {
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
  scene.userData.grassLOD?.update(cam.x, cam.z);
  let draws = 0, visTris = 0, totalTris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.count === 0) return;
    const tris = ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
    totalTris += tris;
    let anc = o, vis = true;
    while (anc) { if (anc.visible === false) { vis = false; break; } anc = anc.parent; }
    if (!vis) return;
    draws++; visTris += tris;
  });
  return { draws, visTris: Math.round(visTris), totalTris: Math.round(totalTris) };
}

test('F5 plano puro: rua alinhada, escala humana, perímetro povoado', () => {
  assert.equal(plan.houses.length, 10, '10 casas do kit, nenhuma a mais');
  assert.equal(plan.houses.filter((h) => h.side > 0).length, 5, '5 casas no lado NE');
  assert.equal(plan.houses.filter((h) => h.side < 0).length, 5, '5 casas no lado SW');
  for (const h of plan.houses) {
    assert.equal(Math.abs(h.side), plan.houseOffset, 'fileiras alinhadas no mesmo offset');
    assert.ok(h.s * DRESSING_SCALE.officerhouse.doorH >= 2.04,
      `porta ${(h.s * DRESSING_SCALE.officerhouse.doorH).toFixed(2)} m ≥ 2,04 (escala #558)`);
  }
  // pastel canônico com vermelha (a%3===2) nos dois lados + ruína fechando
  assert.ok(plan.houses.some((h) => h.a % 3 === 2 && h.side > 0), 'casa vermelha NE');
  assert.ok(plan.houses.some((h) => h.a % 3 === 2 && h.side < 0), 'casa vermelha SW');
  assert.ok(plan.houses.some((h) => h.a === 1), 'ruína queimada no fim da rua');
  // lama contínua: passo entre patches menor que o comprimento do patch
  assert.equal(plan.mudLane.length, 8, '8 patches de lama');
  for (let i = 1; i < plan.mudLane.length; i++) {
    const gap = plan.mudLane[i].t - plan.mudLane[i - 1].t;
    assert.ok(gap < plan.mudLane[i].r * plan.mudLane[i].sx * 2, `via sem buraco (gap ${gap} m)`);
  }
  // perímetro: última casa, torre e fim da lama rumo ao canto SE (bound 441)
  const lastHouse = cigkvVillagePoint(plan, 110, 9.5);
  const tower = cigkvVillagePoint(plan, plan.tower.t, plan.tower.side);
  const streetEnd = cigkvVillagePoint(plan, plan.streetLength, 0);
  assert.ok(lastHouse.x > 350 && lastHouse.z > 350, `última casa (${Math.round(lastHouse.x)},${Math.round(lastHouse.z)}) na borda do setor`);
  assert.ok(tower.x > 365 && tower.z > 365, `torre (${Math.round(tower.x)},${Math.round(tower.z)}) ancorando o fim da rua`);
  assert.ok(streetEnd.x > 385 && streetEnd.z > 385, `lama até (${Math.round(streetEnd.x)},${Math.round(streetEnd.z)}), ~49 m do bound`);
  assert.ok(streetEnd.x < 441 && streetEnd.z < 441, 'dentro da área jogável');
});

test('F5 placement dirigido: casas na rua, frente p/ via, corredor reservado', () => {
  const layout = getWorldLayout(SEED, 'CIGKV');
  const scenario = resolveScenario('CIGKV');
  for (const density of [0.7, 1]) {
    const d = districtDressing(layout, scenario, { density });
    assert.equal(d.counts.officerhouse, 10, `10 casas sólidas invariantes (density ${density})`);
    const houses = d.items.filter((i) => i.type === 'officerhouse');
    for (const h of houses) {
      // posição sobre uma das fileiras do plano (t/side derivados)
      const dx = h.x - plan.origin.x, dz = h.z - plan.origin.z;
      const t = dx * plan.dir.x + dz * plan.dir.z;
      const side = -dx * plan.dir.z + dz * plan.dir.x;
      assert.ok(Math.abs(Math.abs(side) - plan.houseOffset) < 0.6,
        `casa alinhada na fileira (side ${side.toFixed(1)})`);
      assert.ok(t > 0 && t < plan.streetLength, `casa ao longo da rua (t ${t.toFixed(0)})`);
      // frente (+z local) apontando para o eixo da rua
      const front = { x: Math.sin(h.rot), z: Math.cos(h.rot) };
      const toStreet = { x: Math.sign(side) * plan.dir.z, z: -Math.sign(side) * plan.dir.x };
      assert.ok(front.x * toStreet.x + front.z * toStreet.z > 0.99, 'frente da casa p/ a rua');
    }
    // corredor reservado: nenhum scatter de outro tipo sobre a via
    for (const it of d.items) {
      if (['officerhouse', 'officerfence'].includes(it.type)) continue;
      const dx = it.x - plan.origin.x, dz = it.z - plan.origin.z;
      const t = dx * plan.dir.x + dz * plan.dir.z;
      const side = -dx * plan.dir.z + dz * plan.dir.x;
      assert.ok(!(t > -8 && t < plan.streetLength + 8 && Math.abs(side) < plan.corridorHalf),
        `${it.type} fora do corredor da rua`);
    }
  }
  const low = districtDressing(layout, scenario, { density: 0.7 });
  const high = districtDressing(layout, scenario, { density: 1 });
  assert.equal(high.counts.mudlane, 8, 'lama: 8 patches no high');
  assert.equal(low.counts.mudlane, 6, 'lama: 6 patches espalhados no low (prefixo de 8)');
  assert.equal(high.counts.officerfence, 3, '3 cercas do kit no high');
  // determinismo
  const again = districtDressing(layout, scenario, { density: 0.7 });
  assert.deepEqual(again.items, low.items, 'placements determinísticos');
});

test('F5 cena low: família 4 draws cullável, orçamento ≤450/≤182k, sem luz nova', () => {
  const spawn = getWorldLayout(SEED, 'CIGKV').playerSpawn;
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  let famDraws = 0, famTris = 0, pointLights = 0, family = null;
  scene.traverse((o) => {
    if (o.isPointLight) pointLights++;
    if (o.name === 'cigkv-village-street') family = o;
    if (o.userData?.villageStreet && o.isMesh) {
      famDraws++;
      famTris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      assert.ok(!o.userData.noCull, 'família da vila é cullável (não paga no centro)');
    }
  });
  assert.ok(family, 'família cigkv-village-street presente');
  assert.ok(famDraws <= 4, `família ${famDraws} draws ≤ 4`);
  assert.ok(famTris <= 2600, `família ${Math.round(famTris)} tris ≤ 2,6k`);
  assert.equal(pointLights, 0, 'zero PointLight (nenhum novo)');

  const atSpawn = frameMeasure(scene, { x: spawn.x, y: 2, z: spawn.z });
  assert.ok(atSpawn.draws <= 450, `draws spawn ${atSpawn.draws} ≤ 450`);
  const atCenter = frameMeasure(scene, { x: 0, y: 2, z: 0 });
  assert.ok(atCenter.draws <= 450, `draws centro ${atCenter.draws} ≤ 450 (família cullada)`);
  assert.ok(atCenter.totalTris <= 182000, `tris totais ${atCenter.totalTris} ≤ 182k`);
  const atVillage = frameMeasure(scene, { x: 330, y: 2, z: 330 });
  assert.ok(atVillage.draws <= 450, `draws vila ${atVillage.draws} ≤ 450`);
  assert.ok(atVillage.visTris <= 70000, `tris visíveis vila ${atVillage.visTris} ≤ 70k`);
});

test('F5 colliders: torre/portão/caixa sólidos, plataforma e escada pisáveis', () => {
  const layout = getWorldLayout(SEED, 'CIGKV');
  const { colliders, floors } = deriveSolidColliders(layout, resolveScenario('CIGKV'));
  const kinds = (list, kind) => list.filter((b) => b.kind === kind);
  assert.ok(kinds(colliders, 'hero:villageTowerLeg').length >= 4, 'pernas da torre sólidas');
  assert.ok(kinds(colliders, 'hero:villageGatePost').length >= 2, 'postes do portão sólidos');
  assert.ok(kinds(colliders, 'hero:villageWaterTank').length >= 1, 'cavalete da caixa d\'água sólido');
  const platform = kinds(floors, 'hero:villageTowerPlatform');
  assert.ok(platform.length >= 1 && platform[0].yMax > 5, 'plataforma pisável a ~5,4 m');
  assert.ok(kinds(floors, 'hero:villageTowerStair').length >= 5, 'escada pisável até a plataforma');
  // casas da rua: collider do dressing sólido (10, um por casa)
  assert.ok(kinds(colliders, 'dressing:officerhouse').length >= 10, 'casas com collider');
});
