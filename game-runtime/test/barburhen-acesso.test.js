// Khaaos Run — ACESSO TOTAL A BARBURHEN (pergunta do Lucas, 2026-12-20:
// "Todos os espaços acessíveis?"). Prova medida, não impressão:
//  1. BFS 2,5D sobre os colliders REAIS (porta aberta) em 6 seeds: toda
//     casca habitável alcança centro do térreo, loot interior (raio de
//     coleta 2,6 m), mezanino e telhado das torres de sniper;
//  2. caminhada real (stepActorMovement): bunkers entram/saem, plataforma
//     da estação e coreto sobem ANDANDO pelos degraus, depósito da estação
//     entra pela plataforma, torres sobem até o telhado;
//  3. BFS global do spawn: setores, extração, 15 ZEX, 8 spawns, loot do
//     chão e interiores dos bunkers alcançáveis.
// Gaps corrigidos nesta frente: porta em beco selado contra a torre vizinha,
// mobília selando corredor/escada/interior estreito, bunker caixa sólida com
// porta pintada, plataforma/coreto só via vault, depósito da estação sólido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorldLayout, stepActorMovement, standableTop, STEP_UP, PLAYER_R } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { localPointToWorld } from '../src/game3d/interiorsPlan.js';
import { extractionZoneFor } from '../src/game3d/extraction3d.js';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {}, measureText: () => ({ width: 10 }),
  createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
}

const scenario = resolveScenario('Barburhen');
const S = Math.sqrt(5);
const input = (over = {}) => ({ dx: 0, dy: 0, sprint: false, ads: false, crouch: false, jump: false, fire: false, reload: false, interact: false, medkit: false, throw: false, gloo: false, slot: 0, ...over });
const actor = (x, z, y = 0) => ({ x, y, z, vy: 0, yaw: 0, speed: 5.2, weapon: 'g19', onGround: true, stamina: 100 });
function walk(a, tx, tz, world, { maxTicks = 900, tol = 0.9 } = {}) {
  for (let i = 0; i < maxTicks; i++) {
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    if (d < tol) return { ok: true, d, y: a.y };
    a.yaw = Math.atan2(-dx, -dz);
    stepActorMovement(a, input({ dy: -1, sprint: true }), 1 / 30, world);
  }
  return { ok: false, d: Math.hypot(tx - a.x, tz - a.z), y: a.y };
}
const worldOf = (layout) => ({ colliders: layout.colliders, floors: layout.floors, size: layout.size, scenarioId: 'Barburhen' });

// ---- BFS 2,5D sobre colliders reais (mesma gramática do movimento) ----
function index(boxes, cell = 6) {
  const m = new Map();
  for (const b of boxes) {
    const x0 = Math.floor(b.minX / cell), x1 = Math.floor(b.maxX / cell);
    const z0 = Math.floor(b.minZ / cell), z1 = Math.floor(b.maxZ / cell);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = i + ',' + j; if (!m.has(k)) m.set(k, []); m.get(k).push(b);
    }
  }
  return (x, z) => m.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)) ?? [];
}
function bfs(world, bounds, cs, starts) {
  const nearC = index(world.colliders), nearF = index(world.floors);
  const levelsAt = (x, z) => {
    const lv = [0];
    for (const f of nearF(x, z)) if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) lv.push(f.yMax);
    for (const b of nearC(x, z)) {
      const t = standableTop(b); if (t === null) continue;
      if (x >= b.minX - 0.2 && x <= b.maxX + 0.2 && z >= b.minZ - 0.2 && z <= b.maxZ + 0.2) lv.push(t);
    }
    return [...new Set(lv.map((v) => Math.round(v * 20) / 20))];
  };
  const blockedAt = (x, z, y) => nearC(x, z).some((b) => {
    if (b.noBlock) return false;
    const top = standableTop(b) ?? b.yMax;
    if (top <= y + STEP_UP + 0.01 || b.yMin >= y + 1.7 || b.yMax <= y + 0.1) return false;
    const cx = Math.max(b.minX, Math.min(x, b.maxX)), cz = Math.max(b.minZ, Math.min(z, b.maxZ));
    return Math.hypot(x - cx, z - cz) < PLAYER_R * 0.9;
  });
  const nx = Math.ceil((bounds.maxX - bounds.minX) / cs), nz = Math.ceil((bounds.maxZ - bounds.minZ) / cs);
  const seen = new Map(), q = [];
  const push = (ix, iz, y) => {
    const k = ix + ',' + iz; let s = seen.get(k);
    if (!s) { s = new Set(); seen.set(k, s); }
    const yk = Math.round(y * 20) / 20;
    if (s.has(yk)) return; s.add(yk); q.push([ix, iz, yk]);
  };
  for (const st of starts) {
    const ix = Math.floor((st.x - bounds.minX) / cs), iz = Math.floor((st.z - bounds.minZ) / cs);
    for (const y of levelsAt(st.x, st.z)) {
      if (Math.abs(y - (st.y ?? 0)) < 0.6 && !blockedAt(st.x, st.z, y)) push(ix, iz, y);
    }
  }
  let head = 0;
  while (head < q.length) {
    const [ix, iz, y] = q[head++];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const jx = ix + dx, jz = iz + dz;
      if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue;
      const x = bounds.minX + (jx + 0.5) * cs, z = bounds.minZ + (jz + 0.5) * cs;
      for (const ly of levelsAt(x, z)) {
        if (ly > y + STEP_UP + 0.01 || blockedAt(x, z, ly)) continue;
        push(jx, jz, ly);
      }
    }
  }
  return (x, z, y = null, r = 1.8) => {
    const all = new Set();
    const ix0 = Math.floor((x - r - bounds.minX) / cs), ix1 = Math.floor((x + r - bounds.minX) / cs);
    const iz0 = Math.floor((z - r - bounds.minZ) / cs), iz1 = Math.floor((z + r - bounds.minZ) / cs);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const s = seen.get(ix + ',' + iz); if (s) for (const ly of s) all.add(ly);
    }
    if (y === null) return all.size ? [...all] : null;
    for (const ly of all) if (Math.abs(ly - y) < 0.7) return ly;
    return null;
  };
}

