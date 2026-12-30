// Khaaos Run — Fase 12.1 — Barburhen 5× em área (raio ×√5), seguindo o
// piloto CIGKV da Fase 12 (PR #461) e a especificação da §6.2 de
// Docs/Fase12_Escala_5x.md: setores com o Parque Abandonado no centro do
// fecho, coreto com coluna tombada, lago seco de lama rachada, estação
// ferroviária de extração ao norte com farol verde-ácido, inventário
// canônico embutido (8 spawns só no Industrial, 2 bunkers, 5 tanques,
// 10 postos de sniper, 2 hospitais, 3 delegacias, 15 terminais ZEX),
// chuva ácida, anel "Água da Morte", pouco concreto/asfalto, musgo/grama.
//
// O que NÃO muda: velocidade do jogador, tempos do Pulso/anel (5 fases de
// curva de 7 min), transporte (trem, desde a PR #473 — portal em nenhum
// mundo) e os demais mundos (Priadus/Ckesalth/Arukheea seguem 1×).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_AREA_SCALE, linearScaleFor, arenaRingStartFor, arenaRingFloorFor, scheduleFor,
} from '../src/game3d/safeZone.js';
import { SCENARIOS, resolveScenario } from '../src/game3d/scenarios.js';
import { getWorldLayout, KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { buildScene, fogDensityFor } from '../src/game3d/world3d.js';
import { flatFor } from '../src/game3d/terrain3d.js';
import { tacticalWorldFor } from '../src/game3d/tacticalmap3d.js';
import { facadeDetails, naturalDressingPlacements, trafficPlacements } from '../src/game3d/detail3d.js';
import { districtDressing } from '../src/game3d/districts3d.js';
import { MatchRoom3D } from '../server/room3d.js';

const SQRT5 = Math.sqrt(5);
const DT = 1 / 30;
const step = (sim, seconds, input = {}) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step({ ...DEFAULT_INPUT, ...input }, DT);
};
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

test('Fase 12.1 SSOT: Barburhen 5× área; anel 380, colapso 94; Arukheea 5× (12.4)', () => {
  // Fases 12.2/12.3: Priadus e Ckesalth também 5× (re-pins registrados)
  assert.deepEqual(WORLD_AREA_SCALE, { CIGKV: 5, Barburhen: 5, Priadus: 5, Ckesalth: 5, Arukheea: 5 });
  assert.ok(Math.abs(linearScaleFor('Barburhen') - SQRT5) < 1e-9);
  assert.equal(arenaRingStartFor('Barburhen'), 380, 'anel 170 → 380 m');
  assert.equal(arenaRingFloorFor('Barburhen'), 94, 'colapso 42 → 94 m');
  // Fases 12.3/12.4: Ckesalth e Arukheea 5× (anel 380, arena 894) — re-pin 12.4
  assert.ok(Math.abs(linearScaleFor('Ckesalth') - SQRT5) < 1e-9, 'Ckesalth linear √5 (12.3)');
  assert.equal(arenaRingStartFor('Ckesalth'), 380, 'Ckesalth anel 170 → 380 m (12.3)');
  assert.equal(getWorldLayout('F121', 'Ckesalth').size, 894, 'Ckesalth arena 894 m (12.3)');
  assert.ok(Math.abs(linearScaleFor('Arukheea') - SQRT5) < 1e-9, 'Arukheea linear √5 (12.4)');
  assert.equal(arenaRingStartFor('Arukheea'), 380, 'Arukheea anel 170 → 380 m (12.4)');
  assert.equal(getWorldLayout('F121', 'Arukheea').size, 894, 'Arukheea arena 894 m (12.4)');
  assert.deepEqual(getWorldLayout('F121', 'Arukheea').spawnPoints, [], 'Arukheea sem spawn points canônicos nesta fase');
  assert.equal(getWorldLayout('F121', 'Arukheea').terminals.length, 3, 'Arukheea segue com 3 terminais');
});

