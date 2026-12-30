// Khaaos Run — Fase 12 — ESCALA 5× (área) no CIGKV (piloto).
//
// O Lucas jogou e relatou: com 10 jogadores o perímetro já parece pequeno;
// para 50–100 jogadores por Ring, os mundos precisam ser 5× maiores.
// Decisão de dimensionamento (Docs/Fase12_Escala_5x.md): 5× em ÁREA
// (raio ×√5 ≈ 2,236), não 5× linear — 5× área preserva a densidade de
// jogadores ao passar de 10 para 50 (1 jogador / 9.079 m² → 1 / 9.073 m²),
// enquanto 5× linear daria 25× a área (1 jogador / 45.396 m² — mapa vazio)
// e uma travessia de 1700 m (~4,4 min em sprint, quase a partida inteira).
//
// Cada teste ancora um número do dimensionamento: SSOT de escala, anel,
// layout (distritos, spawns, terminais, bots, loot), vitrine com identidade,
// terreno, névoa, salto do trem, culling, mapas e o que NÃO mudou
// (Pulso de 10 min, rota do trem e duração de 10 min dos demais mundos).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  WORLD_AREA_SCALE, linearScaleFor, arenaRingStartFor, arenaRingFloorFor,
  arenaRadiusFor, scheduleFor, phaseStateAt, phaseSecondsFor,
} from '../src/game3d/safeZone.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { getWorldLayout, KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { buildScene, fogDensityFor } from '../src/game3d/world3d.js';
import { terrainHeightAt, flatFor } from '../src/game3d/terrain3d.js';
import { CULL, cullRadiusFor } from '../src/game3d/cull3d.js';
import { tacticalScale, tacticalProject, tacticalWorldFor } from '../src/game3d/tacticalmap3d.js';
import { ZU_TRAIN, trainRoute, safeJumpPose, seedHashOf } from '../src/shared/zuTrain.js';

const DT = 1 / 30;
const step = (sim, seconds, input = {}) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step({ ...DEFAULT_INPUT, ...input }, DT);
};
// buildScene usa canvas 2D (texturas) — mesmo stub dos testes de marcos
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

const SQRT5 = Math.sqrt(5);

// ══════════════════════════════════════════════════════════════════════════
// 1. SSOT DE ESCALA — 5× área no CIGKV, 1× nos demais
// ══════════════════════════════════════════════════════════════════════════

test('Fase 12 SSOT: os cinco mundos 5× área (linear √5); Arukheea fechou na 12.4', () => {
  assert.deepEqual(WORLD_AREA_SCALE, { CIGKV: 5, Barburhen: 5, Priadus: 5, Ckesalth: 5, Arukheea: 5 });
  assert.ok(Math.abs(linearScaleFor('CIGKV') - SQRT5) < 1e-9, 'linear CIGKV = √5');
  assert.ok(Math.abs(linearScaleFor('Barburhen') - SQRT5) < 1e-9, 'Fase 12.1: linear Barburhen = √5');
  assert.ok(Math.abs(linearScaleFor('Ckesalth') - SQRT5) < 1e-9, 'Fase 12.3: linear Ckesalth = √5');
  assert.ok(Math.abs(linearScaleFor('Arukheea') - SQRT5) < 1e-9, 'Fase 12.4: linear Arukheea = √5');
  assert.equal(arenaRingStartFor('CIGKV'), 380, 'anel inicial CIGKV 170 → 380');
  assert.equal(arenaRingFloorFor('CIGKV'), 94, 'colapso CIGKV 42 → 94');
  assert.equal(arenaRingStartFor('Barburhen'), 380, 'Fase 12.1: anel Barburhen 170 → 380');
  assert.equal(arenaRingFloorFor('Barburhen'), 94, 'Fase 12.1: colapso Barburhen 42 → 94');
  assert.equal(arenaRingStartFor('Priadus'), 380, 'Fase 12.2: anel Priadus 170 → 380');
  assert.equal(arenaRingStartFor('Ckesalth'), 380, 'Fase 12.3: anel Ckesalth 170 → 380');
  assert.equal(arenaRingStartFor('Arukheea'), 380, 'Fase 12.4: anel Arukheea 170 → 380');
});