test('toda casca de Barburhen é acessível (BFS real, 6 seeds): centro, loot, mezanino, telhado', () => {
  for (const seed of ['555', '1', '42', '99', '7', '314']) {
    const layout = getWorldLayout(seed, 'Barburhen');
    const world = worldOf(layout);
    for (const spec of layout.dressing.structures) {
      const s = layout.structures[spec.index];
      const name = `${seed} ${spec.kind}${s.canonicalId || '#' + spec.index}`;
      const door = layout.doors.find((d) => d.structIndex === spec.index);
      const start = door
        ? { x: door.x + door.nx * 2.8, z: door.z + door.nz * 2.8 }
        : { x: s.x, z: s.z - s.d / 2 - 5 };
      const ext = Math.max(s.w, s.d) / 2 + 8;
      const reached = bfs(world, { minX: s.x - ext, maxX: s.x + ext, minZ: s.z - ext, maxZ: s.z + ext }, 0.45, [start]);
      if (!spec.towerStairs) {
        assert.notEqual(reached(s.x, s.z, 0, 1.8), null, `${name}: centro do térreo alcançável`);
      }
      for (const spot of layout.interiorSpots.filter((sp) => sp.index === spec.index)) {
        const lys = reached(spot.x, spot.z, null, 2.4); // raio de coleta = 2,6 m
        const wantY = spot.mezzanine ? spot.y - 0.55 : 0;
        assert.ok(lys && lys.some((ly) => Math.abs(ly - wantY) <= 0.8),
          `${name}: loot@${spot.x},${spot.z} y${spot.y} alcançável (níveis ${lys})`);
      }
      if (spec.stairs) {
        const top = localPointToWorld(s, 0, (spec.stairs.mezzZ0 + spec.stairs.mezzZ1) / 2);
        assert.notEqual(reached(top.x, top.z, spec.stairs.height, 1.8), null, `${name}: mezanino alcançável`);
      }
      if (spec.towerStairs) {
        const top = localPointToWorld(s, 0.6, 0.6);
        assert.notEqual(reached(top.x, top.z, spec.towerStairs.roofY, 1.8), null, `${name}: telhado alcançável`);
      }
    }
  }
});

test('caminhada real: bunkers entram e saem pelo vão (2 canônicos + vitrine)', () => {
  const layout = getWorldLayout('555', 'Barburhen');
  const world = worldOf(layout);
  const spawn = { x: 179, z: 280 }, len = Math.hypot(spawn.x, spawn.z);
  const u = { x: -spawn.x / len, z: -spawn.z / len }, v = { x: -u.z, z: u.x };
  const vb = { x: spawn.x + u.x * 92 + v.x * -16, z: spawn.z + u.z * 92 + v.z * -16 };
  const bunkers = [
    ['industrial', 316, 252, 0.45], ['urbano', -125 * S, -110 * S, 2.35],
    ['vitrine', vb.x, vb.z, Math.atan2(spawn.x - vb.x, spawn.z - vb.z)],
  ];
  for (const [name, x, z, rot] of bunkers) {
    const dx = Math.sin(rot), dz = Math.cos(rot); // porta local +z
    const a = actor(x + dx * 8, z + dz * 8);
    assert.ok(walk(a, x, z, world, { tol: 1.0 }).ok, `bunker ${name}: entra`);
    assert.ok(walk(a, x + dx * 8, z + dz * 8, world, { tol: 1.2 }).ok, `bunker ${name}: sai sem prender`);
  }
});

