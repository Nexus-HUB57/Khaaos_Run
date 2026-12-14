// Identidade de Barburhen (2026-12-13) — veredito do Lucas no moto g(100):
// "ainda muito cinza, só tem espaços e veículos quadrados não realistas,
// torre inacessível, faltam características" + "muito artificial, sem vida,
// sem fauna e flora". Esta suíte prova, sem browser:
//   1. chão canônico (barro rachado + musgo, neve fora do kit/bioma);
//   2. cobertura de solo por setor (leitura própria, musgo dominante);
//   3. densificação 5× dentro do teto de tris do Low (baseline 205.794);
//   4. torre de sniper acessível (porta → escada → telhado, física real);
//   5. veículos com casco afilado (não mais caixa quadrada);
//   6. fauna canônica densificada (abutre/chacal/cão/rato/gaivota/mosca);
//   7. primeiro quadro: identidade mensurável ao redor do spawn real.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout, stepActorMovement } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { GROUND_BIOMES, BIOME_SURFACE_PROFILES } from '../src/game3d/textures3d.js';
import {
  districtDressing, sectorCoverPlacements, SECTOR_COVER_MIX,
} from '../src/game3d/districts3d.js';
import { interiorDressing, isSniperTower, TOWER } from '../src/game3d/interiorsPlan.js';
import { VEHICLE_PROFILES, hullGeometry, buildTrafficVehicles } from '../src/game3d/vehicles3d.js';
import { FAUNA_PLAN, faunaPlacements } from '../src/game3d/fauna3d.js';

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
const layout = getWorldLayout(SEED, 'Barburhen');
const scenario = resolveScenario('Barburhen');

test('chão canônico: barro rachado + musgo, neve fora do bioma e do kit', () => {
  assert.match(GROUND_BIOMES.Barburhen.label, /barro rachado · musgo/);
  assert.ok(GROUND_BIOMES.Barburhen.rough >= .95, 'barro fosco (sem brilho de gelo)');
  assert.ok(BIOME_SURFACE_PROFILES.Barburhen.asphalt >= .85, 'pouco asfalto e fosco (cânone)');
  const dressing = districtDressing(layout, scenario, { density: 1 });
  assert.equal(dressing.counts.snowpile ?? 0, 0, 'snowpile fora do kit');
  assert.equal(dressing.counts.snowpatch ?? 0, 0, 'snowpatch fora do kit');
  assert.ok(dressing.counts.moss >= 40, `musgo densificado (${dressing.counts.moss})`);
  assert.ok(dressing.counts.crackasphalt >= 24, `asfalto rachado densificado (${dressing.counts.crackasphalt})`);
});

test('cobertura por setor: mistura própria, Parque musgo-dominante, determinística', () => {
  const a = sectorCoverPlacements(layout, { density: 1 });
  const b = sectorCoverPlacements(layout, { density: 1 });
  assert.deepEqual(a, b, 'placements determinísticos');
  assert.ok(a.length >= 1000, `cobertura densa (${a.length} discos)`);
  const mossShare = (idx) => {
    const list = a.filter((p) => p.district === idx);
    return list.filter((p) => p.kind === 'moss').length / list.length;
  };
  assert.ok(mossShare(2) > .55, `Parque musgo dominante (${mossShare(2).toFixed(2)})`);
  assert.ok(mossShare(2) > mossShare(3), 'Parque mais musgo que Industrial');
  const oilShare = a.filter((p) => p.district === 1 && p.kind === 'oil').length
    / a.filter((p) => p.district === 1).length;
  assert.ok(oilShare > .3, `Extração com barro-óleo (${oilShare.toFixed(2)})`);
  for (const mix of Object.values(SECTOR_COVER_MIX)) {
    const asphalt = mix.find(([k]) => k === 'asphalt')?.[1] ?? 0;
    assert.ok(asphalt <= .35, 'asfalto é minoria em todo setor (cânone)');
  }
});

test('densificação 5× dentro do teto do Low (baseline 205.794 tris)', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  let tris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    tris += t * (o.isInstancedMesh ? o.count : 1);
  });
  assert.ok(tris <= 258000, `Low ${Math.round(tris)} tris ≤ teto pós-colisão (sólido invariante; medido 252627, baseline 205794)`);
  assert.ok(scene.userData.denseTreeCount >= 20, `pinheiros LOD dentro/fora dos distritos (${scene.userData.denseTreeCount})`);
  assert.ok(scene.userData.sectorCoverCount >= 700, `cobertura de setor no Low (${scene.userData.sectorCoverCount})`);
  assert.ok(scene.userData.scrubShadowEntries >= 600, `scrub de musgo (${scene.userData.scrubShadowEntries})`);
});

test('torre de sniper: 10 postos com porta, fendas, escada e loot no telhado', () => {
  const dressing = interiorDressing(layout, scenario, { density: 1 });
  const towers = dressing.structures.filter((sp) => sp.tower);
  assert.equal(towers.length, 10, 'SN1–SN10 com spec de casca');
  for (const sp of towers) {
    const s = layout.structures[sp.index];
    assert.ok(isSniperTower(s), `${s.canonicalId} é posto canônico`);
    assert.equal(sp.door.face, 'front');
    assert.equal(sp.windows.length, 3, '3 fendas de sniper');
    assert.ok(sp.windows.every((w) => w.y0 === TOWER.slitY0), 'fendas no topo');
    assert.equal(sp.towerStairs.flights.length, 4, '4 lances em caracol');
    assert.equal(sp.towerStairs.roofY, 11, 'telhado a 11 m');
  }
  const roofLoot = layout.interiorSpots.filter((p) => p.y === 11.55);
  assert.equal(roofLoot.length, 10, 'loot no telhado de cada torre');
  const doors = layout.doors.filter((d) => d.kind === 'tower');
  assert.equal(doors.length, 10, 'folha de porta em cada torre');
});

