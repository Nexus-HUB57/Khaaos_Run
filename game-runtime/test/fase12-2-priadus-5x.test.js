// Khaaos Run — Fase 12.2 — Priadus 5× em área + identidade + realismo.
// Escala (raio ×√5) com a referência embutida (Docs/Fase12_Escala_5x.md
// §6.3): lago com pontes/ilhotas, templo Angkor (foto de baixo p. 26,
// nunca a mansão), névoa alucinógena CINZA, pântano modelado, flora
// carnívora, crocodilos/abutres/chacais em tamanho natural no slot real,
// esqueletos na folhagem. Gramática provada em Barburhen: densificação
// junto da escala, células anti-culling, primeiro quadro do slot real,
// nenhum multiplicador de vitrine, nenhum marco removido por FPS.
// O que NÃO muda: velocidade, tempos do Pulso/anel (5×120 s), trem,
// música 'The Dragon Sleeps'. (Fase 12.3: Ckesalth também 5×; Arukheea 1×.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_AREA_SCALE, linearScaleFor, arenaRingStartFor, arenaRingFloorFor, scheduleFor,
} from '../src/game3d/safeZone.js';
import { SCENARIOS, resolveScenario } from '../src/game3d/scenarios.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { buildScene, fogDensityFor } from '../src/game3d/world3d.js';
import { flatFor } from '../src/game3d/terrain3d.js';
import { tacticalWorldFor } from '../src/game3d/tacticalmap3d.js';
import { deriveSolidColliders } from '../src/game3d/colliders3d.js';
import { priadusSwampPlacements, SOLID_SWAMP_TYPES } from '../src/game3d/priadusSwampPlan.js';
import { faunaPlacements } from '../src/game3d/fauna3d.js';
import { hazardPlanFor } from '../src/game3d/hazards3d.js';
import { musicSlotForWorld } from '../src/game3d/worldMusic.js';
import { MatchRoom3D } from '../server/room3d.js';
import { cullRadiusFor, cullEffectiveDist } from '../src/game3d/cull3d.js';

const SQRT5 = Math.sqrt(5);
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

test('Fase 12.2 SSOT: Priadus 5× área; anel 380, colapso 94; Arukheea 5× (12.4)', () => {
  // Fases 12.3/12.4: Ckesalth e Arukheea também 5× (re-pins registrados)
  assert.deepEqual(WORLD_AREA_SCALE, { CIGKV: 5, Barburhen: 5, Priadus: 5, Ckesalth: 5, Arukheea: 5 });
  assert.ok(Math.abs(linearScaleFor('Priadus') - SQRT5) < 1e-9);
  assert.equal(arenaRingStartFor('Priadus'), 380, 'anel 170 → 380 m');
  assert.equal(arenaRingFloorFor('Priadus'), 94, 'colapso 42 → 94 m');
  assert.ok(Math.abs(linearScaleFor('Ckesalth') - SQRT5) < 1e-9, 'Ckesalth linear √5 (12.3)');
  assert.equal(getWorldLayout('F122', 'Ckesalth').size, 894, 'Ckesalth arena 894 m (12.3)');
  assert.ok(Math.abs(linearScaleFor('Arukheea') - SQRT5) < 1e-9, 'Arukheea linear √5 (12.4)');
  assert.equal(getWorldLayout('F122', 'Arukheea').size, 894, 'Arukheea arena 894 m (12.4)');
});

test('Fase 12.2 anel: schedule projeta o cânon W2 sobre [94, 380], tempos intactos', () => {
  const sched = scheduleFor('Priadus');
  assert.deepEqual(sched.map((p) => Math.round(p.radius)), [380, 290, 217, 156, 104]);
  assert.deepEqual(sched.map((p) => p.seconds), [120, 120, 120, 120, 120], '5 fases de 120 s intactas');
});

