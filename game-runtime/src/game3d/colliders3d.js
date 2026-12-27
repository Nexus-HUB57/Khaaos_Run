// Khaaos Run — SSOT PURA de colliders sólidos derivados (frente colisão
// 2026-12-14, veredito do Lucas: avatares atravessavam estruturas "como
// fantasmas"). Sem THREE: sim offline, MatchRoom3D autoritativa e predição
// do cliente consomem o MESMO layout (getWorldLayout em sim3d.js), logo a
// mesma lista de AABBs — paridade por construção, não por cópia.
//
// Princípio: geometria sólida de gameplay é INVARIANTE por preset gráfico.
// Os planos puros (districtsPlan/ghostTownPlan/naturePlan/detail3d) geram o
// conjunto completo; o visual fatia só o não-sólido por density (prefixo),
// então todo collider daqui tem mesh visível em qualquer tier — nada de
// parede invisível no Low, nada de fantasma no High. Exceção medida:
// árvores/pedras de natureza além do prefixo Low (floresta invariante
// estouraria o teto de tris do Low em Priadus) — pendência em COLISAO.md.
//
// Retângulos rotacionados viram grade de AABBs (célula ≤2,4 m): aproxima o
// OBB sem custo de OBB no passo quente e preserva o deslizamento tangencial
// do circlePushAabb. Círculos grandes viram cruz de dois retângulos
// (octógono grosseiro). Plataformas/degraus viram `floors` pisáveis.
import { districtDressing, SOLID_DRESSING_TYPES, DRESSING_SCALE } from './districtsPlan.js';
import { CIGKV_OFFICER_VILLAGE_PLAN, cigkvVillagePoint } from './officerVillagePlan.js';
import { CIGKV_TRENCH_PLAN, trenchSegments } from './trenchPlan.js'; // Frente B — trincheiras (plano puro, SSOT visual+collider)
import { CIGKV_TRAINING_GROUND_PLAN, trainingTargets } from './trainingGroundPlan.js'; // Frente C — campo de treinamento (mesma SSOT do visual)
import { VALE_MIRANTE_PLAN, VALE_F1_PLAN, valeParapetSegments } from './valeMirantePlan.js'; // Vale F1 — parapeito/mastro/placa (mesma SSOT do visual)
import { ghostTownPlacements, SOLID_GHOST_TYPES } from './ghostTownPlan.js';
import { priadusSwampPlacements, SOLID_SWAMP_TYPES } from './priadusSwampPlan.js';
import { naturePlacements, natureCounts, NATURE_LOW } from './naturePlan.js';
import { propPlacements, trafficPlacements, naturalDressingPlacements } from './detail3d.js';
import { localPointToWorld, SHELL_KINDS } from './interiorsPlan.js';
import { linearScaleFor } from './safeZone.js'; // Fases 12.2/12.3 — heróis de Priadus/Ckesalth escalam em par com worldmarks3d
import { trainRoute, seedHashOf } from '../shared/zuTrain.js';
import { CRAFT_BEACH_LATERAL_M } from '../shared/zuLanding.js';

const SQRT1_2 = Math.SQRT1_2;
const isAxisAligned = (rot) => {
  const a = Math.abs(((rot % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2));
  return a < 1e-6 || Math.PI / 2 - a < 1e-6;
};
// ponto local (lx,lz) de um frame com rotation.y=rot -> mundo (convenção Three)
const framePoint = (f, lx, lz) => {
  const c = Math.cos(f.rot ?? 0), s = Math.sin(f.rot ?? 0);
  return { x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c };
};
// SAT entre polígonos convexos (cantos [{x,z}]) — proteção de spawn/porta.
function polysOverlap(a, b) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const ax = -(q.z - p.z), az = q.x - p.x;
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const v of a) { const d = v.x * ax + v.z * az; if (d < minA) minA = d; if (d > maxA) maxA = d; }
      for (const v of b) { const d = v.x * ax + v.z * az; if (d < minB) minB = d; if (d > maxB) maxB = d; }
      if (maxA < minB || maxB < minA) return false;
    }
  }
  return true;
}
const boxCorners = (b) => [
  { x: b.minX, z: b.minZ }, { x: b.maxX, z: b.minZ },
  { x: b.maxX, z: b.maxZ }, { x: b.minX, z: b.maxZ },
];
const obbCorners = (cx, cz, ux, uz, hu, hv) => {
  const vx = -uz, vz = ux;
  return [
    { x: cx + ux * hu + vx * hv, z: cz + uz * hu + vz * hv },
    { x: cx + ux * hu - vx * hv, z: cz + uz * hu - vz * hv },
    { x: cx - ux * hu - vx * hv, z: cz - uz * hu - vz * hv },
    { x: cx - ux * hu + vx * hv, z: cz - uz * hu + vz * hv },
  ];
};


function slotFrameFor(layout, scenario) {
  const spawn = layout.playerSpawn ?? scenario.playerSpawn ?? { x: 0, z: 0 };
  const mode = scenario.zuIngress?.mode ?? 'train';
  const route = trainRoute(spawn, seedHashOf(layout.seed));
  const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
  const len = Math.hypot(dx, dz) || 1;
  const ru = { x: dx / len, z: dz / len };
  if (mode === 'landing') {
    // Desembarque naval: um retângulo pequeno por lancha (grade 2×5 em
    // frente à rampa + folga dos bots +35 m) — proteger o leque inteiro
    // com um retângulo só realocava estruturas demais e mudava a cena.
    const rv = { x: -ru.z, z: ru.x };
    const rects = [];
    for (const lat of CRAFT_BEACH_LATERAL_M) {
      const arcBack = 6 + Math.abs(lat) * 0.18;
      for (const off of [0, 35]) {
        const along = -arcBack + 10.2 + off;
        rects.push(obbCorners(
          spawn.x + ru.x * along + rv.x * lat,
          spawn.z + ru.z * along + rv.z * lat,
          ru.x, ru.z, 3.2, 5.2));
      }
    }
    return { spawn, mode, route, ru, rects };
  }
  const halfAlong = mode === 'convoy' ? 17.7 : 8.7;
  const halfLat = mode === 'convoy' ? 5.4 : 11.4;
  const rects = [0, 35].map((off) => obbCorners(
    spawn.x + ru.x * off, spawn.z + ru.z * off, ru.x, ru.z, halfAlong, halfLat));
  return { spawn, mode, route, ru, rects };
}

/**
 * Estrutura do layout base nascendo sobre a grade de desembarque (jogador
 * ou bots +35 m) é REALOCADA deterministicamente antes do ocamento —
 * visual, collider e interior nascem juntos no lugar novo. Sem isso o bot
 * desembarcava dentro de container/muro (medido: Barburhen/Arukheea).
 * Canônicas nunca movem (registradas em `unresolved`).
 */
export function relocateStructuresFromSlots(layout, scenario) {
  const { spawn, rects } = slotFrameFor(layout, scenario);
  const moved = [], unresolved = [];
  const footprint = (s, x = s.x, z = s.z) => {
    const fw = s.rot ? s.d : s.w, fd = s.rot ? s.w : s.d;
    return { minX: x - fw / 2, maxX: x + fw / 2, minZ: z - fd / 2, maxZ: z + fd / 2, fw, fd };
  };
  const hitsSlot = (box, pad = 0.5) => {
    const corners = boxCorners({
      minX: box.minX - pad, maxX: box.maxX + pad,
      minZ: box.minZ - pad, maxZ: box.maxZ + pad,
    });
    return rects.some((r) => polysOverlap(corners, r));
  };
  const lim = (layout.size ?? 400) / 2 - 10;
  layout.structures.forEach((s, idx) => {
    if ((s.yMin ?? 0) > 0.01) return; // andar superior segue o térreo
    if (!hitsSlot(footprint(s))) return;
    if (s.canonicalType) { unresolved.push({ index: idx, kind: s.kind, canonicalId: s.canonicalId }); return; }
    const followers = layout.structures
      .map((o, oi) => ({ o, oi }))
      .filter(({ o }) => (o.yMin ?? 0) > 0.01 && Math.hypot(o.x - s.x, o.z - s.z) < 3.5);
    let placed = null;
    for (let ring = 6; ring <= 78 && !placed; ring += 6) {
      for (let k = 0; k < 24 && !placed; k++) {
        const a = (k / 24) * Math.PI * 2 + idx * 0.31;
        const x = s.x + Math.cos(a) * ring, z = s.z + Math.sin(a) * ring;
        if (Math.abs(x) > lim || Math.abs(z) > lim) continue;
        const box = footprint(s, x, z);
        if (hitsSlot(box, 1.2)) continue;
        const overlaps = layout.structures.some((o, oi) => {
          if (oi === idx || (o.yMin ?? 0) > 0.01) return false;
          const ob = footprint(o);
          return box.minX - 1 < ob.maxX && box.maxX + 1 > ob.minX &&
            box.minZ - 1 < ob.maxZ && box.maxZ + 1 > ob.minZ;
        });
        if (overlaps) continue;
        const coversPoint = [spawn, ...(layout.terminals ?? []), ...(layout.spawnPoints ?? [])]
          .some((pt) => pt.x > box.minX - 2 && pt.x < box.maxX + 2 && pt.z > box.minZ - 2 && pt.z < box.maxZ + 2);
        if (coversPoint) continue;
        // fora do corredor de identidade spawn->centro (vitrine/heróis):
        // estrutura realocada não pode cair sobre o primeiro quadro
        const segLen2 = spawn.x * spawn.x + spawn.z * spawn.z || 1;
        const tSeg = Math.max(0, Math.min(1, (x * spawn.x + z * spawn.z) / segLen2));
        const distCorridor = Math.hypot(x - spawn.x * tSeg, z - spawn.z * tSeg);
        if (distCorridor < 16 + Math.max(box.fw, box.fd) / 2) continue;
        placed = { x, z };
      }
    }
    if (!placed) { unresolved.push({ index: idx, kind: s.kind }); return; }
    const dx = placed.x - s.x, dz = placed.z - s.z;
    const apply = (o, oi) => {
      o.x = +(o.x + dx).toFixed(2); o.z = +(o.z + dz).toFixed(2);
      const c = layout.colliders[oi];
      if (c) {
        const fw = o.rot ? o.d : o.w, fd = o.rot ? o.w : o.d;
        c.minX = o.x - fw / 2; c.maxX = o.x + fw / 2;
        c.minZ = o.z - fd / 2; c.maxZ = o.z + fd / 2;
      }
    };
    apply(s, idx);
    followers.forEach(({ o, oi }) => apply(o, oi));
    moved.push({ index: idx, kind: s.kind, dx: +dx.toFixed(1), dz: +dz.toFixed(1) });
  });
  return { moved, unresolved };
}

/**
 * Estrutura nascendo SOBRE uma casca habitável (container dentro do galpão
 * selando porta/escada/mezanino, pavilhão/ruína de ligação dentro de outra
 * casca — auditoria de acesso dos quatro mundos, 2026-12-20) é REALOCADA
 * deterministicamente antes do ocamento: visual, collider e interior nascem
 * juntos no lugar novo, contagem e rng intactos. Canônicas nunca movem;
 * entre duas cascas move a mais tardia, entre casca e sólido move o sólido.
 */
