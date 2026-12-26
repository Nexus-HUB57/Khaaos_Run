// Khaaos Run — COLISÃO SÓLIDA (frente 2026-12-14, veredito do Lucas no
// moto g100: avatares atravessavam estruturas "como fantasmas").
// Prova: SSOT derivada nos 5 mundos, avatar não atravessa e desliza,
// desembarque/spawn livres, bots contornam, paridade sim↔sala, projéteis.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getWorldLayout, KhaaosSim3D, stepActorMovement, botSteerTarget,
  collidersNear, rayAabb, explosionDamage, stepFragProjectile, PLAYER_R,
} from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { districtDressing, SOLID_DRESSING_TYPES } from '../src/game3d/districtsPlan.js';
import { ghostTownPlacements, SOLID_GHOST_TYPES } from '../src/game3d/ghostTownPlan.js';
import { propPlacements, trafficPlacements, naturalDressingPlacements, SOLID_PROP_TYPES, SOLID_NATURAL_TYPES } from '../src/game3d/detail3d.js';
import { trainRoute, seedHashOf, platformSlotPose } from '../src/shared/zuTrain.js';
import { convoySlotPose } from '../src/shared/zuConvoy.js';
import { landingSlotPose } from '../src/shared/zuLanding.js';

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];
const actor = (x, z, over = {}) => ({
  x, y: 0, z, vy: 0, yaw: 0, speed: 5, weapon: 'g19', stamina: 100,
  onGround: true, knocked: false, dropPhase: null, ...over,
});
const input = (over = {}) => ({
  dx: 0, dy: 0, sprint: false, ads: false, crouch: false, jump: false, ...over,
});
const insideSolid = (layout, x, z, margin = PLAYER_R) => layout.colliders.some((b) =>
  b.yMin < 1 && b.yMax > 0.55 &&
  x > b.minX - margin && x < b.maxX + margin && z > b.minZ - margin && z < b.maxZ + margin);

test('SSOT: os 5 mundos derivam colliders sólidos de todas as fontes', () => {
  for (const id of WORLDS) {
    const layout = getWorldLayout('colisao-ssot', id);
    assert.ok(layout.solidColliders.length > 400, `${id}: sólidos derivados (${layout.solidColliders.length})`);
    assert.equal(layout.colliders.length, layout.placementColliders.length + layout.solidColliders.length, `${id}: física = base + derivados`);
    for (const source of ['dressing', 'props', 'natural', 'nature', 'terminal', 'interior', 'hero']) {
      assert.ok(layout.collisionCounts[source]?.colliders > 0, `${id}: fonte ${source} presente`);
    }
    if (id === 'Barburhen') assert.ok(layout.collisionCounts.ghosttown.colliders > 0, 'Barburhen: cidade fantasma sólida');
    if (['CIGKV', 'Barburhen'].includes(id)) assert.ok(layout.collisionCounts.traffic.colliders > 0, `${id}: tráfego sólido`);
    if (['CIGKV', 'Barburhen', 'Priadus'].includes(id)) assert.ok(layout.collisionCounts.station.colliders > 0, `${id}: estação sólida`);
  }
});