test('torre de sniper: subir pela porta até o telhado e descer (física real)', () => {
  const world = { colliders: layout.colliders, floors: layout.floors, size: layout.size };
  const sn1 = layout.structures.find((s) => s.canonicalId === 'SN1');
  const a = {
    x: sn1.x - 2.59, z: sn1.z - 7, y: 0, vy: 0, yaw: 0,
    speed: 5.2, onGround: true, stamina: 100, weapon: 'g19',
  };
  const walk = (waypoints) => {
    let wi = 0;
    for (let t = 0; t < 60 * 30 && wi < waypoints.length; t++) {
      const [lx, lz] = waypoints[wi];
      const dx = sn1.x + lx - a.x, dz = sn1.z + lz - a.z;
      if (Math.hypot(dx, dz) < .35) { wi++; continue; }
      stepActorMovement(a, { dx, dy: dz }, 1 / 60, world);
    }
    return wi;
  };
  const up = walk([[-2.59, -4.5], [-2.59, -2.6], [-2.59, 2.59], [2.59, 2.59],
    [2.59, -2.59], [-2.59, -2.59], [-2.59, -0.8], [0.6, 0.6]]);
  assert.equal(up, 8, 'chegou ao centro do telhado');
  assert.equal(a.y, 11, 'em pé na plataforma (y=11)');
  // parapeto segura: andar contra a borda leste não cai da torre
  for (let t = 0; t < 180; t++) stepActorMovement(a, { dx: 3, dy: 0 }, 1 / 60, world);
  assert.equal(a.y, 11, 'parapeto impede a queda');
  assert.ok(a.x < sn1.x + 3.5, 'continua dentro da pegada');
  const down = walk([[-2.59, -0.8], [-2.59, -2.59], [2.59, -2.59], [2.59, 2.59],
    [-2.59, 2.59], [-2.59, -6]]);
  assert.equal(down, 6, 'desceu e saiu pela porta');
  assert.equal(a.y, 0, 'de volta ao chão');
});

test('veículos: casco afilado (nariz baixo, cintura alta), não caixa quadrada', () => {
  for (const type of ['car', 'van']) {
    const p = VEHICLE_PROFILES[type];
    const g = hullGeometry(p);
    const pos = g.attributes.position;
    let noseTop = -Infinity, waistTop = -Infinity, minY = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), z = pos.getZ(i);
      if (z < -p.hull.l * .42) noseTop = Math.max(noseTop, y);
      if (Math.abs(z) < p.hull.l * .28) waistTop = Math.max(waistTop, y);
      minY = Math.min(minY, y);
    }
    assert.ok(noseTop < waistTop - .05, `${type}: nariz inclinado abaixo da cintura`);
    assert.ok(Math.abs(minY + p.hull.h / 2) < .01, `${type}: base do casco preservada`);
    assert.ok(g.attributes.normal, `${type}: normais presentes`);
  }
  const scene = new THREE.Scene();
  const stats = buildTrafficVehicles(scene, [
    { type: 'car', x: 0, z: 0, rot: 0, color: 0 },
    { type: 'van', x: 8, z: 0, rot: 1, color: 2 },
  ]);
  assert.ok(stats.drawCalls >= 24, `caixas de roda/espelhos/saias instanciados (${stats.drawCalls} draw calls p/ 2 tipos)`);
});

test('fauna canônica densificada p/ a arena 5× (vida visível)', () => {
  const plan = FAUNA_PLAN.Barburhen;
  assert.equal(plan.vulture.bands, 2, 'dois termais de abutres');
  assert.ok(plan.rat.count >= 16 && plan.jackal.count >= 6 && plan.dog.count >= 4,
    'rato/chacal/cão raivoso em contagem de arena 5×');
  const placements = faunaPlacements(layout, 'Barburhen', { density: 1 });
  const kinds = new Set(placements.species);
  for (const k of ['rat', 'seagull', 'fly', 'vulture', 'jackal', 'dog']) {
    assert.ok(kinds.has(k), `${k} presente nos placements`);
  }
  const total = placements.items.length;
  assert.ok(total >= 35, `vida ambiente total (${total} âncoras; bandos contam 1)`);
});

test('primeiro quadro: identidade mensurável ao redor do spawn real', () => {
  const spawn = layout.playerSpawn;
  const cover = sectorCoverPlacements(layout, { density: .7 })
    .filter((p) => Math.hypot(p.x - spawn.x, p.z - spawn.z) < 70);
  assert.ok(cover.length >= 60, `cobertura de setor perto do spawn (${cover.length} discos <70 m)`);
  const dressing = districtDressing(layout, scenario, { density: .7 });
  const near = [...dressing.items, ...dressing.patches]
    .filter((p) => Math.hypot(p.x - spawn.x, p.z - spawn.z) < 70);
  assert.ok(near.length >= 10, `props/patches de identidade perto do spawn (${near.length} <70 m)`);
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const chunksNear = scene.userData.grassLOD.chunks
    .filter((c) => Math.hypot(c.x - spawn.x, c.z - spawn.z) < 70);
  assert.ok(chunksNear.length >= 8, `grama cobre o spawn (antes fora do campo ±200 m; ${chunksNear.length} chunks <70 m)`);
});
