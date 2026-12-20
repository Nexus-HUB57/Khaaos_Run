// Khaaos Run — Fase 6: detalhes de cenário (lógica PURA, sem THREE).
// Estradas, props e detalhes de fachada calculados de forma determinística
// (mesma seed => mesma decoração) para o renderizador consumir como "burro".
// COLISÃO (2026-12-14): props/tráfego/natureza sólidos têm collider derivado
// destes placements (colliders3d) e são invariantes por preset gráfico;
// só o não-sólido (pneu/cone/palete/entulho/samambaia) escala por density
// como prefixo determinístico do conjunto completo.
import { SeededRng } from '../shared/rng.js';
import { linearScaleFor } from './safeZone.js';
import { inTrainingGround } from './trainingGroundPlan.js'; // Frente C — campo de treinamento reservado // Fase 12 — escala do mundo

const MARGIN = 1.2; // folga padrão contra colliders

export const SOLID_PROP_TYPES = new Set(['lamp', 'barrel', 'crate', 'sandbag', 'barrierprop', 'tank', 'hummer']);
export const SOLID_NATURAL_TYPES = new Set(['stone', 'fallenLog', 'stump']);

// Filtra o não-sólido por density (amostra espaçada por tipo — distribuição
// espacial preservada, contagem exata); sólido sempre fica.
function keepSolidPrefix(list, density, solidTypes) {
  const d = Math.max(0, Math.min(1, Number(density) || 0));
  if (d >= 1) return list;
  const totals = {}, keepIdx = {};
  for (const item of list) totals[item.type] = (totals[item.type] ?? 0) + 1;
  for (const [type, total] of Object.entries(totals)) {
    const target = Math.round(total * d);
    keepIdx[type] = new Set(Array.from({ length: target },
      (_, k) => Math.floor((k + .5) * total / Math.max(1, target))));
  }
  const seen = {};
  return list.filter((item) => {
    if (solidTypes.has(item.type)) return true;
    const i = seen[item.type] = (seen[item.type] ?? 0) + 1;
    return keepIdx[item.type].has(i - 1);
  });
}

// distância ponto→segmento (para props acompanharem a estrada)
function distToSeg(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / len2));
  return Math.hypot(px - (x1 + dx * t), pz - (z1 + dz * t));
}

