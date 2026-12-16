// Khaaos Run — PLANO PURO do dressing de distrito (sem THREE).
// Extraído de districts3d.js (frente colisão 2026-12-14): a simulação e a
// sala autoritativa precisam dos MESMOS placements que o visual desenha
// para derivar colliders sólidos — importar districts3d arrastaria THREE
// para o servidor. districts3d re-exporta estas funções (API intacta).
//
// COLISÃO: itens SÓLIDOS (SOLID_DRESSING_TYPES) são invariantes por preset
// gráfico — geometria de gameplay não pode sumir no Low nem virar parede
// invisível; só o micro-dressing não-sólido (grama, corpos, fumaça, patches
// de solo) escala por density, como PREFIXO determinístico do conjunto
// completo (low ⊂ medium ⊂ high, mesmas posições).
import { SeededRng } from '../shared/rng.js';
import { roadSegments } from './detail3d.js';

const PLAZA_R = 46;
const MARGIN = 1.6;
const LOOT_GAP = 3.4;
const ROAD_GAP = 1.3;

function distToSeg(px, pz, seg) {
  const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - seg.x1) * dx + (pz - seg.z1) * dz) / len2));
  return Math.hypot(px - (seg.x1 + dx * t), pz - (seg.z1 + dz * t));
}

// Tipos com corpo físico: estrutura, cobertura, tronco, cerca, veículo.
// Fora da lista: patches de solo, grama, fumaça, corpos de lore, ossos
// baixos, raízes/esporos/coral baixo e flora que se atravessa (samambaia).
export const SOLID_DRESSING_TYPES = new Set([
  'tent', 'flagmast', 'holowall', 'fanunit', 'tirerow', 'bleacher',
  'ancienttree', 'boulder', 'officerhouse', 'stall', 'billboard',
  'burntcar', 'deadtree', 'skeleton', 'collapse', 'machinery', 'silo',
  'container', 'gazebo', 'brokenbench', 'mangrove', 'hut', 'walkway',
  'labdome', 'statue', 'totem', 'templestep', 'brazier', 'fallenlog',
  'isle', 'brokenbridge', 'dune', 'resortwall', 'refinetower', 'oiltank',
  'pipeline', 'minecart', 'banner', 'palmtree', 'palmstump', 'fallenpalm',
  'burnthut', 'strawhut', 'prisonwall', 'prisonkeep', 'heli', 'lighthouse',
  'barbwire', 'whaleribs', 'whalefactory', 'oilbarrel', 'shipwreck',
  'campfire', 'rail', 'rubble', 'smokecolumn',
]);

/**
 * ESCALA HUMANA do dressing identitário (Missão CIGKV, Onda 1 frente C1,
 * 2026-12-16): SSOT pura das dimensões-base (s=1) consumida pelo builder
 * visual (districts3d) E pela tabela de colliders (colliders3d) — paridade
 * collider↔visual por construção, não por cópia de números.
 * Referência: avatar ~1,8 m; porta ≥2,0 m mesmo no s mínimo do placement
 * (officerhouse sMin 0,95 × porta 2,15 = 2,04 m); casa dos oficiais na
 * MESMA escala da vitrine do spawn (worldmarks3d officerHouse: 5×3×4 m,
 * porta 2,06 m) — antes o distrito usava miniatura 3,2×1,9×2,4 m com
 * porta de 1,45 m, tenda de 1,7 m (abaixo da cabeça do avatar) e
 * arquibancada de 0,94 m: o efeito casa-de-boneca do diagnóstico.
 * tent/fanunit são builders compartilhados (Ckesalth/Barburhen): a escala
 * humana vale nos outros mundos também, sem tipo novo.
 */
export const DRESSING_SCALE = Object.freeze({
  officerhouse: Object.freeze({ w: 5, h: 3.1, d: 4, doorW: .95, doorH: 2.15, roofTop: 4.45 }),
  tent: Object.freeze({ w: 3.2, d: 4.2, h: 2.4 }),
  bleacher: Object.freeze({ w: 5.4, rowD: .85, rise: .45, rows: 3 }),
  holowall: Object.freeze({ w: 2.6, panelH: 1.7, centerY: 1.55, baseR: .6 }),
  fanunit: Object.freeze({ baseR: 1.3, rimR: 1.1, rimY: 1.4, top: 1.52 }),
});

/**
 * Kits de cenário por distrito. Cada entrada: quantos itens de cada tipo o
 * distrito recebe (× density). Tipos exclusivos por cenário garantem leitura
 * de identidade imediata (teste de exclusividade cruzada).
 */
