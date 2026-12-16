// Khaaos Run — PLANO PURO da natureza (sem THREE).
// Extraído de world3d.buildNature (frente colisão 2026-12-14): árvores,
// arbustos, pinheiros densos de Barburhen e pedras nascem aqui, na MESMA
// sequência de rng do builder visual, sempre no conjunto COMPLETO (high).
// O visual fatia o prefixo do preset (low ⊂ medium ⊂ high — mesmas
// posições); a sim/sala derivam colliders de tronco/pedra do prefixo LOW
// (presente em todos os presets: nada invisível no celular, nada fantasma
// no Low; árvores extras do High seguem sem collider — pendência medida,
// ver COLISAO.md: tornar a floresta invariante estouraria o teto de tris
// do Low em Priadus).
import { SeededRng } from '../shared/rng.js';
import { linearScaleFor } from './safeZone.js';
import { canopyTint } from './detail3d.js';

// Paletas de copa por mundo (mesmas do world3d — tint por instância).
export const CANOPY_PALETTES = {
  CIGKV: [0x6a7a3c, 0x59682f, 0x7d8443, 0x8a6f3c],
  Barburhen: [0x3e7a34, 0x355e2f, 0x4a7a3a, 0x5d7a44],
  Priadus: [0x2f5d43, 0x275043, 0x3a6b52, 0x4a6b3f],
  Ckesalth: [0x7a6f3c, 0x8a7444, 0x6b6034, 0x6e5636],
  Arukheea: [0x5f6f8a, 0x54647f, 0x6b7f9a, 0x7a6f9a],
};
export function scenarioCanopyTint(scenario, rng) {
  const palette = CANOPY_PALETTES[scenario?.id] ?? CANOPY_PALETTES.CIGKV;
  return palette[Math.floor(rng.next() * palette.length) % palette.length];
}

// Contagens por preset (fórmulas históricas do buildNature).
export function natureCounts(scenario, q) {
  const areaScale = linearScaleFor(scenario?.id) ** 2;
  const barburhen = scenario?.id === 'Barburhen';
  const priadus = scenario?.id === 'Priadus';
  return {
    trees: Math.min(700, Math.max(8, Math.round(64 * q.treeFactor * (scenario?.treeDensity ?? 1)))),
    bushes: Math.max(6, Math.round(40 * q.bushFactor * (barburhen ? 2.2 : 1))),
    // PRIADUS REALISMO (veredito Roblox 2026-12-15): a mata densa LOD que
    // Barburhen ganhou na cidade fantasma entra em Priadus em escala de
    // floresta — é ela que planta dossel DENTRO dos distritos e no
    // corredor do pouso (o campo principal é proibido nos distritos).
    dense: barburhen ? Math.round(22 * q.treeFactor * Math.sqrt(areaScale))
      : priadus ? Math.round(170 * q.treeFactor) : 0,
    // Sub-bosque de Priadus (arbustos/samambaias baixas no corredor e nos
    // distritos): camada do meio que faltava entre chão e dossel.
    understory: priadus ? Math.round(150 * q.bushFactor) : 0,
    rocks: Math.max(6, Math.round(40 * q.rockFactor * Math.sqrt(areaScale))),
  };
}
export const NATURE_LOW = Object.freeze({ treeFactor: .55, bushFactor: .5, rockFactor: .5 });
const NATURE_HIGH = Object.freeze({ treeFactor: 1, bushFactor: 1, rockFactor: 1 });

/**
 * Placements completos (high) da natureza. Determinístico por seed do
 * layout (rng `${seed}:nature`, como o buildScene sempre fez).
 * @returns {{ treeSpots, bushSpots, denseSpots, rockSpots }}
 */