// um segmento (retângulo de largura `w`) intersecta algum collider no chão?
function segHitsCollider(x1, z1, x2, z2, w, colliders, margin = MARGIN) {
  for (const c of colliders) {
    if (c.yMin > 0.5) continue; // só bloqueio ao nível do chão importa p/ estrada
    // amostra o eixo do segmento (passo de 1.5m) + discos de raio w/2
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(2, Math.ceil(len / 1.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
      const r = w / 2;
      if (px > c.minX - r - margin && px < c.maxX + r + margin && pz > c.minZ - r - margin && pz < c.maxZ + r + margin) return true;
    }
  }
  return false;
}

// resolve o caminho centro→distrito desviando de estruturas com UM joelho (2 sub-segmentos)
function clearPath(x1, z1, x2, z2, w, colliders, bound = 195) {
  if (!segHitsCollider(x1, z1, x2, z2, w, colliders)) return [[x1, z1, x2, z2]];
  const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
  const dx = x2 - x1, dz = z2 - z1;
  const len = Math.hypot(dx, dz) || 1;
  const nx = -dz / len, nz = dx / len; // perpendicular
  for (const off of [10, 15, 20, 26, 32, 40, 48]) {
    for (const s of [1, -1]) {
      const jx = mx + nx * off * s, jz = mz + nz * off * s;
      if (Math.abs(jx) > bound || Math.abs(jz) > bound) continue;
      if (!segHitsCollider(x1, z1, jx, jz, w, colliders) && !segHitsCollider(jx, jz, x2, z2, w, colliders)) {
        return [[x1, z1, jx, jz], [jx, jz, x2, z2]];
      }
    }
  }
  return [[x1, z1, x2, z2]]; // fallback: reta (caso patológico)
}

// um disco (ponto + raio) intersecta algum collider no chão?
function discHitsCollider(px, pz, r, colliders, margin = MARGIN) {
  for (const c of colliders) {
    if (c.yMin > 0.5) continue;
    if (px > c.minX - r - margin && px < c.maxX + r + margin && pz > c.minZ - r - margin && pz < c.maxZ + r + margin) return true;
  }
  return false;
}

// ─── Fase 58 — VIAS CANÔNICAS POR MUNDO (cânon README "Mundos Oficiais") ───
// Viação asfaltada existe APENAS nos mundos urbanos:
//   • CIGKV — "Khaaos Ville", campo de instrução com setor "Urbano Denso";
//   • W1 Barburhen — ambiente urbano pós-guerra (grid urbano irregular,
//     "carros abandonados").
// As descrições oficiais de W2 Priadus (selva/pântano), W3 Ckesalth (deserto)
// e W4 Arukheea (ilha) NÃO citam estradas nem ruas — a rede urbana de Khaoos
// Ville que vazava para esses mundos é DIVERGÊNCIA corrigida aqui. Este é o
// ponto único de verdade: estradas, calçadas, faixas de pedestre, tráfego
// (carros/vans) e props de beira de via desaparecem juntos nos mundos de
// natureza, e o dressing natural/distorito volta a ocupar o solo.
export const URBAN_WORLDS = Object.freeze(new Set(['CIGKV', 'Barburhen']));

/**
 * O mundo tem vias (estradas/ruas asfaltadas) segundo o cânon do README?
 * Urbanos: CIGKV e Barburhen. Natureza (sem vias): Priadus, Ckesalth, Arukheea.
 */
export function hasCanonicalRoads(scenarioId) {
  return URBAN_WORLDS.has(scenarioId);
}

/**
 * Estradas de Khaoos Ville: 4 radiais (praça central → distrito) + anel de perímetro.
 * Cada distrito recebe um "ponto de aproximação": o primeiro ponto (varrendo direções
 * giradas ao redor do centro) de onde a praça enxerga em linha reta livre de
 * construções. Assim nenhuma estrada termina dentro de um galpão.
 * Fase 58 — mundos de natureza (Priadus/Ckesalth/Arukheea) NÃO geram vias:
 * devolve [] (determinístico) e todo o pipeline consumidor (calçadas, faixas,
 * tráfego, props de via, avoidance de dressing) entra em coerência de cânon.
 * @returns [{ x1, z1, x2, z2, width, kind: 'radial'|'ring' }]
 */
export function roadSegments(layout, { width = 7.5 } = {}) {
  if (!hasCanonicalRoads(layout.scenarioId)) return [];
  // Fase 12: o joelho de desvio das vias pode ir até a borda do mundo (195 na escala 1×; 442 no CIGKV).
  const bound = (layout.size ?? 400) / 2 - 5;
  const colliders = layout.placementColliders ?? layout.colliders;
  const outer = layout.districts.slice(0, 4); // 4 distritos externos; [4] é a praça central
  const starts = outer.map((d) => {
    const L = Math.hypot(d.cx, d.cz) || 1;
    return [(d.cx / L) * 30, (d.cz / L) * 30]; // borda da praça (evita monolito/terminal)
  });
  const tips = outer.map((d, i) => {
    const [sx, sz] = starts[i];
    const bx = sx - d.cx, bz = sz - d.cz; // vetor centro→praça
    const bl = Math.hypot(bx, bz) || 1;
    const ux = bx / bl, uz = bz / bl;
    for (const da of [0, .24, -.24, .48, -.48, .72, -.72, .96, -.96, 1.2, -1.2]) {
      const c = Math.cos(da), s = Math.sin(da);
      const rx = ux * c - uz * s, rz = ux * s + uz * c; // direção de aproximação girada
      for (let back = 4; back <= 48; back += 4) {
        const px = d.cx + rx * back, pz = d.cz + rz * back;
        if (discHitsCollider(px, pz, width / 2, colliders)) continue;
        if (!segHitsCollider(sx, sz, px, pz, width, colliders)) return [px, pz];
      }
    }
    return [d.cx + ux * 50, d.cz + uz * 50]; // fallback: recuado para a praça
  });
  const segments = [];
  for (let i = 0; i < outer.length; i++) {
    const [tx, tz] = tips[i];
    for (const [ax, az, bx, bz] of clearPath(starts[i][0], starts[i][1], tx, tz, width, colliders, bound)) {
      segments.push({ x1: ax, z1: az, x2: bx, z2: bz, width, kind: 'radial' });
    }
  }
  // anel de perímetro entre aproximações adjacentes (0↔1, 1↔3, 3↔2, 2↔0)
  const ringPairs = [[0, 1], [1, 3], [3, 2], [2, 0]];
  for (const [a, b] of ringPairs) {
    const [ax, az] = tips[a], [bx, bz] = tips[b];
    for (const [cx, cz, dx2, dz2] of clearPath(ax, az, bx, bz, width * 0.85, colliders, bound)) {
      segments.push({ x1: cx, z1: cz, x2: dx2, z2: dz2, width: width * 0.85, kind: 'ring' });
    }
  }
  return segments;
}

/**
 * Props decorativos (sólidos têm collider via colliders3d): postes de luz, barris, pneus, sacos de areia,
 * paletes e margens de calçada — ao longo das estradas e nas bordas de estruturas.
 * @returns [{ type, x, z, rot, s }]
 */
export function propPlacements(layout, { seed = 'props', density = 1 } = {}) {
  const rng = new SeededRng(`${layout.seed}:${layout.scenarioId}:${seed}`);
  const roads = roadSegments(layout);
  const colliders = [...(layout.placementColliders ?? layout.colliders), ...(layout.placementGuards ?? [])]; // guardas: nada dentro de casca/porta
  const free = (x, z, m = 1.1) => colliders.every(c => x < c.minX - m || x > c.maxX + m || z < c.minZ - m || z > c.maxZ + m);
  const lootClear = (x, z) => (layout.lootSpots || []).every(l => Math.hypot(x - l.x, z - l.z) > 3.2);
  const out = [];
  const push = (type, x, z, rot, s = 1, minGap = 2.4) => {
    // Fase 12: props de via até a borda do mundo (196 na escala 1×; 443 no CIGKV).
    if (Math.abs(x) > (layout.size ?? 400) / 2 - 4 || Math.abs(z) > (layout.size ?? 400) / 2 - 4) return;
    if (!free(x, z) || !lootClear(x, z)) return;
    // Frente C — prop de via/estrutura nunca nasce dentro do campo de treinamento
    if (layout.scenarioId === 'CIGKV' && inTrainingGround(x, z, 1.5)) return;
    if (out.some(p => Math.hypot(p.x - x, p.z - z) < minGap)) return; // evita amontoado
    out.push({ type, x: +x.toFixed(2), z: +z.toFixed(2), rot: +rot.toFixed(3), s: +s.toFixed(2) });
  };

  // CIGKV — cluster hero do barril forjado (Forge3D #564) no PRIMEIRO
  // QUADRO do pouso (veredito Lucas 2026-12-16: asset provado, mas os
  // placements junk de beira de estrada não garantiam nenhum barril no
  // caminho). 3 barris em pé a ~21–25 m à frente do spawn (0,335),
  // 1–3 m à esquerda do eixo: dentro do meio-quadro em retrato a partir
  // do slot real/TPS, sem ocluir a Torre (guarda em
  // cigkv-primeiro-quadro.test.js). Sólidos: collider e troca pelo GLB
  // forjado vêm de graça pelo mesmo caminho dos demais placements.
  if (layout.scenarioId === 'CIGKV') {
    push('barrel', 2, 312, .4, 1, .9);
    push('barrel', 3.1, 310.7, 2.2, .95, .9);
    push('barrel', 1.2, 310.2, 4.1, 1.05, .9);
    // Forge3D 2º ciclo — tanque e Hummer velhos/apodrecidos flanqueando o
    // desembarque a ~35 m do spawn (0,335): tanque à esquerda com o canhão
    // em diagonal p/ o centro, Hummer à direita apontando p/ o centro.
    // Dentro do retrato TPS sem girar a câmera e sem ocluir a Torre
    // (x=8, z=285; guarda em forge3d-tanque-hummer-cigkv.test.js).
    // minGap grande = nenhum prop de via nasce sobre o casco/carroceria.
    push('tank', -2.5, 297, -2.67, 1, 7);
    push('hummer', 11, 298, -2.73, 1, 6);
  }

  for (const seg of roads) {
    const len = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1);
    const ux = (seg.x2 - seg.x1) / len, uz = (seg.z2 - seg.z1) / len;
    const nx = -uz, nz = ux;
    const half = seg.width / 2;
    // postes de luz a cada ~26m, alternando os lados
    for (let d = 8; d < len - 6; d += 26) {
      const side = (Math.round(d / 26) % 2) ? 1 : -1;
      push('lamp', seg.x1 + ux * d + nx * (half + 1.6) * side, seg.z1 + uz * d + nz * (half + 1.6) * side,
        Math.atan2(nx * side, nz * side) * -1);
    }
    // barris e pneus rentes à borda (junk de beira de estrada) — densidade Fase 7
    const junk = seg.kind === 'radial' ? 5 : 3;
    for (let i = 0; i < junk; i++) {
      const d = 10 + rng.next() * Math.max(4, len - 22);
      const side = rng.next() < .5 ? 1 : -1;
      const roll = rng.next();
      const type = roll < .42 ? 'barrel' : roll < .68 ? 'tire' : roll < .84 ? 'cone' : 'barrel';
      push(type, seg.x1 + ux * d + nx * (half + .9 + rng.next() * .8) * side,
        seg.z1 + uz * d + nz * (half + .9 + rng.next() * .8) * side, rng.next() * Math.PI * 2,
        .85 + rng.next() * .4);
    }
    // caixotes de suprimento perto de estruturas logísticas (GLTF crate)
    if (seg.kind === 'radial' && rng.next() < .5) {
      const d = 14 + rng.next() * Math.max(6, len - 30);
      const side = rng.next() < .5 ? 1 : -1;
      push('crate', seg.x1 + ux * d + nx * (half + 1.1) * side,
        seg.z1 + uz * d + nz * (half + 1.1) * side, rng.next() * Math.PI, .9 + rng.next() * .35);
    }
    // paletes ocasionais
    if (seg.kind === 'ring' && rng.next() < .8) {
      const d = len * (.3 + rng.next() * .4);
      const side = rng.next() < .5 ? 1 : -1;
      push('pallet', seg.x1 + ux * d + nx * (half + 1.4) * side, seg.z1 + uz * d + nz * (half + 1.4) * side, rng.next() * Math.PI);
    }
  }

  // sacos de areia e barricadas de trincheira junto a estruturas grandes (h>=2)
  for (const s of layout.structures) {
    if (s.h < 2 || s.kind === 'monolith') continue;
    const n = s.h >= 6 ? 2 : 1;
    // caixotes junto a depósitos/armazéns (Fase 7 — densidade de props)
    if ((s.kind === 'warehouse' || s.kind === 'depot' || s.kind === 'hangar') && rng.next() < .75) {
      for (let i = 0; i < 2; i++) {
        const side = rng.int(0, 3);
        const off = (side === 0 ? [s.x + s.w / 2 + 1.4, s.z + (rng.next() - .5) * s.d]
          : side === 1 ? [s.x - s.w / 2 - 1.4, s.z + (rng.next() - .5) * s.d]
            : side === 2 ? [s.x + (rng.next() - .5) * s.w, s.z + s.d / 2 + 1.4]
              : [s.x + (rng.next() - .5) * s.w, s.z - s.d / 2 - 1.4]);
        push('crate', off[0], off[1], rng.next() * Math.PI, .85 + rng.next() * .4);
      }
    }
    for (let i = 0; i < n; i++) {
      const side = rng.int(0, 3);
      const off = (side === 0 ? [s.x + s.w / 2 + 1.8, s.z + (rng.next() - .5) * s.d]
        : side === 1 ? [s.x - s.w / 2 - 1.8, s.z + (rng.next() - .5) * s.d]
          : side === 2 ? [s.x + (rng.next() - .5) * s.w, s.z + s.d / 2 + 1.8]
            : [s.x + (rng.next() - .5) * s.w, s.z - s.d / 2 - 1.8]);
      const type = rng.next() < .6 ? 'sandbag' : 'barrierprop';
      push(type, off[0], off[1], rng.next() * Math.PI, .9 + rng.next() * .3);
    }
  }

  // Barburhen — escombros de manutenção e ruína industrial.
  // São apenas dressing visual: ficam fora dos colliders e usam a mesma seed
  // do mapa para que o setor permaneça reproduzível entre sessões/replays.
  if (layout.scenarioId === 'Barburhen') {
    for (const s of layout.structures) {
      if (s.h < 2 || s.kind === 'monolith' || s.kind === 'crate') continue;
      const count = s.h >= 6 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const side = rng.int(0, 3);
        const along = (rng.next() - .5) * .78;
        const edge = side === 0 ? [s.x + s.w / 2 + 1.8, s.z + along * s.d]
          : side === 1 ? [s.x - s.w / 2 - 1.8, s.z + along * s.d]
            : side === 2 ? [s.x + along * s.w, s.z + s.d / 2 + 1.8]
              : [s.x + along * s.w, s.z - s.d / 2 - 1.8];
        push(rng.next() < .72 ? 'rubble' : 'rubbleSlab', edge[0] + (rng.next() - .5) * .8,
          edge[1] + (rng.next() - .5) * .8, rng.next() * Math.PI * 2, .55 + rng.next() * .85);
      }
    }
    // Pequenos montes soltos quebram áreas vazias entre vias e pátios.
    // Fase 12.1 — contagem × área e vão do mundo ampliado (instanciado).
    const rubbleSpan = (layout.size ?? 400) - 20;
    for (let i = 0; i < Math.round(24 * linearScaleFor(layout.scenarioId) ** 2); i++) {
      const x = (rng.next() - .5) * rubbleSpan, z = (rng.next() - .5) * rubbleSpan;
      push('rubble', x, z, rng.next() * Math.PI * 2, .45 + rng.next() * .65);
    }
  }
  return keepSolidPrefix(out, density, SOLID_PROP_TYPES);
}