const KITS = {
  CIGKV: {
    // T74+F48 — README CIGKV: Pátio de Armamento é "zona neutra CIRCULAR" com
    // "paredes holográficas" (patioring + holowall); Parque Abandonado ganha
    // "árvores antigas... copas altas... RIACHOS e ROCHAS" (ancienttree/stream/boulder).
    // Passo 2 (densificação, 2026-12-11) — kit 28 → 92 (paridade com Barburhen,
    // 92): SÓ tipos já presentes no kit CIGKV, nenhum builder/asset/collider
    // novo; a densidade extra escala por preset via `density`
    // (quality3d.dressingFactor: low 0,7 / medium 0,9 / high 1 — o Low fica
    // no patamar do Barburhen Low de hoje, ver RELATORIO_PASSO2.md).
    // Parque Abandonado (distrito 2) concentra a vegetação: ancienttree
    // 2 → 10 — o campo de árvores global (treeDensity) NÃO planta dentro
    // de distritos (world3d.buildNature: districtClear), então a densidade
    // do parque vive aqui, não no treeDensity (que segue 1, pinado pela T71).
    0: { tent: 6, flagmast: 5, holowall: 8, patioring: 3, fanunit: 2 },   // Pátio de Armamento
    1: { tirerow: 6, bleacher: 4, tent: 4, flagmast: 4 },           // Proving Grounds
    2: { bleacher: 3, flagmast: 4, ancienttree: 10, boulder: 10, stream: 5, tent: 2 }, // Parque Abandonado
    3: { fanunit: 4, officerhouse: 10, officerfence: 3, mudlane: 3, flagmast: 2 }, // Urbano Denso (F66/#523: vila dos oficiais, cercas e ruas de barro)
    4: {},                                             // Terminal ZEX (praça limpa)
  },
  Barburhen: {
    // Diretiva (Mundos W1): cidade pós-guerra — entulho, carros queimados,
    // árvores mortas, crateras e colunas de fumaça sobre a identidade fria.
    // F42 — trilhos no setor da ESTAÇÃO (README W1: ZEX = estação ferroviária)
    // F43 — README W1: "construções inacabadas... desabamentos": esqueletos de
    // concreto + lajes tombadas sobre entulho nos 4 distritos da cidade.
    // F66 — DOCX de referência: "a floresta tomando a cidade, MUSGO e GRAMAS
    // por todos os lados, pouco concreto, pouco asfalto"; Parque com CORETO,
    // LAGO SECO e BANCOS QUEBRADOS; corpos estáticos (lore: não despawnam).
    // IDENTIDADE 2026-12-13 (veredito Lucas: "muito cinza, só espaços"):
    // snowpile/snowpatch FORA (neve não é cânone W1 — barro rachado + musgo);
    // kit densificado p/ a arena 5× (era contagem 1× espalhada em 5× área):
    // patches instanciados (moss/crackasphalt) ×3–4, props de identidade ×2,
    // grasstuft ×1,5 (item = 6 meshes; o volume de grama vive no campo LOD
    // instanciado do world3d + scrub + cobertura de setor, não em draw calls).
    // Rótulos corrigidos p/ o layout real: 1 = Extração/Estação (NE),
    // 3 = Industrial (spawn do trem, SE).
    0: { stall: 5, billboard: 2, rubble: 7, burntcar: 3, deadtree: 4, skeleton: 1, collapse: 1, moss: 14, grasstuft: 15, rotcorpse: 2, crackasphalt: 9 },        // Urbano/Comercial — floresta engolindo o pouco asfalto
    1: { machinery: 3, crater: 5, smokecolumn: 2, rail: 4, skeleton: 1, moss: 10, grasstuft: 6, silo: 3, container: 6, rotcorpse: 2, crackasphalt: 6, deadtree: 3, rubble: 5 }, // Extração/Estação norte — trilhos, silos, containers
    2: { machinery: 2, deadtree: 7, rubble: 4, crater: 3, collapse: 1, gazebo: 1, brokenbench: 6, drylake: 1, moss: 16, grasstuft: 13, crackasphalt: 6, rotcorpse: 2 },     // Parque Abandonado — coreto, lago seco, musgo dominante
    3: { machinery: 3, fanunit: 4, rubble: 7, smokecolumn: 2, burntcar: 3, skeleton: 1, moss: 12, grasstuft: 8, rotcorpse: 2, crackasphalt: 8, deadtree: 3, container: 4 }, // Industrial — distrito do spawn: primeiro quadro com identidade
    4: {},
  },
  Priadus: {
    // Diretiva (Mundos W2): pântano negro + bosque sobre ruínas tecnológicas,
    // área de caça com totens e o Templo Antigo dos Duazhs
    // F43 — README W2: "flora carnívora" + "neblina alucinógena": plantas-bulbo
    // ácidas com dentes/tentáculos e bancos de névoa rasteira pulsante.
    // F66 — DOCX de referência: LAGO com "pontes em deterioração" + "pequenas
    // ilhas espalhadas" (ancorados ao espelho d'água, ver bloco canônico
    // adiante); "esqueletos e corpos apodrecendo em meio às folhagens".
    // Fase B (gráficos dos mundos, 2026-12-13) — DENSIDADE 57 → 92 colocados
    // no kit (paridade Barburhen/CIGKV), só tipos já presentes no kit de
    // Priadus e escalados por preset via dressingFactor (low 0,7 / medium
    // 0,9 / high 1 — nada flat). A identidade fica explícita e posicionada:
    // coral+mangue+flora carnívora na Pantanosa/Bosque, flora-armadilha e
    // mangue também na Área de Caça (distrito do spawn), e o Templo Antigo
    // deixa de ser templestep:1/statue:2/brazier:2 para virar lugar
    // (degraus ×3, estátuas ×4, braseiros ×4, raízes/esporos tomando a pedra).
    0: { waterpool: 3, mudpatch: 3, mangrove: 6, hut: 2, walkway: 2, roots: 3, carnplant: 3, snaptrap: 2, mist: 6, lake: 1, skeleton: 1, rotcorpse: 1 }, // PRIADUS REALISMO: coral neon fora da selva   // Área Pantanosa (33)
    1: { mangrove: 4, hut: 2, walkway: 2, mudpatch: 2, labdome: 1, fallenlog: 2, sporesac: 6, carnplant: 3, snaptrap: 1, mist: 2, skeleton: 1, rotcorpse: 1 }, // O Bosque (27)
    2: { waterpool: 1, walkway: 1, statue: 2, totem: 3, sporesac: 3, roots: 2, carnplant: 2, mangrove: 1, mist: 1, rotcorpse: 1 },             // Área de Caça (17) — distrito do spawn: flora carnívora + mangue onde o jogador pousa
    3: { templestep: 3, statue: 4, brazier: 4, fallenlog: 1, mist: 1, sporesac: 1, roots: 1 },                                // Templo Antigo (15) — lugar, não enfeite
    4: {},
  },
  Ckesalth: {
    // Diretiva (Mundos W3): resort murado, vilarejo beduíno, refinaria em chamas
    // e o cemitério de areia — óleo negro e ossos espalhados
    // T74 — README W3: "palmeiras DERRUBADAS" (fallenpalm) nos 3 setores de areia
    // Gráficos dos mundos (2026-12-13, Fase B): densidade 39 → 92 colocados
    // (paridade com Barburhen), SÓ tipos que já estavam nos kits de Ckesalth
    // e nas mesmas proibições canônicas (F70): quicksand só no Cemitério
    // (R-SC-02), fallenpalm só nos 3 setores de areia (0/1/3), rotcorpse só
    // no Cemitério, skyline sem montanhas/mar intocado (R-SC-01). O
    // escalonamento é o dressingFactor existente (low 0,7 / medium 0,9 /
    // high 1 — nada flat): tentativas low 62 / medium 86 / high 92.
    0: { dune: 7, banner: 3, palmstump: 3, fallenpalm: 7, resortwall: 2, oilpool: 2 },  // Resort Abandonado — deserto plano, palmeiras caídas
    1: { tent: 6, campfire: 2, banner: 4, bones: 4, palmstump: 3, fallenpalm: 5 },      // Vilarejo Beduíno — setor do spawn: detalhe onde o jogador olha
    2: { refinetower: 3, oiltank: 6, pipeline: 6, lavapatch: 2, minecart: 2, oilpool: 3, smokecolumn: 2 }, // Refinaria — complexo (F66: fumaça tóxica visível)
    // F43 — README W3: "areia movediça" ganha o patch visual do terreno que
    // engole no setor canônico (a mecânica de afundamento segue UE5).
    // F66 — DOCX de referência: "os caídos são alimento dos abutres" no
    // Cemitério de Areia — corpo apodrecendo estático (mesh de lore).
    3: { dune: 4, bones: 7, palmstump: 2, fallenpalm: 4, quicksand: 2, rotcorpse: 1 },                // Cemitério de Areia — ossos/banners dos caídos
    4: {},
  },
  Arukheea: {
    // T74 — README W4 canon-puro: o vestuário "quantum" da Singularidade SAIU
    // dos distritos (identidade antiga que o README não descreve) — a ilha
    // pirata assume o cânon: chalés de palha queimados, Prisão monumental com
    // helicóptero de fuga, fábrica de óleo de baleia, marina com naufrágios.
    // Farol mantido; barris de óleo em chamas na marina (F48); aves carnicentas
    // (fauna3d) circulam o Cemitério das Baleias.
    // Gráficos W4 (2026-12-13) — densidade 30 → 92 colocados (paridade com
    // Barburhen), SÓ tipos que já estavam no kit de Arukheea, escalados por
    // preset via dressingFactor (low 64 / medium 85 / high 92 — nunca flat).
    // oilbarrel entra também no distrito da fábrica (barris da fábrica de
    // óleo de baleia, cânon DOCX); o resto adensa dentro do próprio setor.
    // Emissores: barbwire 6 + whalefactory 2 = 8 ≤ teto de 12 do dressing —
    // toda cerca em curto e toda chaminé mantém o emitter real de faíscas/
    // fumaça mesmo em high.
    0: { palmtree: 11, burnthut: 5, strawhut: 3 },                             // Bosque dos Perdidos (chalés de palha queimados entre palmeiras)
    // F66 — DOCX de referência: prisão ameaçadora — "mais arames farpados,
    // cercas em curto circuito e faíscas" (barbwire com ponta de energia).
    1: { prisonwall: 12, prisonkeep: 2, heli: 1, lighthouse: 1, strawhut: 3, barbwire: 6 },  // Prisão do Sol da Noite + fuga (muros em sequência = perímetro, não muros soltos)
    2: { whaleribs: 4, bones: 12, whalefactory: 2, strawhut: 2, oilbarrel: 3 }, // Fábrica / Cemitério das Baleias
    3: { shipwreck: 7, palmtree: 8, burnthut: 4, oilbarrel: 6 },               // Marina Fantasma (naufrágios + barris em chamas)
    4: {},
  },
};