test('sólido é invariante por preset: Low contém exatamente os sólidos do High', () => {
  for (const id of WORLDS) {
    const scenario = resolveScenario(id);
    const layout = getWorldLayout('colisao-preset', id);
    const solidOf = (items, set, key = 'type') => items.filter((i) => set.has(i[key]));
    assert.deepEqual(
      solidOf(districtDressing(layout, scenario, { density: 0.7 }).items, SOLID_DRESSING_TYPES),
      solidOf(districtDressing(layout, scenario, { density: 1 }).items, SOLID_DRESSING_TYPES),
      `${id}: dressing sólido low == high`);
    assert.deepEqual(
      solidOf(propPlacements(layout, { density: 0.45 }), SOLID_PROP_TYPES),
      solidOf(propPlacements(layout, { density: 1 }), SOLID_PROP_TYPES),
      `${id}: props sólidos low == high`);
    assert.deepEqual(trafficPlacements(layout, { density: 0.45 }), trafficPlacements(layout, { density: 1 }),
      `${id}: tráfego invariante`);
    const nat = { seed: `${id}:ground` };
    assert.deepEqual(
      solidOf(naturalDressingPlacements(layout, { ...nat, density: 0.5 }), SOLID_NATURAL_TYPES),
      solidOf(naturalDressingPlacements(layout, { ...nat, density: 1 }), SOLID_NATURAL_TYPES),
      `${id}: natural sólido low == high`);
  }
  const layout = getWorldLayout('colisao-preset', 'Barburhen');
  assert.deepEqual(
    ghostTownPlacements(layout, { density: 0.7 }).items.filter((i) => SOLID_GHOST_TYPES.has(i.kind)),
    ghostTownPlacements(layout, { density: 1 }).items.filter((i) => SOLID_GHOST_TYPES.has(i.kind)),
    'Barburhen: cerca/poste/tábuas invariantes');
});

test('estrutura rotacionada 90°: collider troca w↔d como o visual', () => {
  let checked = 0;
  for (const id of WORLDS) {
    const layout = getWorldLayout('colisao-rot', id);
    for (const s of layout.structures) {
      if (!s.rot || s.w === s.d || (s.yMin ?? 0) > 0) continue;
      const box = layout.baseColliders.find((b) =>
        Math.abs((b.minX + b.maxX) / 2 - s.x) < 0.01 && Math.abs((b.minZ + b.maxZ) / 2 - s.z) < 0.01 &&
        Math.abs((b.maxX - b.minX) - s.d) < 0.01 && Math.abs((b.maxZ - b.minZ) - s.w) < 0.01);
      if (box) checked++;
    }
  }
  assert.ok(checked >= 10, `colliders rotacionados conferidos (${checked})`);
  // canônicos de Barburhen: rot 0 forçada ANTES do collider (hospital 18×13)
  const layout = getWorldLayout('colisao-rot', 'Barburhen');
  const h1 = layout.structures.find((s) => s.canonicalId === 'H1');
  assert.equal(h1.rot, 0);
  assert.ok(layout.baseColliders.some((b) =>
    Math.abs(b.maxX - b.minX - 18) < 0.01 && Math.abs(b.maxZ - b.minZ - 13) < 0.01 &&
    Math.abs((b.minX + b.maxX) / 2 - h1.x) < 0.01), 'H1 collider 18×13 = visual');
});

test('avatar não atravessa estrutura representativa em cada mundo e desliza', () => {
  const heroKind = {
    CIGKV: 'hero:officerHouse', Barburhen: 'hero:tank', Priadus: 'hero:templeStatue',
    Ckesalth: 'hero:bedouinTent', Arukheea: 'hero:cellWing',
  };
  for (const id of WORLDS) {
    const layout = getWorldLayout('colisao-avatar', id);
    const world = { colliders: layout.colliders, floors: layout.floors, size: layout.size };
    const box = layout.solidColliders.find((b) => b.kind === heroKind[id] && b.yMin === 0);
    assert.ok(box, `${id}: collider ${heroKind[id]} existe`);
    const cx = (box.minX + box.maxX) / 2, cz = (box.minZ + box.maxZ) / 2;
    // aproxima pelo lado livre mais próximo (busca determinística de direção)
    let placed = null;
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) {
      const len = Math.hypot(dx, dz);
      const sx = cx + (dx / len) * ((box.maxX - box.minX) / 2 + 4);
      const sz = cz + (dz / len) * ((box.maxZ - box.minZ) / 2 + 4);
      if (!insideSolid(layout, sx, sz, 0.2)) { placed = { sx, sz, dx: -dx / len, dz: -dz / len }; break; }
    }
    assert.ok(placed, `${id}: lado de aproximação livre`);
    const a = actor(placed.sx, placed.sz);
    // yaw p/ andar na direção (dx,dz): frente = (-sin yaw, -cos yaw)
    a.yaw = Math.atan2(-placed.dx, -placed.dz);
    for (let i = 0; i < 240; i++) {
      stepActorMovement(a, input({ dy: -1 }), 1 / 30, world);
      assert.ok(!(a.x > box.minX + 0.05 && a.x < box.maxX - 0.05 && a.z > box.minZ + 0.05 && a.z < box.maxZ - 0.05),
        `${id}: avatar nunca dentro de ${heroKind[id]} (tick ${i})`);
    }
    assert.ok(Math.hypot(a.x - placed.sx, a.z - placed.sz) > 2, `${id}: avatar andou até a estrutura`);
  }
  // deslizamento: diagonal contra parede longa avança tangencialmente
  const world = {
    colliders: [{ minX: -10, maxX: 10, minZ: -1, maxZ: 1, yMin: 0, yMax: 3, kind: 'wall' }],
    floors: [], size: 400,
  };
  const a = actor(-6, -4);
  a.yaw = Math.atan2(-0.7, -0.7); // direção (+0.7,+0.7): contra a parede e ao longo dela
  for (let i = 0; i < 90; i++) stepActorMovement(a, input({ dy: -1 }), 1 / 30, world);
  assert.ok(a.z <= -1 - PLAYER_R + 0.05, `não penetra a parede (z=${a.z.toFixed(2)})`);
  assert.ok(a.x > 2, `deslizou ao longo da parede (x=${a.x.toFixed(2)})`);
});

