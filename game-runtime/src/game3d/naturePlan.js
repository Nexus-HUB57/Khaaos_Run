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
import { CIGKV_TRENCH_PLAN, trenchAxisDistance } from './trenchPlan.js'; // Frente B — reserva das trincheiras
import { inTrainingGround } from './trainingGroundPlan.js'; // Frente C — campo de treinamento reservado

// Paletas de copa por mundo (mesmas do world3d — tint por instância).
export const CANOPY_PALETTES = {
  CIGKV: [0x6a7a3c, 0x59682f, 0x7d8443, 0x8a6f3c],
  Barburhen: [0x3e7a34, 0x355e2f, 0x4a7a3a, 0x5d7a44],
  Priadus: [0x2f5d43, 0x275043, 0x3a6b52, 0x4a6b3f],
  Ckesalth: [0x7a6f3c, 0x8a7444, 0x6b6034, 0x6e5636],
  Arukheea: [0x3f7a4a, 0x356b42, 0x4a8552, 0x5d8a4a], // palmeira costeira (Lucas 2026-12-24): verde de fronde, não cinza-astral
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
  const colliders = [...(layout.placementColliders ?? layout.colliders ?? []), ...(layout.placementGuards ?? [])]; // guardas: natureza fora das cascas
  const free = (x, z, m = 4) => colliders.every((c) => x < c.minX - m || x > c.maxX + m || z < c.minZ - m || z > c.maxZ + m);
  const districtClear = (x, z, pad = 8) => layout.districts.every((d) => Math.hypot(x - d.cx, z - d.cz) > d.r + pad);
  // Frente B — trincheiras do CIGKV: tronco/pedra/arbusto nunca nascem
  // dentro do fosso nem sobre o parapeito, em nenhuma seed.
  const trenchClear = (x, z) => scenario?.id !== 'CIGKV' ||
    trenchAxisDistance(x, z) >= CIGKV_TRENCH_PLAN.profile.reserveM;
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
    if (!free(x, z) || !districtClear(x, z) || !trenchClear(x, z) || (scenario?.id === 'CIGKV' && inTrainingGround(x, z, 2)) || treeSpots.some((p) => Math.hypot(x - p.x, z - p.z) < treeSpacing)) continue;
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
    if (!free(x, z, 2.5) || !trenchClear(x, z) || (!barburhen && !districtClear(x, z, 3)) || (scenario?.id === 'CIGKV' && inTrainingGround(x, z, 2))) continue;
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
    if (!free(x, z, 3) || !trenchClear(x, z) || !districtClear(x, z, 2)) continue;
    if (!free(x, z, 3) || !districtClear(x, z, 2) || (scenario?.id === 'CIGKV' && inTrainingGround(x, z, 2))) continue;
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
    // FASE 10 (resíduo Priadus 80): CLAREIRA DE LEITURA do primeiro quadro.
    // O instrumento do teste cego mediu os 4 raios (olho/TPS → centro/topo
    // do Templo Antigo da vitrine, at(62,2) no frame do spawn) cruzando
    // troncos/dosséis da mata a 5,5–35 m do slot real de desembarque
    // (slot ≈ along 13, lateral −2 nesse frame; câmera TPS atrás dele).
    // A mata continua densa e com a MESMA contagem: pontos sorteados
    // dentro do corredor de visada desembarque→templo são rejeitados e a
    // amostragem replanta nos flancos (transplante, não remoção — nenhum
    // marco/colisor sai; colliders derivam deste mesmo plano). É a trilha
    // da calçada do templo aberta na selva: flancos fechados, eixo legível.
    const sightA = { along: 4, lat: -2 };   // atrás do slot/TPS
    const sightB = { along: 62, lat: 2 };   // Templo Antigo da vitrine
    const inSightCorridor = (x, z, halfWidth) => {
      const dx = x - spawn.x, dz = z - spawn.z;
      const along = dx * ux + dz * uz, lat = dx * vx + dz * vz;
      const abAlong = sightB.along - sightA.along, abLat = sightB.lat - sightA.lat;
      const t = Math.max(0, Math.min(1,
        ((along - sightA.along) * abAlong + (lat - sightA.lat) * abLat)
        / (abAlong * abAlong + abLat * abLat)));
      const pa = sightA.along + abAlong * t, pl = sightA.lat + abLat * t;
      return Math.hypot(along - pa, lat - pl) < halfWidth;
    };
    const denseTarget = natureCounts(scenario, NATURE_HIGH).dense;
    guard = 0;
    while (denseSpots.length < denseTarget && guard++ < denseTarget * 16) {
      const [x, z] = forestPoint();
      if (!free(x, z, 5)) continue;
      if (inSightCorridor(x, z, 6)) continue; // Fase 10: dossel fora da visada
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
      if (inSightCorridor(x, z, 4)) continue; // Fase 10: sub-bosque fora da visada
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

// ── Flora funcional (Fauna/Flora IA 2026-12-17) ─────────────────────────
// Cobertura de flora que ESCONDE de verdade: arbustos/sub-bosque/mata do
// prefixo LOW (visível no celular fraco — nunca cobertura invisível de
// High) viram pontos de concealment puros e determinísticos. A sim usa
// para percepção da fauna e visão dos bots; o visual expõe os mesmos
// pontos. Índice em grade 12 m: consulta O(vizinhos), sem varrer o campo.
export const FLORA_COVER_CELL = 12;

/**
 * Pontos de cobertura do prefixo Low: bush (raio ~1.6·s), understory
 * (~2.0·s) e dense canopy (~2.6·s, só quebra silhueta). `strength` é a
 * densidade local 0..1 antes da postura/ruído do jogador.
 */
export function floraCoverSpots(layout, scenario) {
  const plan = naturePlacements(layout, scenario);
  const low = natureCounts(scenario, NATURE_LOW);
  const spots = [];
  const push = (list, n, kind, radiusMul, strength) => {
    for (const p of (list ?? []).slice(0, n)) {
      spots.push({
        x: p.x, z: p.z, kind,
        radius: Math.max(1.1, radiusMul * (p.s ?? 1)),
        strength,
      });
    }
  };
  push(plan.bushSpots, low.bushes, 'bush', 1.7, 0.85);
  push(plan.understorySpots, low.understory, 'understory', 2.1, 0.95);
  push(plan.denseSpots, low.dense, 'canopy', 2.7, 0.55);
  return spots;
}

/** Índice espacial simples (grade) para consultas de cobertura. */
export function floraCoverIndex(spots) {
  const cells = new Map();
  for (const s of spots ?? []) {
    const key = `${Math.floor(s.x / FLORA_COVER_CELL)},${Math.floor(s.z / FLORA_COVER_CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(s);
  }
  return { spots: spots ?? [], cells };
}

/**
 * Cobertura 0..1 num ponto, modulada por postura e ruído:
 * deitado no mato some; em pé correndo, o mato só quebra a silhueta.
 * opts: { posture: 'stand'|'crouch'|'prone', noise: 0..2, firing }
 */
export function floraCoverAt(index, x, z, opts = {}) {
  if (!index?.cells) return 0;
  const cx = Math.floor(x / FLORA_COVER_CELL);
  const cz = Math.floor(z / FLORA_COVER_CELL);
  let best = 0;
  for (let gx = cx - 1; gx <= cx + 1; gx++) {
    for (let gz = cz - 1; gz <= cz + 1; gz++) {
      for (const s of index.cells.get(`${gx},${gz}`) ?? []) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d > s.radius) continue;
        const fall = 1 - (d / s.radius) * 0.45;
        best = Math.max(best, s.strength * fall);
      }
    }
  }
  if (best <= 0) return 0;
  const postureMul = opts.posture === 'prone' ? 1
    : opts.posture === 'crouch' ? 0.78 : 0.45;
  const noiseMul = 1 - Math.min(1, Math.max(0, (opts.noise ?? 1) - 0.6)) * 0.45;
  const firingMul = opts.firing ? 0.25 : 1;
  return Math.max(0, Math.min(1, best * postureMul * noiseMul * firingMul));
}