// P0.2 itens 5/8 + P1.1–P1.5 — PALETA ASSINATURA do dressing natural.
// Antes, pedra/tronco/toco tinham EXATAMENTE as mesmas três cores nos cinco
// mundos e a samambaia só mudava em Priadus/Ckesalth: qualquer pedra servia
// para qualquer mundo. Agora cada material de chão carrega a assinatura do
// cânone — concreto militar e madeira de oficial (CIGKV), concreto com musgo
// vivo e madeira encharcada (Barburhen), pedra de templo com limo e mangue
// retorcido (Priadus), mesa estratificada cor de areia e palmeira seca
// (Ckesalth), pedra da prisão e palha carbonizada (Arukheea). Três variantes
// por material mantêm a variação anti-cópia sem custo: são só tints de
// instância, nenhum draw call ou textura novos (orçamento low-end intacto).
const dressingPalette = (stone, fallenLog, stump, fern) => Object.freeze({
  stone: Object.freeze(stone), fallenLog: Object.freeze(fallenLog),
  stump: Object.freeze(stump), fern: Object.freeze(fern),
});
export const WORLD_DRESSING_PALETTES = Object.freeze({
  CIGKV: dressingPalette(
    ['#9a958a', '#8a8f98', '#a89f8d'], // concreto militar gasto (P1.1)
    ['#6b4a2f', '#7a5636', '#5d3f28'], // madeira velha de casa de oficial
    ['#77522f', '#654628', '#86603a'],
    ['#5a6b3f', '#687a49', '#4c5c35'], // verde-oliva
  ),
  Barburhen: dressingPalette(
    ['#6d8a52', '#597a42', '#7f9a5e'], // concreto tomado por musgo vivo #3E7A34 (P1.2)
    ['#4e3b2a', '#5c4a30', '#423324'], // madeira encharcada de chuva ácida
    ['#5a4630', '#4c3a28', '#68543a'],
    ['#3e7a34', '#4c8a3e', '#356b2c'], // musgo/grama vivos, não verde morto
  ),
  Priadus: dressingPalette(
    ['#7a7d6e', '#686c5c', '#8a8d7a'], // PRIADUS REALISMO: pedra cinzenta legível contra o musgo fundo
    ['#4a3220', '#3d2a1c', '#573d28'], // mangue retorcido
    ['#503824', '#43301e', '#5e442c'],
    ['#2e5238', '#3a6344', '#27452f'], // verde-pântano escuro e fechado
  ),
  Ckesalth: dressingPalette(
    ['#c9a86f', '#b98d55', '#e0c48d'], // mesa estratificada / areia pálida #E8D9A8 (P1.4)
    ['#a98a5f', '#96754e', '#bda06f'], // palmeira derrubada e ressecada
    ['#b08f5c', '#9c7a4e', '#c2a26e'],
    ['#8a7c4a', '#777044', '#9a8a54'], // capim seco de deserto
  ),
  Arukheea: dressingPalette(
    ['#5a5a58', '#4c4f4c', '#6b6a63'], // pedra da prisão #5A5A58 (P1.5)
    ['#3a2c22', '#2e241d', '#54402c'], // palha/madeira carbonizada
    ['#463628', '#382c20', '#5a4632'],
    ['#4a5d4e', '#576c5a', '#3f5043'], // verde costeiro cinzento do porto encoberto
  ),
});
export function dressingPaletteFor(scenarioId) {
  return WORLD_DRESSING_PALETTES[scenarioId] ?? WORLD_DRESSING_PALETTES.CIGKV;
}

