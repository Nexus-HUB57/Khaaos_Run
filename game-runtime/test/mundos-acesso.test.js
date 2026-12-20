// Khaaos Run — ACESSO TOTAL AOS QUATRO MUNDOS (frente 2026-12-20, após o
// #629 fechar Barburhen). Auditoria medida (BFS 2,5D sobre colliders reais
// + caminhada real na simulação, Low, seed 555 e variações) achou, nos
// quatro mundos, 22 falhas de casca em 10 seeds (CIGKV 8, Priadus 5,
// Ckesalth 4, Arukheea 5) em 5 classes:
//  1. container/pavilhão/ruína nascendo SOBRE casca habitável (porta,
//     centro, escada e mezanino selados) -> realocação determinística;
//  2. dressing/props/natureza nascendo DENTRO da casca ou no corredor da
//     porta (o interior oco parecia livre) -> guardas de placement;
//  3. cadeia de mobília selando o loot num bolso -> circulação do plano
//     garante também as âncoras de loot; porta nunca abre na escada;
//  4. escadaria do templo (Priadus) embutida no collider dos tiers, só
//     até o 1º terraço -> canal da escada + subida ao terraço superior;
//  5. escada/rampa da plataforma de treinamento (CIGKV) invertidas e
//     desconectadas do deck; escada da torre da vila com espelho 0,63 m
//     (> STEP_UP) -> geometria conectada e espelho caminhável.
// Este teste trava: toda casca dos 4 mundos acessível (centro, loot,
// mezanino), nenhuma estrutura sobre casca, nenhum sólido externo dentro
// de casca, heróis caminháveis e BFS global do spawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorldLayout, stepActorMovement, standableTop, STEP_UP, PLAYER_R } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { localPointToWorld, SHELL_KINDS } from '../src/game3d/interiorsPlan.js';
import { extractionZoneFor } from '../src/game3d/extraction3d.js';
import { CIGKV_TRENCH_PLAN, trenchSegments } from '../src/game3d/trenchPlan.js';
import { CIGKV_TRAINING_GROUND_PLAN } from '../src/game3d/trainingGroundPlan.js';
import { CIGKV_OFFICER_VILLAGE_PLAN, cigkvVillagePoint } from '../src/game3d/officerVillagePlan.js';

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

const WORLDS = ['CIGKV', 'Priadus', 'Ckesalth', 'Arukheea'];
const S = Math.sqrt(5);
const input = (over = {}) => ({ dx: 0, dy: 0, sprint: false, ads: false, crouch: false, jump: false, fire: false, reload: false, interact: false, medkit: false, throw: false, gloo: false, slot: 0, ...over });
const actor = (x, z, y = 0) => ({ x, y, z, vy: 0, yaw: 0, speed: 5.2, weapon: 'g19', onGround: true, stamina: 100 });
function walk(a, tx, tz, world, { maxTicks = 1200, tol = 0.9 } = {}) {
  for (let i = 0; i < maxTicks; i++) {
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    if (d < tol) return { ok: true, d, y: a.y };
    a.yaw = Math.atan2(-dx, -dz);
    stepActorMovement(a, input({ dy: -1, sprint: true }), 1 / 30, world);
  }
  return { ok: false, d: Math.hypot(tx - a.x, tz - a.z), y: a.y };
}
const worldOf = (layout, id) => ({ colliders: layout.colliders, floors: layout.floors, size: layout.size, scenarioId: id });
const framePt = (f, lx, lz) => {
  const c = Math.cos(f.rot), s = Math.sin(f.rot);
  return { x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c };
};
const corridorAt = (spawn) => {
  const len = Math.hypot(spawn.x, spawn.z) || 1;
  const u = { x: -spawn.x / len, z: -spawn.z / len }, v = { x: -u.z, z: u.x };
  return (along, side) => ({ x: spawn.x + u.x * along + v.x * side, z: spawn.z + u.z * along + v.z * side });
};
const faceSpawn = (spawn, x, z) => Math.atan2(spawn.x - x, spawn.z - z);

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