test('Fase 12.1 anel: schedule projeta o cânon sobre [94, 380] e os tempos NÃO mudam', () => {
  const sched = scheduleFor('Barburhen');
  assert.deepEqual(sched.map((p) => Math.round(p.radius)), [380, 285, 208, 151, 104]);
  assert.deepEqual(sched.map((p) => p.seconds), [105, 95, 85, 75, 60], 'curva do ring de 7 min');
  assert.deepEqual(sched.map((p) => p.dps), [1, 2, 5, 10, 20], 'dps canônico intacto');
  assert.equal(sched[4].endAt, 420);
});

test('Fase 12.1 layout: arena 894, distritos escalados, spawn e ringFinal no Parque', () => {
  const layout = getWorldLayout('F121-LAYOUT', 'Barburhen');
  assert.equal(layout.size, 894, 'arena 400 → 894 m');
  assert.deepEqual(layout.districts.map((d) => [d.cx, d.cz, d.r]), [
    [-212, -212, 139], [212, -212, 139], [-224, 212, 148], [224, 212, 148], [0, 0, 89],
  ]);
  assert.deepEqual(layout.districts.map((d) => d.name), [
    'ÁREA URBANA E COMERCIAL', 'ZONA DE EXTRAÇÃO', 'PARQUE ABANDONADO', 'SETOR INDUSTRIAL', 'TERMINAL ZEX',
  ], 'rótulo acompanha a geografia (NE estação, SE industrial do desembarque)');
  assert.deepEqual(layout.playerSpawn, { x: 179, z: 280 }, 'spawn (80,125) → (179,280)');
  assert.ok(Math.hypot(179, 280) < 380, 'spawn dentro do anel inicial');
  assert.deepEqual({ ...resolveScenario('Barburhen').ringFinal },
    { x: -224, z: 212, name: 'Parque Abandonado' }, 'fecho no Parque (-100,95) → (-224,212)');
  const botMin = Math.min(...layout.botSpawns.map((b) =>
    Math.hypot(b.x - layout.playerSpawn.x, b.z - layout.playerSpawn.z)));
  assert.ok(botMin >= 60, `bot mais próximo a ${botMin.toFixed(1)} m do spawn (≥60 m)`);
});

test('Fase 12.1 inventário: 2 hospitais, 3 delegacias, 10 postos de sniper por setor', () => {
  const layout = getWorldLayout('F121-INV', 'Barburhen');
  const canon = layout.structures.filter((s) => s.canonicalType);
  const byType = (t) => canon.filter((s) => s.canonicalType === t);
  assert.equal(byType('hospital').length, 2, '2 hospitais');
  assert.equal(byType('police').length, 3, '3 delegacias');
  assert.equal(byType('sniper').length, 10, '10 postos de sniper');
  const sectors = (t) => byType(t).map((s) => s.sector).sort();
  assert.deepEqual(sectors('hospital'), ['Parque', 'Urbano']);
  assert.deepEqual(sectors('police'), ['Industrial', 'Urbano', 'Urbano']);
  assert.deepEqual(sectors('sniper'),
    ['Estação', 'Estação', 'Industrial', 'Industrial', 'Industrial', 'Parque', 'Urbano', 'Urbano', 'Urbano', 'Urbano']);
  for (const s of canon) {
    assert.ok(Math.abs(s.x) < 447 && Math.abs(s.z) < 447, `${s.canonicalId} dentro da arena`);
    assert.ok(layout.baseColliders.some((c) =>
      Math.abs((c.minX + c.maxX) / 2 - s.x) < 0.01 && Math.abs((c.minZ + c.maxZ) / 2 - s.z) < 0.01),
    `${s.canonicalId} tem collider real`);
    assert.ok(facadeDetails(s).some((d) => d.kind === 'sign'), `${s.canonicalId} tem placa legível`);
  }
});