// patches de solo por tipo (entram em `patches`, não em `items`)
// F43 — 'quicksand' (README W3: areia movediça) e 'mist' (README W2: neblina
// alucinógena) entram na MESMA gramática de patch de solo.
// F48 — 'stream' (README CIGKV: "riachos" do Parque Abandonado) na mesma
// gramática — faixa d'água alongada com margens.
const PATCH_TYPES = new Set(['waterpool', 'mudpatch', 'mudlane', 'snowpatch', 'lavapatch', 'runering', 'voidscorch', 'crater', 'oilpool', 'quicksand', 'mist', 'stream', 'patioring', 'moss', 'drylake', 'lake', 'crackasphalt']);

/**
 * Placements determinísticos do dressing por cenário.
 * @returns {{ scenarioId, items: Array<{type,x,z,rot,s,a?}>, patches: Array<{type,x,z,r,rot,sx}>, counts: Object }}
 */
export function districtDressing(layout, scenario, { seed = 'dressing', density = 1 } = {}) {
  const rng = new SeededRng(`${layout.seed}:${layout.scenarioId}:${seed}`);
  const bound = (layout.size ?? 400) / 2 - 6; // Fase 12 — área jogável do mundo (194 na escala 1×; 441 no CIGKV)
  const roads = roadSegments(layout);
  const roadsAt = (x, z, extra = 0) => roads.some((seg) =>
    distToSeg(x, z, seg) < seg.width / 2 + ROAD_GAP + extra);
  const free = (x, z, m = MARGIN) => (layout.placementColliders ?? layout.colliders).every((c) =>
    x < c.minX - m || x > c.maxX + m || z < c.minZ - m || z > c.maxZ + m);
  const lootClear = (x, z) => (layout.lootSpots || []).every((l) => Math.hypot(x - l.x, z - l.z) > LOOT_GAP);

  const items = [];
  const patches = [];
  const counts = {};
  const bump = (k) => { counts[k] = (counts[k] ?? 0) + 1; };

  // aceitação com TODAS as garantias (bounds, colliders, loot, estradas, praça)
  const accept = (x, z, r = 1) => {
    if (Math.abs(x) > bound - r || Math.abs(z) > bound - r) return false;
    if (Math.hypot(x, z) < PLAZA_R + r) return false;
    // PRIADUS REALISMO (diagnóstico visual 2026-12-15): spawn com visão
    // livre — nenhum dressing nasce a <14 m do pouso (tronco/cogumelo na
    // mira do primeiro quadro). Vale para todos os mundos.
    if (layout.playerSpawn && Math.hypot(x - layout.playerSpawn.x, z - layout.playerSpawn.z) < 14 + r) return false;
    if (!free(x, z, MARGIN + r * .6)) return false;
    if (!lootClear(x, z)) return false;
    if (roadsAt(x, z, r * .5)) return false;
    return true;
  };
  const pushItem = (type, x, z, rot, s, a = undefined) => {
    items.push({ type, x: +x.toFixed(2), z: +z.toFixed(2), rot: +rot.toFixed(3), s: +s.toFixed(2), ...(a !== undefined ? { a } : {}) });
    bump(type);
  };
  const pushPatch = (type, x, z, r, rot = 0, sx = 1) => {
    patches.push({ type, x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2), rot: +rot.toFixed(3), sx: +sx.toFixed(2) });
    bump(type);
  };

  // tenta posicionar `n` unidades de `type` no anel do distrito
  const scatter = (district, type, n, { rMin = 14, rMax = null, sMin = 1, sMax = 1, tries = 26, gap = 3, size = 1, variant = null } = {}) => {
    // Fase 12.1 — o scatter acompanha o raio do distrito (68–72 m na escala
    // 1×; 145–154 m no 5×): o teto fixo de 70 m concentrava o dressing no
    // centro do distrito ampliado e deixava o anel externo vazio.
    const R = rMax ?? district.r + 6;
    let placed = 0;
    for (let i = 0; i < n * tries && placed < n; i++) {
      const a = rng.next() * Math.PI * 2;
      const r = rMin + rng.next() * (R - rMin);
      const x = district.cx + Math.cos(a) * r;
      const z = district.cz + Math.sin(a) * r;
      if (!accept(x, z, size)) continue;
      if (items.some((p) => p.type === type && Math.hypot(p.x - x, p.z - z) < gap)) continue;
      if (patches.some((p) => Math.hypot(p.x - x, p.z - z) < 2.2)) continue;
      const s = sMin + rng.next() * (sMax - sMin);
      pushItem(type, x, z, rng.next() * Math.PI * 2, s, variant === null ? undefined : (variant(rng)));
      placed++;
    }
    return placed;
  };
  // patch de solo (disco elíptico no chão) — mesmas garantias, raio próprio
  const scatterPatch = (district, type, n, { rMin = 2.6, rMax = 4.6, tries = 20 } = {}) => {
    let placed = 0;
    for (let i = 0; i < n * tries && placed < n; i++) {
      const a = rng.next() * Math.PI * 2;
      const r = 12 + rng.next() * (district.r + 6 - 12); // Fase 12.1 — idem scatter
      const x = district.cx + Math.cos(a) * r;
      const z = district.cz + Math.sin(a) * r;
      const pr = rMin + rng.next() * (rMax - rMin);
      if (!accept(x, z, pr * .8)) continue;
      if (patches.some((p) => Math.hypot(p.x - x, p.z - z) < pr + p.r + 1.5)) continue;
      pushPatch(type, x, z, pr, rng.next() * Math.PI, .8 + rng.next() * .5);
      placed++;
    }
    return placed;
  };

  const kit = KITS[scenario.id] ?? {};
  for (const [idx, recipe] of Object.entries(kit)) {
    const district = layout.districts[Number(idx)];
    if (!district) continue;
    for (const [type, count] of Object.entries(recipe)) {
      const n = count; // sólido invariante; não-sólido filtra no retorno (prefixo)
      if (PATCH_TYPES.has(type)) {
        // F66 — raio canônico por patch: o LAGO de Priadus precisa de espelho
        // grande (ilhotas dentro + pontes na borda); o LAGO SECO do Parque W1
        // é uma bacia média rachada; patioring mantém o anel do Pátio.
        scatterPatch(district, type, n, {
          lake: { rMin: 5.5, rMax: 7.5, tries: 44 },
          drylake: { rMin: 4.4, rMax: 6.2, tries: 34 },
          moss: { rMin: 3.4, rMax: 5.4, tries: 30 },
          patioring: { rMin: 3.2, rMax: 4.4 },
          mudlane: { rMin: 2.8, rMax: 4.8, tries: 36 }, // #523: rua de barro da vila
        }[type] ?? {});
        continue;
      }
      // assinatura de tamanho por tipo (grandes marcos de distrito × micro props)
      const spec = {
        mangrove: { sMin: 1.25, sMax: 1.8, size: 1.6, gap: 6 },
        templestep: { sMin: 1, sMax: 1.15, size: 2.6, gap: 10 },
        refinetower: { sMin: 1, sMax: 1.1, size: 2, gap: 9 },
        labdome: { sMin: .95, sMax: 1.2, size: 1.9, gap: 8 },
        hut: { sMin: .95, sMax: 1.15, size: 1.9, gap: 7 },
        machinery: { sMin: .9, sMax: 1.15, size: 1.9, gap: 7 },
        stall: { sMin: .9, sMax: 1.1, size: 1.6, gap: 6 },
        dune: { sMin: 1.1, sMax: 1.7, size: 2.4, gap: 8 },
        tent: { sMin: .9, sMax: 1.2, size: 2.1, gap: 7 }, // C1: pegada 3,2×4,2 (DRESSING_SCALE)
        walkway: { sMin: .9, sMax: 1.1, size: 2.4, gap: 7 },
        minecart: { sMin: 1, sMax: 1, size: 2.2, gap: 8 },
        // Fase 31 — grandes marcos da diretiva W1-W4
        prisonwall: { sMin: 1, sMax: 1.1, size: 2.8, gap: 9 },
        shipwreck: { sMin: 1, sMax: 1.15, size: 2.8, gap: 9 },
        whaleribs: { sMin: 1, sMax: 1.1, size: 2.6, gap: 8 },
        resortwall: { sMin: 1, sMax: 1.1, size: 2.4, gap: 8 },
        oiltank: { sMin: 1, sMax: 1.1, size: 2.0, gap: 7 },
        lighthouse: { sMin: 1, sMax: 1, size: 2.0, gap: 12 },
        burntcar: { sMin: .95, sMax: 1.1, size: 2.0, gap: 7 },
        fallenlog: { sMin: 1, sMax: 1.2, size: 2.4, gap: 6 },
        pipeline: { sMin: 1, sMax: 1, size: 2.6, gap: 8 },
        rail: { sMin: 1, sMax: 1, size: 3.2, gap: 9 },   // F42 — trilho da estação W1
        deadtree: { sMin: .95, sMax: 1.25, size: 1.6, gap: 5 },
        palmtree: { sMin: 1.05, sMax: 1.4, size: 1.6, gap: 5.5 },
        // F43 — detalhes fiéis ao README (grandes marcos × micro props)
        skeleton: { sMin: 1, sMax: 1.1, size: 2.8, gap: 10 },   // construção inacabada W1
        collapse: { sMin: .95, sMax: 1.15, size: 2.2, gap: 8 }, // desabamento W1
        carnplant: { sMin: .9, sMax: 1.3, size: 1.2, gap: 4.5 },// flora carnívora W2
        snaptrap: { sMin: .85, sMax: 1.25, size: 1.2, gap: 5 }, // T08 — planta-armadilha articulada W2
        // F48 — fidelidade canônica W4/CIGKV
        strawhut: { sMin: .9, sMax: 1.2, size: 1.8, gap: 7 },   // chalé de palha W4
        oilbarrel: { sMin: .85, sMax: 1.1, size: .9, gap: 3.5 },// barril de óleo W4
        boulder: { sMin: .8, sMax: 1.5, size: 1.5, gap: 5 },    // rocha-abrigo CIGKV
        ancienttree: { sMin: 1, sMax: 1.2, size: 3.6, gap: 11 },// árvore antiga CIGKV
        // T74 — canon W3/W4/CIGKV (README 1:1)
        fallenpalm: { sMin: 1.05, sMax: 1.45, size: 2.2, gap: 6.5 }, // palmeira derrubada W3
        burnthut: { sMin: .95, sMax: 1.15, size: 1.9, gap: 6 }, // chalé queimado W4
        prisonkeep: { sMin: 1, sMax: 1, size: 2.4, gap: 10 },   // torre da Prisão W4
        heli: { sMin: 1, sMax: 1, size: 2.4, gap: 9 },          // helicóptero de fuga W4
        whalefactory: { sMin: 1, sMax: 1, size: 3.0, gap: 10 }, // fábrica de óleo W4
        holowall: { sMin: .95, sMax: 1.15, size: 2.0, gap: 6 }, // parede holográfica CIGKV (C1: painel 2,6 m)
        bleacher: { sMin: .95, sMax: 1.15, size: 2.8, gap: 7 }, // C1: arquibancada 5,4 m × 3 fileiras de 0,45
        fanunit: { sMin: .95, sMax: 1.15, size: 1.7, gap: 6 },  // C1: base r1,3
        // F66 — DOCX de referência: coreto/bancos/grama W1, casas dos oficiais
        // CIGKV, cerca em curto W4, corpo apodrecendo W1/W2/W3
        gazebo: { sMin: 1, sMax: 1, size: 2.6, gap: 12 },
        brokenbench: { sMin: .9, sMax: 1.1, size: 1.4, gap: 5 },
        grasstuft: { sMin: .7, sMax: 1.3, size: .5, gap: 2.2 },
        officerhouse: { sMin: .95, sMax: 1.1, size: 3.3, gap: 14 }, // C1: casa 5×4 m (vitrine), porta ≥2,04 m no sMin
        officerfence: { sMin: .9, sMax: 1.1, size: 1.8, gap: 5.5 }, // #523: cerca baixa da vila (sem collider, como no teste F66)
        barbwire: { sMin: 1, sMax: 1.1, size: 2.4, gap: 8 },
        rotcorpse: { sMin: .9, sMax: 1.1, size: 1.6, gap: 5 },
      }[type] ?? { sMin: .9, sMax: 1.25, size: 1.1, gap: 4.5 };
      scatter(district, type, n, spec);
    }
  }

  // F66 — W2 DOCX: "O mundo deve ter um lago, onde deve haver pontes em
  // deterioração, com pequenas ilhas espalhadas" — ilhotas DENTRO do espelho
  // do lago e pontes NA BORDA (atravessando para a água), ancoradas ao lago
  // e não espalhadas pelo distrito; mesmas garantias de aceitação.
  if (scenario.id === 'Priadus') {
    const lake = patches.find((p) => p.type === 'lake');
    if (lake) {
      for (let i = 0; i < 3; i++) {
        const a0 = rng.next() * Math.PI * 2;
        for (let t = 0; t < 6; t++) {
          const a = a0 + t * 1.05;
          const r = lake.r * (.3 + rng.next() * .34);
          const x = lake.x + Math.cos(a) * r, z = lake.z + Math.sin(a) * r;
          if (!accept(x, z, .9)) continue;
          pushItem('isle', x, z, rng.next() * Math.PI * 2, .9 + rng.next() * .35);
          break;
        }
      }
      for (let i = 0; i < 2; i++) {
        const a0 = (i === 0 ? .4 : 3.6) + rng.next() * .7;
        for (let t = 0; t < 8; t++) {
          const a = a0 + t * .8;
          const r = lake.r * (.86 + rng.next() * .18);
          const x = lake.x + Math.cos(a) * r, z = lake.z + Math.sin(a) * r;
          if (!accept(x, z, .9)) continue;
          pushItem('brokenbridge', x, z, a + Math.PI / 2, 1);
          break;
        }
      }
    }
  }

  // (Fase 5 — o rasgo de vazio SAIU de Arukheea com o resto da identidade
  // "quantum": voidscorch era o patch de solo da Singularidade Dimensional;
  // a ilha pirata não tem rasgos do vazio. O tipo 'voidscorch' segue no
  // PATCH_TYPES/material por compatibilidade, sem nenhum uso.)

  // Preset gráfico só raleia o NÃO-sólido (prefixo por tipo — low é
  // subconjunto exato do high); sólido e patches estruturais ficam.
  const d = Math.max(0, Math.min(1, Number(density) || 0));
  const keepPrefix = (list, isSolid) => {
    if (d >= 1) return list;
    // amostra espaçada por tipo: contagem exata, distribuição espacial
    // preservada (prefixo apagava a identidade perto do spawn no Low)
    const totals = {}, keepIdx = {};
    for (const p of list) totals[p.type] = (totals[p.type] ?? 0) + 1;
    for (const [type, total] of Object.entries(totals)) {
      const target = Math.round(total * d);
      keepIdx[type] = new Set(Array.from({ length: target },
        (_, k) => Math.floor((k + .5) * total / Math.max(1, target))));
    }
    const seen = {};
    return list.filter((p) => {
      if (isSolid(p.type)) return true;
      const i = seen[p.type] = (seen[p.type] ?? 0) + 1;
      return keepIdx[p.type].has(i - 1);
    });
  };
  const itemsOut = keepPrefix(items, (t) => SOLID_DRESSING_TYPES.has(t));
  const patchesOut = keepPrefix(patches, () => false);
  const countsOut = {};
  for (const p of [...itemsOut, ...patchesOut]) countsOut[p.type] = (countsOut[p.type] ?? 0) + 1;
  return { scenarioId: scenario.id, items: itemsOut, patches: patchesOut, counts: countsOut };
}


