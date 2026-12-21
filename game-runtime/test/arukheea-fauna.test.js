// Khaaos Run — Fase 12.4 ARUKHEEA FAUNA: vitrine do primeiro quadro
// ancorada no SLOT REAL do COMBOIO + corredor + bind caça↔visual.
// Diagnóstico medido antes (2026-12-17, seed padrão 1×): 0 fauna no cone
// retrato do slot — gaivotas em órbita alta sobre o centro, caranguejos a
// ~190–200 m ou atrás do slot, carnicentas distantes sobre o Cemitério.
// Cânone W4: tubarão (mar), gaivota (fundo costeiro DE ARUKHEEA),
// esqueleto de baleia, caranguejo (caça), ave carnicenta (Cemitério das
// Baleias). Tamanho natural, sem multiplicador de vitrine.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { faunaPlacements, buildFauna, FAUNA_PLAN } from '../src/game3d/fauna3d.js';
import { planTrainRoute, tallFootprints, seedHashOf } from '../src/shared/zuTrain.js';
import { convoySlotPose } from '../src/shared/zuConvoy.js';
import { huntSpeciesForScenario } from '../src/game3d/hunger3d.js';

const SEEDS = ['CIGKV-3D-01', 'FAUNA-1', 'ARUKHEEA-12-4'];
const CANON = new Set(['shark', 'seagull', 'whaleSkeleton', 'crab', 'carrionbird']);