test('Fase 12.1 terminais: 15 ZEX canônicos funcionais, fora de colliders', () => {
  for (const seed of ['F121-A', 'F121-B', 777]) {
    const layout = getWorldLayout(seed, 'Barburhen');
    assert.equal(layout.terminals.length, 15, '15 terminais ZEX');
    const count = (sector) => layout.terminals.filter((t) => t.sector === sector).length;
    assert.deepEqual([count('Industrial'), count('Urbano'), count('Parque'), count('Estação')],
      [4, 4, 4, 3], 'distribuição 4/4/4/3');
    for (const t of layout.terminals) {
      assert.ok(Math.abs(t.x) < 447 && Math.abs(t.z) < 447, `${t.label} dentro da arena`);
      assert.ok(!layout.baseColliders.some((c) =>
        t.x > c.minX && t.x < c.maxX && t.z > c.minZ && t.z < c.maxZ),
      `${t.label} fora de collider (interagível)`);
    }
  }
});

test('Fase 12.1 spawns: 8 pontos só no Industrial; sala online nasce neles', () => {
  const layout = getWorldLayout('F121-SPAWN', 'Barburhen');
  assert.equal(layout.spawnPoints.length, 8, '8 spawn points canônicos');
  const industrial = layout.districts[3];
  for (const sp of layout.spawnPoints) {
    assert.equal(sp.sector, 'Industrial');
    assert.ok(Math.hypot(sp.x - industrial.cx, sp.z - industrial.cz) <= industrial.r,
      `${sp.id} dentro do Setor Industrial`);
    assert.ok(!layout.baseColliders.some((c) =>
      sp.x > c.minX && sp.x < c.maxX && sp.z > c.minZ && sp.z < c.maxZ),
    `${sp.id} fora de collider`);
  }
  assert.deepEqual([layout.spawnPoints[0].x, layout.spawnPoints[0].z],
    [layout.playerSpawn.x, layout.playerSpawn.z], 'S1 = desembarque do trem');
  const room = new MatchRoom3D({ id: 'f121', seed: 'F121-SPAWN', capacity: 16, botFill: 0, scenarioId: 'Barburhen' });
  const actors = [];
  for (let i = 0; i < 10; i++) actors.push(room.addPlayer(`p${i}`, `JOGADOR-${i}`));
  for (let i = 0; i < 8; i++) {
    assert.deepEqual([actors[i].x, actors[i].z],
      [layout.spawnPoints[i].x, layout.spawnPoints[i].z], `humano ${i + 1} nasce em ${layout.spawnPoints[i].id}`);
  }
  assert.ok(Math.hypot(actors[8].x - layout.spawnPoints[0].x, actors[8].z - layout.spawnPoints[0].z) <= 3.01,
    '9º humano repete S1 com deslocamento de 3 m');
});

test('Fase 12.1 trem: rota do novo spawn, desembarque na parada ≤365 m, portal em nenhum mundo', () => {
  assert.equal(SCENARIOS.BARBURHEN.zuIngress.mode, 'train', 'Barburhen é trem (PR #473)');
  for (const id of ['CIGKV', 'Barburhen', 'Priadus']) {
    assert.equal(resolveScenario(id).zuIngress.mode, 'train', `${id}: trem`);
  }
  assert.equal(resolveScenario('Ckesalth').zuIngress.mode, 'convoy', 'Ckesalth: comboio');
  assert.equal(resolveScenario('Arukheea').zuIngress.mode, 'landing', 'Arukheea: desembarque naval');
  for (let i = 0; i < 10; i++) {
    const sim = new KhaaosSim3D({ seed: `f121-${i}`, botCount: 0, scenarioId: 'Barburhen' });
    assert.equal(sim.jumpSafeRadius, 365, 'raio seguro = anel 380 − 15');
    assert.equal(sim.ring.radius, 380, 'anel inicial da sim = 380');
    sim.start('rush');
    for (let k = 0; k < 9 / DT; k++) sim.step({ ...DEFAULT_INPUT }, DT);
    assert.equal(sim.doorJump(), false, 'salto abolido'); step(sim, 8); assert.equal(sim.player.trainOnboard, false, 'desembarque na parada');
    const d = Math.hypot(sim.player.x, sim.player.z);
    assert.ok(d <= 365, `seed f121-${i}: pouso a ${d.toFixed(1)} m do centro (≤365 m)`);
  }
  // caminho irmão: ficar a bordo até o fim — desembarca no spawn ampliado
  // e o último vagão chega (trainArrived) sem travar o relógio do trem.
  const ride = new KhaaosSim3D({ seed: 'f121-ride', botCount: 0, scenarioId: 'Barburhen' });
  ride.player.life = 1000; // protocolo, não sobrevivência (chuva ácida)
  ride.start('belt');
  for (let k = 0; k < 20 / DT; k++) ride.step({ ...DEFAULT_INPUT }, DT);
  assert.equal(ride.player.trainOnboard, false, 'desembarcou no destino');
  assert.ok(Math.hypot(ride.player.x - 179, ride.player.z - 280) < 60,
    `desembarque junto ao spawn ampliado (está em ${ride.player.x.toFixed(0)},${ride.player.z.toFixed(0)})`);
  for (let k = 0; k < 45 / DT; k++) ride.step({ ...DEFAULT_INPUT }, DT);
  assert.equal(ride.trainArrived, true, 'último vagão chegou (61 s)');
});