/**
 * Dressing natural fora das rotas/distritos: pedras pequenas, troncos caídos,
 * tocos e samambaias. Pedra/tronco/toco têm collider (colliders3d);
 * samambaia é visual. Determinístico por
 * mundo/seed e respeita os mesmos contratos espaciais dos props urbanos.
 */
export function naturalDressingPlacements(layout, {
  seed = 'forest-floor', density = 1, avoidSpots = [],
} = {}) {
  const d = 1; // conjunto completo; samambaia filtra no retorno por density
  // Fase 12: o dressing natural cobre a arena maior — alvo × área do mundo
  // (76 na escala 1×; 380 no CIGKV) e vão de ±189 m → ±(size−22)/2.
  // O campo é instanciado (buildNaturalDressingField), sem draw call por item.
  const target = Math.round(76 * d * linearScaleFor(layout.scenarioId) ** 2);
  if (!target) return [];

  const rng = new SeededRng(`${layout.seed}:${layout.scenarioId}:${seed}`);
  const roads = roadSegments(layout);
  const colliders = [...(layout.placementColliders ?? layout.colliders ?? []), ...(layout.placementGuards ?? [])];
  const districts = layout.districts ?? [];
  const loot = layout.lootSpots ?? [];
  const weights = layout.scenarioId === 'Priadus'
    ? [['stone', .18], ['fallenLog', .24], ['stump', .10], ['fern', .48]]
    : layout.scenarioId === 'Ckesalth'
      ? [['stone', .58], ['fallenLog', .19], ['stump', .13], ['fern', .10]]
      : layout.scenarioId === 'Barburhen'
        // cidade fantasma: samambaia/musgo dominam; tronco/toco (caros em
        // tris) raleiam e financiam a microgeometria do primeiro quadro
        ? [['stone', .3], ['fallenLog', .24], ['stump', .12], ['fern', .34]]
        : [['stone', .32], ['fallenLog', .25], ['stump', .15], ['fern', .28]];
  const palette = dressingPaletteFor(layout.scenarioId);
  const radius = { stone: .58, fallenLog: 1.45, stump: .48, fern: .72 };
  const out = [];
  const blockedByRoad = (x, z) => roads.some((r) =>
    distToSeg(x, z, r.x1, r.z1, r.x2, r.z2) < r.width / 2 + 3.2);
  const nearAvoid = (x, z) => avoidSpots.some((p) => Math.hypot(x - p.x, z - p.z) < 2.4);

  let attempts = 0;
  while (out.length < target && attempts++ < target * 80) {
    const x = (rng.next() - .5) * ((layout.size ?? 400) - 22);
    const z = (rng.next() - .5) * ((layout.size ?? 400) - 22);
    if (!freeForNaturalDressing(x, z, colliders, (layout.size ?? 400) / 2 - 11)) continue;
    if (districts.some((region) => Math.hypot(x - region.cx, z - region.cz) <= region.r + 4)) continue;
    // Frente C — dressing natural fora do campo de treinamento (Proving NE)
    if (layout.scenarioId === 'CIGKV' && inTrainingGround(x, z, 2)) continue;
    if (loot.some((item) => Math.hypot(x - item.x, z - item.z) <= 4.2)) continue;
    if (blockedByRoad(x, z) || nearAvoid(x, z)) continue;

    const roll = rng.next();
    let acc = 0, type = weights[weights.length - 1][0];
    for (const [name, weight] of weights) { acc += weight; if (roll < acc) { type = name; break; } }
    const scale = type === 'fallenLog' ? .72 + rng.next() * .62 : .62 + rng.next() * .78;
    if (out.some((p) => Math.hypot(x - p.x, z - p.z) < radius[type] * scale + radius[p.type] * p.scale + .35)) continue;

    const colors = palette[type];
    out.push({
      type, x: +x.toFixed(2), z: +z.toFixed(2),
      rot: +(rng.next() * Math.PI * 2).toFixed(3),
      scale: +scale.toFixed(2),
      tilt: +((rng.next() - .5) * (type === 'fallenLog' ? .10 : .06)).toFixed(3),
      tint: colors[rng.int(0, colors.length - 1)],
    });
  }
  return keepSolidPrefix(out, density, SOLID_NATURAL_TYPES);
}

