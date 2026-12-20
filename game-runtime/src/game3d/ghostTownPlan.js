// Khaaos Run — PLANO PURO da cidade fantasma de Barburhen (sem THREE).
// Extraído de barburhenGhostTown3d.js (frente colisão 2026-12-14) pelo
// mesmo motivo do districtsPlan: sim/sala derivam colliders dos mesmos
// placements do visual, sem arrastar THREE para o servidor.
// Sólidos (cerca/poste/pilha de tábuas) são invariantes por preset; o
// resto (chão modelado, flora, overlays de fachada) escala por density
// como prefixo determinístico.
import { SeededRng } from '../shared/rng.js';
import { roadSegments } from './detail3d.js';

export const SOLID_GHOST_TYPES = new Set(['rottenFence', 'leaningPole', 'plankPile']);

// ---------------------------------------------------------- placements ----
// Famílias e contagens na densidade 1 (high). O Low (dressingFactor .7)
// mantém a vitrine e raleia o fundo — nunca apaga a identidade.
export const GHOST_TOWN_COUNTS = Object.freeze({
  mossCushion: 108,   // almofada de musgo 3D (cone achatado irregular)
  mudMound: 70,      // montículo de barro com lábio seco
  crackLip: 55,       // lábio levantado de rachadura (profundidade legível)
  acidPuddle: 34,     // poça ácida com borda de lama (chuva ácida pousada)
  debris: 40,         // entulho modelado (fragmentos de concreto/madeira)
  rootCluster: 32,    // raízes expostas retomando o solo
  fernTuft: 78,      // tufo 3D de samambaia/capim (lâminas modeladas)
  rottenFence: 20,    // cerca apodrecida (postes tortos, ripas faltando)
  leaningPole: 12,    // poste de madeira inclinado + travessa + fios caídos
  plankPile: 18,      // pilha de tábuas podres
  vineCurtain: 48,    // trepadeira/musgo na base e fachada das estruturas
  boardedWindow: 48,  // janela quebrada tapada com tábuas
  wallStain: 72,      // escorrimento de ferrugem/musgo na parede
  wallDecay: 72,      // painel de degradação: reboco caído/tijolo/rachadura      // escorrimento de ferrugem/musgo na parede
  roofDamage: 22,     // laje danificada + musgo + viga exposta no telhado
  facadeRelief: 14,   // relevo arquitetônico: cornija, moldura, peitoril, pilastra
});

const distToSeg = (px, pz, seg) => {
  const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - seg.x1) * dx + (pz - seg.z1) * dz) / len2));
  return Math.hypot(px - (seg.x1 + dx * t), pz - (seg.z1 + dz * t));
};

/**
 * Placements PUROS da cidade fantasma (sem THREE): mesma seed → mesmas
 * âncoras. Cada item: { kind, x, z, rot, scale, district, corridor } onde
 * `corridor` é a distância ao longo do eixo spawn→centro (m) ou null.
 * Overlays de estrutura carregam { structureIndex, face, u, v } em vez de x/z.
 */
