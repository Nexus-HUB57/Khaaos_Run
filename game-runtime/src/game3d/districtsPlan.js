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
import { linearScaleFor } from './safeZone.js';
import { roadSegments } from './detail3d.js';
import { CIGKV_OFFICER_VILLAGE_PLAN, cigkvVillagePoint } from './officerVillagePlan.js';
import { inTrainingGround } from './trainingGroundPlan.js'; // Frente C — reserva do campo de treinamento
export { CIGKV_OFFICER_VILLAGE_PLAN, cigkvVillagePoint } from './officerVillagePlan.js';
import { CIGKV_TRENCH_PLAN, trenchAxisDistance } from './trenchPlan.js'; // Frente B — reserva das trincheiras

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
    2: { bleacher: 3, flagmast: 4, ancienttree: 14, boulder: 12, stream: 12, tent: 2 }, // Parque Abandonado (A3 Parque-massa: mata em clusters + riacho encadeado, placement dirigido)
    3: { fanunit: 4, officerhouse: 10, officerfence: 3, mudlane: 8, flagmast: 2 }, // Urbano Denso (F66/#523 vila; F5 cânone: rua dirigida — 8 patches de lama instanciados formam a via contínua, ver CIGKV_OFFICER_VILLAGE_PLAN)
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
    // ARUKHEEA E2E (Lucas 2026-12-25, reprovado no G100: "ossadas reais,
    // muitas, vários tamanhos", palmeiras "mais e realistas", "navios
    // naufragados na areia perto da fábrica"): cemitério adensa de verdade
    // (whaleribs 4→10 + bones 12→22, escala .65–1,85), palmeiras 19→40 nos
    // 4 distritos e naufrágios também no distrito 2, encalhados na areia
    // ao lado da fábrica (shipwreck 7→13). Só tipos já do kit W4.
    0: { palmtree: 16, burnthut: 5, strawhut: 3, container: 2 },               // Bosque dos Perdidos (chalés de palha queimados entre palmeiras; contêineres de carga encalhados — Lucas 2026-12-26)
    // F66 — DOCX de referência: prisão ameaçadora — "mais arames farpados,
    // cercas em curto circuito e faíscas" (barbwire com ponta de energia).
    1: { prisonwall: 12, prisonkeep: 2, heli: 1, lighthouse: 1, strawhut: 3, barbwire: 6, palmtree: 5, container: 3 },  // Prisão do Sol da Noite + fuga (muros em sequência = perímetro, não muros soltos)
    2: { whaleribs: 10, bones: 22, whalefactory: 2, strawhut: 2, oilbarrel: 3, shipwreck: 5, palmtree: 6, container: 3 }, // Fábrica / Cemitério das Baleias + navios na areia + contêineres da fábrica
    3: { shipwreck: 8, palmtree: 13, burnthut: 4, oilbarrel: 6, container: 4 }, // Marina Fantasma (naufrágios + barris em chamas + pátio de contêineres)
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
  // guardas de acesso: interior de casca + corredor de porta não recebem dressing
  const avoid = [...(layout.placementColliders ?? layout.colliders), ...(layout.placementGuards ?? [])];
  const free = (x, z, m = MARGIN) => avoid.every((c) =>
    x < c.minX - m || x > c.maxX + m || z < c.minZ - m || z > c.maxZ + m);
  const lootClear = (x, z) => (layout.lootSpots || []).every((l) => Math.hypot(x - l.x, z - l.z) > LOOT_GAP);

  const items = [];
  const patches = [];
  const counts = {};
  const bump = (k) => { counts[k] = (counts[k] ?? 0) + 1; };

  // aceitação com TODAS as garantias (bounds, colliders, loot, estradas, praça)
  // F5 (cânone RTF, gap G6): o corredor da rua da vila dos oficiais é
  // RESERVADO no CIGKV — scatter de outros tipos (fanunit/flagmast do
  // distrito 3) não nasce sobre a via/quintais; o placement dirigido da
  // vila usa `acceptDirected` (mesmas garantias, sem a reserva).
  const villageCorridor = scenario.id === 'CIGKV' ? CIGKV_OFFICER_VILLAGE_PLAN : null;
  const inVillageCorridor = (x, z) => {
    if (!villageCorridor) return false;
    const { origin, dir, streetLength, corridorHalf } = villageCorridor;
    const dx = x - origin.x, dz = z - origin.z;
    const t = dx * dir.x + dz * dir.z;
    const side = -dx * dir.z + dz * dir.x;
    return t > -8 && t < streetLength + 8 && Math.abs(side) < corridorHalf;
  };
  const accept = (x, z, r = 1, directed = false) => {
    if (!directed && inVillageCorridor(x, z)) return false;
    // Frente B — corredores das trincheiras reservados no CIGKV: scatter
    // (tenda/arquibancada/árvore antiga/casa) nunca nasce dentro do fosso
    // nem sobre o parapeito, em nenhuma seed (precedente F5 acima).
    if (!directed && scenario.id === 'CIGKV' &&
      trenchAxisDistance(x, z) < CIGKV_TRENCH_PLAN.profile.reserveM + r * .6) return false;
    // Frente C: o retângulo do campo de treinamento (Proving Grounds NE)
    // é RESERVADO — scatter de distrito não nasce sobre raia/percurso em
    // nenhuma seed (contagens do kit intactas: rearranjo, não remoção).
    if (scenario.id === 'CIGKV' && inTrainingGround(x, z, r)) return false;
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
  // clearR: distância mínima do CENTRO a qualquer caixa de avoid
  // (estrutura/casca/porta) — item longo (navio 11 m, contêiner 6 m)
  // não sela o corredor de acesso com a ponta (Arukheea seed 7:
  // navio escala 2,87 tapava a frente do pavilion#16).
  const clearOfAvoid = (x, z, clearR) => !clearR || avoid.every((c) => {
    const dx = Math.max(c.minX - x, 0, x - c.maxX);
    const dz = Math.max(c.minZ - z, 0, z - c.maxZ);
    return Math.hypot(dx, dz) >= clearR;
  });
  const scatter = (district, type, n, { rMin = 14, rMax = null, sMin = 1, sMax = 1, tries = 26, gap = 3, size = 1, variant = null, scales = null, variantCycle = null, snapRot = 0, clearR = 0 } = {}) => {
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
      if (!clearOfAvoid(x, z, clearR)) continue;
      if (items.some((p) => p.type === type && Math.hypot(p.x - x, p.z - z) < gap)) continue;
      if (patches.some((p) => Math.hypot(p.x - x, p.z - z) < 2.2)) continue;
      // rng consumido na mesma ordem de sempre (s, rot, variant) mesmo
      // quando scales/variantCycle/snapRot pinam o valor final — o
      // restante do scatter não muda de sequência por causa do pino.
      const sDraw = sMin + rng.next() * (sMax - sMin);
      const s = scales ? scales[placed % scales.length] : sDraw;
      const rotDraw = rng.next() * Math.PI * 2;
      const rot = snapRot ? Math.round(rotDraw / snapRot) * snapRot : rotDraw;
      const aVal = variantCycle ? variantCycle[placed % variantCycle.length]
        : variant === null ? undefined : variant(rng);
      pushItem(type, x, z, rot, s, aVal);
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

  // F5 — VILA DOS OFICIAIS COMO RUA (cânone RTF, gap G6): placement
  // DIRIGIDO no distrito 3 do CIGKV substituindo o scatter das casas/
  // cercas/lama — duas fileiras de officerhouse frente a frente ao longo
  // de uma mudlane contínua rumo ao canto SE (perímetro povoado, refino
  // de Lucas 2026-12-17), cercas de quintal na linha da via e poças na
  // lama (instanciadas pelo builder de patch existente). Contagens do kit
  // intactas (10 casas sólidas invariantes, 3 cercas); só a lama sobe
  // 3 → 9 patches instanciados (1 draw, prefixo por density espalha no
  // low). Cada slot valida as MESMAS garantias do scatter (colliders/
  // loot/estradas/spawn/praça/bounds); slot inválido desliza ao longo da
  // rua e, no limite, cai no scatter — contagem sólida nunca quebra.
  const placeOfficerVillage = (district, type, n) => {
    const plan = CIGKV_OFFICER_VILLAGE_PLAN;
    const at = (t, side) => cigkvVillagePoint(plan, t, side);
    if (type === 'officerhouse') {
      let placed = 0;
      for (const slot of plan.houses.slice(0, n)) {
        let done = false;
        for (const dt of [0, 4, -4, 8, -8]) {
          const p = at(slot.t + dt, slot.side);
          if (!accept(p.x, p.z, 3.3, true)) continue;
          // frente da casa (+z local) voltada para a rua
          const front = { x: -Math.sign(slot.side) * -plan.dir.z, z: -Math.sign(slot.side) * plan.dir.x };
          pushItem(type, p.x, p.z, Math.atan2(front.x, front.z), slot.s, slot.a);
          placed++; done = true; break;
        }
        if (!done) placed += scatter(district, type, 1, { sMin: .95, sMax: 1.1, size: 3.3, gap: 14 });
      }
      return placed;
    }
    if (type === 'officerfence') {
      let placed = 0;
      for (const slot of plan.yardFences.slice(0, n)) {
        const p = at(slot.t, slot.side);
        if (!accept(p.x, p.z, 1.8, true)) continue;
        pushItem(type, p.x, p.z, Math.atan2(plan.dir.x, plan.dir.z) + Math.PI / 2, 1, slot.a);
        placed++;
      }
      return placed;
    }
    if (type === 'mudlane') {
      let placed = 0;
      for (const slot of plan.mudLane.slice(0, n)) {
        const p = at(slot.t, slot.side ?? 0);
        // patch de solo: bounds/praça/spawn + fora de estrutura; lama pode
        // lamber loot/estrada (é chão, não corpo) — a via é a própria rua
        if (Math.abs(p.x) > bound - 4 || Math.abs(p.z) > bound - 4) continue;
        if (Math.hypot(p.x, p.z) < PLAZA_R + 4) continue;
        if (layout.playerSpawn && Math.hypot(p.x - layout.playerSpawn.x, p.z - layout.playerSpawn.z) < 18) continue;
        if (!free(p.x, p.z, 1)) continue;
        pushPatch(type, p.x, p.z, slot.r, slot.rot, slot.sx);
        placed++;
      }
      return placed;
    }
    return 0;
  };

  // A3 PARQUE-MASSA (auditoria 2026-12-18, achado 3): o Parque lia ralo —
  // árvores pirulito isoladas, riacho em poças soltas, zero massa. Placement
  // DIRIGIDO (precedente F5): carvalhos antigos em 5 BOSQUES (clusters ao
  // redor das ruínas/quiosque/riacho, copas se tocando), rochas agrupadas nas
  // margens e nas ruínas, e o riacho como CADEIA contínua de patches
  // alongados sobre uma curva SW→NE atravessando o setor (natureza retomando
  // o enclave). Mesmas garantias do scatter (accept); slot inválido desliza
  // em anel e, no limite, cai no scatter — contagem sólida nunca quebra.
  const PARK_CREEK = [[-78, 62], [-58, 50], [-40, 34], [-24, 14], [-4, -8], [10, -38], [38, -50], [62, -70]];
  const placeParkMass = (district, type, n) => {
    const { cx, cz } = district;
    let placed = 0;
    const tryAt = (x, z, size, gap) => {
      if (!accept(x, z, size)) return false;
      if (items.some((p) => p.type === type && Math.hypot(p.x - x, p.z - z) < gap)) return false;
      return true;
    };
    if (type === 'stream') {
      // cadeia: interpola a curva em n trechos sobrepostos (elipse longa no
      // sentido do fluxo) — leitura de riacho contínuo, não de poças
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0 : i / (n - 1);
        const seg = Math.min(PARK_CREEK.length - 2, Math.floor(t * (PARK_CREEK.length - 1)));
        const lt = t * (PARK_CREEK.length - 1) - seg;
        const [ax, az] = PARK_CREEK[seg], [bx, bz] = PARK_CREEK[seg + 1];
        let x = cx + ax + (bx - ax) * lt + (rng.next() - .5) * 3;
        let z = cz + az + (bz - az) * lt + (rng.next() - .5) * 3;
        // trecho sobre estrutura desliza perpendicular ao fluxo até sair
        // dela — a cadeia nunca perde um elo (contagem pinada no teste A3)
        for (let slide = 0; slide < 8 && !free(x, z, 1); slide++) {
          const px = -(bz - az), pz = bx - ax, pl = Math.hypot(px, pz) || 1;
          x += px / pl * 2.2; z += pz / pl * 2.2;
        }
        if (Math.abs(x) > bound - 6 || Math.abs(z) > bound - 6) continue;
        if (!free(x, z, 1)) continue; // água não nasce dentro de estrutura
        const ang = Math.atan2(bz - az, bx - ax);
        pushPatch(type, x, z, 3.3 + rng.next() * .9, -ang, 3.4 + rng.next() * .6);
        placed++;
      }
      return placed;
    }
    const groves = type === 'ancienttree'
      ? [[-52, 28], [-14, 48], [30, 16], [-40, -38], [54, -20], [-84, -6]]
      : [[-44, 34], [-8, 0], [34, -42], [-30, -28], [58, 34], [-66, 58]]; // boulder: margens/ruínas
    for (let i = 0; i < n; i++) {
      const [gx, gz] = groves[i % groves.length];
      let done = false;
      for (let t = 0; t < 14 && !done; t++) {
        const a = rng.next() * Math.PI * 2;
        const r = t === 0 ? 0 : 4 + rng.next() * 11;
        const x = cx + gx + Math.cos(a) * r, z = cz + gz + Math.sin(a) * r;
        const size = type === 'ancienttree' ? 3.2 : 1.5;
        if (!tryAt(x, z, size, type === 'ancienttree' ? 6.5 : 4)) continue;
        const s = type === 'ancienttree' ? 1 + rng.next() * .35 : .8 + rng.next() * .7;
        pushItem(type, x, z, rng.next() * Math.PI * 2, s);
        placed++; done = true;
      }
      if (!done) placed += scatter(district, type, 1, type === 'ancienttree'
        ? { sMin: 1, sMax: 1.2, size: 3.6, gap: 11 } : { sMin: .8, sMax: 1.5, size: 1.5, gap: 5 });
    }
    return placed;
  };

  // Lucas 2026-12-26 (veredito G100): navios existiam só nos distritos
  // 2/3, a 250 m+ do spawn e fora do cull de 110 m — invisíveis no
  // percurso. Um navio-herói e um contêiner dirigidos no corredor
  // spawn→centro (dentro do cull, fora da mira central), mesmas
  // garantias do scatter; slot inválido desliza e, no limite, o scatter
  // completa a contagem sólida.
  const placeArukheeaShowcase = (district, type, n) => {
    const spawn = layout.playerSpawn ?? { x: -224, z: -134 };
    const len = Math.hypot(spawn.x, spawn.z) || 1;
    const axis = { x: -spawn.x / len, z: -spawn.z / len };
    const perp = { x: -axis.z, z: axis.x };
    const hero = type === 'shipwreck';
    const along = hero ? 58 : 52, side = hero ? -20 : 20;
    const size = hero ? 6.2 : 3.4;
    let placed = 0;
    for (const [da, ds] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [12, 4], [-12, -4]]) {
      const x = spawn.x + axis.x * (along + da) + perp.x * (side + ds);
      const z = spawn.z + axis.z * (along + da) + perp.z * (side + ds);
      if (!accept(x, z, size, true)) continue;
      if (!clearOfAvoid(x, z, hero ? 11.5 : 8)) continue;
      const rot = Math.atan2(axis.x, axis.z) + (hero ? .5 : -.35);
      // contêiner alinhado à grade (pátio): collider axis-aligned de
      // 1 caixa em vez de grade de AABBs — financia o orçamento de
      // colisores sem encolher a caixa de 6 m.
      pushItem(type, x, z, hero ? rot : Math.round(rot / (Math.PI / 2)) * (Math.PI / 2),
        hero ? 2.45 : 1.05, hero ? 1 : 0);
      placed = 1; break;
    }
    if (placed < n) {
      placed += scatter(district, type, n - placed, hero
        ? { sMin: 1.9, sMax: 2.9, size: 6.2, gap: 17, clearR: 11.5 }
        : { sMin: .95, sMax: 1.15, size: 3.4, gap: 12, variantCycle: [2, 0], snapRot: Math.PI / 2, clearR: 8 });
    }
    return placed;
  };

  const kit = KITS[scenario.id] ?? {};
  for (const [idx, recipe] of Object.entries(kit)) {
    const district = layout.districts[Number(idx)];
    if (!district) continue;
    for (const [type, count] of Object.entries(recipe)) {
      const n = count; // sólido invariante; não-sólido filtra no retorno (prefixo)
      // F5: vila dos oficiais dirigida (só CIGKV distrito 3; demais mundos
      // e tipos seguem o scatter histórico bit a bit)
      if (scenario.id === 'CIGKV' && Number(idx) === 3
        && (type === 'officerhouse' || type === 'officerfence' || type === 'mudlane')) {
        placeOfficerVillage(district, type, n);
        continue;
      }
      // Arukheea: navio-herói (distrito 2) e contêiner (distrito 0)
      // dirigidos à vitrine do spawn; resto do kit no scatter histórico.
      if (scenario.id === 'Arukheea'
        && ((Number(idx) === 2 && type === 'shipwreck') || (Number(idx) === 0 && type === 'container'))) {
        placeArukheeaShowcase(district, type, n);
        continue;
      }
      // A3: Parque do CIGKV dirigido (bosques/riacho/rochas); demais intactos
      if (scenario.id === 'CIGKV' && Number(idx) === 2
        && (type === 'ancienttree' || type === 'boulder' || type === 'stream')) {
        placeParkMass(district, type, n);
        continue;
      }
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
        // Specs de navio/contêiner SÓ de Arukheea: a spec global de
        // contêiner pinava variant=0 em Barburhen (sem pilha, cor única
        // e variantRng deslocado — draws baseline off 3–5). Fora de
        // Arukheea cai no default histórico, bit a bit.
        shipwreck: scenario.id === 'Arukheea'
          ? { sMin: 1.9, sMax: 2.9, size: 6.2, gap: 17, clearR: 11.5 } // Lucas 2026-12-26: casco-base ~3,7 m lia barquinho/invisível no G100 — escala de navio encalhado (7–11 m); clearR = meia-diagonal + corredor de acesso
          : undefined,
        container: scenario.id === 'Arukheea'
          ? { sMin: .95, sMax: 1.15, size: 3.4, gap: 12, snapRot: Math.PI / 2, clearR: 8, variantCycle: Number(idx) >= 2 ? [1, 3, 5] : [0, 2] } // caixa 6 m alinhada à grade (collider 1 caixa); distritos 2/3 empilhados (variant ímpar), cores RAL variadas
          : undefined,
        // Escalas pinadas em ciclo: a faixa sorteada .65–1,85 fechou
        // 1,02–1,79 na seed 555 (razão <2×, "vários tamanhos" reprovado
        // pela guarda) — ciclo garante filhote→adulto em toda seed.
        whaleribs: { sMin: .65, sMax: 1.85, size: 3.4, gap: 10, scales: [.68, .85, 1, 1.15, 1.3, 1.45, 1.6, 1.75, 1.85, .78] },
        resortwall: { sMin: 1, sMax: 1.1, size: 2.4, gap: 8 },
        oiltank: { sMin: 1, sMax: 1.1, size: 2.0, gap: 7 },
        lighthouse: { sMin: 1, sMax: 1, size: 2.0, gap: 12 },
        burntcar: { sMin: .95, sMax: 1.1, size: 2.0, gap: 7 },
        fallenlog: { sMin: 1, sMax: 1.2, size: 2.4, gap: 6 },
        pipeline: { sMin: 1, sMax: 1, size: 2.6, gap: 8 },
        rail: { sMin: 1, sMax: 1, size: 3.2, gap: 9 },   // F42 — trilho da estação W1
        deadtree: { sMin: .95, sMax: 1.25, size: 1.6, gap: 5 },
        palmtree: { sMin: 1.0, sMax: 1.65, size: 1.6, gap: 5 }, // E2E: palmeiras mais altas/variadas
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
  const patchesOut = keepPrefix(patches, (t) => scenario.id === 'CIGKV' && t === 'stream'); // A3: cadeia do riacho não raleia no low (senão volta a ser poças)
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
  // CIGKV (Onda 2/D1): terra batida gasta e capim seco de fim de tarde —
  // nada do musgo/óleo da cidade fantasma; o Pátio não recebe vegetação.
  worn: ['#8a7a5c', '#7d6e52', '#96865f', '#74644a'],
  grass: ['#6d7f3e', '#5f7034', '#7a8a48', '#55652e'],
  // Priadus (Onda 2/D1, 2026-12-28): paleta da P1.3 (5 cores dominantes) —
  // verde-pântano '#1E3A24', lama '#4A3A26', folhagem morta dourada-escura
  // (a selva não é verde chapado: a serapilheira lê o bioma vivo), pedra do
  // templo com limo '#6F6A5E'. Zero neon (PRIADUS REALISMO).
  swampmoss: ['#1e3a24', '#24452b', '#2c5231', '#1a3220'],
  wetmud: ['#33291c', '#4a3a26', '#3e3122', '#2a2118'],
  litter: ['#4a3f28', '#5a4c30', '#3e3524', '#55482e'],
  stonedust: ['#6f6a5e', '#7d776a', '#5e5a50', '#66705c'],
};

/**
 * Cobertura de setor do CIGKV 5× (Missão CIGKV, Onda 2 frente D1,
 * 2026-12-16): o diagnóstico mediu 87 itens de dressing em 894 m com
 * vizinho mediano a 28,9 m e ZERO cobertura de setor — o único mundo 5×
 * sem a camada que Barburhen já tinha. Mesma gramática (discos
 * instanciados de solo, 1 draw, 2 tris/disco), mistura própria por setor
 * e cânone respeitado: Pátio de Armamento (0) circular LIMPO — só terra
 * batida/asfalto gasto/barro, nenhuma vegetação invasiva; Parque (2) é o
 * setor verde; Urbano (3, vila dos oficiais) é barro e terra batida;
 * Terminal ZEX (4) não recebe cobertura (praça limpa, exclusão radial no
 * placement). Transporte segue trem; nenhum portal/elemento novo de cânone.
 */
export const CIGKV_SECTOR_COVER_MIX = Object.freeze({
  0: Object.freeze([['worn', .55], ['asphalt', .3], ['mud', .15]]),  // Pátio de Armamento — limpo, sem vegetação
  1: Object.freeze([['worn', .45], ['mud', .3], ['grass', .25]]),   // Proving Grounds
  2: Object.freeze([['grass', .55], ['mud', .3], ['worn', .15]]),   // Parque Abandonado
  3: Object.freeze([['mud', .45], ['worn', .35], ['grass', .2]]),   // Urbano Denso (vila dos oficiais)
});

/**
 * Cobertura de setor de Priadus 5× (Missão Priadus, Onda 2 frente D1,
 * 2026-12-28 — referência de qualidade CIGKV Onda 2/D1 aplicada a W2).
 * O diagnóstico mediu o mesmo sintoma que motivou o D1 do CIGKV: 83 itens
 * de dressing no low com vizinho mediano a ~25–28 m e ZERO cobertura de
 * setor — a selva lia "chão pintado" entre os marcos (cobrança do Lucas,
 * veredito #515/#528). Mesma gramática (discos instanciados de solo,
 * 1 draw, 2 tris/disco) com bioma próprio por setor:
 * Área Pantanosa (0) lama + musgo escuro; Bosque (1) serapilheira + musgo;
 * Área de Caça (2, distrito do desembarque) musgo + serapilheira + lama;
 * Templo Antigo (3) pedra com limo tomando o pátio. O LAGO herói
 * (-125,-125)×√5, cânone R-SC-06, NÃO recebe disco (exclusão radial no
 * placement — espelho d'água escuro limpo, ilhotas e pontes intactas);
 * Terminal ZEX (4) não recebe cobertura (praça limpa).
 */
export const PRIADUS_SECTOR_COVER_MIX = Object.freeze({
  0: Object.freeze([['wetmud', .45], ['swampmoss', .35], ['litter', .2]]),   // Área Pantanosa
  1: Object.freeze([['litter', .4], ['swampmoss', .4], ['wetmud', .2]]),     // O Bosque (desembarque)
  2: Object.freeze([['swampmoss', .45], ['litter', .3], ['wetmud', .25]]),   // Área de Caça + Templo (spawn)
  3: Object.freeze([['stonedust', .5], ['swampmoss', .3], ['wetmud', .2]]),  // Templo Antigo
});

// Raio de exclusão do lago herói de Priadus (cânone R-SC-06, DOCX W2):
// centro (-125,-125)×√5, espelho r 11 + borda de lama ~0,7 → 15 m fecha a
// margem sem engolir a margem molhada legível. SSOT do marco: worldmarks3d
// marksPriadus (priadus-hero-lake) e Docs/Fase4a_Priadas.md.
export const PRIADUS_HERO_LAKE = Object.freeze({ x: -125, z: -125, r: 11, exclusion: 15 });

/** Placements puros da cobertura de setor (determinístico, sem THREE).
 *  Default Barburhen = comportamento histórico bit a bit (seed, mistura e
 *  sequência de rng intactos); scenarioId 'CIGKV' liga a mistura D1;
 *  scenarioId 'Priadus' liga a mistura D1 de W2 (Missão Priadus Onda 2,
 *  2026-12-28) com exclusão radial do lago herói (cânone R-SC-06). */
export function sectorCoverPlacements(layout, { density = 1, scenarioId = 'Barburhen' } = {}) {
  const cigkv = scenarioId === 'CIGKV';
  const priadus = scenarioId === 'Priadus';
  const mixes = priadus ? PRIADUS_SECTOR_COVER_MIX : cigkv ? CIGKV_SECTOR_COVER_MIX : SECTOR_COVER_MIX;
  // Terminal ZEX limpo: no CIGKV 5× a praça central tem r≈89 m — a
  // exclusão histórica de 46 m deixaria disco de solo dentro dela.
  const plazaR = cigkv ? 100 : PLAZA_R; // Priadus: praça r 34 intacta (FASE58) + margem 12 = PLAZA_R
  // D1: disco não nasce sobre a via (a leitura da estrada do #557 fica);
  // a borda do disco pode lamber o acostamento — desgaste natural.
  const roads = cigkv ? roadSegments(layout) : [];
  const onRoad = (x, z) => roads.some((seg) => distToSeg(x, z, seg) < seg.width / 2 + .5);
  // Priadus D1: o LAGO herói (cânone R-SC-06) fica limpo — espelho d'água
  // escuro, ilhotas, pontes e jacaré sem disco de solo por cima. Centro
  // escalado pela SSOT da Fase 12 (mesma matemática do worldmarks3d).
  const lakeS = priadus ? linearScaleFor('Priadus') : 0;
  const lakeX = -PRIADUS_HERO_LAKE.x * lakeS, lakeZ = -PRIADUS_HERO_LAKE.z * lakeS;
  const inHeroLake = (x, z) => lakeS > 0
    && Math.hypot(x - lakeX, z - lakeZ) < PRIADUS_HERO_LAKE.exclusion;
  const rng = new SeededRng(`${layout.seed}:${cigkv ? 'CIGKV' : priadus ? 'Priadus' : 'Barburhen'}:sector-cover`);
  const bound = (layout.size ?? 400) / 2 - 4;
  const total = Math.round(1100 * Math.max(0, density));
  const perDistrict = Math.floor(total / 4);
  const out = [];
  for (let idx = 0; idx < 4; idx++) {
    const district = layout.districts?.[idx];
    const mix = mixes[idx];
    if (!district || !mix) continue;
    let placed = 0, guard = 0;
    while (placed < perDistrict && guard++ < perDistrict * 30) {
      const a = rng.next() * Math.PI * 2;
      const r = Math.sqrt(rng.next()) * (district.r + 12);
      const x = district.cx + Math.cos(a) * r;
      const z = district.cz + Math.sin(a) * r;
      if (Math.abs(x) > bound || Math.abs(z) > bound) continue;
      if (Math.hypot(x, z) < plazaR) continue;
      if (cigkv && onRoad(x, z)) continue;
      if (priadus && inHeroLake(x, z)) continue;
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
  // do corredor spawn→centro — é onde o jogador julga o mundo ao pousar.
  // Priadus desembarca no distrito 2 (Área de Caça + Templo Antigo) — o
  // cluster usa a mistura desse setor, não a 3 (herança Barburhen/CIGKV).
  const spawnMixIdx = priadus ? 2 : 3;
  const spawn = layout.playerSpawn;
  if (spawn) {
    const extra = Math.round(150 * Math.max(0, density));
    const mix = mixes[spawnMixIdx];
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
      if (cigkv && (Math.hypot(x, z) < plazaR || onRoad(x, z))) continue;
      if (priadus && Math.hypot(x, z) < plazaR) continue; // Terminal ZEX limpo (praça r 34 intacta + margem)
      if (priadus && inHeroLake(x, z)) continue;
      if (!(layout.placementColliders ?? layout.colliders).every((c) => x < c.minX - .4 || x > c.maxX + .4 || z < c.minZ - .4 || z > c.maxZ + .4)) continue;
      const roll = rng.next();
      let acc = 0, kind = mix[mix.length - 1][0];
      for (const [k, w] of mix) { acc += w; if (roll < acc) { kind = k; break; } }
      const colors = SECTOR_COVER_COLORS[kind];
      out.push({
        district: spawnMixIdx, kind, x: +x.toFixed(2), z: +z.toFixed(2),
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


/**
 * KIT DE SILHUETA do CIGKV (Missão CIGKV, Onda 2 frente C2, 2026-12-16):
 * as estruturas grandes do layout (quartel, hangar, galpões, depósitos,
 * ruínas, quiosques, torres) eram caixa + tampa plana — a leitura
 * "maquete/Roblox" do culpado 4 a qualquer distância. O kit é plano puro
 * derivado das MESMAS estruturas do layout (sem THREE, sem placement
 * novo): cada estrutura elegível ganha plinto (rodapé que ancora a caixa
 * no chão), cornija (banda sob o beiral) e fecho de topo legível —
 * telhado de duas águas (prisma com cumeeira no eixo longo) nas
 * construções, parapeto nas torres e coroa quebrada nas ruínas.
 *
 * Paridade collider↔visual por construção: plinto sobressai ≤0,18 m por
 * lado na altura do tornozelo (0,5 m, rodapé); cornija/parapeto/telhado
 * vivem acima de 2,2 m ou acima do topo do collider — nenhum collider
 * novo, nenhuma parede invisível na altura do avatar. Monolito do
 * Terminal ZEX, contêineres, silos, caixas, muros e barreiras ficam fora
 * (cânone/identidade própria). O builder funde tudo em 2 draws.
 */
const SILHOUETTE_GABLE_KINDS = new Set(['barrack', 'hangar', 'warehouse', 'depot', 'pavilion']);
const SILHOUETTE_PARAPET_KINDS = new Set(['tower', 'ruin']);

export function cigkvSilhouetteKit(layout) {
  const pieces = [];
  const push = (piece, s, { dx = 0, dz = 0, y, w, d, h, topW = null, topD = null }) => {
    const rot = s.rot ?? 0;
    // offset local -> mundo na mesma rotação do host (rotation.y do visual)
    const cos = Math.cos(rot), sin = Math.sin(rot);
    pieces.push({
      piece, structureKind: s.kind,
      x: +(s.x + dx * cos + dz * sin).toFixed(2),
      z: +(s.z - dx * sin + dz * cos).toFixed(2),
      y: +y.toFixed(2), rot: +rot.toFixed(3),
      w: +w.toFixed(2), d: +d.toFixed(2), h: +h.toFixed(2),
      ...(topW !== null ? { topW: +topW.toFixed(2), topD: +topD.toFixed(2) } : {}),
    });
  };
  for (const s of layout.structures ?? []) {
    if ((s.yMin ?? 0) > 0.01 || s.h < 3) continue;
    const gable = SILHOUETTE_GABLE_KINDS.has(s.kind);
    const parapet = SILHOUETTE_PARAPET_KINDS.has(s.kind);
    if (!gable && !parapet) continue;
    // plinto: rodapé de concreto gasto, sobressai 0,18 m por lado
    push('plinth', s, { y: .25, w: s.w + .36, d: s.d + .36, h: .5 });
    // A3 Parque-massa: ruína NÃO ganha cornija/coroa no topo cheio — as
    // paredes da casca são quebradas (0,18–0,8·h) e a coroa flutuava sem
    // apoio sobre o vazio (lajes flutuantes da auditoria 2026-12-18). O
    // fecho da ruína é a laje colapsada assentada no entulho (interiors3d);
    // aqui fica só o plinto ancorando a pegada no chão.
    if (s.kind === 'ruin') continue;
    // cornija: banda sob a tampa/beiral existente (cap h..h+0,5 nas
    // estruturas altas, laje h..h+0,24 nas baixas) — linha de sombra que
    // separa parede de telhado na leitura distante
    push('cornice', s, { y: s.h - .42, w: s.w + .56, d: s.d + .56, h: .34 });
    if (gable) {
      // duas águas: base embutida na tampa (h+0,34), beiral sobressaindo
      // 0,45 m por lado, cumeeira no eixo longo; altura proporcional à
      // menor dimensão, com piso legível e teto p/ o hangar não virar pirâmide
      const roofH = Math.max(1.3, Math.min(3.8, .85 + Math.min(s.w, s.d) * .2));
      const alongW = s.w >= s.d;
      push('gable', s, {
        y: s.h + .34, w: s.w + .9, d: s.d + .9, h: roofH,
        topW: alongW ? s.w * .42 : .7, topD: alongW ? .7 : s.d * .42,
      });
    } else {
      // parapeto: 4 bordas; torre fecha o topo acima da tampa, ruína ganha
      // coroa quebrada (lado faltante determinístico pela variante)
      const topY = s.kind === 'tower' ? s.h + .6 : s.h - .12;
      const sides = [
        { dx: 0, dz: s.d / 2 - .02, w: s.w + .2, d: .28 },
        { dx: 0, dz: -s.d / 2 + .02, w: s.w + .2, d: .28 },
        { dx: s.w / 2 - .02, dz: 0, w: .28, d: s.d + .2 },
        { dx: -s.w / 2 + .02, dz: 0, w: .28, d: s.d + .2 },
      ];
      sides.forEach((side, i) => {
        if (s.kind === 'ruin' && i === (s.variant ?? 0) % 4) return; // trecho colapsado
        push('parapet', s, { ...side, y: topY, h: .62 });
      });
    }
  }
  return pieces;
}