test('desembarque e spawn livres nos 5 mundos (grades completas)', () => {
  for (const id of WORLDS) {
    for (const seed of ['colisao-spawn', 'seed-42']) {
      const layout = getWorldLayout(seed, id);
      const route = trainRoute(layout.playerSpawn, seedHashOf(layout.seed));
      assert.equal(insideSolid(layout, layout.playerSpawn.x, layout.playerSpawn.z), false, `${id}/${seed}: playerSpawn livre`);
      for (const p of layout.botSpawns) assert.equal(insideSolid(layout, p.x, p.z), false, `${id}/${seed}: botSpawn livre`);
      for (const p of layout.spawnPoints ?? []) assert.equal(insideSolid(layout, p.x, p.z), false, `${id}/${seed}: spawnPoint ${p.id} livre`);
      const convoy = id === 'Ckesalth';
      const landing = id === 'Arukheea';
      const wagons = convoy ? 5 : 10, seats = convoy ? 20 : 10;
      for (let w = 0; w < wagons; w++) for (let s = 0; s < seats; s++) {
        const pose = landing
          ? landingSlotPose(route, w, s, w === 0 && s === 0 ? 0 : 35)
          : convoy
            ? convoySlotPose(route, w, s, w === 0 && s === 0 ? 0 : 35)
            : platformSlotPose(route, w, s, w === 0 && s === 0 ? 0 : 35);
        assert.equal(insideSolid(layout, pose.x, pose.z), false, `${id}/${seed}: slot ${w}/${s} livre`);
      }
    }
  }
});

test('bot contorna parede longa e alcança o alvo (sem ficar preso)', () => {
  const world = {
    colliders: [{ minX: -1, maxX: 1, minZ: -8, maxZ: 8, yMin: 0, yMax: 3, kind: 'wall' }],
    floors: [], size: 400,
  };
  const bot = actor(-7, 0);
  bot.ai = {};
  let reached = false, maxStill = 0, last = { x: bot.x, z: bot.z }, stillT = 0;
  for (let i = 0; i < 30 * 45 && !reached; i++) {
    const steer = botSteerTarget(bot, 7, 0, world, 1 / 30);
    bot.yaw = Math.atan2(-(steer.x - bot.x), -(steer.z - bot.z));
    stepActorMovement(bot, input({ dy: -0.85 }), 1 / 30, world);
    if (Math.hypot(bot.x - last.x, bot.z - last.z) < 0.01) { stillT += 1 / 30; maxStill = Math.max(maxStill, stillT); }
    else { stillT = 0; last = { x: bot.x, z: bot.z }; }
    reached = Math.hypot(bot.x - 7, bot.z) < 1.6;
  }
  assert.ok(reached, `bot alcançou o alvo (x=${bot.x.toFixed(1)}, z=${bot.z.toFixed(1)})`);
  assert.ok(maxStill < 2.5, `bot nunca imóvel preso (máx ${maxStill.toFixed(2)}s)`);
});