test('Fase 12 densidade: 5× área preserva a densidade 10 → 50 jogadores', () => {
  const area = (r) => Math.PI * r * r;
  const dens10 = 10 / area(170);   // antes: 10 jogadores no anel de 170 m
  const dens50 = 50 / area(380);   // depois: 50 jogadores no anel de 380 m
  assert.ok(Math.abs(dens50 - dens10) / dens10 < 0.01,
    `densidade 10→50 preservada (${(1 / dens10).toFixed(0)} m²/jogador → ${(1 / dens50).toFixed(0)} m²/jogador)`);
  // o 5× LINEAR rejeitado: 25× a área, 1 jogador / 14.450 m² — mapa vazio
  const densLinear = 50 / area(850);
  assert.ok(densLinear < dens10 / 4, '5× linear diluiria a densidade 5× (rejeitado)');
});

test('Fase 12 travessia: diâmetro 760 m cabe no intervalo canônico de Pulso; 1700 m não', () => {
  const diameter = 2 * arenaRingStartFor('CIGKV');
  assert.equal(diameter, 760, 'diâmetro do anel CIGKV');
  const sprint = 4.55 * 1.42; // velocidade base × sprint
  assert.ok(diameter / sprint < SCENARIOS.CIGKV.survival.intervalSeconds, `travessia em sprint ${((diameter / sprint).toFixed(0))} s (< 600 s, 1 Pulso)`);
  assert.ok(diameter / 4.55 < 180, `travessia a pé ${((diameter / 4.55).toFixed(0))} s (< 3 min)`);
  const linearDiameter = 2 * 170 * 5;
  assert.ok(linearDiameter / sprint > 240, '5× linear: travessia > 4 min em sprint (rejeitado)');
});

// ══════════════════════════════════════════════════════════════════════════
// 2. ANEL — schedule do CIGKV na nova escala; tempos do Pulso intactos
// ══════════════════════════════════════════════════════════════════════════

test('Fase 12 anel: schedule do CIGKV projeta o cânon sobre [94, 380]', () => {
  // frações canônicas 1 / .7 / .45 / .22 / .06 sobre [94, 380]
  const expected = [380, 294.2, 222.7, 156.92, 111.16];
  for (let i = 0; i < 5; i++) {
    assert.ok(Math.abs(arenaRadiusFor('CIGKV', i) - expected[i]) < 1e-9, `fase ${i} = ${expected[i]}`);
  }
  const sched = scheduleFor('CIGKV');
  assert.equal(sched[0].radiusFrom, 380, 'abertura = 380');
  assert.ok(Math.abs(phaseStateAt(sched, 0).radius - 380) < 1e-9, 'fase 0 segura em 380');
  assert.ok(Math.abs(phaseStateAt(sched, 10_800).radius - 111.16) < 1e-9, 'colapso em 111,2 m ao fim das 3 h');
  // Fase 12.1/12.2: Barburhen e Priadus projetam sobre [94, 380]
  assert.equal(scheduleFor('Barburhen')[0].radiusFrom, 380);
  assert.ok(Math.abs(arenaRadiusFor('Priadus', 4) - (94 + (60 / 1750) * 286)) < 1e-9);
});

test('Fase 12 Pulso: intervalo oficial de 600 s; fase 0 do Ring acompanha as 3 h do CIGKV', () => {
  const s = SCENARIOS.CIGKV.survival;
  assert.equal(s.intervalSeconds, 600, 'Pulso a cada 10 min');
  assert.equal(s.durationSeconds, 30, 'duração 30 s');
  assert.equal(s.damagePerSecond, 12, '12 dps');
  const sched = scheduleFor('CIGKV');
  for (let i = 0; i < 5; i++) {
    assert.equal(sched[i].startAt, i * phaseSecondsFor('CIGKV'), `fase ${i} começa em seu tempo canônico`);
    assert.equal(sched[i].endAt, (i + 1) * phaseSecondsFor('CIGKV'));
  }
  // âncoras escalam ×√5 (posições e raio) — a área de cada âncora cresce 5×
  assert.equal(s.anchorRadius, 63, 'raio da âncora 28 → 63 m');
  assert.deepEqual(s.anchors.map((a) => [a.x, a.z]), [[0, 0], [0, -212], [212, 0], [-212, 0]]);
});