test('Fase 12.2 layout: arena 894, distritos ×√5, spawn/ringFinal canônicos', () => {
  const layout = getWorldLayout(SEED, 'Priadus');
  assert.equal(layout.size, 894);
  assert.deepEqual(layout.playerSpawn, { x: -179, z: 280 });
  assert.ok(Math.hypot(-179, 280) < 380, 'spawn dentro do anel inicial');
  assert.deepEqual({ ...SCENARIOS.PRIADUS.ringFinal }, { x: 224, z: 212, name: 'Templo Antigo' });
  const templo = layout.districts[3];
  assert.equal(templo.cx, 224); assert.equal(templo.cz, 212);
  assert.equal(flatFor('Priadus'), 441);
  assert.equal(tacticalWorldFor('Priadus'), 939);
  assert.ok(Math.abs(fogDensityFor('Priadus') - 0.0052 / SQRT5) < 1e-9, 'névoa acompanha a escala');
  assert.equal(SCENARIOS.PRIADUS.fogColor, '#525a58', 'névoa alucinógena cinza (P1.3), não verde');
  assert.equal(SCENARIOS.PRIADUS.zuIngress.mode, 'train', 'Priadus segue no trem');
  assert.equal(musicSlotForWorld('Priadus'), 'Priadus', 'slot de música do mundo');
});

test('Fase 12.2 heróis × colliders em par (visual novo, sólido novo — sem fantasma)', () => {
  const layout = getWorldLayout(SEED, 'Priadus');
  const solids = deriveSolidColliders(layout, resolveScenario('Priadus')).colliders;
  const near = (x, z, kind) => solids.some((c) => String(c.kind).endsWith(kind)
    && x >= c.minX - 8 && x <= c.maxX + 8 && z >= c.minZ - 8 && z <= c.maxZ + 8);
  assert.ok(near(100 * SQRT5, 110 * SQRT5, 'templeTier'), 'templo Angkor sólido na posição 5×');
  assert.ok(near(-100 * SQRT5, 45 * SQRT5, 'matadouroRoof'), 'matadouro sólido na posição 5×');
  assert.ok(!near(100, 110, 'templeTier'), 'sem parede invisível na posição 1× antiga');
  // sólidos do pântano derivados dos mesmos placements do visual
  const swamp = priadusSwampPlacements(layout, { density: 1 });
  const solidItems = swamp.items.filter((i) => SOLID_SWAMP_TYPES.has(i.kind));
  assert.ok(solidItems.length >= 60, `sólidos do pântano (${solidItems.length})`);
  for (const kind of SOLID_SWAMP_TYPES) {
    assert.ok(solids.some((c) => String(c.kind).endsWith(kind)), `collider derivado: ${kind}`);
  }
});

test('Fase 12.2 pântano modelado: vitrine no corredor, determinístico, densidade prefixo', () => {
  const layout = getWorldLayout(SEED, 'Priadus');
  const a = priadusSwampPlacements(layout, { density: 1 });
  const b = priadusSwampPlacements(layout, { density: 1 });
  assert.deepEqual(a.items, b.items, 'mesma seed → mesmos placements');
  const showcase = a.items.filter((i) => i.showcase);
  assert.ok(showcase.length >= 18, `vitrine do primeiro quadro (${showcase.length})`);
  assert.ok(showcase.every((i) => i.corridor !== null && i.corridor <= 60), 'vitrine no corredor do pouso');
  for (const kind of ['mossPad', 'swampPuddle', 'fernTuft', 'sporeSacCluster', 'skeletonCorpse', 'fallenLog', 'templeStone']) {
    assert.ok((a.counts[kind] ?? 0) >= 10, `${kind} presente (${a.counts[kind]})`);
  }
  const low = priadusSwampPlacements(layout, { density: 0.7 });
  const solidHigh = a.items.filter((i) => SOLID_SWAMP_TYPES.has(i.kind)).length;
  const solidLow = low.items.filter((i) => SOLID_SWAMP_TYPES.has(i.kind)).length;
  assert.equal(solidLow, solidHigh, 'sólido invariante por preset');
  assert.ok(low.items.length < a.items.length, 'Low raleia o fundo sem apagar identidade');
});

