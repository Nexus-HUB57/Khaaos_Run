// Khaaos Run — PLANO PURO do pântano de Priadus (sem THREE), Fase 12.2.
// Espelho do ghostTownPlan de Barburhen: sim/sala derivam colliders dos
// mesmos placements do visual. Sólidos (tronco caído, pedra do templo,
// passarela de pranchas) invariantes por preset; o resto escala por
// density como prefixo determinístico — nunca apaga a identidade no Low.
import { SeededRng } from '../shared/rng.js';

export const SOLID_SWAMP_TYPES = new Set(['fallenLog', 'templeStone', 'walkwayPlank']);

export const PRIADUS_SWAMP_COUNTS = Object.freeze({
  mossPad: 60,        // almofada de musgo modelada (chão com relevo)
  mudMound: 44,        // montículo de lama de pântano
  swampPuddle: 30,     // poça escura com borda de lama (água quase preta)
  rootCluster: 32,     // raízes de mangue expostas
  fernTuft: 46,        // samambaia 3D legível
  mangroveSapling: 34, // muda de mangue (tronco + copa)
  sporeSacCluster: 24, // sacos de esporo violeta (assinatura alucinógena)
  skeletonCorpse: 12,  // esqueleto/corpo na folhagem (cânone W2)
  fallenLog: 24,       // tronco caído sólido — vault por cima
  templeStone: 26,     // pedra lavrada tombada sólida — vault/escalada
  walkwayPlank: 18,    // passarela de pranchas podres sobre a lama
});

/**
 * Placements PUROS do pântano (sem THREE): mesma seed → mesmas âncoras.
 * Viés de vitrine: corredor spawn→centro primeiro (primeiro quadro),
 * distritos depois, arena por último — contagem presente ≠ presença
 * legível (lição da #515).
 */