// ══════════════════════════════════════════════════════════════════════════
// 3. LAYOUT — distritos, spawns, terminais, bots, loot na nova escala
// ══════════════════════════════════════════════════════════════════════════

test('Fase 12 layout: distritos do CIGKV a ±212/±224 m, raios 139/148/89, arena 894 m', () => {
  const layout = getWorldLayout('F12-LAYOUT', 'CIGKV');
  assert.equal(layout.size, 894, 'arena 400 → 894 m');
  assert.deepEqual(layout.districts.map((d) => [d.cx, d.cz, d.r]), [
    [-212, -212, 139], [212, -212, 139], [-224, 212, 148], [224, 212, 148], [0, 0, 89],
  ]);
  assert.deepEqual(layout.playerSpawn, { x: 0, z: 335 }, 'spawn (0,150) → (0,335)');
  // F2 cânone (2026-12-17): 3 → 15 terminais ZEX (RTF canônico, gap G3);
  // centro/oeste/leste históricos preservados como ZEX-01/13/14.
  assert.deepEqual(layout.terminals.map((t) => [t.x, t.z]), [
    [18, 0], [-160, -262], [-262, -160], [160, -262], [262, -160], [212, -96],
    [-262, 160], [-160, 262], [-224, 96], [262, 160], [160, 262],
    [0, -330], [-291, -67], [268, 89], [72, 322],
  ]);
  // bots: anel r 134/197/260/323 (60 + (i%4)×28, ×√5)
  const botR = layout.botSpawns.map((b) => Math.round(Math.hypot(b.x, b.z))).sort((a, b) => a - b);
  assert.deepEqual([...new Set(botR)], [134, 197, 260, 323]);
  // loot dentro da arena nova (≤436 m) e perto das estruturas
  assert.ok(layout.lootSpots.length >= 30, `${layout.lootSpots.length} pontos de loot`);
  assert.ok(layout.lootSpots.every((l) => Math.abs(l.x) <= 436 && Math.abs(l.z) <= 436));
  // âncoras do Pulso no layout (raio 63)
  assert.deepEqual(layout.quantumAnchors.map((a) => [a.x, a.z, a.radius]),
    [[0, 0, 63], [0, -212, 63], [212, 0, 63], [-212, 0, 63]]);
  // Fase 12.1/12.2: Barburhen e Priadus também 894 m
  const barb = getWorldLayout('F12-LAYOUT', 'Barburhen');
  assert.equal(barb.size, 894, 'Fase 12.1: Barburhen 400 → 894 m');
  assert.deepEqual(barb.playerSpawn, { x: 179, z: 280 });
  assert.equal(getWorldLayout('F12-LAYOUT', 'Priadus').size, 894, 'Fase 12.2: Priadus 400 → 894 m');
});

test('Fase 12 layout: spawn do CIGKV dentro do anel (335 < 380) e distritos sem sobreposição', () => {
  const layout = getWorldLayout('F12-LAYOUT-2', 'CIGKV');
  assert.ok(Math.hypot(layout.playerSpawn.x, layout.playerSpawn.z) < arenaRingStartFor('CIGKV'));
  for (let i = 0; i < layout.districts.length; i++) {
    for (let j = i + 1; j < layout.districts.length; j++) {
      const a = layout.districts[i], b = layout.districts[j];
      const d = Math.hypot(a.cx - b.cx, a.cz - b.cz);
      assert.ok(d > a.r + b.r, `distritos ${i}/${j} não se sobrepõem (${d.toFixed(0)} > ${a.r + b.r})`);
    }
  }
});

// ══════════════════════════════════════════════════════════════════════════
// 4. VITRINE — identidade do CIGKV desliza com o spawn (offsets intactos)
// ══════════════════════════════════════════════════════════════════════════