export function relocateOverlappingStructures(layout, scenario) {
  const { spawn, rects } = slotFrameFor(layout, scenario);
  const moved = [], unresolved = [];
  const footprint = (s, x = s.x, z = s.z) => {
    const fw = s.rot ? s.d : s.w, fd = s.rot ? s.w : s.d;
    return { minX: x - fw / 2, maxX: x + fw / 2, minZ: z - fd / 2, maxZ: z + fd / 2, fw, fd };
  };
  const pen = (a, b) => Math.min(
    Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX),
    Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ));
  const isShell = (s) => SHELL_KINDS.has(s.kind);
  const lim = (layout.size ?? 400) / 2 - 10;
  const segLen2 = spawn.x * spawn.x + spawn.z * spawn.z || 1;
  // pares sobrepostos envolvendo casca (penetração real > 0,25 m nos 2 eixos)
  const movers = new Set();
  layout.structures.forEach((a, i) => {
    if ((a.yMin ?? 0) > 0.01) return;
    layout.structures.forEach((b, j) => {
      if (j <= i || (b.yMin ?? 0) > 0.01) return;
      if (!isShell(a) && !isShell(b)) return;
      if (pen(footprint(a), footprint(b)) <= 0.25) return;
      let mover = isShell(a) && !isShell(b) ? j : isShell(b) && !isShell(a) ? i : j;
      if (layout.structures[mover].canonicalType) mover = mover === i ? j : i;
      if (!layout.structures[mover].canonicalType) movers.add(mover);
    });
  });
  for (const idx of [...movers].sort((p, q) => p - q)) {
    const s = layout.structures[idx];
    // já resolvido por um movimento anterior deste laço?
    const stillBad = layout.structures.some((o, oi) => oi !== idx && (o.yMin ?? 0) <= 0.01
      && (isShell(s) || isShell(o)) && pen(footprint(s), footprint(o)) > 0.25);
    if (!stillBad) continue;
    const followers = layout.structures
      .map((o, oi) => ({ o, oi }))
      .filter(({ o }) => (o.yMin ?? 0) > 0.01 && Math.hypot(o.x - s.x, o.z - s.z) < 3.5);
    let placed = null;
    for (let ring = 3; ring <= 72 && !placed; ring += 3) {
      for (let k = 0; k < 32 && !placed; k++) {
        const a = (k / 32) * Math.PI * 2 + idx * 0.31;
        const x = s.x + Math.cos(a) * ring, z = s.z + Math.sin(a) * ring;
        if (Math.abs(x) > lim || Math.abs(z) > lim) continue;
        const box = footprint(s, x, z);
        const corners = boxCorners({
          minX: box.minX - 1.2, maxX: box.maxX + 1.2,
          minZ: box.minZ - 1.2, maxZ: box.maxZ + 1.2,
        });
        if (rects.some((r) => polysOverlap(corners, r))) continue;
        const overlaps = layout.structures.some((o, oi) => {
          if (oi === idx || (o.yMin ?? 0) > 0.01) return false;
          const ob = footprint(o);
          return box.minX - 1 < ob.maxX && box.maxX + 1 > ob.minX &&
            box.minZ - 1 < ob.maxZ && box.maxZ + 1 > ob.minZ;
        });
        if (overlaps) continue;
        const coversPoint = [spawn, ...(layout.terminals ?? []), ...(layout.spawnPoints ?? [])]
          .some((pt) => pt.x > box.minX - 2 && pt.x < box.maxX + 2 && pt.z > box.minZ - 2 && pt.z < box.maxZ + 2);
        if (coversPoint) continue;
        const tSeg = Math.max(0, Math.min(1, (x * spawn.x + z * spawn.z) / segLen2));
        if (Math.hypot(x - spawn.x * tSeg, z - spawn.z * tSeg) < 16 + Math.max(box.fw, box.fd) / 2) continue;
        placed = { x, z };
      }
    }
    if (!placed) { unresolved.push({ index: idx, kind: s.kind }); continue; }
    const dx = placed.x - s.x, dz = placed.z - s.z;
    const apply = (o, oi) => {
      o.x = +(o.x + dx).toFixed(2); o.z = +(o.z + dz).toFixed(2);
      const c = layout.colliders[oi];
      if (c) {
        const fw = o.rot ? o.d : o.w, fd = o.rot ? o.w : o.d;
        c.minX = o.x - fw / 2; c.maxX = o.x + fw / 2;
        c.minZ = o.z - fd / 2; c.maxZ = o.z + fd / 2;
      }
    };
    apply(s, idx);
    followers.forEach(({ o, oi }) => apply(o, oi));
    moved.push({ index: idx, kind: s.kind, dx: +dx.toFixed(1), dz: +dz.toFixed(1) });
  }
  return { moved, unresolved };
}

/**
 * Deriva colliders/floors sólidos de todos os placements existentes.
 * @param layout layout com placementColliders/doors/dressing já anexados
 * @param scenario resolveScenario(id)
 * @returns {{colliders, floors, counts, excluded, relocated}}
 */
