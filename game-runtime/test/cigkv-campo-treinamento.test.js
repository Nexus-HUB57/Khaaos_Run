// Khaaos Run — Frente C (2026-12-17): CAMPO DE TREINAMENTO completo do
// Proving Grounds (cânone RTF: Proving Grounds = ⅜ do perímetro).
//
// Antes: o distrito 1 era hangar + barreiras + kit scatter — sem
// estações, sem alvos a distância marcada, sem percurso; o canto NE do
// setor era campo vazio até a placa do perímetro. Agora: entrada
// nomeada, briefing/instrução, linha de tiro com 4 raias e alvos a
// 25/50/75/100 m + backstop, percurso de movimento/obstáculos com
// coberturas e plataforma elevada, cerca perimetral com filete holo
// ciano — família fundida de 4 draws cullável, colliders/floors da
// mesma SSOT (trainingGroundPlan.js), corredor reservado contra
// scatter/natureza/props em qualquer seed.
//
// Interativo de verdade: collider sólido (avatar/bots/balas — a bala
// para na prancha e na cobertura) e floors pisáveis (deck, trave,
// plataforma, escada, rampa). Visual: sinalização/faixas holo. Alvo que
// cai/pontua e cronômetro do percurso = sistema futuro (mapeado).
//
// Orçamento low medido (seed CIGKV-3D-01, método frame real do teste de
// chunking): draws spawn 371→371, centro 447→445 (família cullada;
// reserva do corredor devolve 2), Proving 424→427, campo NE 337→335;
// tris totais ~177,2k→~176,0k e seed 555 ~181,2k→~180,0k ≤182k;
// família nova 4 draws / ~2,2k tris, zero PointLight novo.
// Financiamento: família cullável + planos cruzados nas peças finas +
// microgeometria invisível do dressing natural (anéis do toco, segmento
// do tronco). Líquido negativo — cabe na margem de 3 draws do centro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { districtDressing } from '../src/game3d/districtsPlan.js';
import { deriveSolidColliders } from '../src/game3d/colliders3d.js';
import {
  CIGKV_TRAINING_GROUND_PLAN, inTrainingGround, trainingTargets,
} from '../src/game3d/trainingGroundPlan.js';
import { naturePlacements } from '../src/game3d/naturePlan.js';
import { propPlacements, naturalDressingPlacements } from '../src/game3d/detail3d.js';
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
const plan = CIGKV_TRAINING_GROUND_PLAN;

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

test('Frente C plano puro: estações, distâncias marcadas, perímetro povoado', () => {
  assert.deepEqual(plan.lanes.map((l) => l.dist), [25, 50, 75, 100], 'raias 25/50/75/100 m');
  const targets = trainingTargets(plan);
  assert.equal(targets.length, 8, '2 pranchas por raia');
  for (const t of targets) {
    assert.equal(t.x - plan.firingLineX, t.dist, `alvo da raia ${t.lane} a ${t.dist} m exatos`);
    assert.ok(inTrainingGround(t.x, t.z), 'alvo dentro do campo');
  }
  // backstop atrás do alvo de 100 m, rumo ao canto NE (bound 441)
  const backstop = plan.berms.find((b) => b.id === 'backstop');
  assert.ok(backstop.x - backstop.w / 2 > plan.firingLineX + 100, 'backstop além dos 100 m');
  assert.ok(plan.rect.maxX > 390 && plan.rect.maxX < 441, 'campo povoa o perímetro NE');
  assert.ok(plan.rect.minZ < -295, 'borda norte do setor povoada');
  // estações nomeadas na sinalização holo
  const titles = plan.signs.map((s) => s.title);
  for (const t of ['CAMPO DE TREINAMENTO', 'LINHA DE TIRO', 'BRIEFING', 'PERCURSO DE MOVIMENTO']) {
    assert.ok(titles.includes(t), `placa ${t}`);
  }
  // cerca com vãos de rota (entrada oeste + sul + norte): nunca armadilha
  assert.ok(plan.fence.length >= 7, 'cerca perimetral segmentada com vãos');
  // escala humana: prancha ~1,7 m, muro de transposição ~1,1 m, deck 2,6 m
  assert.ok(plan.targetPlate.h >= 1.6 && plan.targetPlate.h <= 1.8, 'prancha em escala humana');
  assert.ok(plan.course.vaultWalls.every((w) => w.h >= 1 && w.h <= 1.35), 'transposição transponível');
  assert.ok(plan.course.platform.deckY >= 2.4 && plan.course.platform.deckY <= 2.9, 'plataforma elevada');
});