test('toda casca dos quatro mundos é acessível (BFS real, 7 seeds): centro, loot, mezanino', () => {
  for (const id of WORLDS) {
    for (const seed of ['555', '1', '7', '99', '2026', '314', '100']) {
      const layout = getWorldLayout(seed, id);
      const world = worldOf(layout, id);
      for (const spec of layout.dressing.structures) {
        const s = layout.structures[spec.index];
        const name = `${id} ${seed} ${spec.kind}#${spec.index}`;
        const door = layout.doors.find((d) => d.structIndex === spec.index);
        const start = door
          ? { x: door.x + door.nx * 2.8, z: door.z + door.nz * 2.8 }
          : { x: s.x, z: s.z - s.d / 2 - 5 };
        const ext = Math.max(s.w, s.d) / 2 + 8;
        const reached = bfs(world, { minX: s.x - ext, maxX: s.x + ext, minZ: s.z - ext, maxZ: s.z + ext }, 0.45, [start]);
        assert.notEqual(reached(s.x, s.z, 0, 1.8), null, `${name}: centro do térreo alcançável`);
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
        assert.ok(spec.items.length >= 1, `${name}: mobília presente (circulação não zerou o kit)`);
      }
    }
  }
});

test('nenhuma estrutura sobre casca e nenhum sólido externo dentro de casca (5 mundos, 3 seeds)', () => {
  const fp = (s) => {
    const fw = s.rot ? s.d : s.w, fd = s.rot ? s.w : s.d;
    return { minX: s.x - fw / 2, maxX: s.x + fw / 2, minZ: s.z - fd / 2, maxZ: s.z + fd / 2 };
  };
  for (const id of [...WORLDS, 'Barburhen']) {
    for (const seed of ['555', '7', '2026']) {
      const layout = getWorldLayout(seed, id);
      layout.structures.forEach((a, i) => {
        if ((a.yMin ?? 0) > 0.01) return;
        layout.structures.forEach((b, j) => {
          if (j <= i || (b.yMin ?? 0) > 0.01) return;
          if (!SHELL_KINDS.has(a.kind) && !SHELL_KINDS.has(b.kind)) return;
          const A = fp(a), B = fp(b);
          const pen = Math.min(
            Math.min(A.maxX, B.maxX) - Math.max(A.minX, B.minX),
            Math.min(A.maxZ, B.maxZ) - Math.max(A.minZ, B.minZ));
          assert.ok(pen <= 0.25, `${id} ${seed}: #${i}${a.kind} sobre #${j}${b.kind} (penetração ${pen.toFixed(2)} m)`);
        });
      });
      const guards = (layout.placementGuards ?? []).filter((g) => g.kind === 'shell-guard');
      assert.ok(guards.length >= 10, `${id} ${seed}: guardas de casca presentes (${guards.length})`);
      for (const c of layout.solidColliders) {
        if (!/^(dressing|props|natural|nature|traffic|ghosttown|swamp):/.test(c.kind ?? '')) continue;
        if (c.yMin >= 1.2) continue;
        const cx = (c.minX + c.maxX) / 2, cz = (c.minZ + c.maxZ) / 2;
        for (const g of guards) {
          assert.ok(!(cx > g.minX + 0.3 && cx < g.maxX - 0.3 && cz > g.minZ + 0.3 && cz < g.maxZ - 0.3),
            `${id} ${seed}: sólido externo ${c.kind} dentro de casca @${cx.toFixed(0)},${cz.toFixed(0)}`);
        }
      }
    }
  }
});