export function ghostTownPlacements(layout, { density = 1 } = {}) {
  const rng = new SeededRng(`${layout.seed}:Barburhen:ghost-town`);
  const d = 1; // gera o conjunto completo; não-sólido filtra no retorno
  const densityFrac = Math.max(0, Math.min(1, Number(density) || 0));
  const bound = (layout.size ?? 894) / 2 - 6;
  const spawn = layout.playerSpawn ?? { x: 179, z: 280 };
  const spawnLen = Math.hypot(spawn.x, spawn.z) || 1;
  const ux = -spawn.x / spawnLen, uz = -spawn.z / spawnLen; // spawn → centro
  const vx = -uz, vz = ux;                                   // perpendicular
  const roads = roadSegments(layout);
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
    return along >= -6 && along <= 190 && lateral <= 34 ? +along.toFixed(1) : null;
  };
  const districtOf = (x, z) => {
    let best = -1, bestD = Infinity;
    districts.slice(0, 4).forEach((dist, i) => {
      const dd = Math.hypot(x - dist.cx, z - dist.cz);
      if (dd < bestD) { bestD = dd; best = i; }
    });
    return best;
  };

  // Amostrador com viés de vitrine: 52% corredor spawn→centro (lateral
  // estreita perto do pouso, abrindo com a distância), 34% distritos,
  // 14% arena. É o inverso da dispersão uniforme que escondeu a flora.
  const sample = (margin, { roadBias = 0, minSpawn = 2.2 } = {}) => {
    for (let attempt = 0; attempt < 42; attempt++) {
      const roll = rng.next();
      let x, z;
      if (roll < .52) {
        const along = Math.pow(rng.next(), .72) * 185;      // concentra perto do pouso
        const lateral = (rng.next() + rng.next() - 1) * (10 + along * .16);
        x = spawn.x + ux * along + vx * lateral;
        z = spawn.z + uz * along + vz * lateral;
      } else if (roll < .86) {
        const dist = districts[Math.floor(rng.next() * 4) % 4] ?? { cx: 0, cz: 0, r: 120 };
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
      if (roadBias > 0) {
        // vegetação de fenda/borda: perto da via, não no meio da pista
        const near = roads.some((seg) => {
          const dd = distToSeg(x, z, seg);
          return dd > seg.width / 2 - 1.2 && dd < seg.width / 2 + 4.5;
        });
        if (!near && rng.next() > 1 - roadBias) continue;
      }
      return { x: +x.toFixed(2), z: +z.toFixed(2) };
    }
    return null;
  };

  const items = [];
  // Vitrine determinística do primeiro quadro: âncoras fixas no corredor
  // (along/lateral a partir do spawn real) garantem chão modelado, flora,
  // madeira podre e poça legíveis ao pousar em QUALQUER seed — presença
  // sorteada foi exatamente o que falhou na #515. Contam dentro do total.
  const showcase = [
    ['mossCushion', 6, -4], ['mossCushion', 12, 5], ['mossCushion', 22, -7], ['mossCushion', 34, 8],
    ['mudMound', 9, 7], ['mudMound', 26, -10],
    ['crackLip', 15, -3], ['crackLip', 30, 4],
    ['acidPuddle', 18, 8], ['acidPuddle', 38, -6],
    ['debris', 24, 10], ['rootCluster', 28, -12],
    ['fernTuft', 5, 4], ['fernTuft', 11, -6], ['fernTuft', 20, 9], ['fernTuft', 32, -9], ['fernTuft', 45, 7],
    ['rottenFence', 42, -14], ['leaningPole', 55, 16], ['plankPile', 36, 13],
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
      scale: +(1.18 + rng.next() * .3).toFixed(2),
      district: districtOf(placed.x, placed.z),
      corridor: corridorOf(placed.x, placed.z),
      showcase: true,
    });
  }
  const pushField = (kind, margin, opts = {}) => {
    const total = Math.max(0, Math.round(GHOST_TOWN_COUNTS[kind] * d) - (showcaseCounts[kind] ?? 0));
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

  pushField('mossCushion', .7);
  pushField('mudMound', .9);
  pushField('crackLip', .8, { roadBias: .45 });   // rachadura também no asfalto
  pushField('acidPuddle', 1.1, { roadBias: .3 });
  pushField('debris', 1.0);
  pushField('rootCluster', 1.1);
  pushField('fernTuft', .8, { roadBias: .5 });    // flora nas fendas/bordas
  pushField('rottenFence', 2.6, { minSpawn: 9 });
  pushField('leaningPole', 2.2, { minSpawn: 11 });
  pushField('plankPile', 1.8, { minSpawn: 7 });

  // ---- overlays de estrutura: envelhecimento preso à casca real ----
  // Estruturas habitáveis/ruínas ganham trepadeira na base, janela tapada,
  // escorrimento e telhado danificado. Faces laterais/traseiras e alturas
  // acima da porta: nunca cobrem placa, porta ou loot.
  const hosts = (layout.structures ?? [])
    .map((s, index) => ({ s, index }))
    .filter(({ s }) => s.h >= 3.2 && !['crate', 'barrier', 'container', 'monolith'].includes(s.kind));
  const nearestHosts = [...hosts].sort((a, b) =>
    Math.hypot(a.s.x - spawn.x, a.s.z - spawn.z) - Math.hypot(b.s.x - spawn.x, b.s.z - spawn.z));
  const pushOverlay = (kind, pick, hostFilter = () => true) => {
    const eligible = hosts.filter(({ s }) => hostFilter(s));
    const eligibleNearest = nearestHosts.filter(({ s }) => hostFilter(s));
    const total = Math.round(GHOST_TOWN_COUNTS[kind] * d);
    for (let i = 0; i < total && eligible.length; i++) {
      if (i < 6 && eligibleNearest[i % eligibleNearest.length]) {
        // Vitrine: estruturas mais perto do spawn envelhecem em TODAS as
        // faces que o jogador encara — inclusive a frontal, deslocada do
        // centro p/ nunca cobrir porta/placa (a #518 só envelhecia
        // traseira/laterais e a fachada lia lisa no celular).
        const { s, index } = eligibleNearest[i % eligibleNearest.length];
        const face = ['front', 'left', 'front', 'right', 'back', 'front'][i % 6];
        const faceW = (face === 'front' || face === 'back') ? s.w : s.d;
        const side = i % 2 ? 1 : -1;
        const u = face === 'front'
          ? side * Math.max(2.3, faceW / 2 - 1.9)
          : (i - 2) * Math.max(1, faceW / 5);
        items.push({
          kind, structureIndex: index, face,
          u: +u.toFixed(2),
          v: +pick(s).toFixed(2),
          rot: +(rng.next() * Math.PI * 2).toFixed(3),
          scale: 1.55,
          district: districtOf(s.x, s.z),
          corridor: corridorOf(s.x, s.z),
          x: s.x, z: s.z, showcase: true,
        });
        continue;
      }
      // viés: estruturas perto do corredor/spawn envelhecem primeiro
      const sorted = eligible
        .map((h) => ({ h, score: Math.hypot(h.s.x - spawn.x, h.s.z - spawn.z) + rng.next() * 260 }))
        .sort((a, b) => a.score - b.score);
      const { s, index } = sorted[Math.floor(rng.next() * Math.min(14, sorted.length))].h;
      const face = ['front', 'back', 'left', 'right', 'front'][Math.floor(rng.next() * 5) % 5];
      const faceW = (face === 'front' || face === 'back') ? s.w : s.d;
      let u = (rng.next() - .5) * Math.max(1, faceW - 2.4);
      if (face === 'front' && Math.abs(u) < 2.3) u = (u < 0 ? -1 : 1) * (2.3 + rng.next() * Math.max(.5, faceW / 2 - 2.6));
      items.push({
        kind, structureIndex: index, face,
        u: +u.toFixed(2),
        v: +pick(s).toFixed(2),
        rot: +(rng.next() * Math.PI * 2).toFixed(3),
        scale: +(1.15 + rng.next() * .7).toFixed(2),
        district: districtOf(s.x, s.z),
        corridor: corridorOf(s.x, s.z),
        x: s.x, z: s.z,
      });
    }
  };
  pushOverlay('vineCurtain', () => .4 + rng.next() * 1.1);                 // base da parede
  pushOverlay('boardedWindow', (s) => Math.min(s.h - 1.6, 2.9 + rng.next() * Math.max(1, s.h - 4.4)));
  pushOverlay('wallStain', (s) => Math.min(s.h - .8, 1.8 + rng.next() * Math.max(1, s.h - 2.6)));
  pushOverlay('wallDecay', (s) => Math.min(s.h - 1.4, 2.2 + rng.next() * Math.max(1, s.h - 3.6)));
  pushOverlay('roofDamage', (s) => s.h, (s) => s.canonicalType !== 'sniper' && s.kind !== 'tower');
  // REALISMO 3D (2026-12-14, #528): "estruturas quadriculadas e sem
  // harmonia". Caixa lisa com textura não lê arquitetura — falta
  // PROFUNDIDADE: cornija que projeta sombra, janela recuada com moldura
  // e peitoril, pilastras marcando ritmo. Relevo modelado nas estruturas
  // do corredor (primeiro quadro), mesma paleta da cidade fantasma.
  // (Transplantado para o plano puro na reconciliação com a #522, que
  // extraiu os placements para cá para derivar colliders no servidor.)
  pushOverlay('facadeRelief', (s) => Math.min(s.h - 1.8, 3.1 + rng.next() * Math.max(.6, s.h - 5)));

  const totals = {}, keepIdx = {};
  for (const item of items) totals[item.kind] = (totals[item.kind] ?? 0) + 1;
  for (const [kind, total] of Object.entries(totals)) {
    const target = Math.round(total * densityFrac);
    keepIdx[kind] = new Set(Array.from({ length: target },
      (_, k) => Math.floor((k + .5) * total / Math.max(1, target))));
  }
  const seen = {};
  const itemsOut = densityFrac >= 1 ? items : items.filter((item) => {
    if (SOLID_GHOST_TYPES.has(item.kind)) return true;
    const i = seen[item.kind] = (seen[item.kind] ?? 0) + 1;
    return keepIdx[item.kind].has(i - 1);
  });
  const counts = {};
  for (const item of itemsOut) counts[item.kind] = (counts[item.kind] ?? 0) + 1;
  return { items: itemsOut, counts };
}