export function priadusSwampPlacements(layout, { density = 1 } = {}) {
  const rng = new SeededRng(`${layout.seed}:Priadus:swamp`);
  const densityFrac = Math.max(0, Math.min(1, Number(density) || 0));
  const bound = (layout.size ?? 894) / 2 - 6;
  const spawn = layout.playerSpawn ?? { x: -179, z: 280 };
  const spawnLen = Math.hypot(spawn.x, spawn.z) || 1;
  const ux = -spawn.x / spawnLen, uz = -spawn.z / spawnLen; // spawn → centro
  const vx = -uz, vz = ux;
  const colliders = [...(layout.placementColliders ?? layout.colliders ?? []), ...(layout.placementGuards ?? [])];
  const loot = layout.lootSpots ?? [];
  const districts = layout.districts ?? [];

  const clear = (x, z, margin) => Math.abs(x) <= bound && Math.abs(z) <= bound
    && colliders.every((c) => c.yMin > .5
      || x < c.minX - margin || x > c.maxX + margin
      || z < c.minZ - margin || z > c.maxZ + margin)
    && loot.every((l) => Math.hypot(x - l.x, z - l.z) > 3.2);
  const corridorOf = (x, z) => {
    const along = (x - spawn.x) * ux + (z - spawn.z) * uz;
    const lateral = Math.abs((x - spawn.x) * vx + (z - spawn.z) * vz);
    return along >= -6 && along <= 200 && lateral <= 36 ? +along.toFixed(1) : null;
  };
  const districtOf = (x, z) => {
    let best = -1, bestD = Infinity;
    districts.slice(0, 4).forEach((dist, i) => {
      const dd = Math.hypot(x - dist.cx, z - dist.cz);
      if (dd < bestD) { bestD = dd; best = i; }
    });
    return best;
  };
  const sample = (margin, { minSpawn = 2.2 } = {}) => {
    for (let attempt = 0; attempt < 42; attempt++) {
      const roll = rng.next();
      let x, z;
      if (roll < .52) {
        const along = Math.pow(rng.next(), .72) * 195;
        const lateral = (rng.next() + rng.next() - 1) * (10 + along * .16);
        x = spawn.x + ux * along + vx * lateral;
        z = spawn.z + uz * along + vz * lateral;
      } else if (roll < .88) {
        const dist = districts[Math.floor(rng.next() * 4) % 4] ?? { cx: 0, cz: 0, r: 130 };
        const a = rng.next() * Math.PI * 2;
        const r = Math.sqrt(rng.next()) * dist.r * .96;
        x = dist.cx + Math.cos(a) * r;
        z = dist.cz + Math.sin(a) * r;
      } else {
        x = (rng.next() - .5) * bound * 2;
        z = (rng.next() - .5) * bound * 2;
      }
      if (Math.hypot(x - spawn.x, z - spawn.z) < minSpawn) continue;
      if (!clear(x, z, margin)) continue;
      return { x: +x.toFixed(2), z: +z.toFixed(2) };
    }
    return null;
  };

  const items = [];
  // Vitrine determinística do primeiro quadro (âncoras fixas no corredor).
  const showcase = [
    ['mossPad', 6, -4], ['mossPad', 13, 5], ['mossPad', 24, -8], ['mossPad', 36, 9],
    ['mudMound', 10, 7], ['mudMound', 28, -11],
    ['swampPuddle', 17, -7], ['swampPuddle', 40, 7],
    ['fernTuft', 5, 4], ['fernTuft', 12, -6], ['fernTuft', 21, 9], ['fernTuft', 34, -9],
    ['rootCluster', 15, 8], ['rootCluster', 30, -13],
    ['mangroveSapling', 26, 13], ['mangroveSapling', 48, -15],
    ['sporeSacCluster', 19, -5], ['sporeSacCluster', 44, 11],
    ['skeletonCorpse', 23, 6],
    ['fallenLog', 33, -6], ['templeStone', 46, 8], ['walkwayPlank', 14, -9],
  ];
  const showcaseCounts = {};
  for (const [kind, along, lateral] of showcase) {
    let placed = null;
    for (const shift of [0, 3, -3, 6, -6, 10, -10]) {
      const x = spawn.x + ux * along + vx * (lateral + shift);
      const z = spawn.z + uz * along + vz * (lateral + shift);
      if (clear(x, z, 1.2)) { placed = { x, z }; break; }
    }
    if (!placed) continue;
    showcaseCounts[kind] = (showcaseCounts[kind] ?? 0) + 1;
    items.push({
      kind, x: +placed.x.toFixed(2), z: +placed.z.toFixed(2),
      rot: +(Math.atan2(ux, uz) + (rng.next() - .5) * .7).toFixed(3),
      scale: +(1.15 + rng.next() * .3).toFixed(2),
      district: districtOf(placed.x, placed.z),
      corridor: corridorOf(placed.x, placed.z),
      showcase: true,
    });
  }
  const pushField = (kind, margin, opts = {}) => {
    const total = Math.max(0, PRIADUS_SWAMP_COUNTS[kind] - (showcaseCounts[kind] ?? 0));
    for (let i = 0; i < total; i++) {
      const p = sample(margin, opts);
      if (!p) continue;
      items.push({
        kind, x: p.x, z: p.z,
        rot: +(rng.next() * Math.PI * 2).toFixed(3),
        scale: +(.75 + rng.next() * .75).toFixed(2),
        district: districtOf(p.x, p.z),
        corridor: corridorOf(p.x, p.z),
      });
    }
  };
  pushField('mossPad', .7);
  pushField('mudMound', .9);
  pushField('swampPuddle', 1.1);
  pushField('rootCluster', 1.1);
  pushField('fernTuft', .8);
  pushField('mangroveSapling', 1.4, { minSpawn: 6 });
  pushField('sporeSacCluster', .9);
  pushField('skeletonCorpse', 1.2, { minSpawn: 8 });
  pushField('fallenLog', 2.2, { minSpawn: 9 });
  pushField('templeStone', 1.8, { minSpawn: 8 });
  pushField('walkwayPlank', 1.8, { minSpawn: 7 });

  // Density = prefixo determinístico do não-sólido (sólido invariante).
  const solid = items.filter((i) => SOLID_SWAMP_TYPES.has(i.kind));
  const soft = items.filter((i) => !SOLID_SWAMP_TYPES.has(i.kind));
  const keptSoft = soft.slice(0, Math.round(soft.length * densityFrac));
  const kept = [...keptSoft, ...solid];
  const counts = {};
  for (const i of kept) counts[i.kind] = (counts[i.kind] ?? 0) + 1;
  return { items: kept, counts };
}