function slotOf(layout) {
  const route = planTrainRoute(layout.playerSpawn, seedHashOf(layout.seed),
    tallFootprints(layout.baseColliders));
  return convoySlotPose(route, 0, 0, 0);
}
function rel(slot, p) {
  const len = Math.hypot(slot.x, slot.z) || 1;
  const ux = -slot.x / len, uz = -slot.z / len;
  const dx = p.x - slot.x, dz = p.z - slot.z;
  const along = dx * ux + dz * uz;
  const lat = dx * -uz + dz * ux;
  return { along, lat, dist: Math.hypot(dx, dz), angDeg: Math.atan2(Math.abs(lat), along) * 180 / Math.PI };
}
function losFree(layout, slot, p) {
  // LOS 2D: nenhum collider alto cruzando o segmento slot→item (amostragem)
  const steps = 40;
  for (let i = 2; i < steps - 1; i++) {
    const t = i / steps;
    const x = slot.x + (p.x - slot.x) * t, z = slot.z + (p.z - slot.z) * t;
    const hit = (layout.colliders ?? []).some((b) => (b.yMax ?? 0) > 1.6
      && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
    if (hit) return false;
  }
  return true;
}

test('Arukheea fauna: só espécies do cânone W4, plano 5×', () => {
  assert.deepEqual(huntSpeciesForScenario('Arukheea'), ['crab'], 'caça W4 = caranguejo');
  for (const seed of SEEDS) {
    const layout = getWorldLayout(seed, 'Arukheea');
    for (const density of [1, .7]) {
      const plan = faunaPlacements(layout, 'Arukheea', { density });
      for (const item of plan.items) {
        assert.ok(CANON.has(item.kind), `${seed}/d${density}: ${item.kind} é do cânone W4`);
      }
    }
  }
  const layout = getWorldLayout(SEEDS[0], 'Arukheea');
  const high = faunaPlacements(layout, 'Arukheea', { density: 1 });
  const low = faunaPlacements(layout, 'Arukheea', { density: .7 });
  // Medido 2026-12-17: High gaivotas 3, tubarões 6, esqueletos 3,
  // carnicentas 2, caranguejos 10; Low 2/4/2/1/7.
  assert.equal(high.items.filter((i) => i.kind === 'crab').length, 10, 'High 10 caranguejos');
  assert.equal(low.items.filter((i) => i.kind === 'crab').length, 7, 'Low 7 caranguejos');
  assert.ok(high.items.filter((i) => i.kind === 'shark').length >= 4, 'tubarões no mar 5×');
  for (const s of high.items.filter((i) => i.kind === 'shark')) {
    const r = Math.hypot(s.x, s.z);
    assert.ok(r >= 440 && r <= 620, `tubarão no anel marítimo 458–599 m (r=${r.toFixed(0)})`);
  }
});

test('Arukheea fauna: showcase no slot real, cone retrato, LOS livre', () => {
  for (const seed of SEEDS) {
    const layout = getWorldLayout(seed, 'Arukheea');
    const slot = slotOf(layout);
    for (const density of [1, .7]) {
      const plan = faunaPlacements(layout, 'Arukheea', { density });
      const show = plan.items.filter((i) => i.showcase);
      const crabs = show.filter((i) => i.kind === 'crab');
      assert.equal(crabs.length, 2, `${seed}/d${density}: 2 caranguejos de vitrine`);
      for (const item of show) {
        const r = rel(slot, item);
        assert.ok(r.along > 0, `${seed}: ${item.kind} à frente do slot (along ${r.along.toFixed(1)})`);
        assert.ok(r.angDeg <= 15, `${seed}: ${item.kind} no cone retrato (${r.angDeg.toFixed(1)}° ≤ 15°)`);
        if (item.kind === 'crab') assert.ok(losFree(layout, slot, item), `${seed}: LOS livre p/ caranguejo da vitrine`); // gaivota voa a 13 m: LOS é vertical, não 2D
        if (item.kind === 'crab') {
          assert.ok(r.dist <= 14, `${seed}: caranguejo reconhecível a ${r.dist.toFixed(1)} m`);
          assert.ok(item.homeR > 0 && item.homeR <= 5, `${seed}: homeR curto (${item.homeR} m)`);
        }
      }
      const gull = show.find((i) => i.kind === 'seagull');
      assert.ok(gull, `${seed}/d${density}: banda de gaivotas da vitrine presente`);
      const gr = rel(slot, gull);
      assert.ok(gr.along >= 20 && gr.along <= 50, `${seed}: gaivota baixa no corredor (along ${gr.along.toFixed(0)})`);
      assert.ok((gull.height ?? 99) <= 20, `${seed}: gaivota baixa (h=${gull.height})`);
    }
  }
});

test('Arukheea fauna: corredor povoado + carnicentas sobre o Cemitério (inclusive Low)', () => {
  for (const seed of SEEDS) {
    const layout = getWorldLayout(seed, 'Arukheea');
    const slot = slotOf(layout);
    for (const density of [1, .7]) {
      const plan = faunaPlacements(layout, 'Arukheea', { density });
      const corridor = plan.items.filter((i) => !i.showcase && !i.band && i.corridor != null);
      assert.ok(corridor.length >= 2, `${seed}/d${density}: corredor povoado (${corridor.length}; antes 0)`);
      for (const item of corridor) {
        const r = rel(slot, item);
        assert.ok(r.along > 0 && Math.hypot(item.x, item.z) < 380,
          `${seed}: ${item.kind} no corredor dentro do anel (along ${r.along.toFixed(0)})`);
      }
      const carrion = plan.items.filter((i) => i.kind === 'carrionbird');
      assert.ok(carrion.length >= 1, `${seed}/d${density}: carnicentas presentes no Low`);
    }
  }
});

test('Arukheea fauna: tamanho natural na vitrine (sem multiplicador showcase)', () => {
  const layout = getWorldLayout(SEEDS[0], 'Arukheea');
  const scene = new THREE.Scene();
  const fauna = buildFauna(scene, layout, resolveScenario('Arukheea'), { dressingFactor: .7 });
  const sizeOf = (obj) => {
    // corpo sem o disco de sombra de contato da vitrine (não é o animal)
    const box = new THREE.Box3();
    obj.traverse((o) => {
      if (o.isMesh && o.name !== 'fauna-contact-shadow') box.expandByObject(o);
    });
    const s = box.getSize(new THREE.Vector3());
    return Math.max(s.x, s.y, s.z);
  };
  const crabs = fauna.group.children.filter((c) => c.userData.species === 'crab');
  const show = crabs.filter((c) => c.userData.showcase);
  assert.equal(show.length, 2, 'vitrine de caranguejos marcada (bind não rouba)');
  const common = crabs.filter((c) => !c.userData.showcase).map(sizeOf);
  assert.ok(common.length >= 4, `caranguejos comuns no Low (${common.length})`);
  assert.ok(Math.max(...show.map(sizeOf)) <= Math.max(...common) * 1.15,
    'sem multiplicador de escala na vitrine');
  for (const c of show) {
    const dim = sizeOf(c);
    assert.ok(dim >= .05 && dim <= .8, `caranguejo em tamanho natural (${dim.toFixed(2)} m)`);
  }
});

test('Arukheea fauna: bind caça↔visual fechado no Low (sem caça invisível)', () => {
  // sim spawna 4 caranguejos caçáveis; vitrine não é bindável — Low
  // precisa de bindáveis ≥ 4 (medido: 7 total − 2 vitrine = 5).
  for (const seed of SEEDS) {
    const layout = getWorldLayout(seed, 'Arukheea');
    const plan = faunaPlacements(layout, 'Arukheea', { density: .7 });
    const bindable = plan.items.filter((i) => i.kind === 'crab' && !i.showcase && !i.band).length;
    assert.ok(bindable >= 4, `${seed}: caranguejos bindáveis no Low (${bindable} ≥ 4)`);
  }
  const layout = getWorldLayout(SEEDS[0], 'Arukheea');
  const scene = new THREE.Scene();
  const fauna = buildFauna(scene, layout, resolveScenario('Arukheea'), { dressingFactor: .7 });
  const gameAnimals = Array.from({ length: 4 }, (_, i) => (
    { id: `ga-c${i}`, species: 'crab', x: 0, z: 0, alive: true }));
  fauna.bindGameAnimals(gameAnimals);
  assert.equal(fauna.meshById.size, 4, 'toda a caça da sim tem corpo visual no Low');
  for (const mesh of fauna.meshById.values()) {
    // 2026-12-21 (Lucas): vitrine terrestre E caca atingivel — bind amarra vitrine primeiro
    assert.ok(mesh.userData.gameId != null, 'mesh amarrado a animal de gameplay');
  }
});

test('Arukheea fauna: determinismo (mesma seed/layout → mesmos placements)', () => {
  const layout = getWorldLayout(SEEDS[0], 'Arukheea');
  const a = faunaPlacements(layout, 'Arukheea', { density: .7 });
  const b = faunaPlacements(layout, 'Arukheea', { density: .7 });
  assert.deepEqual(a.items, b.items);
  assert.ok(FAUNA_PLAN, 'plano de fauna exportado');
});