export function naturePlacements(layout, scenario) {
  const rng = new SeededRng(`${layout.seed}:nature`);
  const colliders = layout.placementColliders ?? layout.colliders ?? [];
  const free = (x, z, m = 4) => colliders.every((c) => x < c.minX - m || x > c.maxX + m || z < c.minZ - m || z > c.maxZ + m);
  const districtClear = (x, z, pad = 8) => layout.districts.every((d) => Math.hypot(x - d.cx, z - d.cz) > d.r + pad);
  const focusPoint = (span) => {
    const spawn = layout.playerSpawn ?? { x: 0, z: 0 };
    const len = Math.hypot(spawn.x, spawn.z) || 1;
    const ux = -spawn.x / len, uz = -spawn.z / len, vx = -uz, vz = ux;
    if (rng.next() < .58) {
      const along = Math.pow(rng.next(), .75) * 200;
      const lateral = (rng.next() + rng.next() - 1) * (12 + along * .18);
      return [spawn.x + ux * along + vx * lateral, spawn.z + uz * along + vz * lateral];
    }
    const dist = layout.districts[Math.floor(rng.next() * 4) % 4] ?? { cx: 0, cz: 0, r: 120 };
    const a = rng.next() * Math.PI * 2, r = Math.sqrt(rng.next()) * dist.r * .95;
    return [dist.cx + Math.cos(a) * r, dist.cz + Math.sin(a) * r];
  };
  const treeDensity = scenario?.treeDensity ?? 1;
  const treeSpacing = treeDensity > 3 ? 3.4 : 5.5;
  const areaScale = linearScaleFor(scenario?.id) ** 2;
  const span = (layout.size ?? 400) - 8;
  const counts = natureCounts(scenario, NATURE_HIGH);
  const barburhen = scenario?.id === 'Barburhen';

  const treeSpots = [];
  let guard = 0;
  while (treeSpots.length < counts.trees && guard++ < Math.max(600, counts.trees * 6)) {
    const x = (rng.next() - .5) * span, z = (rng.next() - .5) * span;
    if (!free(x, z) || !districtClear(x, z) || treeSpots.some((p) => Math.hypot(x - p.x, z - p.z) < treeSpacing)) continue;
    const s = .8 + rng.next() * .7;
    treeSpots.push({
      x, y: 0, z, s,
      sx: .87 + rng.next() * .26, sy: .92 + rng.next() * .20, sz: .87 + rng.next() * .26,
      rot: rng.next() * Math.PI * 2, tilt: (rng.next() - .5) * .1,
      tint: scenario ? scenarioCanopyTint(scenario, rng) : canopyTint(rng),
      trunkTint: rng.next() < .5 ? '#6b5433' : '#7a6140',
    });
  }

  const bushSpots = [];
  guard = 0;
  while (bushSpots.length < counts.bushes && guard++ < Math.max(400, counts.bushes * 6)) {
    const [x, z] = barburhen && bushSpots.length < counts.bushes * .62
      ? focusPoint(span)
      : [(rng.next() - .5) * (span - 12), (rng.next() - .5) * (span - 12)];
    if (!free(x, z, 2.5) || (!barburhen && !districtClear(x, z, 3))) continue;
    const tintRaw = scenario ? scenarioCanopyTint(scenario, rng) : null;
    bushSpots.push({
      x, y: 0, z, tintRaw,
      s: (barburhen ? .95 : .75) + rng.next() * .65, rot: rng.next() * Math.PI * 2,
    });
  }

  const denseSpots = [];
  if (barburhen) {
    guard = 0;
    while (denseSpots.length < counts.dense && guard++ < counts.dense * 14) {
      const [x, z] = denseSpots.length < counts.dense * .66
        ? focusPoint(span)
        : [(rng.next() - .5) * span, (rng.next() - .5) * span];
      if (!free(x, z, 5)) continue;
      if (treeSpots.some((p) => Math.hypot(x - p.x, z - p.z) < 7)) continue;
      if (denseSpots.some((p) => Math.hypot(x - p.x, z - p.z) < 8)) continue;
      if (Math.hypot(x - layout.playerSpawn.x, z - layout.playerSpawn.z) < 16) continue;
      const s = .75 + rng.next() * .65;
      denseSpots.push({
        x, y: 0, z, s,
        sx: .87 + rng.next() * .26, sy: .92 + rng.next() * .2, sz: .87 + rng.next() * .26,
        rot: rng.next() * Math.PI * 2, tilt: (rng.next() - .5) * .1,
        tint: scenarioCanopyTint(scenario, rng),
        trunkTint: rng.next() < .5 ? '#5d4a30' : '#6b5433',
      });
    }
    // scrub de Barburhen consome rng entre dense e pedras no builder
    // histórico — replica o consumo (high) p/ as pedras casarem.
    const SCRUB = Math.round(228 * areaScale);
    let si = 0; guard = 0;
    while (si < SCRUB && guard++ < SCRUB * 14) {
      const [x, z] = si < SCRUB * .62
        ? focusPoint(span)
        : [(rng.next() - .5) * span, (rng.next() - .5) * span];
      if (!free(x, z, 1.8)) continue;
      if (si % 20 >= 11 && !districtClear(x, z, 4)) continue;
      rng.next(); // s
      rng.next(); rng.next(); // rotation.y / tilt do scrub
      si++;
    }
  }

  const rockSpots = [];
  guard = 0;
  while (rockSpots.length < counts.rocks && guard++ < Math.max(400, counts.rocks * 6)) {
    const x = (rng.next() - .5) * (span - 2), z = (rng.next() - .5) * (span - 2);
    if (!free(x, z, 3) || !districtClear(x, z, 2)) continue;
    const rs = .5 + rng.next() * .9;
    const rockYScale = .35 + rng.next() * .5;
    rockSpots.push({
      x, z, rs, rockYScale,
      scaleZ: .5 + rng.next() * .9,
      rotX: rng.next() * .4, rotY: rng.next() * Math.PI * 2, rotZ: rng.next() * .4,
    });
  }
  // PRIADUS REALISMO: mata densa + sub-bosque com rng PRÓPRIO (não perturba
  // as sequências históricas de árvores/arbustos/pedras nem os colliders
  // derivados delas). Amostragem com viés: 72% corredor spawn→centro,
  // 28% dentro dos distritos — floresta onde o jogador pousa e caminha,
  // nunca só entre distritos (diagnóstico: 0 árvores a <60 m do spawn).
  const understorySpots = [];
  if (scenario?.id === 'Priadus') {
    const frng = new SeededRng(`${layout.seed}:priadus-forest`);
    const spawn = layout.playerSpawn ?? { x: 0, z: 0 };
    const len = Math.hypot(spawn.x, spawn.z) || 1;
    const ux = -spawn.x / len, uz = -spawn.z / len, vx = -uz, vz = ux;
    const forestPoint = () => {
      if (frng.next() < .72) {
        const along = 10 + Math.pow(frng.next(), 1.35) * 210;
        const lateral = (frng.next() + frng.next() - 1) * (10 + along * .34);
        return [spawn.x + ux * along + vx * lateral, spawn.z + uz * along + vz * lateral];
      }
      const dist = layout.districts[Math.floor(frng.next() * 4) % 4] ?? { cx: 0, cz: 0, r: 120 };
      const a = frng.next() * Math.PI * 2, r = Math.sqrt(frng.next()) * dist.r * .98;
      return [dist.cx + Math.cos(a) * r, dist.cz + Math.sin(a) * r];
    };
    const denseTarget = natureCounts(scenario, NATURE_HIGH).dense;
    guard = 0;
    while (denseSpots.length < denseTarget && guard++ < denseTarget * 16) {
      const [x, z] = forestPoint();
      if (!free(x, z, 5)) continue;
      if (Math.hypot(x - spawn.x, z - spawn.z) < 15) continue;
      if (treeSpots.some((p) => Math.hypot(x - p.x, z - p.z) < 6)) continue;
      if (denseSpots.some((p) => Math.hypot(x - p.x, z - p.z) < 6.5)) continue;
      const s = .95 + frng.next() * .75;
      denseSpots.push({
        x, y: 0, z, s,
        sx: .9 + frng.next() * .3, sy: 1 + frng.next() * .35, sz: .9 + frng.next() * .3,
        rot: frng.next() * Math.PI * 2, tilt: (frng.next() - .5) * .08,
        tint: scenarioCanopyTint(scenario, frng),
        trunkTint: frng.next() < .5 ? '#4a3a28' : '#5a4630',
      });
    }
    const underTarget = natureCounts(scenario, NATURE_HIGH).understory;
    guard = 0;
    while (understorySpots.length < underTarget && guard++ < underTarget * 16) {
      const [x, z] = forestPoint();
      if (!free(x, z, 2)) continue;
      if (Math.hypot(x - spawn.x, z - spawn.z) < 6) continue;
      understorySpots.push({
        x, y: 0, z,
        s: 1.1 + frng.next() * 1.1, rot: frng.next() * Math.PI * 2,
        tintRaw: scenarioCanopyTint(scenario, frng),
      });
    }
  }
  // Prefixo do preset = mata mais perto do pouso (Low vê a floresta do
  // primeiro quadro; o High acrescenta o fundo). Colliders derivam do
  // mesmo prefixo Low — tronco visível no celular sempre tem sólido.
  if (scenario?.id === 'Priadus') {
    const bySpawn = (a, b) => Math.hypot(a.x - layout.playerSpawn.x, a.z - layout.playerSpawn.z)
      - Math.hypot(b.x - layout.playerSpawn.x, b.z - layout.playerSpawn.z);
    denseSpots.sort(bySpawn);
    understorySpots.sort(bySpawn);
  }
  return { treeSpots, bushSpots, denseSpots, rockSpots, understorySpots };
}