// O maior item (tronco) alcança ~1,51m do centro na escala máxima; 2m de
// margem AABB deixam tolerância adicional mesmo quando o tronco está rotacionado.
const NATURAL_COLLIDER_MARGIN = 2.0;
function freeForNaturalDressing(x, z, colliders, bound = 189) {
  // Fase 12.1 — o bound acompanha o mundo (189 na escala 1×; 436 no 5×):
  // sem isso o alvo ×5 do dressing natural nunca era alcançado fora do centro.
  return Math.abs(x) <= bound && Math.abs(z) <= bound
    && colliders.every((c) => c.yMin > .5
      || x < c.minX - NATURAL_COLLIDER_MARGIN || x > c.maxX + NATURAL_COLLIDER_MARGIN
      || z < c.minZ - NATURAL_COLLIDER_MARGIN || z > c.maxZ + NATURAL_COLLIDER_MARGIN);
}

/**
 * Fase 8 — Tráfego urbano estático (sólido, invariante por preset): carros e vans abandonados nas
 * faixas das estradas, alinhados à direção da via, com espaçamento mínimo e
 * afastados de loot/estruturas. Determinístico por seed do layout.
 * @returns [{ type, x, z, rot, color }] — rot = yaw alinhado à via; color = índice de paleta.
 */