export function deriveSolidColliders(layout, scenario) {
  const colliders = [], floors = [], excluded = [];
  const counts = {};
  const bump = (source, field) => {
    counts[source] ??= { colliders: 0, floors: 0, excluded: 0 };
    counts[source][field]++;
  };
  const { spawn, mode, ru, rects: slotRects } = slotFrameFor(layout, scenario);
  const doorRects = (layout.doors ?? []).map((d) => {
    const tx = -d.nz, tz = d.nx; // tangente da parede
    return obbCorners(d.x + d.nx * 1.35, d.z + d.nz * 1.35, tx, tz, d.w / 2 + 0.55, 1.45);
  });
  const terminals = layout.terminals ?? [];
  const spawnPoints = layout.spawnPoints ?? [];

  // Um segmento derivado nunca pode nascer cobrindo slot de desembarque,
  // corredor de porta, terminal ZEX ou spawn point canônico: o segmento é
  // omitido e REGISTRADO (excluded) — ghost parcial auditável, nunca
  // spawn preso. Mobília interior é isenta (vive dentro da casca, o plano
  // de interiores já evita corredor da porta/escada).
  const protectionReason = (source, box) => {
    if (source === 'interior') return null;
    if (box.yMin >= 1.2) return null; // aéreo não prende ninguém no chão
    const corners = boxCorners(box);
    for (const rect of slotRects) if (polysOverlap(corners, rect)) return 'slot';
    for (const rect of doorRects) if (polysOverlap(corners, rect)) return 'door';
    if (source !== 'terminal') {
      for (const t of terminals) {
        const cx = Math.max(box.minX, Math.min(t.x, box.maxX));
        const cz = Math.max(box.minZ, Math.min(t.z, box.maxZ));
        if (Math.hypot(t.x - cx, t.z - cz) < 1.15) return 'terminal';
      }
    }
    for (const p of spawnPoints) {
      const cx = Math.max(box.minX, Math.min(p.x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(p.z, box.maxZ));
      if (Math.hypot(p.x - cx, p.z - cz) < 1.0) return 'spawnPoint';
    }
    return null;
  };

  const pushBox = (source, kind, cx, cz, w, d, rot, yMin, yMax) => {
    const f = { x: cx, z: cz, rot };
    const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
      .map(([lx, lz]) => framePoint(f, lx, lz));
    const box = {
      minX: Math.min(...corners.map((p) => p.x)), maxX: Math.max(...corners.map((p) => p.x)),
      minZ: Math.min(...corners.map((p) => p.z)), maxZ: Math.max(...corners.map((p) => p.z)),
      yMin, yMax, kind: `${source}:${kind}`,
    };
    const reason = protectionReason(source, box);
    if (reason) { bump(source, 'excluded'); excluded.push({ source, kind, reason, x: +cx.toFixed(2), z: +cz.toFixed(2) }); return; }
    colliders.push(box); bump(source, 'colliders');
  };
  // retângulo rotacionado -> grade de AABBs (exato se axis-aligned)
  const addRect = (source, kind, cx, cz, w, d, rot = 0, yMin = 0, yMax = 1, opts = {}) => {
    if (!(w > 0 && d > 0 && yMax > yMin)) return;
    const maxSeg = opts.maxSeg ?? (yMin >= 2 ? 6 : 2.4);
    const nx = isAxisAligned(rot) ? 1 : Math.max(1, Math.ceil(w / maxSeg));
    const nz = isAxisAligned(rot) ? 1 : Math.max(1, Math.ceil(d / maxSeg));
    const f = { x: cx, z: cz, rot };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const lx = -w / 2 + (i + 0.5) * (w / nx), lz = -d / 2 + (j + 0.5) * (d / nz);
      if (opts.skipLocal?.(lx, lz)) continue;
      const p = framePoint(f, lx, lz);
      pushBox(source, kind, p.x, p.z, w / nx, d / nz, rot, yMin, yMax);
    }
  };
  const addCircle = (source, kind, cx, cz, r, yMin = 0, yMax = 1, rot = 0) => {
    if (!(r > 0)) return;
    if (r <= 0.55) { pushBox(source, kind, cx, cz, r * 2, r * 2, rot, yMin, yMax); return; }
    addRect(source, kind, cx, cz, r * 2, r * 2 * SQRT1_2, rot, yMin, yMax);
    addRect(source, kind, cx, cz, r * 2 * SQRT1_2, r * 2, rot, yMin, yMax);
  };
  const pushFloor = (source, kind, cx, cz, w, d, rot, yMax) => {
    const f = { x: cx, z: cz, rot };
    const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
      .map(([lx, lz]) => framePoint(f, lx, lz));
    floors.push({
      minX: Math.min(...corners.map((p) => p.x)), maxX: Math.max(...corners.map((p) => p.x)),
      minZ: Math.min(...corners.map((p) => p.z)), maxZ: Math.max(...corners.map((p) => p.z)),
      yMax, kind: `${source}:${kind}`,
    });
    bump(source, 'floors');
  };
  const addFloorRect = (source, kind, cx, cz, w, d, rot = 0, yMax = 0.5) => {
    const maxSeg = yMax > 3 ? 6 : 3;
    const nx = isAxisAligned(rot) ? 1 : Math.max(1, Math.ceil(w / maxSeg));
    const nz = isAxisAligned(rot) ? 1 : Math.max(1, Math.ceil(d / maxSeg));
    const f = { x: cx, z: cz, rot };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const p = framePoint(f, -w / 2 + (i + 0.5) * (w / nx), -d / 2 + (j + 0.5) * (d / nz));
      pushFloor(source, kind, p.x, p.z, w / nx, d / nz, rot, yMax);
    }
  };
  const addFloorCircle = (source, kind, cx, cz, r, yMax, rot = 0) => {
    if (r <= 0.8) { pushFloor(source, kind, cx, cz, r * 2, r * 2, rot, yMax); return; }
    addFloorRect(source, kind, cx, cz, r * 2, r * 2 * SQRT1_2, rot, yMax);
    addFloorRect(source, kind, cx, cz, r * 2 * SQRT1_2, r * 2, rot, yMax);
  };
  // helpers em frame local (heróis/vitrines/estação/mobília)
  const rectIn = (source, kind, f, lx, lz, w, d, yMin, yMax, drot = 0, opts) => {
    const p = framePoint(f, lx, lz);
    addRect(source, kind, p.x, p.z, w, d, (f.rot ?? 0) + drot, yMin, yMax, opts);
  };
  const circleIn = (source, kind, f, lx, lz, r, yMin, yMax) => {
    const p = framePoint(f, lx, lz);
    addCircle(source, kind, p.x, p.z, r, yMin, yMax, f.rot ?? 0);
  };
  const floorIn = (source, kind, f, lx, lz, w, d, yMax, drot = 0) => {
    const p = framePoint(f, lx, lz);
    addFloorRect(source, kind, p.x, p.z, w, d, (f.rot ?? 0) + drot, yMax);
  };
  const floorCircleIn = (source, kind, f, lx, lz, r, yMax) => {
    const p = framePoint(f, lx, lz);
    addFloorCircle(source, kind, p.x, p.z, r, yMax, f.rot ?? 0);
  };
  // escadaria pisável: degraus-floor subindo de z0 (base) a z1 (topo)
  const stairsIn = (source, kind, f, width, z0, z1, steps, totalH, xOff = 0) => {
    for (let i = 0; i < steps; i++) {
      const za = z0 + (z1 - z0) * (i / steps), zb = z0 + (z1 - z0) * ((i + 1) / steps);
      floorIn(source, kind, f, xOff, (za + zb) / 2, width, Math.abs(zb - za) + 0.05, totalH * ((i + 1) / steps));
    }
  };

  // ---------- 1. dressing de distrito ----------
  // Tabela de pegadas derivada das geometrias dos builders (districts3d).
  // Ops: R=rect(dx,dz,w,d,drot,y0,y1) C=circle(dx,dz,r,y0,y1)
  //      F=floorRect(dx,dz,w,d,drot,y) FC=floorCircle(dx,dz,r,y)
  const dressingOps = (it) => {
    const s = it.s ?? 1, a = it.a ?? 0;
    const R = (dx, dz, w, d, y1, drot = 0, y0 = 0) => ['R', dx * s, dz * s, w * s, d * s, drot, y0 * s, y1 * s];
    const C = (dx, dz, r, y1, y0 = 0) => ['C', dx * s, dz * s, r * s, y0 * s, y1 * s];
    const F = (dx, dz, w, d, y, drot = 0) => ['F', dx * s, dz * s, w * s, d * s, drot, y * s];
    const FC = (dx, dz, r, y) => ['FC', dx * s, dz * s, r * s, y * s];
    switch (it.type) {
      // C1 (escala humana): pegadas da SSOT DRESSING_SCALE — a mesma fonte
      // dos builders em districts3d (paridade collider↔visual por construção)
      case 'tent': { const t = DRESSING_SCALE.tent; return [R(0, 0, t.w, t.d, t.h)]; }
      case 'flagmast': case 'banner': return [C(0, 0, 0.14, 5.0)];
      case 'holowall': return [C(0, 0, DRESSING_SCALE.holowall.baseR, 0.14)]; // painel é holograma: atravessa
      case 'fanunit': { const f = DRESSING_SCALE.fanunit; return [C(0, 0, f.baseR, f.top)]; }
      case 'tirerow': return [R(0, 0, 3.4, 0.75, 0.38)];
      case 'bleacher': { const b = DRESSING_SCALE.bleacher;
        return [0, 1, 2].map((i) => F(0, -i * (b.rowD - .03), b.w, b.rowD, b.rise * (i + 1))); }
      case 'ancienttree': return [C(0, 0, 0.62, 5.6)];
      case 'boulder': return [C(0, 0, 1.05 + a * 0.15, 1.15), C(0.9, 0.55, 0.5, 0.7)];
      // parede até o beiral (3,1), como a casa da vitrine (hero officerHouse 5×4×3,1)
      case 'officerhouse': { const o = DRESSING_SCALE.officerhouse; return [R(0, 0, o.w, o.d, o.h)]; }
      case 'stall': return [R(0, 0, 2.3, 1.4, 1.05)];
      case 'billboard': return [C(-0.9, 0, 0.14, 3.0), C(0.9, 0, 0.14, 3.0), R(0, 0, 2.9, 0.18, 4.25, 0, 2.55)];
      case 'burntcar': return [R(0, 0, 1.95, 1.15, 1.25)];
      case 'deadtree': return [C(0, 0, 0.2, 2.6)];
      case 'skeleton': return [
        C(-1, -1, 0.24, 3.2), C(1, -1, 0.24, 3.2), C(-1, 1, 0.24, 3.2), C(1, 1, 0.24, 3.2),
        R(0, 0, 2.5, 2.5, 1.65, 0, 1.5), R(0, 0, 2.5, 2.5, 3.2, 0, 3.05),
        F(0, 0, 2.5, 2.5, 1.65), F(0, 0, 2.5, 2.5, 3.2)];
      case 'collapse': return [R(0, 0, 2.4, 1.8, 1.0)];
      case 'machinery': return [R(0, 0, 2.4, 1.6, 2.4)];
      case 'silo': return [C(0, 0, 1.6, 5.2)];
      case 'container': return a % 2 === 1
        ? [R(0, 0, 6, 2.4, 2.5), R(0, 0, 6, 2.4, 5.03, 0.06, 2.5)]
        : [R(0, 0, 6, 2.4, 2.5)];
      case 'gazebo': return [FC(0, 0, 1.65, 0.38),
        ...[0, 1, 2, 3, 4].map((i) => { const t = i / 6 * Math.PI * 2; return C(Math.cos(t) * 1.3, Math.sin(t) * 1.3, 0.11, 2.5, 0.38); })];
      case 'brokenbench': return [R(0, 0, 1.9, 0.62, 0.8)];
      case 'mangrove': return [C(0, 0, 0.38, 3.8)];
      case 'hut': return [C(-0.9, -0.7, 0.13, 1.4), C(0.9, -0.7, 0.13, 1.4), C(-0.9, 0.7, 0.13, 1.4), C(0.9, 0.7, 0.13, 1.4),
        R(0, 0, 2.2, 1.8, 3.6, 0, 1.4), F(0, 0, 2.2, 1.8, 1.44)];
      case 'walkway': return [F(0, 0, 1.5, 5, 0.5)];
      case 'labdome': return [C(0, 0, 1.6, 1.75)];
      case 'statue': return [R(0, 0, 0.9, 0.9, 2.6)];
      case 'totem': return [R(0, 0, 0.24, 0.24, 2.2)];
      case 'templestep': return [F(0, 0, 4.6, 3.68, 0.55), F(0, 0, 3.5, 2.8, 1.05), F(0, 0, 2.4, 1.92, 1.5)];
      case 'brazier': return [C(0, 0, 0.44, 1.1)];
      case 'fallenlog': return [R(0, 0, 2.6, 0.56, 0.55, 0.3)];
      case 'isle': return [FC(0, 0, 1.1, 0.45), C(0, 0, 0.16, 2.2)];
      case 'brokenbridge': return [F(0, 0, 4.4, 0.95, 0.65),
        C(-1.9, -0.35, 0.1, 0.65), C(1.9, -0.35, 0.1, 0.65), C(-1.9, 0.35, 0.1, 0.65), C(1.9, 0.35, 0.1, 0.65)];
      case 'dune': return [F(0, 0, 4.6, 3.0, 0.45)];
      case 'resortwall': return [R(0.45, 0, 2.9, 0.32, 0.95), C(-1.15, 0, 0.14, 2.8)];
      case 'refinetower': return [C(0, 0, 0.64, 7.2)];
      case 'oiltank': return [C(0, 0, 0.76, 1.25)];
      case 'pipeline': return [R(0, 0, 3.2, 0.34, 0.62, 0.5)];
      case 'minecart': return [R(0, 0, 1.2, 1.75, 1.25), F(0, 0, 1.35, 9, 0.16)];
      case 'palmtree': return [C(0, 0, 0.18, 2.9)];
      case 'palmstump': return [C(0, 0, 0.28, 0.52)];
      case 'fallenpalm': return [R(0, 0, 3.4, 0.42, 0.52)];
      case 'burnthut': return [R(-0.75, 0, 1.7, 0.16, 1.05), R(0.72, 0.3, 0.16, 1.4, 0.85)];
      case 'strawhut': return [C(0, 0, 1.08, 2.5)];
      case 'prisonwall': return [R(0, 0, 2.6, 0.34, 2.15)];
      case 'prisonkeep': return [C(0, 0, 1.18, 4.0)];
      case 'heli': return [R(0, 0, 2.2, 7.6, 2.1), R(0, 0, 7.0, 0.2, 2.25, 0, 2.0)]; // Apache forjado 8,4 m (Forge #32): fuselagem + disco do rotor
      case 'lighthouse': return [C(0, 0, 0.6, 4.25)];
      case 'barbwire': return [R(0, 0, 2.25, 0.18, 1.15)];
      case 'whaleribs': return [R(0, 0, 2.6, 0.45, 1.0)];
      case 'whalefactory': return [R(0, 0, 3.0, 1.65, 1.9), C(-1.8, 0.9, 0.44, 1.3)];
      case 'oilbarrel': return a === 2 ? [R(0, 0, 1.0, 0.68, 0.68)] : [C(0, 0, 0.35, 0.9)];
      case 'shipwreck': return [R(0, 0, 1.5, 4.6, 1.05), C(0, 0.55, 0.12, 3.2)]; // casco visual 1,5×4,6 (antes transposto/curto)
      case 'campfire': return [C(0, 0, 0.66, 0.36)];
      case 'rail': return [F(0, 0, 3.2, 1.7, 0.22)];
      case 'rubble': return [C(0, 0, 0.72, 0.52)];
      case 'smokecolumn': return [C(0, 0, 0.24, 1.05)];
      default: return [C(0, 0, 0.5, 1.0)]; // sólido sem tabela: nunca fantasma silencioso
    }
  };
  const applyOps = (source, kind, x, z, rot, ops, opts) => {
    const f = { x, z, rot };
    for (const op of ops) {
      if (op[0] === 'R') rectIn(source, kind, f, op[1], op[2], op[3], op[4], op[6], op[7], op[5], opts);
      else if (op[0] === 'C') circleIn(source, kind, f, op[1], op[2], op[3], op[4], op[5]);
      else if (op[0] === 'F') floorIn(source, kind, f, op[1], op[2], op[3], op[4], op[6], op[5]);
      else if (op[0] === 'FC') floorCircleIn(source, kind, f, op[1], op[2], op[3], op[4]);
    }
  };
  for (const it of districtDressing(layout, scenario, { density: 1 }).items) {
    if (!SOLID_DRESSING_TYPES.has(it.type)) continue;
    // Arukheea (navio escala de navio + 12 contêineres, Lucas
    // 2026-12-26): decomposição em segmentos de 3,4 m p/ os corpos
    // longos da ilha — mesma pegada/altura, menos AABBs varridos por
    // tick (orçamento de colisores sem remover sólido nenhum).
    // Contêiner já nasce axis-aligned (1 caixa); navio/muro da prisão
    // são os que financiam. Outros mundos: 2,4 m histórico.
    const opts = scenario.id === 'Arukheea'
      && ['shipwreck', 'prisonwall', 'whaleribs', 'whalefactory', 'heli'].includes(it.type)
      ? { maxSeg: 3.4 } : undefined;
    applyOps('dressing', it.type, it.x, it.z, it.rot ?? 0, dressingOps(it), opts);
  }

  // ---------- 2. props / tráfego / dressing natural ----------
  for (const p of propPlacements(layout, { density: 1 })) {
    const s = p.s ?? 1;
    if (p.type === 'lamp') addCircle('props', p.type, p.x, p.z, 0.14, 0, 5.2);
    else if (p.type === 'barrel') addCircle('props', p.type, p.x, p.z, 0.37 * s, 0, 0.98 * s);
    else if (p.type === 'crate') addRect('props', p.type, p.x, p.z, 0.94 * s, 0.94 * s, p.rot ?? 0, 0, 0.94 * s);
    else if (p.type === 'sandbag') addRect('props', p.type, p.x, p.z, 1.28 * s, 0.98 * s, p.rot ?? 0, 0, 0.64 * s);
    else if (p.type === 'barrierprop') addRect('props', p.type, p.x, p.z, 2.24 * s, 0.58 * s, p.rot ?? 0, 0, 0.98 * s);
    // Forge3D tanque/Hummer do CIGKV: retângulo do casco/carroceria medido
    // no GLB (tanque 3,42×7,8 m sem o canhão fino; Hummer 2,41×5,16 m).
    else if (p.type === 'tank') addRect('props', p.type, p.x, p.z, 3.5 * s, 7.8 * s, p.rot ?? 0, 0, 2.57 * s);
    else if (p.type === 'hummer') addRect('props', p.type, p.x, p.z, 2.45 * s, 5.2 * s, p.rot ?? 0, 0, 1.86 * s);
  }
  for (const v of trafficPlacements(layout, { density: 1 })) {
    if (v.type === 'van') addRect('traffic', v.type, v.x, v.z, 2.05, 5.35, v.rot ?? 0, 0, 2.6);
    else addRect('traffic', v.type, v.x, v.z, 1.9, 4.35, v.rot ?? 0, 0, 1.28);
  }
  for (const p of naturalDressingPlacements(layout, { seed: `${scenario.id}:ground`, density: 1 })) {
    const s = p.scale ?? 1;
    if (p.type === 'stone') addCircle('natural', p.type, p.x, p.z, 0.64 * s, 0, 0.78 * s);
    // Arukheea: tronco caído em 1 AABB (segmento 2,9 m) financia os
    // corpos longos novos no orçamento de colisores; mesma pegada.
    else if (p.type === 'fallenLog') addRect('natural', p.type, p.x, p.z, 2.4 * s, 0.52 * s, p.rot ?? 0, 0, 0.5 * s,
      scenario.id === 'Arukheea' ? { maxSeg: 2.9 } : undefined);
    else if (p.type === 'stump') addCircle('natural', p.type, p.x, p.z, 0.38 * s, 0, 0.62 * s);
  }

  // ---------- 3. cidade fantasma (Barburhen) ----------
  if (scenario.id === 'Barburhen') {
    for (const it of ghostTownPlacements(layout, { density: 1 }).items) {
      if (!SOLID_GHOST_TYPES.has(it.kind) || it.x === undefined) continue;
      const s = it.scale ?? 1;
      if (it.kind === 'rottenFence') addRect('ghosttown', it.kind, it.x, it.z, 3.2 * s, 0.24 * s, it.rot ?? 0, 0, 1.32 * s);
      else if (it.kind === 'leaningPole') addCircle('ghosttown', it.kind, it.x, it.z, 0.2 * s, 0, 6.4 * s);
      else if (it.kind === 'plankPile') addRect('ghosttown', it.kind, it.x, it.z, 1.85 * s, 0.78 * s, it.rot ?? 0, 0, 0.52 * s);
    }
  }

  // ---------- 3b. pântano modelado (Priadus, Fase 12.2) ----------
  if (scenario.id === 'Priadus') {
    for (const it of priadusSwampPlacements(layout, { density: 1 }).items) {
      if (!SOLID_SWAMP_TYPES.has(it.kind) || it.x === undefined) continue;
      const s = it.scale ?? 1;
      if (it.kind === 'fallenLog') addRect('swamp', it.kind, it.x, it.z, 3.4 * s, 0.72 * s, it.rot ?? 0, 0, 0.68 * s);
      else if (it.kind === 'templeStone') addRect('swamp', it.kind, it.x, it.z, 1.6 * s, 1.25 * s, it.rot ?? 0, 0, 1.2 * s);
      else if (it.kind === 'walkwayPlank') addRect('swamp', it.kind, it.x, it.z, 3.1 * s, 1.25 * s, it.rot ?? 0, 0, 0.45 * s);
    }
  }

  // ---------- 4. natureza (prefixo Low: presente em todos os presets) ----------
  const TRUNK = {
    CIGKV: { r: 0.38, h: 3.4 }, Barburhen: { r: 0.42, h: 4.1 }, Priadus: { r: 0.46, h: 4.4 },
    Ckesalth: { r: 0.38, h: 2.3 }, Arukheea: { r: 0.3, h: 5.0 },
  }[scenario.id] ?? { r: 0.38, h: 3.4 };
  {
    const plan = naturePlacements(layout, scenario);
    const low = natureCounts(scenario, NATURE_LOW);
    const tree = (p) => addCircle('nature', 'tree', p.x, p.z,
      TRUNK.r * (p.s ?? 1) * Math.max(p.sx ?? 1, p.sz ?? 1), 0, TRUNK.h * (p.s ?? 1) * (p.sy ?? 1));
    plan.treeSpots.slice(0, low.trees).forEach(tree);
    plan.denseSpots.slice(0, low.dense).forEach(tree);
    for (const p of plan.rockSpots.slice(0, low.rocks)) {
      addRect('nature', 'rock', p.x, p.z, 1.8 * p.rs, 1.8 * p.scaleZ, p.rotY ?? 0, 0, Math.max(0.35, 1.8 * p.rockYScale));
    }
  }

  // ---------- 5. terminais ZEX + estação do Zu ----------
  for (const t of terminals) addRect('terminal', 'zex', t.x, t.z, 1.16, 1.16, 0, 0, 2.05);
  if (mode === 'train') {
    // frame da estação: +X ao longo da rota, +Z lateral da porta
    const f = { x: spawn.x, z: spawn.z, rot: Math.atan2(-ru.z, ru.x) };
    floorIn('station', 'platform', f, 0, 0, 19, 25.2, 0.04);
    for (const along of [-8.5, 0, 8.5]) for (const lat of [-11.9, 11.9]) {
      circleIn('station', 'canopyColumn', f, along, lat, 0.34, 0, 8.9);
    }
    rectIn('station', 'canopy', f, 0, 0, 21, 26.4, 8.85, 9.25);
    for (const along of [-4.25, 4.25]) for (const lat of [-12, 12]) {
      circleIn('station', 'lightPost', f, along, lat, 0.17, 0, 3.35);
    }
    floorIn('station', 'dock', f, 18.1, 4.9, 12.8, 3.2, 0.52);
    for (const along of [12.8, 23.4]) circleIn('station', 'dockColumn', f, along, 4.9, 0.27, 0.5, 3.65);
  }

  // ---------- 6. mobília de interiores ----------
  const FURNITURE = {
    bunk: [1.9, 0.9, 1.25], locker: [0.8, 0.5, 1.9], weaponsrack: [2, 0.36, 1.5],
    cratestack: [2.1, 1.3, 1.6], workbench: [2.2, 0.9, 1.16], tirestack: [1.02, 1.02, 0.96],
    toolcart: [0.9, 0.55, 0.93], targetboard: [0.34, 0.34, 1.9], shelfrack: [2.19, 0.5, 2.1],
    palletstack: [1.25, 1.05, 0.83], barrelrow: [1.5, 1.5, 0.95], table: [1.5, 0.9, 0.81],
    shelf: [1.17, 0.38, 1.6], planter: [0.55, 0.55, 0.92], counter: [2.2, 0.7, 0.98],
    stool: [0.48, 0.48, 0.66], menuboard: [1.3, 0.14, 1.45], fridge: [0.65, 0.6, 1.5],
    rubble: [1.6, 1.1, 0.5], rebar: [0.3, 0.3, 1.3], brokenbench: [1.4, 0.45, 0.47],
    lanternpost: [0.26, 0.26, 1.95], heater: [0.6, 0.5, 1.45], hammock: [2.1, 0.7, 1.1],
    waterdrum: [0.9, 0.9, 0.95], astralconsole: [1.4, 0.6, 1.45],
  };
  for (const spec of layout.dressing?.structures ?? []) {
    const s = layout.structures[spec.index];
    if (!s) continue;
    for (const it of spec.items ?? []) {
      const dim = FURNITURE[it.type] ?? [0.8, 0.8, 1.0];
      const c = localPointToWorld(s, it.u, it.v);
      const sc = it.s ?? 1;
      addRect('interior', it.type, c.x, c.z, dim[0] * sc, dim[1] * sc,
        (s.rot ?? 0) + (it.rot ?? 0), s.yMin ?? 0, (s.yMin ?? 0) + dim[2] * sc);
    }
  }

  // ---------- 7. heróis / vitrines (worldmarks3d: coordenadas fixas) ----------
  const faceSpawn = (x, z) => Math.atan2(spawn.x - x, spawn.z - z);
  const corridor = () => {
    const len = Math.hypot(spawn.x, spawn.z) || 1;
    const u = { x: -spawn.x / len, z: -spawn.z / len };
    const v = { x: -u.z, z: u.x };
    return {
      at: (along, side) => ({ x: spawn.x + u.x * along + v.x * side, z: spawn.z + u.z * along + v.z * side }),
      u, v,
    };
  };
  const tankAt = (x, z, rot) => {
    const f = { x, z, rot };
    rectIn('hero', 'tank', f, 0, 0, 5.2, 3.0, 0, 1.65);
    circleIn('hero', 'tankTurret', f, 0, 0, 1.3, 1.55, 2.5);
  };
  // Bunker HABITÁVEL (auditoria de acesso Barburhen 2026-12-20): era caixa
  // sólida com porta pintada — interior inacessível. Agora paredes ocas com
  // vão real na face da porta visual (local +z, 1,8 m), verga e laje pisável;
  // mesma pegada 8,6×6,0 e mesma altura 3,15 (marco não encolhe).
  const bunkerAt = (x, z, rot) => {
    const f = { x, z, rot };
    rectIn('hero', 'bunker', f, 0, -2.8, 8.6, 0.4, 0, 2.6);            // fundo
    rectIn('hero', 'bunker', f, -4.1, 0, 0.4, 6.0, 0, 2.6);           // lateral E
    rectIn('hero', 'bunker', f, 4.1, 0, 0.4, 6.0, 0, 2.6);            // lateral D
    rectIn('hero', 'bunker', f, -2.6, 2.8, 3.4, 0.4, 0, 2.6);         // frente E do vão
    rectIn('hero', 'bunker', f, 2.6, 2.8, 3.4, 0.4, 0, 2.6);          // frente D do vão
    rectIn('hero', 'bunker', f, 0, 2.8, 1.8, 0.4, 2.0, 2.6);          // verga
    rectIn('hero', 'bunker', f, 0, 0, 8.6, 6.0, 2.6, 3.15);           // laje
    floorIn('hero', 'bunkerRoof', f, 0, 0, 8.6, 6.0, 3.15);
  };
  // Depósito da estação HABITÁVEL: paredes ocas sobre a plataforma (piso
  // y=1), vão de porta 1,8 m na face dos trilhos (local +z); mesma pegada.
  const stationDepotAt = (f, cx, cz, w, d, yBase, yTop, kind) => {
    const t = 0.35, hw = w / 2, hd = d / 2;
    rectIn('hero', kind, f, cx, cz - hd + t / 2, w, t, yBase, yTop);
    rectIn('hero', kind, f, cx - hw + t / 2, cz, t, d, yBase, yTop);
    rectIn('hero', kind, f, cx + hw - t / 2, cz, t, d, yBase, yTop);
    const seg = (w - 1.8) / 2;
    rectIn('hero', kind, f, cx - 0.9 - seg / 2, cz + hd - t / 2, seg, t, yBase, yTop);
    rectIn('hero', kind, f, cx + 0.9 + seg / 2, cz + hd - t / 2, seg, t, yBase, yTop);
    rectIn('hero', kind, f, cx, cz + hd - t / 2, 1.8, t, yBase + 2.2, yTop); // verga
    rectIn('hero', kind, f, cx, cz, w, d, yTop, yTop + 0.3);                 // teto
  };
  const bandstandAt = (x, z, baseR, baseY, colR, colH) => {
    const f = { x, z, rot: faceSpawn(x, z) };
    floorCircleIn('hero', 'bandstandBase', f, 0, 0, baseR, baseY);
    addCircle('hero', 'bandstandBaseSide', x, z, baseR, 0, Math.max(0.2, baseY - 0.5));
    // degrau de entrada andando (base 0,9–1,0 m era só vault): dois pisos
    // de 0,33/0,66 na face voltada ao spawn (local +z do frame)
    floorIn('hero', 'bandstandStep', f, 0, baseR + 0.85, 2.2, 0.9, baseY * 0.34);
    floorIn('hero', 'bandstandStep', f, 0, baseR + 0.3, 2.2, 0.9, baseY * 0.67);
    for (let i = 0; i < 7; i++) {
      const t = i / 8 * Math.PI * 2;
      circleIn('hero', 'bandstandColumn', f, Math.cos(t) * colR, Math.sin(t) * colR, 0.24, baseY, baseY + colH);
    }
  };

  if (scenario.id === 'CIGKV') {
    for (const [hx, hz] of [[-39, 279], [-25, 281], [-11, 279], [-14, 306], [20, 303]]) {
      addRect('hero', 'officerHouse', hx, hz, 5, 4, faceSpawn(hx, hz), 0, 3.1);
    }
    { // Torre de Comando (8,285): núcleo + 4 pernas + cabine alta
      const f = { x: 8, z: 285, rot: faceSpawn(8, 285) };
      rectIn('hero', 'commandTowerCore', f, 0, 0, 2.4, 2.4, 0, 12);
      for (const lx of [-2.3, 2.3]) for (const lz of [-2.3, 2.3]) rectIn('hero', 'commandTowerLeg', f, lx, lz, 0.52, 0.52, 0, 12);
      rectIn('hero', 'commandTowerCabin', f, 0, 0, 6.8, 6.8, 12, 15.2);
    }
    for (const [tx, tz] of [[-9, 317], [17, 314]]) addRect('hero', 'tent', tx, tz, 4.2, 3.2, faceSpawn(tx, tz), 0, 2.4);
    for (const [mx, mz] of [[-6, 298], [15, 296], [-17, 292], [24, 290]]) addCircle('hero', 'flagmast', mx, mz, 0.16, 0, 7);
    for (const [bx, bz] of [[-5, 312], [14, 310], [-7, 302], [16, 300], [-4, 294], [13, 292]]) {
      addRect('hero', 'barrier', bx, bz, 3.2, 0.84, bx < 5 ? 0.16 : -0.16, 0, 1.0);
    }
    for (const [cx, cz] of [[-10, 311], [13, 307], [-12, 300], [18, 297], [-2, 290], [12, 289]]) {
      addRect('hero', 'crate', cx, cz, 1.42, 1.42, cx < 5 ? 0.28 : -0.22, 0, 1.42);
    }
    // F5 — rua da vila dos oficiais (cânone RTF, gap G6): colliders dos
    // elementos novos derivados do MESMO plano puro do visual
    // (worldmarks3d) — pernas + plataforma pisável + escada da torre de
    // sucata, cavalete da caixa d'água e postes do portão. Casas já têm
    // collider pelo dressing sólido dirigido; cercas de quintal sem
    // collider, como a officerfence do kit (leitura visual do perímetro,
    // não bloqueia rota). Postes/painéis do Armory Hub (#569, ainda não
    // mergeado) NÃO entram aqui: collider sem visual seria parede
    // invisível se esta frente mergear primeiro — dependência declarada
    // no PR, entra na frente que rebasear por último.
    {
      const plan = CIGKV_OFFICER_VILLAGE_PLAN;
      const yaw = Math.atan2(plan.dir.x, plan.dir.z);
      const frameAt = (t, side) => {
        const p = cigkvVillagePoint(plan, t, side);
        return { x: p.x, z: p.z, rot: yaw };
      };
      const tw = plan.tower;
      const legOff = tw.footprint / 2 - .25;
      const tf = frameAt(tw.t, tw.side);
      // frame local: x = -side, z = ao longo da rua (convenção do visual)
      for (const lx of [-legOff, legOff]) for (const lz of [-legOff, legOff]) {
        rectIn('hero', 'villageTowerLeg', tf, lx, lz, .3, .3, 0, tw.platformY);
      }
      floorIn('hero', 'villageTowerPlatform', tf, 0, 0,
        tw.footprint + .7, tw.footprint + .7, tw.platformY + .18);
      // escada da rua (side+ ⇒ local x negativo) até a plataforma
      // ACESSO (2026-12-20): 9 degraus = espelho 0,63 m > STEP_UP 0,55 —
      // plataforma inalcançável andando (medido); 14 degraus, espelho
      // 0,39 m, mesma corrida (par com o visual em worldmarks3d)
      const railOff = (tw.footprint + .7) / 2 - .06;
      for (let i = 0; i < 14; i++) {
        const f = i / 13;
        floorIn('hero', 'villageTowerStair', tf,
          -(railOff + 2.6 * (1 - f)), 0, .5, 1.15, .4 + f * (tw.platformY - .15));
      }
      // caixa d'água: cavalete sólido sob o tanque
      const tankF = frameAt(tw.t + 4.6, tw.side - 1.2);
      rectIn('hero', 'villageWaterTank', tankF, 0, 0, 1.9, 1.9, 0, 2.6);
      circleIn('hero', 'villageWaterTankTop', tankF, 0, 0, 1.05, 2.6, 4.1);
      // postes do portão da rua
      for (const s of [1, -1]) {
        const gf = frameAt(plan.gate.t, s * plan.gate.halfSpan);
        rectIn('hero', 'villageGatePost', gf, 0, 0, .3, .3, 0, plan.gate.height);
      }
    }
    // Vale+Mirante F1 (2026-12-18): parapeito de sacos no arco
    // Norte/Oeste do mirante (cobertura 1,05 m sobre o platô +7 m,
    // vaultável de dentro), mastro e placa-bandeira KR sólidos p/
    // movimento/LOS. O relevo em si não é collider: é a altura única
    // valeSurfaceHeightAt no suporte da sim (penhasco bloqueia por inclinação).
    {
      const P = VALE_MIRANTE_PLAN, F = VALE_F1_PLAN;
      for (const seg of valeParapetSegments()) {
        addRect('hero', 'valeParapet', seg.x, seg.z, seg.len, F.parapet.depth,
          seg.rot, P.mirante.y, P.mirante.y + F.parapet.height, { maxSeg: 1.2 });
      }
      addRect('hero', 'valeFlagPole', P.flag.x, P.flag.z,
        F.flagBoard.poleR * 2, F.flagBoard.poleR * 2, 0, P.flag.baseY, P.flag.topY);
      addRect('hero', 'valeFlag', P.flag.x, P.flag.z + 0.12,
        F.flagBoard.w, 0.3, 0,
        F.flagBoard.centerY - F.flagBoard.h / 2,
        F.flagBoard.centerY + F.flagBoard.h / 2);
    }
    // Frente B (2026-12-17) — TRINCHEIRAS do CIGKV: colliders derivados
    // do MESMO plano puro do visual (trenches3d.js) — parapeito frontal
    // sólido 1,18 m (cobertura real de movimento E de LOS/tiro; vault
    // por cima pois 1,18 ≤ VAULT_MAX 1,25), parados traseiro 0,92 m com
    // VÃO de acesso no trecho do meio, pilhas de sacos nas extremidades,
    // degrau de tiro/rampa de acesso/degraus da escada pisáveis. O
    // interior (2,2 m) é livre; extremidades abertas — entrar/sair sem
    // travar, nenhuma linha fecha via/rota (plano ≥12 m dos eixos).
    {
      const P = CIGKV_TRENCH_PLAN.profile;
      for (const lineDef of CIGKV_TRENCH_PLAN.lines) {
        const segs = trenchSegments(lineDef);
        for (const seg of segs) {
          // frame local: +z ao longo do trecho, +x = side × frontal
          const rot = Math.atan2(seg.ux, seg.uz);
          const side = Math.sign(seg.front.x * seg.uz - seg.front.z * seg.ux) || 1;
          const f = { x: seg.ax, z: seg.az, rot };
          const L = seg.len;
          // Collider = NÚCLEO da crista (taludes visuais sem collider):
          // faixa estreita + grade fina (maxSeg 0,9) porque a grade AABB
          // padrão de retângulo rotacionado invadia o interior de 2,2 m
          // em escada e prendia o ator no canto do zigzag (medido).
          rectIn('hero', 'trenchFront', f, side * 1.82, L / 2,
            1.05, L, 0, P.frontH, 0, { maxSeg: 0.9 });
          // parados traseiro (núcleo −2,17–−1,27), vão de acesso no meio
          const rearRect = (s0, s1) => {
            if (s1 - s0 < 0.1) return;
            rectIn('hero', 'trenchRear', f, side * -1.72, (s0 + s1) / 2,
              0.9, s1 - s0, 0, P.rearH, 0, { maxSeg: 0.9 });
          };
          if (seg.index === 1) {
            rearRect(0, L / 2 - P.accessHalf);
            rearRect(L / 2 + P.accessHalf, L);
            // rampa de acesso pisável + degraus da escada frontal
            floorIn('hero', 'trenchAccess', f, side * -1.7, L / 2,
              1.8, P.accessHalf * 2, 0.07);
            for (const [ry, rv] of [[0.38, 0.62], [0.72, 1.02], [1.06, 1.42]]) {
              floorIn('hero', 'trenchLadder', f, side * rv, L / 2 + 3.05,
                0.3, 0.8, ry);
            }
          } else rearRect(0, L);
          // degrau de tiro interno pisável (atirar por cima da crista),
          // recuado das juntas do zigzag como o visual
          floorIn('hero', 'trenchFireStep', f,
            side * (P.fireStepIn + P.halfInterior) / 2, L / 2,
            P.halfInterior - P.fireStepIn, L - 2.6, P.fireStepH);
        }
        // pilhas de sacos nas extremidades do parapeito
        for (const seg of [segs[0], segs[segs.length - 1]]) {
          const rot = Math.atan2(seg.ux, seg.uz);
          const side = Math.sign(seg.front.x * seg.uz - seg.front.z * seg.ux) || 1;
          const f = { x: seg.ax, z: seg.az, rot };
          const sC = seg === segs[0] ? -0.7 : seg.len + 0.7;
          rectIn('hero', 'trenchBag', f, side * 1.85, sC, 0.95, 1.6, 0, P.frontH - 0.12, 0, { maxSeg: 0.9 });
        }
      }
    }
    // Frente C — campo de treinamento do Proving Grounds: colliders e
    // floors derivados do MESMO plano puro do visual (worldmarks3d) —
    // alvo/cobertura param bala e avatar, deck/trave/plataforma/escada/
    // rampa são pisáveis, cerca fecha o perímetro com vãos de rota.
    {
      const plan = CIGKV_TRAINING_GROUND_PLAN;
      const R = (kind, x, z, w, d, y1, y0 = 0, rot = 0) =>
        addRect('hero', kind, x, z, w, d, rot, y0, y1);
      const F = (kind, x, z, w, d, y) => addFloorRect('hero', kind, x, z, w, d, 0, y);
      for (const b of plan.berms) R('trainingBerm', b.x, b.z, b.w, b.d, b.h);
      for (const dv of plan.laneDividers) R('trainingDivider', dv.x, dv.z, dv.w, dv.d, dv.h + .14);
      for (const p of plan.parapet) R('trainingParapet', p.x, p.z, p.w, p.d, p.h + .16);
      for (const lane of plan.lanes) {
        R('trainingBench', plan.firingLineX + .4, lane.z, 1.7, 1.5, .98);
        F('trainingBenchTop', plan.firingLineX + .4, lane.z, 1.7, 1.5, .98);
      }
      for (const t of trainingTargets(plan)) {
        R('trainingTargetPost', t.x, t.z, .2, .2, plan.targetPlate.postH + .6);
        R('trainingTarget', t.x, t.z, .18, plan.targetPlate.w,
          plan.targetPlate.centerY + plan.targetPlate.h / 2,
          plan.targetPlate.centerY - plan.targetPlate.h / 2);
      }
      const bf = plan.briefing;
      R('trainingDeck', bf.deck.x, bf.deck.z, bf.deck.w, bf.deck.d, bf.deck.h);
      F('trainingDeckTop', bf.deck.x, bf.deck.z, bf.deck.w, bf.deck.d, bf.deck.h);
      R('trainingInstructorDeck', bf.instructorDeck.x, bf.instructorDeck.z,
        bf.instructorDeck.w, bf.instructorDeck.d, bf.instructorDeck.h);
      F('trainingInstructorTop', bf.instructorDeck.x, bf.instructorDeck.z,
        bf.instructorDeck.w, bf.instructorDeck.d, bf.instructorDeck.h);
      for (const [px, pz] of [[-7, -8], [7, -8], [-7, 8], [7, 8], [-7, 0], [7, 0]]) {
        R('trainingCanopyPost', bf.canopy.x + px, bf.canopy.z + pz, .22, .22, bf.canopy.y);
      }
      for (const dz of [-4.2, 4.2]) {
        R('trainingBoardPost', bf.board.x, bf.board.z + dz, .24, .24, 4.4);
      }
      for (const b of bf.benches) {
        R('trainingBriefingBench', b.x, b.z, b.w, b.d, bf.deck.h + b.h + .1, bf.deck.h);
        F('trainingBriefingBenchTop', b.x, b.z, b.w, b.d, bf.deck.h + b.h + .1);
      }
      const cs = plan.course;
      for (const w of [...cs.vaultWalls, ...cs.coverWalls]) {
        R('trainingCoverWall', w.x, w.z, w.w, w.d, w.h + .12);
        F('trainingCoverTop', w.x, w.z, w.w, w.d, w.h + .12);
      }
      for (const j of cs.jerseys) {
        const rot = j.rot;
        R('trainingJersey', j.x, j.z, 3.2, .84, 1.0, 0, rot);
        // topo pisável só no eixo (floor AABB do jersey rotacionado)
        addFloorRect('hero', 'trainingJerseyTop', j.x, j.z, 3.2, .84, rot, 1.0);
      }
      F('trainingBeam', cs.beam.x, cs.beam.z, cs.beam.w, cs.beam.d, cs.beam.topY);
      for (const dx of [-6.4, -2.2, 2.2, 6.4]) {
        R('trainingBeamPost', cs.beam.x + dx, cs.beam.z, .2, .34, cs.beam.topY - .12);
      }
      // pórtico de rastejo: só a barra/laterais colidem (vão livre embaixo)
      for (const dz of [-cs.crawl.d / 2, cs.crawl.d / 2]) {
        R('trainingCrawlBar', cs.crawl.x, cs.crawl.z + dz, cs.crawl.w, .16,
          cs.crawl.barY + .08, cs.crawl.barY - .08);
        for (const dx of [-cs.crawl.w / 2, 0, cs.crawl.w / 2]) {
          R('trainingCrawlPost', cs.crawl.x + dx, cs.crawl.z + dz, .16, .16, cs.crawl.barY);
        }
      }
      for (const st of cs.tireStacks) {
        R('trainingTires', st.x, st.z, 1.1, 1.1, st.n * .35);
        F('trainingTiresTop', st.x, st.z, 1.1, 1.1, st.n * .35);
        R('trainingTires', st.x + 1.05, st.z + .3, 1.1, 1.1, .35);
      }
      const pf = cs.platform;
      F('trainingPlatform', pf.x, pf.z, pf.w, pf.d, pf.deckY);
      R('trainingPlatformDeck', pf.x, pf.z, pf.w, pf.d, pf.deckY, pf.deckY - .24);
      for (const dx of [-pf.w / 2 + .4, pf.w / 2 - .4]) {
        for (const dz of [-pf.d / 2 + .4, pf.d / 2 - .4]) {
          R('trainingPlatformLeg', pf.x + dx, pf.z + dz, .3, .3, pf.deckY);
        }
      }
      for (const dz of [-pf.d / 2 + .12, pf.d / 2 - .12]) {
        R('trainingPlatformRail', pf.x, pf.z + dz, pf.w, .14, pf.deckY + 1.0, pf.deckY + .42);
      }
      // ACESSO (2026-12-20): escada oeste subia PARA LONGE do deck (topo a
      // 3 m da borda, flutuando) e a rampa leste começava a 4,4 m da borda
      // leste — plataforma inalcançável andando (medido). Escada sobe de
      // stairX até a borda oeste do deck; rampa desce da borda leste.
      for (let i = 0; i < pf.steps; i++) {
        const f = (i + 1) / pf.steps;
        F('trainingStair', pf.stairX + f * 3.4 - .34, pf.z, .72, 2.2, f * pf.deckY);
      }
      // rampa leste: floors em degraus suaves descendo p/ o percurso
      for (let i = 0; i < 6; i++) {
        const f = i / 6;
        F('trainingRamp', pf.x + pf.w / 2 + .45 + f * 4.6, pf.z, .95, 2.4, pf.deckY * (1 - f) - .1);
      }
      for (const c of plan.crates) {
        R('trainingCrate', c.x, c.z, c.s, c.s, c.s * 1.7);
        F('trainingCrateTop', c.x, c.z, c.s, c.s, c.s * 1.7);
      }
      for (const seg of plan.fence) {
        R('trainingFence', seg.x, seg.z, seg.w, seg.d, seg.h);
      }
      const gate = plan.entrance;
      for (const dz of [-gate.halfSpan, gate.halfSpan]) {
        R('trainingGatePost', gate.x, gate.z + dz, .4, .4, gate.height);
      }
      for (const s of plan.signs) {
        if (s.id === 'gate' || s.id === 'briefing') continue;
        for (const off of [-s.w / 2 + .4, s.w / 2 - .4]) {
          R('trainingSignPost', s.x + Math.cos(s.yaw) * off, s.z - Math.sin(s.yaw) * off,
            .2, .2, s.y + s.h / 2);
        }
      }
      for (const lane of plan.lanes) {
        R('trainingSignPost', plan.firingLineX + lane.dist, -296.6, .2, .2, 3.4);
      }
    }
  } else if (scenario.id === 'Barburhen') {
    const S = Math.sqrt(5);
    bandstandAt(-98 * S, 97 * S, 4.5, 1.0, 3.4, 5.2);
    { // estação herói norte (0,-195S)
      const f = { x: 0, z: -195 * S, rot: 0 };
      rectIn('hero', 'railwayShaft', f, 0, 0, 4, 4, 0, 12);
      floorIn('hero', 'railwayPlatform', f, 0, 7, 36, 6, 1.0);
      // degraus andando p/ a plataforma (1,0 m era só vault) nas duas pontas
      for (const sx of [-13, 10]) {
        floorIn('hero', 'railwayStep', f, sx, 11.15, 3, 0.9, 0.34);
        floorIn('hero', 'railwayStep', f, sx, 10.45, 3, 0.9, 0.67);
      }
      stationDepotAt(f, -13, 7, 10, 5.5, 1.0, 5.0, 'railwayDepot');
      circleIn('hero', 'railwayWaterTank', f, 14, 7, 2.25, 0, 5.6);
      rectIn('hero', 'railwayZex', f, 8, 7, 0.54, 0.54, 1.0, 3.3);
    }
    const tankSpots = [[286, 286], [150, 150], [-60 * S, -135 * S], [-135 * S, 55 * S], [25 * S, -185 * S]];
    const tankRots = [0.65, 2.25, 1.15, 5.35, 3.75]; // mesmas do builder (fixas p/ SSOT)
    tankSpots.forEach(([x, z], i) => tankAt(x, z, tankRots[i]));
    bunkerAt(316, 252, 0.45);
    bunkerAt(-125 * S, -110 * S, 2.35);
    const { at, u, v } = corridor();
    const rel = (x, z) => at((x - 80) * u.x + (z - 125) * u.z, (x - 80) * v.x + (z - 125) * v.z);
    { // vitrine: estação visitável
      const p = at(62, -4), f = { x: p.x, z: p.z, rot: faceSpawn(p.x, p.z) };
      floorIn('hero', 'vitrineStationPlatform', f, 0, 5, 30, 6, 1.0);
      for (const sx of [-8, 12]) {
        floorIn('hero', 'vitrineStationStep', f, sx, 9.15, 3, 0.9, 0.34);
        floorIn('hero', 'vitrineStationStep', f, sx, 8.45, 3, 0.9, 0.67);
      }
      for (const x of [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5]) circleIn('hero', 'vitrineStationPost', f, x, 7.2, 0.14, 1.0, 4.45);
      stationDepotAt(f, -8, 0.5, 11, 5, 0, 4.1, 'vitrineStationDepot');
      rectIn('hero', 'vitrineStationShaft', f, 10.5, -1, 3.4, 3.4, 0, 9.6);
      circleIn('hero', 'vitrineStationTank', f, 14.8, 4.5, 2.05, 2.7, 6.6);
      for (const [lx, lz] of [[13.6, 3.4], [16, 3.4], [13.6, 5.6], [16, 5.6]]) rectIn('hero', 'vitrineStationTankLeg', f, lx, lz, 0.26, 0.26, 0, 2.8);
      rectIn('hero', 'vitrineStationZex', f, -1, 6.5, 0.54, 0.54, 1.0, 3.3);
    }
    { const p = at(36, -16); bandstandAt(p.x, p.z, 3.85, 0.9, 2.9, 4.4); }
    for (const [x, z] of [[41.5, 99.5], [39, 111], [52, 108]]) {
      const p = rel(x, z);
      addRect('hero', 'bench', p.x, p.z, 2.1, 0.72, faceSpawn(p.x, p.z), 0, 1.0);
    }
    { const p = rel(52, 58), f = { x: p.x, z: p.z, rot: faceSpawn(p.x, p.z) + 0.3 };
      for (const lx of [-2.4, 2.4]) for (const lz of [-2.4, 2.4]) rectIn('hero', 'skeletonPillar', f, lx, lz, 0.58, 0.58, 0, 7);
      rectIn('hero', 'skeletonSlab', f, 0, 0, 6, 6, 3.25, 3.6);
      rectIn('hero', 'skeletonSlab', f, 0, 0, 6, 6, 6.75, 7.1);
      floorIn('hero', 'skeletonSlab', f, 0, 0, 6, 6, 3.6);
      floorIn('hero', 'skeletonSlab', f, 0, 0, 6, 6, 7.1);
    }
    { const p = rel(66, 90); addRect('hero', 'burntCar', p.x, p.z, 3.7, 1.88, 0.85, 0, 1.45); }
    { const p = at(78, 6); tankAt(p.x, p.z, faceSpawn(p.x, p.z) + 0.6); }
    { const p = at(92, -16); bunkerAt(p.x, p.z, faceSpawn(p.x, p.z)); }
    for (const [x, z] of [[30, 98], [58, 72]]) { const p = rel(x, z); addCircle('hero', 'deadTree', p.x, p.z, 0.34, 0, 4.8); }
  } else if (scenario.id === 'Priadus') {
    const S = linearScaleFor(scenario.id); // Fase 12.2: posições ×√5, geometria intacta
    const temple = (cx, cz, rot, tiers, tierH, stairW, zBase, zTop) => {
      const f = { x: cx, z: cz, rot };
      // ACESSO (2026-12-20): a escadaria visual sobe do portão ao terraço
      // SUPERIOR, mas o collider era a caixa cheia de cada tier com degraus
      // só até o 1º — subir andando travava no 2º degrau (medido). Cada tier
      // ganha o canal da escada (mesma largura visual) e os floors sobem a
      // altura total com espelho ≤0,5 m (STEP_UP 0,55).
      // canal do collider mais largo que a escada visual: a grade AABB do
      // retângulo rotacionado invade ~0,8 m de cada lado e prendia o ator
      // no topo (medido); grade fina estouraria o orçamento de colliders
      const chanW = stairW + 2.2;
      tiers.forEach((w, i) => {
        const sideW = (w - chanW) / 2;
        rectIn('hero', 'templeTier', f, -(chanW / 2 + sideW / 2), 0, sideW, w, i * tierH, (i + 1) * tierH);
        rectIn('hero', 'templeTier', f, chanW / 2 + sideW / 2, 0, sideW, w, i * tierH, (i + 1) * tierH);
        const backZ = zTop - 1.0; // recuo: a AABB da peça de fundo invade o canal no eixo da escada
        const backD = backZ + w / 2;
        if (backD > 0.1) rectIn('hero', 'templeTier', f, 0, backZ - backD / 2, chanW, backD, i * tierH, (i + 1) * tierH);
        floorIn('hero', 'templeTier', f, 0, 0, w, w, (i + 1) * tierH);
      });
      const totalH = tiers.length * tierH;
      stairsIn('hero', 'templeStairs', f, stairW, zBase, zTop, Math.ceil(totalH / 0.5), totalH);
      return f;
    };
    { const f = temple(100 * S, 110 * S, Math.atan2(-100, -110), [14, 10.08, 7.26], 3, 2.6, 7.6, 1.04);
      for (const lx of [-1.4, 1.4]) rectIn('hero', 'templeJamb', f, lx, 7.1, 0.62, 0.82, 0, 3.4);
      for (const lx of [-4.5, 4.5]) rectIn('hero', 'templeStatue', f, lx, 8.5, 1.05, 1.05, 0, 3.6);
    }
    const lake = (cx, cz, rot, isles, bridges) => {
      const f = { x: cx, z: cz, rot };
      for (const [lx, lz, r] of isles) floorCircleIn('hero', 'lakeIsle', f, lx, lz, r, 0.5);
      for (const [lx, lz, drot] of bridges) floorIn('hero', 'lakeBridge', f, lx, lz, 3.4, 0.95, 0.62, drot);
      return f;
    };
    lake(-125 * S, -125 * S, 0, [[4, 2, 1.6], [-5, 3, 1.6], [0, -5, 1.6]], [[-10, -2, 0.5], [2, 10, 1.9]]);
    { const f = { x: -100 * S, z: 45 * S, rot: 0 }; // matadouro
      for (const lx of [-3, 3]) for (const lz of [-2, 2]) circleIn('hero', 'matadouroPost', f, lx, lz, 0.16, 0, 3.1);
      rectIn('hero', 'matadouroRoof', f, 0, 0, 7.5, 5.5, 3.0, 3.3);
      for (const lx of [-1.6, 1.6]) rectIn('hero', 'matadouroTable', f, lx, -1.2, 1.85, 0.85, 0, 0.95);
    }
    addCircle('hero', 'carnivorousFlora', -110 * S, -110 * S, 0.85, 0, 2.4);
    addCircle('hero', 'carnivorousFlora', 88 * S, 118 * S, 0.85, 0, 2.4);
    const { at } = corridor();
    { const p = at(62, 2);
      const f = temple(p.x, p.z, faceSpawn(p.x, p.z), [13, 9.62, 7.12], 2.6, 3, 7.2, 1.6);
      for (const lx of [-1.5, 1.5]) rectIn('hero', 'templeJamb', f, lx, 6.6, 0.68, 0.88, 0, 3.6);
      for (const lx of [-4.6, 4.6]) rectIn('hero', 'templeStatue', f, lx, 8.6, 1.12, 1.12, 0, 3.8);
      for (const lx of [-3.2, 3.2]) circleIn('hero', 'templeBrazier', f, lx, 10.4, 0.58, 0, 1.25);
      rectIn('hero', 'fallenColumn', f, -7.6, 9.2, 3.6, 0.86, 0, 0.86, 0.5);
      rectIn('hero', 'capital', f, -5.4, 10.6, 1.05, 1.05, 0, 0.72);
    }
    { const p = at(38, -24);
      const f = lake(p.x, p.z, faceSpawn(p.x, p.z),
        [[3, 1.6, 1.35], [-3.8, 2.4, 1.35], [0, -3.8, 1.35]], [[-7.4, -1.6, 0.5], [1.6, 7.4, 1.9]]);
      for (const [lx, lz, r] of [[9.6, 3.4, 2.4], [8.8, -4.6, 1.9], [-9.4, 4.2, 2.9], [-8.6, -5.2, 2.1], [3.2, 9.8, 1.9]]) {
        circleIn('hero', 'coralDome', f, lx, lz, r, 0, r * 0.82);
      }
      for (const [lx, lz] of [[-6, 6], [6, 6], [-6, -6], [6, -6]]) circleIn('hero', 'mangrove', f, lx, lz, 0.38, 0, 4.9);
    }
    for (const [along, side, sc] of [[30, -9, 1.25], [44, 4, 1.45], [52, 22, 1.15], [36, 10, 1.3], [48, -14, 1.2]]) {
      const p = at(along, side);
      addCircle('hero', 'carnivorousFlora', p.x, p.z, 0.58 * sc, 0, 2.3 * sc);
    }
  } else if (scenario.id === 'Ckesalth') {
    const S = linearScaleFor(scenario.id); // Fase 12.3: posições ×√5, geometria intacta (par com worldmarks3d)
    { const f = { x: -70 * S, z: -130 * S, rot: 0 }; // resort
      rectIn('hero', 'resortMain', f, 0, 0, 18, 6, 0, 7.1);
      circleIn('hero', 'resortColumn', f, 6, 3.6, 0.45, 0, 3.0);
      rectIn('hero', 'resortRoofSlab', f, -6, 5.5, 6, 4, 0, 0.52, 0.4);
      for (const [lx, lz, drot] of [[-8.5, 4, 0.45], [-11, 7, 0.9], [-11.5, 9.5, 1.35]]) {
        rectIn('hero', 'resortWing', f, lx, lz, 5, 3, 0, 5.6, drot);
      }
      floorIn('hero', 'resortPool', f, 6, -6, 7, 4, 0.42);
      rectIn('hero', 'fallenPalm', f, -13, 4, 6.5, 0.55, 0, 0.62, 0.7);
      rectIn('hero', 'fallenPalm', f, 13, -7, 6.5, 0.55, 0, 0.62, -0.5);
    }
    { const f = { x: 80 * S, z: -50 * S, rot: 0 }; // vilarejo beduíno
      for (const [lx, lz] of [[-8, -3], [6, -5], [11, 7]]) circleIn('hero', 'bedouinTent', f, lx, lz, 2.25, 0, 2.65);
      circleIn('hero', 'bannerPole', f, -4, 4, 0.12, 0, 3.0);
      circleIn('hero', 'palmStump', f, -10, 6, 0.28, 0, 0.52);
      circleIn('hero', 'campfire', f, 0, 0, 0.7, 0, 0.38);
    }
    { const f = { x: -118 * S - 9, z: 108 * S, rot: 0 }; // refinaria herói (-9 m: colisão c/ caixa do distrito, ver worldmarks3d)
      rectIn('hero', 'pumpjack', f, -4, -4, 2.5, 1.7, 0, 2.6);
      circleIn('hero', 'flareStack', f, 10, 6, 0.72, 0, 12.2);
      circleIn('hero', 'oilTank', f, -8, 6, 1.85, 0, 3.3);
      circleIn('hero', 'oilTank', f, 6, -8, 1.85, 0, 3.3);
      rectIn('hero', 'pipeline', f, 0, 0, 6, 0.36, 0, 0.72);
      rectIn('hero', 'pipeline', f, 2, 2, 5, 0.36, 0, 0.72, Math.PI / 2);
    }
    { const f = { x: 95 * S, z: 130 * S, rot: 0 }; // areia movediça: lápides + palmeira afundada
      for (const [lx, lz] of [[-6, -4], [6, 5], [0, 7]]) rectIn('hero', 'gravestone', f, lx, lz, 0.94, 0.22, 0, 1.42);
      rectIn('hero', 'sunkenPalm', f, 3, -2, 4.5, 0.5, 0, 0.9, 0.4);
    }
    { const { at } = corridor(); const p = at(77, 0); // Fase 12.3: vitrine no corredor spawn→centro (par com worldmarks3d)
      const f = { x: p.x, z: p.z, rot: faceSpawn(p.x, p.z) }; // vitrine refinaria
      floorIn('hero', 'refineryPad', f, 0, 0, 27, 17, 0.32);
      for (const [lx, lz, h, r] of [[-9, -4, 15, 1.15], [-4.5, -5.5, 18, 1.3], [0, -4, 12.5, 1.0]]) {
        circleIn('hero', 'refineryColumn', f, lx, lz, r, 0, h);
      }
      circleIn('hero', 'refineryChimney', f, 7.5, -5, 0.92, 0, 19.2);
      for (const [lx, lz, r, h] of [[-8, 3, 2.4, 4], [-2.5, 4.5, 2, 3.4], [3, 3, 2.7, 4.6]]) {
        circleIn('hero', 'refineryTank', f, lx, lz, r, 0, h);
      }
      // pipelines elevados: pernas finas + tubo quando baixo
      for (const [lx, lz, len, drot, y] of [[-4.5, 0.5, 15, 0, 2.6], [4.5, -1, 9, Math.PI / 2, 3.4], [-8, -0.5, 7, Math.PI / 2, 1.4], [1, 6.8, 13, 0, 1.2]]) {
        rectIn('hero', 'refineryPipeline', f, lx, lz, len, 0.36, Math.max(0, y - 0.2), y + 0.2, drot);
        for (const t of [-0.42, 0, 0.42]) {
          const px = lx + Math.cos(drot) * len * t, pz = lz - Math.sin(drot) * len * t;
          circleIn('hero', 'refineryPipelineLeg', f, px, pz, 0.13, 0, y);
        }
      }
      rectIn('hero', 'pumpjack', f, 9.5, 4, 3.7, 2.5, 0, 3.9);
      floorCircleIn('hero', 'oilLagoon', f, -4, 12, 4.75, 0.52);
      for (const [lx, lz, drot] of [[-13.5, 8, 0.8], [12.5, 9.5, -0.6], [-12, -8.5, 2.2]]) {
        rectIn('hero', 'fallenPalm', f, lx, lz, 6.5, 0.55, 0, 0.62, drot);
      }
      for (const [lx, lz, ds] of [[13.5, -7, 1.15], [-14.5, -3, 0.95], [11, 13, 0.8]]) {
        floorIn('hero', 'dune', f, lx, lz, 12.6 * ds, 8.4 * ds, 1.45 * ds);
      }
      for (const [lx, lz] of [[-12.5, 11], [12.8, 1.5]]) circleIn('hero', 'bannerPole', f, lx, lz, 0.13, 0, 5.6);
    }
  } else if (scenario.id === 'Arukheea') {
    const { at } = corridor();
    // Fase 12.4: prisão along 55 (par visual×collider com worldmarks3d —
    // centro a ~69 m do slot real do comboio no 5×; spawn deriva do layout)
    const prisonPos = at(55, 0);
    const pf = { x: prisonPos.x, z: prisonPos.z, rot: faceSpawn(prisonPos.x, prisonPos.z) };
    { // morro da prisão: anéis sólidos com vão na escadaria (+Z local)
      const ring = (r, h, kind) => {
        const n = 28;
        for (let i = 0; i < n; i++) {
          const t = i / n * Math.PI * 2;
          const lx = Math.cos(t) * r, lz = Math.sin(t) * r;
          if (lz > r * 0.82 && Math.abs(lx) < 2.4) continue; // vão da escada/portão
          rectIn('hero', kind, pf, lx, lz, 2 * Math.PI * r / n + 0.3, 1.5, 0, h, -t + Math.PI / 2);
        }
      };
      ring(12.4, 1.15, 'prisonMound');
      ring(11.2, 2.3, 'prisonMound');
      ring(10.2, 3.5, 'prisonMound');
      floorCircleIn('hero', 'prisonPlateau', pf, 0, 0, 9.9, 5.22);
      circleIn('hero', 'prisonKeep', pf, 0, 0, 4.35, 5.2, 16.4);
      floorCircleIn('hero', 'heliPad', pf, 6.6, 0, 3.25, 5.34);
      rectIn('hero', 'prisonHeli', pf, 6.6, 0, 2.4, 8.0, 5.34, 7.6); // Apache forjado 8,4 m no heliporto (Forge #32)
      for (const lz of [-3.2, 3.2]) circleIn('hero', 'watchtower', pf, -6.8, lz, 1.32, 5.2, 11.3);
      rectIn('hero', 'gateWall', pf, -8.5, 11, 9, 0.64, 0, 2.45, -0.45);
      rectIn('hero', 'gateWall', pf, 8.5, 11, 9, 0.64, 0, 2.45, 0.45);
      rectIn('hero', 'cellWing', pf, -11.5, 5.5, 9, 3.65, 0, 5.05, -0.38);
      rectIn('hero', 'cellWing', pf, 11.5, 5.5, 9, 3.65, 0, 5.05, 0.38);
      for (const lx of [-2.6, 2.6]) rectIn('hero', 'gatePillar', pf, lx, 13.8, 0.94, 0.94, 0, 4.65);
      rectIn('hero', 'gateLeafClosed', pf, -1.09, 13.8, 1.96, 0.16, 0, 3.4);
      stairsIn('hero', 'prisonStairs', pf, 2.4, 13.1, 9.9, 9, 4.85);
    }
    { const p = at(74, 13), f = { x: p.x, z: p.z, rot: faceSpawn(p.x, p.z) }; // fábrica (Fase 10: ≤15° do eixo do slot; par com worldmarks3d)
      rectIn('hero', 'whaleFactory', f, 0, 0, 7.5, 4.05, 0, 3.9);
      circleIn('hero', 'factoryChimney', f, 2.6, -1.2, 0.62, 3.8, 8.6);
      rectIn('hero', 'factoryTank', f, -4.6, 1.8, 2.25, 1.85, 0, 1.85);
      rectIn('hero', 'factoryTank', f, -4.2, -1.6, 1.85, 1.45, 0, 1.45);
      for (const [lx, lz] of [[4.8, 1.5], [5.6, 0.2], [4.9, -1.2]]) circleIn('hero', 'oilBarrel', f, lx, lz, 0.35, 0, 0.9);
      for (const lx of [-6.4, -2.8]) rectIn('hero', 'gantryPost', f, lx, 1.8, 0.28, 0.28, 0, 5.05);
      circleIn('hero', 'factoryPipe', f, 3.6, -1.2, 0.16, 0, 4.6);
    }
    { const p = at(76, -16), f = { x: p.x, z: p.z, rot: faceSpawn(p.x, p.z) }; // cemitério de baleias ×2,4
      rectIn('hero', 'whaleCemetery', f, 0, 0, 6.3, 1.1, 0, 2.4);
      circleIn('hero', 'cemeteryMast', f, 1.8, 0.8, 0.16, 0, 6.2);
    }
    for (const [along, side, collapsed] of [[32, 12, false], [44, -14, true]]) {
      const p = at(along, side);
      addCircle('hero', collapsed ? 'burntHut' : 'strawHut', p.x, p.z, 1.08, 0, 2.5);
      const f = { x: p.x, z: p.z, rot: faceSpawn(p.x, p.z) + (collapsed ? 0.8 : -0.4) };
      rectIn('hero', 'hutFence', f, 0, 2.1, 3.2, 0.18, 0, 0.95);
    }
    { // arame farpado ao redor da prisão: segmentos com vão no portão
      const gateDir = framePoint({ x: 0, z: 0, rot: pf.rot }, 0, 1);
      const n = 36, r = 12.8;
      for (let i = 0; i < n; i++) {
        const t = i / n * Math.PI * 2;
        const dx = Math.cos(t), dz = Math.sin(t);
        if (dx * gateDir.x + dz * gateDir.z > 0.965) continue; // vão do portão/escada
        addRect('hero', 'prisonBarbwire', prisonPos.x + dx * r, prisonPos.z + dz * r,
          2 * Math.PI * r / n + 0.15, 0.16, -t + Math.PI / 2, 0, 1.18);
      }
    }
    { const p = at(22, -8); addRect('hero', 'foregroundRibs', p.x, p.z, 4.45, 0.75, faceSpawn(p.x, p.z) + 0.5, 0, 1.7); }
    { const p = at(26, 10); addRect('hero', 'foregroundBarbwire', p.x, p.z, 6.85, 0.18, faceSpawn(p.x, p.z) + 1.25, 0, 1.18); }
  }

  // ---------- 8. realocação determinística de spawn/loot cobertos ----------
  const allColliders = [...(layout.placementColliders ?? []), ...colliders];
  const blockedAt = (x, z, margin = 0.5) => allColliders.some((b) =>
    b.yMin < 1.0 && b.yMax > 0.55 &&
    x > b.minX - margin && x < b.maxX + margin && z > b.minZ - margin && z < b.maxZ + margin);
  const relocated = { botSpawns: 0, lootSpots: 0 };
  const relocate = (list, key) => {
    if (!Array.isArray(list)) return;
    list.forEach((p, idx) => {
      if (!p || !blockedAt(p.x, p.z)) return;
      for (let ring = 1; ring <= 14; ring++) {
        let done = false;
        for (let k = 0; k < 16 && !done; k++) {
          const a = (k / 16) * Math.PI * 2 + idx * 0.37;
          const x = p.x + Math.cos(a) * ring * 1.1, z = p.z + Math.sin(a) * ring * 1.1;
          const lim = (layout.size ?? 400) / 2 - 3;
          if (Math.abs(x) > lim || Math.abs(z) > lim || blockedAt(x, z)) continue;
          p.x = +x.toFixed(2); p.z = +z.toFixed(2);
          relocated[key]++; done = true;
        }
        if (done) break;
      }
    });
  };
  relocate(layout.botSpawns, 'botSpawns');
  relocate(layout.lootSpots, 'lootSpots');
  // loot interior sob mobília sólida: move dentro da casca (nunca p/ fora)
  relocated.interiorSpots = 0;
  const blockedInterior = (x, z, margin) => allColliders.some((b) =>
    b.yMin < 0.95 && b.yMax > 0.35 &&
    x > b.minX - margin && x < b.maxX + margin && z > b.minZ - margin && z < b.maxZ + margin);
  (layout.interiorSpots ?? []).forEach((spot, idx) => {
    if (!spot || spot.mezzanine || !blockedInterior(spot.x, spot.z, 0.05)) return;
    const s = layout.structures?.[spot.index];
    // anéis até 6 m + varredura fina: mobília com circulação garantida
    // (acesso 2026-12-20) pode cercar o spot a >3,6 m do ponto livre
    for (const ring of [0.6, 1.0, 1.4, 1.8, 2.2, 2.6, 3.0, 3.6, 4.2, 4.8, 5.4, 6.0]) {
      let done = false;
      for (let k = 0; k < 24 && !done; k++) {
        const a = (k / 24) * Math.PI * 2 + idx * 0.41;
        const x = spot.x + Math.cos(a) * ring, z = spot.z + Math.sin(a) * ring;
        if (blockedInterior(x, z, 0.15)) continue;
        if (s) {
          const c = Math.cos(s.rot ?? 0), sn = Math.sin(s.rot ?? 0);
          const dx = x - s.x, dz = z - s.z;
          const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
          if (Math.abs(lx) > s.w / 2 - 0.4 || Math.abs(lz) > s.d / 2 - 0.4) continue;
        }
        spot.x = +x.toFixed(2); spot.z = +z.toFixed(2);
        relocated.interiorSpots++; done = true;
      }
      if (done) break;
    }
  });

  return { colliders, floors, counts, excluded, relocated };
}

/** Ponto dentro de algum collider sólido (teste/auditoria). */
export function pointInColliders(colliders, x, z, margin = 0) {
  return (colliders ?? []).some((b) => b.yMin < 1.0 && b.yMax > 0.55 &&
    x > b.minX - margin && x < b.maxX + margin && z > b.minZ - margin && z < b.maxZ + margin);
}