test('Frente C reserva: nenhum scatter/natureza/prop nasce dentro do campo', () => {
  for (const seed of [SEED, '555', 'outra-seed-42']) {
    const layout = getWorldLayout(seed, 'CIGKV');
    const scenario = resolveScenario('CIGKV');
    for (const density of [0.7, 1]) {
      const d = districtDressing(layout, scenario, { density });
      for (const it of d.items) {
        assert.ok(!inTrainingGround(it.x, it.z, 1),
          `${it.type} fora do campo (seed ${seed}, density ${density})`);
      }
      // contagens do kit do Proving intactas (rearranjo, não remoção)
      assert.equal(d.counts.tirerow, 6, 'tirerow do kit intacto');
      assert.equal(d.counts.bleacher, 7, 'bleacher do kit intacto');
    }
    const nature = naturePlacements(layout, scenario);
    for (const list of [nature.treeSpots, nature.bushSpots, nature.rockSpots]) {
      for (const p of list) assert.ok(!inTrainingGround(p.x, p.z, 1), `natureza fora do campo (${seed})`);
    }
    for (const p of propPlacements(layout, { density: 1 })) {
      assert.ok(!inTrainingGround(p.x, p.z, 1), `prop ${p.type} fora do campo (${seed})`);
    }
    for (const p of naturalDressingPlacements(layout, { density: 1 })) {
      assert.ok(!inTrainingGround(p.x, p.z, 1), `dressing natural ${p.type} fora do campo (${seed})`);
    }
    // estruturas/loot/spawns/terminais também fora (rotas intactas)
    for (const s of layout.structures) assert.ok(!inTrainingGround(s.x, s.z), `estrutura ${s.kind} fora (${seed})`);
    for (const l of layout.lootSpots) assert.ok(!inTrainingGround(l.x, l.z), `loot fora (${seed})`);
    for (const b of layout.botSpawns) assert.ok(!inTrainingGround(b.x, b.z), `bot spawn fora (${seed})`);
    for (const t of layout.terminals) assert.ok(!inTrainingGround(t.x, t.z), `terminal fora (${seed})`);
  }
});

test('Frente C cena low: família 4 draws cullável, orçamento ≤450/≤182k, sem luz nova', () => {
  const spawn = getWorldLayout(SEED, 'CIGKV').playerSpawn;
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  let famDraws = 0, famTris = 0, pointLights = 0, family = null;
  scene.traverse((o) => {
    if (o.isPointLight) pointLights++;
    if (o.name === 'cigkv-training-ground') family = o;
    if (o.userData?.trainingGround && o.isMesh) {
      famDraws++;
      famTris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      assert.ok(!o.userData.noCull, 'família do campo é cullável (não paga no centro)');
    }
  });
  assert.ok(family, 'família cigkv-training-ground presente');
  assert.ok(famDraws <= 4, `família ${famDraws} draws ≤ 4`);
  assert.ok(famTris <= 2600, `família ${Math.round(famTris)} tris ≤ 2,6k`);
  assert.equal(pointLights, 0, 'zero PointLight (nenhum novo)');

  const atSpawn = frameMeasure(scene, { x: spawn.x, y: 2, z: spawn.z });
  assert.ok(atSpawn.draws <= 450, `draws spawn ${atSpawn.draws} ≤ 450`);
  const atCenter = frameMeasure(scene, { x: 0, y: 2, z: 0 });
  assert.ok(atCenter.draws <= 450, `draws centro ${atCenter.draws} ≤ 450 (família cullada)`);
  assert.ok(atCenter.totalTris <= 182000, `tris totais ${atCenter.totalTris} ≤ 182k`);
  const atField = frameMeasure(scene, { x: 262, y: 2, z: -252 });
  assert.ok(atField.draws <= 450, `draws entrada do campo ${atField.draws} ≤ 450`);
  assert.ok(atField.visTris <= 70000, `tris visíveis campo ${atField.visTris} ≤ 70k`);
  const atProving = frameMeasure(scene, { x: 212, y: 2, z: -212 });
  assert.ok(atProving.draws <= 450, `draws Proving ${atProving.draws} ≤ 450`);
});

test('Frente C colliders: alvo/cobertura sólidos, deck/trave/plataforma pisáveis', () => {
  const layout = getWorldLayout(SEED, 'CIGKV');
  const { colliders, floors } = deriveSolidColliders(layout, resolveScenario('CIGKV'));
  const kinds = (list, kind) => list.filter((b) => b.kind === kind);
  assert.equal(kinds(colliders, 'hero:trainingTarget').length, 8, '8 pranchas sólidas (bala para)');
  assert.ok(kinds(colliders, 'hero:trainingBerm').length >= 3, 'bermas sólidas');
  assert.ok(kinds(colliders, 'hero:trainingCoverWall').length >= 9, 'coberturas/muros sólidos');
  assert.ok(kinds(colliders, 'hero:trainingFence').length >= 7, 'cerca sólida com vãos');
  assert.ok(kinds(colliders, 'hero:trainingParapet').length >= 5, 'parapeito sólido');
  const platform = kinds(floors, 'hero:trainingPlatform');
  assert.ok(platform.length >= 1 && platform[0].yMax > 2.4, 'plataforma pisável a 2,6 m');
  assert.ok(kinds(floors, 'hero:trainingStair').length >= 7, 'escada pisável');
  assert.ok(kinds(floors, 'hero:trainingRamp').length >= 6, 'rampa pisável');
  assert.ok(kinds(floors, 'hero:trainingBeam').length >= 1, 'trave pisável');
  assert.ok(kinds(floors, 'hero:trainingDeckTop').length >= 1, 'deck do briefing pisável');
  // entrada livre: nenhum collider do campo cobre o vão oeste (252,-252)
  const gateBlocked = colliders.some((c) => c.kind.startsWith('hero:training')
    && 252 > c.minX && 252 < c.maxX && -252 > c.minZ && -252 < c.maxZ && c.yMin < 2);
  assert.ok(!gateBlocked, 'vão de entrada livre p/ rota do jogador/bots');
});