export function trafficPlacements(layout, { seed = 'traffic', density = 1 } = {}) {
  const rng = new SeededRng(`${layout.seed}:${layout.scenarioId}:${seed}`);
  const roads = roadSegments(layout);
  const colliders = [...(layout.placementColliders ?? layout.colliders), ...(layout.placementGuards ?? [])];
  const free = (x, z, m = 1.6) => colliders.every(c => x < c.minX - m || x > c.maxX + m || z < c.minZ - m || z > c.maxZ + m);
  const lootClear = (x, z) => (layout.lootSpots || []).every(l => Math.hypot(x - l.x, z - l.z) > 4.5);
  const out = [];
  const push = (type, x, z, rot, color) => {
    // Fase 12.1 — tráfego até a borda do mundo (196 na escala 1×; 443 no 5×)
    if (Math.abs(x) > (layout.size ?? 400) / 2 - 4 || Math.abs(z) > (layout.size ?? 400) / 2 - 4) return;
    if (!free(x, z) || !lootClear(x, z)) return;
    if (out.some(p => Math.hypot(p.x - x, p.z - z) < 9)) return; // um veículo não engarrafa o outro
    out.push({ type, x: +x.toFixed(2), z: +z.toFixed(2), rot: +rot.toFixed(3), color });
  };

  for (const seg of roads) {
    const len = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1);
    if (len < 18) continue; // vias curtas não recebem tráfego
    const ux = (seg.x2 - seg.x1) / len, uz = (seg.z2 - seg.z1) / len;
    const nx = -uz, nz = ux;
    const half = seg.width / 2;
    const lane = Math.max(1.7, half * 0.52); // faixa de rolamento (não invada a calçada)
    const yaw = Math.atan2(ux, uz);          // alinhado à via (modelo aponta +Z)
    // ~1 carro a cada 34m × densidade, alternando faixas (mão dupla)
    const count = Math.floor(len / 34); // veículo é sólido: invariante por preset
    for (let i = 0; i < count; i++) {
      const d = 12 + (i + rng.next()) * (len / Math.max(1, count)) * 0.9;
      if (d > len - 8) break;
      const side = (i % 2) ? 1 : -1;
      const roll = rng.next();
      const type = roll < .72 ? 'car' : 'van';
      push(type, seg.x1 + ux * d + nx * lane * side, seg.z1 + uz * d + nz * lane * side,
        yaw + (side < 0 ? Math.PI : 0), rng.int(0, 5));
    }
  }
  return out;
}