test('Fase 12 vitrine: anel, holowall, casas, rua e poças a ≤100 m do spawn (0,335)', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'high');
  scene.updateMatrixWorld(true);
  const spawn = SCENARIOS.CIGKV.playerSpawn;
  assert.deepEqual(spawn, { x: 0, z: 335 });
  const ring = scene.getObjectByName('cigkv-vitrine-ring');
  const holo = scene.getObjectByName('cigkv-vitrine-holowall');
  const road = scene.getObjectByName('cigkv-vitrine-dirt-road');
  assert.deepEqual([ring.position.x, ring.position.z], [-25, 261], 'anel a 76 m do spawn');
  assert.deepEqual([holo.position.x, holo.position.z], [-16, 269], 'holowall a ~68 m do spawn');
  assert.deepEqual([road.position.x, road.position.z], [-25, 291], 'rua a ~59 m do spawn');
  const houses = [];
  scene.traverse((o) => { if (o.name === 'cigkv-vitrine-officer-house') houses.push(o); });
  assert.equal(houses.length, 3, '3 casas da vitrine');
  assert.deepEqual(houses.map((h) => [h.position.x, h.position.z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), [[-39, 279], [-25, 281], [-11, 279]]); // sort NUMÉRICO — o sort() padrão é lexicográfico e invertia a ordem
  const fogAt = (d) => 1 - Math.exp(-((fogDensityFor('CIGKV') * d) ** 2));
  for (const [name, obj] of [['anel', ring], ['holowall', holo], ['rua', road], ...houses.map((h, i) => [`casa${i}`, h])]) {
    const d = Math.hypot(obj.position.x - spawn.x, obj.position.z - spawn.z);
    assert.ok(d <= 100, `${name} a ${d.toFixed(1)} m do spawn (≤100 m)`);
    assert.ok(fogAt(d) < 0.1, `${name}: névoa ${(100 * fogAt(d)).toFixed(1)}% (<10%)`);
  }
});

test('Fase 12 marcos do anel: anel/holowall/casas distantes em r 458–760 (fora da área, nunca removidos)', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'high');
  scene.updateMatrixWorld(true);
  const marks = scene.userData.worldMarks;
  assert.deepEqual(
    { armoryRing: marks.counts.armoryRing, holowall: marks.counts.holowall, officerHouses: marks.counts.officerHouses },
    { armoryRing: 1, holowall: 1, officerHouses: 3 },
    'marcos do anel preservados (a vitrine SOMA, não substitui)',
  );
  for (const name of ['cigkv-armory-ring', 'cigkv-holowall']) {
    const obj = scene.getObjectByName(name);
    const r = Math.hypot(obj.position.x, obj.position.z);
    assert.ok(r >= 441 && r <= 761, `${name} no anel escalado (r=${r.toFixed(1)} m)`);
  }
});

// ══════════════════════════════════════════════════════════════════════════
// 5. TERRENO, NÉVOA, SALTO, CULLING, MAPAS
// ══════════════════════════════════════════════════════════════════════════

test('Fase 12 terreno: plano jogável até 441 m no CIGKV; relevo além da borda', () => {
  assert.equal(flatFor('CIGKV'), 441, 'flat 197 → 441 m');
  assert.equal(flatFor('Barburhen'), 441, 'Fase 12.1: flat Barburhen 197 → 441 m');
  assert.equal(flatFor('Priadus'), 441, 'Fase 12.2: flat Priadus 197 → 441 m');
  assert.equal(flatFor('Ckesalth'), 441, 'Fase 12.3: flat Ckesalth 197 → 441 m');
  assert.equal(flatFor('Arukheea'), 441, 'Fase 12.4: flat Arukheea 197 → 441 m');
  assert.equal(terrainHeightAt(0, 0, 'CIGKV'), 0);
  assert.equal(terrainHeightAt(440, 0, 'CIGKV'), 0, 'borda do plano ainda plana');
  assert.equal(terrainHeightAt(441, 0, 'CIGKV'), 0, 'limite do plano exato');
  assert.ok(terrainHeightAt(470, 0, 'CIGKV') > 0.2, 'relevo além da borda');
  assert.ok(terrainHeightAt(492, 492, 'CIGKV') > 1, 'cristas nos cantos do plano 984 m');
});