test('Fase 12.2 fauna: vitrine no slot real, tamanho natural, espécies do cânone', () => {
  const layout = getWorldLayout(SEED, 'Priadus');
  const { items, counts } = faunaPlacements(layout, 'Priadus', { density: 1 });
  assert.ok(counts.croc >= 6 && counts.jackal >= 5 && counts.mosquito >= 5, `contagens 5× ${JSON.stringify(counts)}`);
  const showcase = items.filter((i) => i.showcase);
  assert.ok(showcase.length >= 6, `fauna no primeiro quadro (${showcase.length})`);
  for (const kind of ['mosquito', 'jackal', 'croc', 'vulture']) {
    assert.ok(showcase.some((i) => i.kind === kind), `${kind} na vitrine do slot`);
  }
  assert.ok(showcase.every((i) => !i.scale || i.scale <= 1.01), 'sem multiplicador de vitrine');
});

test('Fase 12.2 esporos: âncoras acompanham lago/matadouro 5×', () => {
  const plan = hazardPlanFor('Priadus', 'high', SEED);
  const banks = plan.emitters.filter((e) => e.kind === 'sporeBank');
  assert.ok(banks.length >= 2);
  assert.ok(Math.abs(banks[0].origin.x + 125 * SQRT5) < 0.01, 'banco no lago herói 5×');
  assert.ok(Math.abs(banks[1].origin.x + 100 * SQRT5) < 0.01, 'banco no matadouro 5×');
});

test('Fase 12.2 sala online: salto do trem usa o raio seguro do mundo (365)', () => {
  const room = new MatchRoom3D({ id: 'f122', seed: SEED, region: 'sa-east', capacity: 2, botFill: 0, airdrop: false, scenarioId: 'Priadus' });
  assert.equal(room.jumpSafeRadius, 365, 'anel 380 − 15, paridade com a sim');
});

test('Fase 12.2 cena Low: orçamento medido, células anti-culling, grama no vão', () => {
  const layout = getWorldLayout(SEED, 'Priadus');
  const spawn = layout.playerSpawn;
  const { scene } = buildScene(SEED, 'Priadus', null, 'low');
  assert.ok(scene.userData.priadusSwamp, 'camada pântano construída');
  assert.ok(scene.userData.instancedChunks, 'campos instanciados fatiados em células');
  scene.updateMatrixWorld(true);
  let vis = 0, totalTris = 0, visTris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const t = ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
    totalTris += t;
    let anc = o, baseVis = true;
    while (anc) { if (anc.visible === false) { baseVis = false; break; } anc = anc.parent; }
    if (!baseVis) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const bs = o.geometry.boundingSphere;
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    const e = o.matrixWorld.elements;
    const scale = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    let cullName = o.parent?.name || o.name || '';
    if (o.userData.shellDetail && !String(cullName).startsWith('shell:')) {
      let p = o.parent;
      while (p) { if (String(p.name || '').startsWith('shell:')) { cullName = p.name; break; } p = p.parent; }
    }
    const radius = o.userData.noCull ? null : cullRadiusFor({
      name: cullName, worldY: c.y, shellM: Math.round(320 * SQRT5),
      shellDetail: !!o.userData.shellDetail, shellDetailM: 150,
    });
    const dist = cullEffectiveDist({ camX: spawn.x, camY: 2, camZ: spawn.z, cx: c.x, cy: c.y, cz: c.z, r: bs.radius * scale });
    if (radius == null || dist < radius) { vis++; visTris += t; }
  });
  // Medido 2026-12-14 (seed CIGKV-3D-01): Low 557 draw calls visíveis,
  // 55k tris visíveis, 324k tris totais (baseline 1×: 542/43k/277k;
  // só o flip: 506/48k/294k). Teto com margem; FPS final é o G100.
  assert.ok(vis < 700, `draw calls visíveis no spawn Low: ${vis}`);
  assert.ok(totalTris <= 340000, `tris totais Low ${Math.round(totalTris)} ≤ 340.000`);
  assert.ok(totalTris >= 220000, `tris totais ${Math.round(totalTris)}: identidade não apagada p/ FPS (PRIADUS REALISMO: campo LOD financia a mata, 324k→~261k)`);
});