test('paridade sim↔sala: mesmo layout SSOT e mesma posição final', () => {
  for (const id of WORLDS) {
    const sim = new KhaaosSim3D({ seed: 'colisao-paridade', botCount: 0, scenarioId: id });
    const room = new MatchRoom3D({ id: `col-${id}`, seed: 'colisao-paridade', capacity: 2, botFill: 0, scenarioId: id });
    assert.equal(room.world, sim.world, `${id}: sala e sim consomem o mesmo layout`);
    assert.deepEqual(room.physicsWorld.colliders.slice(0, sim.world.colliders.length), sim.world.colliders,
      `${id}: colliders estáticos idênticos`);
    const spawn = sim.world.playerSpawn;
    const a1 = actor(spawn.x, spawn.z, { yaw: 0.7 });
    const a2 = actor(spawn.x, spawn.z, { yaw: 0.7 });
    for (let i = 0; i < 300; i++) {
      const inp = input({ dy: -1, dx: Math.sin(i / 25), sprint: i % 3 === 0, jump: i === 120 });
      stepActorMovement(a1, inp, 1 / 30, sim.physicsWorld);
      stepActorMovement(a2, inp, 1 / 30, room.physicsWorld);
    }
    assert.equal(a1.x, a2.x, `${id}: x final idêntico`);
    assert.equal(a1.z, a2.z, `${id}: z final idêntico`);
    assert.equal(a1.y, a2.y, `${id}: y final idêntico`);
  }
});

test('projéteis/LOS/explosão respeitam collider derivado', () => {
  const layout = getWorldLayout('colisao-balistica', 'CIGKV');
  const box = layout.solidColliders.find((b) => b.kind === 'hero:crate');
  assert.ok(box, 'caixote do foreground sólido');
  const cx = (box.minX + box.maxX) / 2, cz = (box.minZ + box.maxZ) / 2;
  const t = rayAabb(cx - 6, 0.8, cz, 1, 0, 0, box, 12);
  assert.ok(t !== null && t < 6, 'raio bate no caixote derivado');
  const target = { x: cx + 3, y: 0, z: cz };
  const open = explosionDamage(cx - 3, 0.9, cz, target, []);
  const covered = explosionDamage(cx - 3, 0.9, cz, target, layout.colliders);
  assert.ok(covered < open, `explosão atenuada pela estrutura (${covered.toFixed(1)} < ${open.toFixed(1)})`);
  const frag = { x: cx - 2.2, y: 0.8, z: cz, vx: 21, vy: 0, vz: 0, fuse: 2 };
  let bounced = false;
  for (let i = 0; i < 30 && !bounced; i++) bounced = !!stepFragProjectile(frag, 1 / 60, layout.colliders);
  assert.ok(bounced && frag.x < box.minX + 0.1, 'granada quica no collider derivado');
});

test('broadphase devolve superconjunto dos colliders do retângulo', () => {
  const layout = getWorldLayout('colisao-broad', 'Barburhen');
  const world = { colliders: layout.colliders, floors: layout.floors, size: layout.size };
  for (const [x, z] of [[179, 280], [0, 0], [-212, -300], [100, -100]]) {
    const near = new Set(collidersNear(world, x, z, 6));
    for (const b of layout.colliders) {
      const intersects = b.maxX >= x - 6 && b.minX <= x + 6 && b.maxZ >= z - 6 && b.minZ <= z + 6;
      if (intersects) assert.ok(near.has(b), `broadphase inclui collider em (${x},${z})`);
    }
    assert.ok(near.size < layout.colliders.length / 4, `broadphase poda (${near.size}/${layout.colliders.length})`);
  }
});