test('Fase 12 névoa: densidade 1/linear mantém a borda legível a 380 m', () => {
  assert.ok(Math.abs(fogDensityFor('CIGKV') - 0.0038 / SQRT5) < 1e-9, 'base dourada 0,0038 → 0,00170 (Lucas 2026-12-16)');
  assert.ok(Math.abs(fogDensityFor('Barburhen') - 0.0036 / SQRT5) < 1e-9, 'Fase 12.1: Barburhen 0,0036 → 0,00161');
  const fogAt = (d, dens) => 1 - Math.exp(-((dens * d) ** 2));
  // Teto 0,2→0,4 justificado (Onda 1/A1): a névoa dourada mais presente é
  // a perspectiva aérea pedida — borda a ~34% de véu segue legível e o
  // combate a 30 m fica <1% (pinado em cigkv-luz-dourada.test.js).
  assert.ok(fogAt(380, fogDensityFor('CIGKV')) < 0.4, `borda a 380 m legível sob véu dourado (${(100 * fogAt(380, fogDensityFor('CIGKV'))).toFixed(1)}%)`);
  assert.ok(fogAt(380, 0.0026) > 0.5, 'sem o ajuste a borda seria >50% névoa (por isso a densidade escala)');
});

test('Fase 12 salto: sim usa raio seguro 365 m no CIGKV; default 155 intacto', () => {
  assert.equal(ZU_TRAIN.JUMP_SAFE_RADIUS_M, 155, 'default da escala 1× intacto');
  const sim = new KhaaosSim3D({ seed: 'F12-JUMP', botCount: 0 });
  assert.equal(sim.jumpSafeRadius, 365, 'raio seguro do CIGKV = 380 − 15');
  assert.equal(sim.ring.radius, 380, 'anel inicial da sim = 380');
  for (let i = 0; i < 50; i++) {
    const s = new KhaaosSim3D({ seed: `seed-${i}`, botCount: 0 });
    s.start('rush');
    step(s, 9);
    assert.equal(s.doorJump(), false, 'salto abolido'); step(s, 8); assert.equal(s.player.trainOnboard, false, 'desembarque na parada');
    const d = Math.hypot(s.player.x, s.player.z);
    assert.ok(d <= 365, `seed-${i}: pouso a ${d.toFixed(1)} m do centro (≤365 m)`);
  }
  // rota do trem NÃO muda: começa 150 m do spawn, em qualquer escala
  const route = trainRoute({ x: 0, z: 335 }, seedHashOf('F12-ROUTE'));
  assert.ok(Math.abs(Math.hypot(route.x0 - 0, route.z0 - 335) - 150) < 1e-9, 'rota começa a 150 m do spawn');
  const pose = safeJumpPose(9500, route, 3);
  assert.ok(Math.hypot(pose.x, pose.z) <= 155, 'safeJumpPose default (155) intacto p/ demais mundos');
});

test('Fase 12 culling: shells do CIGKV só somem além de 716 m', () => {
  assert.equal(cullRadiusFor({ name: 'shell:warehouse:1:2', worldY: 0 }), CULL.shellM, 'default 320 intacto');
  assert.equal(cullRadiusFor({ name: 'shell:warehouse:1:2', worldY: 0, shellM: 716 }), 716, 'shellM escalado');
  assert.equal(Math.round(CULL.shellM * SQRT5), 716, '320 × √5 = 716');
  assert.equal(cullRadiusFor({ name: 'crate', worldY: 1.2 }), CULL.propM, 'props: 110 m intactos');
});

test('Fase 12 mapas: tático e radar cobrem o mundo 894 m (não cortam em 420 m)', () => {
  assert.equal(tacticalWorldFor('CIGKV'), 939, 'janela tática 420 → 939 m');
  assert.equal(tacticalWorldFor('Barburhen'), 939, 'Fase 12.1: janela tática Barburhen 420 → 939 m');
  assert.equal(tacticalWorldFor('Priadus'), 939, 'Fase 12.2: janela tática Priadus 420 → 939 m');
  assert.equal(tacticalWorldFor('Ckesalth'), 939, 'Fase 12.3: janela tática Ckesalth 420 → 939 m');
  assert.equal(tacticalWorldFor('Arukheea'), 939, 'Fase 12.4: janela tática Arukheea 420 → 939 m');
  const px = tacticalProject(335, 0, 720, tacticalWorldFor('CIGKV'));
  assert.ok(px.px > 0 && px.px < 720, `spawn (0,335) dentro do canvas tático (px=${px.px.toFixed(0)})`);
  const pxOld = tacticalProject(335, 0, 720, 420);
  assert.ok(pxOld.px > 720, 'na janela antiga o spawn cairia fora do canvas (por isso o mapa escala)');
  assert.ok(Math.abs(tacticalScale(720, 939) - 720 / 939) < 1e-9);
});