export const SECTOR_COVER_MIX = Object.freeze({
  0: Object.freeze([['moss', .45], ['asphalt', .3], ['mud', .25]]),   // Urbano/Comercial
  1: Object.freeze([['oil', .4], ['moss', .35], ['asphalt', .25]]),   // Extração/Estação
  2: Object.freeze([['moss', .65], ['mud', .25], ['asphalt', .1]]),   // Parque Abandonado
  3: Object.freeze([['moss', .4], ['asphalt', .35], ['oil', .25]]),   // Industrial (spawn)
});
const SECTOR_COVER_COLORS = {
  moss: ['#3e7a34', '#356b2c', '#4a8a3c', '#2f5e28'],
  asphalt: ['#3a3b3e', '#434448', '#333438'],
  mud: ['#5d4230', '#6e5138', '#523a2a'],
  oil: ['#2e2620', '#38302a', '#262019'],
};

/** Placements puros da cobertura de setor (determinístico, sem THREE). */
export function sectorCoverPlacements(layout, { density = 1 } = {}) {
  const rng = new SeededRng(`${layout.seed}:Barburhen:sector-cover`);
  const bound = (layout.size ?? 400) / 2 - 4;
  const total = Math.round(1100 * Math.max(0, density));
  const perDistrict = Math.floor(total / 4);
  const out = [];
  for (let idx = 0; idx < 4; idx++) {
    const district = layout.districts?.[idx];
    const mix = SECTOR_COVER_MIX[idx];
    if (!district || !mix) continue;
    let placed = 0, guard = 0;
    while (placed < perDistrict && guard++ < perDistrict * 30) {
      const a = rng.next() * Math.PI * 2;
      const r = Math.sqrt(rng.next()) * (district.r + 12);
      const x = district.cx + Math.cos(a) * r;
      const z = district.cz + Math.sin(a) * r;
      if (Math.abs(x) > bound || Math.abs(z) > bound) continue;
      if (Math.hypot(x, z) < PLAZA_R) continue;
      if (!(layout.placementColliders ?? layout.colliders).every((c) => x < c.minX - .4 || x > c.maxX + .4 || z < c.minZ - .4 || z > c.maxZ + .4)) continue;
      const roll = rng.next();
      let acc = 0, kind = mix[mix.length - 1][0];
      for (const [k, w] of mix) { acc += w; if (roll < acc) { kind = k; break; } }
      const colors = SECTOR_COVER_COLORS[kind];
      out.push({
        district: idx, kind, x: +x.toFixed(2), z: +z.toFixed(2),
        r: +(1.4 + rng.next() * 2.1).toFixed(2),
        rot: +(rng.next() * Math.PI).toFixed(3),
        sx: +(.75 + rng.next() * .6).toFixed(2),
        color: colors[rng.int(0, colors.length - 1)],
      });
      placed++;
    }
  }
  // primeiro quadro: cluster extra ao redor do desembarque (spawn real) e
  // do corredor spawn→centro — é onde o jogador julga o mundo ao pousar
  const spawn = layout.playerSpawn;
  if (spawn) {
    const extra = Math.round(150 * Math.max(0, density));
    const mix = SECTOR_COVER_MIX[3];
    let placed = 0, guard = 0;
    while (placed < extra && guard++ < extra * 30) {
      const t = rng.next();
      const cx = spawn.x + (0 - spawn.x) * t * .45;   // desliza rumo ao centro
      const cz = spawn.z + (0 - spawn.z) * t * .45;
      const a = rng.next() * Math.PI * 2;
      const r = Math.sqrt(rng.next()) * 62;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (Math.abs(x) > bound || Math.abs(z) > bound) continue;
      if (!(layout.placementColliders ?? layout.colliders).every((c) => x < c.minX - .4 || x > c.maxX + .4 || z < c.minZ - .4 || z > c.maxZ + .4)) continue;
      const roll = rng.next();
      let acc = 0, kind = mix[mix.length - 1][0];
      for (const [k, w] of mix) { acc += w; if (roll < acc) { kind = k; break; } }
      const colors = SECTOR_COVER_COLORS[kind];
      out.push({
        district: 3, kind, x: +x.toFixed(2), z: +z.toFixed(2),
        r: +(1.4 + rng.next() * 2.1).toFixed(2),
        rot: +(rng.next() * Math.PI).toFixed(3),
        sx: +(.75 + rng.next() * .6).toFixed(2),
        color: colors[rng.int(0, colors.length - 1)],
      });
      placed++;
    }
  }
  return out;
}