test('Fase 12.1 marcos: heróis escalados, contagens intactas, nenhum marco removido', () => {
  const { scene } = buildScene(1234, 'Barburhen', null, 'high');
  scene.updateMatrixWorld(true);
  const counts = scene.userData.worldMarks.counts;
  assert.deepEqual(
    { coolingTowers: counts.coolingTowers, smokestacks: counts.smokestacks, pipeBridges: counts.pipeBridges,
      bandstand: counts.bandstand, dryLake: counts.dryLake, railwayStation: counts.railwayStation,
      tanks: counts.tanks, bunkers: counts.bunkers },
    { coolingTowers: 2, smokestacks: 3, pipeBridges: 1, bandstand: 1, dryLake: 1,
      railwayStation: 1, tanks: 5, bunkers: 2 },
    'inventário de marcos preservado na escala nova');
  const pos = (name) => scene.getObjectByName(name).position;
  assert.ok(Math.hypot(pos('barburhen-bandstand').x + 219, pos('barburhen-bandstand').z - 217) < 2,
    'coreto no centro do Parque ampliado');
  assert.ok(Math.hypot(pos('barburhen-dry-lake').x + 152, pos('barburhen-dry-lake').z - 273) < 2,
    'lago seco no Parque ampliado');
  assert.ok(Math.abs(pos('barburhen-railway-station').z + 436) < 2, 'estação na borda norte (z=-436)');
  const bridge = scene.getObjectByName('barburhen-pipe-bridge');
  assert.ok(bridge.geometry.parameters.height > 40, 'ponte de dutos acompanha o vão escalado');
});

test('Fase 12.1 ambiente: terreno, névoa e mapas acompanham a escala', () => {
  assert.equal(flatFor('Barburhen'), 441, 'plano jogável até 441 m');
  assert.ok(Math.abs(fogDensityFor('Barburhen') - 0.0036 / SQRT5) < 1e-9, 'névoa 0,0036 → 0,00161');
  assert.equal(tacticalWorldFor('Barburhen'), 939, 'janela tática 420 → 939 m');
});

test('Fase 12.1 densificação: dressing, tráfego e distritos ocupam a área 5×', () => {
  const layout = getWorldLayout('F121-DENS', 'Barburhen');
  const natural = naturalDressingPlacements(layout, { density: 1 });
  assert.ok(natural.length > 300, `dressing natural ×5 (${natural.length} itens)`);
  assert.ok(natural.some((p) => Math.abs(p.x) > 189 || Math.abs(p.z) > 189),
    'dressing natural além do bound antigo de ±189 m');
  const traffic = trafficPlacements(layout, { density: 1 });
  assert.ok(traffic.some((p) => Math.abs(p.x) > 196 || Math.abs(p.z) > 196),
    'tráfego além do bound antigo de ±196 m');
  const dressing = districtDressing(layout, resolveScenario('Barburhen'), { density: 1 });
  const far = dressing.items.some((item) => layout.districts.slice(0, 4).some((d) =>
    Math.hypot(item.x - d.cx, item.z - d.cz) > 70 && Math.hypot(item.x - d.cx, item.z - d.cz) <= d.r + 6));
  assert.ok(far, 'dressing de distrito além do teto antigo de 70 m do centro');
});