test('caminhada real: templos de Priadus sobem ao terraço superior e descem', () => {
  const layout = getWorldLayout('555', 'Priadus');
  const world = worldOf(layout, 'Priadus');
  { // templo herói (terraço superior y=9)
    const f = { x: 100 * S, z: 110 * S, rot: Math.atan2(-100, -110) };
    const a0 = framePt(f, 0, 14), a = actor(a0.x, a0.z); a.speed = 2.8;
    const mid = framePt(f, 0, 7.6); walk(a, mid.x, mid.z, world, { tol: 0.6 });
    const top = framePt(f, 0, 1.8); a.speed = 2.2;
    const r = walk(a, top.x, top.z, world, { tol: 0.55 });
    assert.ok(r.ok && a.y >= 8.9, `templo herói: terraço superior (y=${a.y.toFixed(2)})`);
    const back = framePt(f, 0, 14);
    assert.ok(walk(a, back.x, back.z, world, { tol: 1.2 }).ok && a.y < 0.3, 'templo herói: desce sem prender');
  }
  { // templo vitrine (terraço superior y=7,8)
    const at = corridorAt(layout.playerSpawn), p = at(62, 2);
    const f = { x: p.x, z: p.z, rot: faceSpawn(layout.playerSpawn, p.x, p.z) };
    const a0 = framePt(f, 0, 13), a = actor(a0.x, a0.z); a.speed = 2.8;
    const mid = framePt(f, 0, 7.2); walk(a, mid.x, mid.z, world, { tol: 0.6 });
    const top = framePt(f, 0, 2.4);
    const r = walk(a, top.x, top.z, world, { tol: 0.9 });
    assert.ok(r.ok && a.y >= 7.7, `templo vitrine: terraço superior (y=${a.y.toFixed(2)})`);
  }
  { // lago: ilha pisável; matadouro: entra e sai
    const f = { x: -125 * S, z: -125 * S, rot: 0 };
    const a = actor(f.x + 10, f.z + 2);
    assert.ok(walk(a, f.x + 4, f.z + 2, world, { tol: 0.8 }).ok && a.y >= 0.4, 'lago: ilha alcançável');
    const m = { x: -100 * S, z: 45 * S };
    const b = actor(m.x, m.z + 9);
    assert.ok(walk(b, m.x, m.z, world, { tol: 0.9 }).ok, 'matadouro: entra');
    assert.ok(walk(b, m.x, m.z + 9, world, { tol: 1.2 }).ok, 'matadouro: sai');
  }
});

test('caminhada real: prisão de Arukheea (portão, escada, platô, saída) e resort/refinaria de Ckesalth', () => {
  {
    const layout = getWorldLayout('555', 'Arukheea');
    const world = worldOf(layout, 'Arukheea');
    const at = corridorAt(layout.playerSpawn), p = at(55, 0);
    const f = { x: p.x, z: p.z, rot: faceSpawn(layout.playerSpawn, p.x, p.z) };
    const a0 = framePt(f, 1.6, 19), a = actor(a0.x, a0.z); a.speed = 2.8;
    const gate = framePt(f, 1.6, 13.8);
    assert.ok(walk(a, gate.x, gate.z, world, { tol: 0.7 }).ok, 'prisão: portão alcançável');
    const stair = framePt(f, 0, 11.5); walk(a, stair.x, stair.z, world, { tol: 0.7 });
    const top = framePt(f, 0, 6);
    const r = walk(a, top.x, top.z, world, { tol: 1.0 });
    assert.ok(r.ok && a.y >= 5.0, `prisão: platô (y=${a.y.toFixed(2)})`);
    const out = framePt(f, 1.6, 19);
    assert.ok(walk(a, out.x, out.z, world, { tol: 1.4 }).ok && a.y < 0.3, 'prisão: sai sem prender');
  }
  {
    const layout = getWorldLayout('555', 'Ckesalth');
    const world = worldOf(layout, 'Ckesalth');
    const f = { x: -70 * S, z: -130 * S, rot: 0 };
    const a = actor(f.x + 6, f.z - 13);
    assert.ok(walk(a, f.x + 6, f.z - 6, world, { tol: 0.9 }).ok && a.y >= 0.35, 'resort: piscina pisável');
    const at = corridorAt(layout.playerSpawn), p = at(77, 0);
    const vf = { x: p.x, z: p.z, rot: faceSpawn(layout.playerSpawn, p.x, p.z) };
    const b0 = framePt(vf, 0, 14), b = actor(b0.x, b0.z);
    // linha baixa de oleoduto sela a frente (design); entrada pelas laterais
    let w = framePt(vf, 15, 10); walk(b, w.x, w.z, world, { tol: 1.2 });
    w = framePt(vf, 15, 0); walk(b, w.x, w.z, world, { tol: 1.2 });
    const c = framePt(vf, 6, 4);
    assert.ok(walk(b, c.x, c.z, world, { tol: 1.2 }).ok, 'refinaria vitrine: interior do pad alcançável');
  }
});