test('caminhada real: plataforma da estação, depósito e coreto sobem ANDANDO (sem vault)', () => {
  const layout = getWorldLayout('555', 'Barburhen');
  const world = worldOf(layout);
  // plataforma norte pelos degraus do leste
  let a = actor(10, -195 * S + 16);
  let r = walk(a, 10, -195 * S + 7, world, { tol: 1.2 });
  assert.ok(r.ok && a.y >= 0.95, `plataforma alcançada andando (y=${a.y.toFixed(2)})`);
  // depósito da estação pelos degraus do oeste, alinhados à porta
  a = actor(-13, -195 * S + 16);
  r = walk(a, -13, -195 * S + 7, world, { tol: 1.0 });
  assert.ok(r.ok && a.y >= 0.95 && a.z < -195 * S + 9, `interior do depósito da estação (y=${a.y.toFixed(2)}, z=${a.z.toFixed(1)})`);
  // coreto do Parque pelos degraus da face do spawn
  const bx = -98 * S, bz = 97 * S, rot = Math.atan2(179 - bx, 280 - bz);
  a = actor(bx + Math.sin(rot) * 9, bz + Math.cos(rot) * 9);
  r = walk(a, bx, bz, world, { tol: 1.2 });
  assert.ok(r.ok && a.y >= 0.95, `coreto alcançado andando (y=${a.y.toFixed(2)})`);
});

test('caminhada real: as 10 torres de sniper sobem até o telhado (y=11)', () => {
  const layout = getWorldLayout('555', 'Barburhen');
  const world = worldOf(layout);
  for (const spec of layout.dressing.structures.filter((s) => s.towerStairs)) {
    const s = layout.structures[spec.index];
    const door = layout.doors.find((d) => d.structIndex === spec.index);
    const a = actor(door.x + door.nx * 4, door.z + door.nz * 4);
    walk(a, door.x - door.nx * 1.5, door.z - door.nz * 1.5, world, { tol: 0.7 });
    a.speed = 2.6;
    for (const f of spec.towerStairs.flights) {
      for (const stp of f.steps) {
        const p = localPointToWorld(s, (stp.x0 + stp.x1) / 2, (stp.z0 + stp.z1) / 2);
        walk(a, p.x, p.z, world, { maxTicks: 240, tol: 0.45 });
      }
    }
    const roof = localPointToWorld(s, 0.6, 0.6);
    const r = walk(a, roof.x, roof.z, world, { maxTicks: 300, tol: 1.0 });
    assert.ok(r.ok && a.y >= 10.9, `${s.canonicalId}: telhado alcançado (y=${a.y.toFixed(2)})`);
  }
});

test('BFS global do spawn: setores, extração, ZEX, spawns, loot do chão e bunkers', () => {
  const layout = getWorldLayout('555', 'Barburhen');
  const world = worldOf(layout);
  const half = layout.size / 2;
  const reached = bfs(world, { minX: -half, maxX: half, minZ: -half, maxZ: half }, 1.0, [layout.playerSpawn]);
  const ez = extractionZoneFor(scenario);
  const spots = [
    ['extração', ez.x, ez.z, 0], ['urbano', -212, -212, 0], ['distrito extração', 212, -212, 0],
    ['parque', -224, 212, 0], ['industrial', 224, 212, 0],
    ['plataforma estação', 0, -195 * S + 7, 1.0], ['lago seco', -68 * S, 122 * S, 0],
    ['bunker industrial', 316, 252, 0], ['bunker urbano', -125 * S, -110 * S, 0],
    ...layout.terminals.map((t) => [t.label, t.x, t.z, 0]),
    ...layout.spawnPoints.map((p) => [`spawn ${p.id}`, p.x, p.z, 0]),
    ...layout.lootSpots.map((l, i) => [`lootSpot${i}`, l.x, l.z, 0]),
  ];
  for (const [name, x, z, y] of spots) {
    assert.notEqual(reached(x, z, y, 2.2), null, `${name} alcançável do spawn`);
  }
});