/**
 * Detalhes de fachada RELATIVOS ao centro de uma estrutura.
 * Consumidos pelo world3d para pendurar decoração (portas, janelas, ACs, tubos,
 * caixa d'água, placa do setor) sem tocar em colliders.
 * @returns [{ kind, face, u, v, w, h, d }] — face: front|back|left|right|top;
 *          u = deslocamento ao longo da face, v = altura do chão.
 */
export function facadeDetails(s, { seed = 'facade', doorFace = null } = {}) {
  if (s.kind === 'monolith' || s.kind === 'crate' || s.kind === 'container') return [];
  const rng = new SeededRng(`${s.kind}:${s.x}:${s.z}:${seed}`);
  const out = [];
  const add = (kind, face, u, v, w, h, d = .25) => out.push({ kind, face, u: +u.toFixed(2), v: +v.toFixed(2), w: +w.toFixed(2), h: +h.toFixed(2), d });
  const isBuilding = ['barrack', 'hangar', 'warehouse', 'building', 'ruin', 'depot', 'pavilion', 'tower', 'silo'].includes(s.kind);

  if (!isBuilding) return out;

  // porta na face maior (front = -z local se d>=w, senão +x); quando o
  // plano de interiores desloca a porta (beco selado, acesso 2026-12-20),
  // a fachada acompanha a face real — placa nunca fica sobre parede cega.
  const frontZ = s.d >= s.w;
  const face = doorFace ?? (frontZ ? 'front' : 'right');
  const doorW = Math.min(2.2, ((face === 'front' || face === 'back') ? s.w : s.d) * .35);
  add('door', face, 0, 0, doorW, 2.5, .12);
  // placa do setor acima da porta (Fase 12.1: estruturas canônicas de
  // Barburhen — hospital/delegacia/posto de sniper — também ganham placa)
  if (s.h >= 3 && (s.kind === 'barrack' || s.kind === 'warehouse' || s.kind === 'hangar' || s.kind === 'building' || s.canonicalType)) {
    add('sign', face, 0, 2.9, Math.max(2.6, doorW * 1.6), .7, .1);
  }
  // faixas de janelas por andar (a partir de h>=4)
  if (s.h >= 4 && s.kind !== 'silo') {
    const faceW = frontZ ? s.w : s.d;
    const rows = Math.min(6, Math.floor((s.h - 2.4) / 2.8));
    for (let r = 0; r < rows; r++) {
      const v = 2.6 + r * 2.8;
      add('windows', 'front', 0, v, faceW * .78, 1.3, .1);
      add('windows', 'back', 0, v, faceW * .78, 1.3, .1);
      const sideW = frontZ ? s.d : s.w;
      add('windows', 'left', 0, v, sideW * .72, 1.3, .1);
      add('windows', 'right', 0, v, sideW * .72, 1.3, .1);
    }
  }
  // ar-condicionados no topo
  if (s.h >= 4.5) {
    const n = Math.min(3, 1 + Math.floor(rng.next() * 2));
    for (let i = 0; i < n; i++) {
      const u = (rng.next() - .5) * (frontZ ? s.w : s.d) * .6;
      const w2 = (rng.next() - .5) * (frontZ ? s.d : s.w) * .6;
      const plane = frontZ ? 'top' : 'top';
      out.push({ kind: 'ac', face: plane, u: +u.toFixed(2), v: +w2.toFixed(2), w: 1.1 + rng.next() * .6, h: .8 + rng.next() * .4, d: 1.1 + rng.next() * .6 });
    }
  }
  // caixa d'água cilíndrica em torres/edifícios altos
  if (s.h >= 8) out.push({ kind: 'tank', face: 'top', u: +(s.w * .22).toFixed(2), v: +(s.d * .22).toFixed(2), w: 1.5, h: 2.2, d: 1.5 });
  // tubulações verticais em galpões
  if (s.h >= 6 && (s.kind === 'warehouse' || s.kind === 'hangar' || s.kind === 'building')) {
    add('pipe', 'left', -(s.d / 2 - .8), 0, .3, s.h, .3);
  }
  return out;
}

/** Variação de copa por árvore (usado pelo world3d p/ instancing com tinta por instância). */
export function canopyTint(rng) {
  const dry = rng.next();
  if (dry < .45) return 0x6a7a3c;      // verde oliva vivo
  if (dry < .78) return 0x59682f;      // oliva escuro
  if (dry < .92) return 0x7d8443;      // oliva seco
  return 0x8a6f3c;                     // outonal (crepúsculo vulcânico)
}