test('caminhada real: CIGKV — trincheiras, plataforma de treinamento e torre da vila', () => {
  const layout = getWorldLayout('555', 'CIGKV');
  const world = worldOf(layout, 'CIGKV');
  for (const line of CIGKV_TRENCH_PLAN.lines) {
    const seg = trenchSegments(line)[1];
    const cx = (seg.ax + seg.bx) / 2, cz = (seg.az + seg.bz) / 2;
    const a = actor(cx - seg.front.x * 7, cz - seg.front.z * 7);
    assert.ok(walk(a, cx, cz, world, { tol: 1.0 }).ok, `trincheira ${line.id}: entra`);
    assert.ok(walk(a, cx - seg.front.x * 7, cz - seg.front.z * 7, world, { tol: 1.4 }).ok, `trincheira ${line.id}: sai`);
  }
  {
    const pf = CIGKV_TRAINING_GROUND_PLAN.course.platform;
    const a = actor(pf.stairX - 2.5, pf.z); a.speed = 2.8;
    const r = walk(a, pf.x, pf.z, world, { tol: 1.2 });
    assert.ok(r.ok && a.y >= pf.deckY - 0.3, `treinamento: deck pela escada oeste (y=${a.y.toFixed(2)})`);
    const b = actor(pf.x + pf.w / 2 + 8.5, pf.z); b.speed = 2.8;
    const r2 = walk(b, pf.x, pf.z, world, { tol: 1.2 });
    assert.ok(r2.ok && b.y >= pf.deckY - 0.3, `treinamento: deck pela rampa leste (y=${b.y.toFixed(2)})`);
  }
  {
    const plan = CIGKV_OFFICER_VILLAGE_PLAN, tw = plan.tower;
    const c = cigkvVillagePoint(plan, tw.t, tw.side);
    const f = { x: c.x, z: c.z, rot: Math.atan2(plan.dir.x, plan.dir.z) };
    const railOff = (tw.footprint + .7) / 2 - .06;
    const a0 = framePt(f, -(railOff + 3.4), 0), a = actor(a0.x, a0.z); a.speed = 2.4;
    for (let i = 0; i < 14; i++) {
      const p = framePt(f, -(railOff + 2.6 * (1 - i / 13)), 0);
      walk(a, p.x, p.z, world, { maxTicks: 240, tol: 0.4 });
    }
    const r = walk(a, c.x, c.z, world, { tol: 1.2 });
    assert.ok(r.ok && a.y >= tw.platformY - 0.2, `torre da vila: plataforma (y=${a.y.toFixed(2)})`);
  }
});

test('BFS global do spawn (seed 555): distritos, extração, ZEX, spawns de bot e loot do chão', () => {
  for (const id of WORLDS) {
    const layout = getWorldLayout('555', id);
    const world = worldOf(layout, id);
    const half = layout.size / 2;
    const reached = bfs(world, { minX: -half, maxX: half, minZ: -half, maxZ: half }, 1.0, [layout.playerSpawn]);
    const ez = extractionZoneFor(resolveScenario(id));
    const spots = [
      // pátio de extração: ponto do anel do pad (o centro do CIGKV é o monolito)
      ['extração', ez.x + ez.padRadius * 0.7, ez.z, 0],
      ...layout.districts.map((d) => [`distrito ${d.name}`, d.cx + 14, d.cz, 0]),
      ...layout.terminals.map((t) => [t.label, t.x, t.z, 0]),
      ...layout.botSpawns.map((p, i) => [`botSpawn${i}`, p.x, p.z, 0]),
      ...layout.lootSpots.map((l, i) => [`lootSpot${i}`, l.x, l.z, 0]),
    ];
    for (const [name, x, z, y] of spots) {
      assert.notEqual(reached(x, z, y, 2.2), null, `${id}: ${name} alcançável do spawn`);
    }
  }
});
