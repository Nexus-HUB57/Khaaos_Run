// Khaaos Run — Fase 70 — SSOT canônica de FAUNA & FLORA dos mundos (fonte única
// para as ferramentas de IA — RAG/MCP/guarda). Módulo PURO (sem THREE).
//
// Deriva TRÊS fontes que precisam permanecer em PARIDADE:
//   1. DOCX de referência ("Khaaos Ville — Ref. Mundos") — extraído em
//      tools/zu-ai/corpus/worlds-ref.json (texto verbatim por mundo);
//   2. RUNTIME de fauna — FAUNA_PLAN (src/game3d/fauna3d.js, puro);
//   3. RUNTIME de flora/cenário — KITS + PATCH_TYPES (src/game3d/districts3d.js).
//
// Este módulo NÃO duplica contagens (isso é FAUNA_PLAN) nem posicionamentos
// (isso é districtDressing): define IDENTIDADE canônica por mundo — nomes
// DOCX, setores com frações, espécies/fauna do DOCX ("Animais do Jogo"),
// builders de flora que representam a vegetação canônica, PROIBIÇÕES
// (anti-invenção) e citações verbatim para as mensagens do guarda.
//
// A paridade é PINADA POR TESTE (test/world-ai-tools.test.js):
//   - toda fauna DOCX ⊆ FAUNA_PLAN do mundo correspondente;
//   - toda flora canônica aparece como builder NO OUTPUT de districtDressing;
//   - proibições do DOCX viram regras R-SC-* do validador (tools/zu-ai/worlds.mjs).

/** Espécies do bloco DOCX "Animais do Jogo" (7 cânon) → id do FAUNA_PLAN. */
export const DOCX_ANIMALS = Object.freeze({
  vulture: 'Abutre',
  dog: 'Cachorro',
  jackal: 'Chacal',
  rat: 'Rato',
  croc: 'Crocodilo',
  shark: 'Tubarão',
  seagull: 'Gaivota',
});

/** Fauna regional do runtime (insetos/entornos) — espécies complementares. */
export const REGIONAL_FAUNA = Object.freeze({
  locust: 'Gafanhotos',
  mosquito: 'Mosquitos',
  fly: 'Enxames de moscas',
  scorpion: 'Escorpiões',
  crab: 'Caranguejos',
  carrionbird: 'Aves carnicentas',
  whaleSkeleton: 'Esqueleto de baleia (cenário vivo)',
});

/** Mundos (id operacional ↔ nome canônico, shared/worlds.ts). */
export const WORLDS = Object.freeze({
  CIGKV: Object.freeze({
    id: 'CIGKV',
    canonical: 'CIGKV',
    docxTitle: 'Campo de Instrução de Guerra (Vila Militar)',
    biome: 'vila militar abandonada',
    sectors: Object.freeze([
      { id: 0, name: 'Pátio de Armamento', fraction: 'neutro' },
      { id: 1, name: 'Proving Grounds', fraction: '—' },
      { id: 2, name: 'Parque Abandonado (riachos e rochas)', fraction: '—' },
      { id: 3, name: 'Urbano Denso (vila das casas dos oficiais)', fraction: '—' },
      { id: 4, name: 'Terminal ZEX (praça limpa)', fraction: '—' },
    ]),
    flora: Object.freeze(['tent', 'flagmast', 'holowall', 'patioring', 'tirerow', 'bleacher', 'ancienttree', 'boulder', 'fanunit', 'officerhouse']),
    floraDocx: Object.freeze([
      'Parque Abandonado: "árvores antigas... copas altas... riachos e rochas" (README CIGKV) — vegetação ALTA no parque, NÃO no pátio.',
      'Vila dos oficiais: casas abandonadas com musgo na base (F66) — vegetação rasteira baixa na área urbana.',
    ]),
    forbidden: Object.freeze([
      { id: 'R-SC-04', msg: 'nada de vegetação invasiva DENTRO do Pátio de Armamento (zona neutra circular limpa)', ref: 'README CIGKV / T74' },
    ]),
    docxQuote: 'Campo de Instrução de Guerra (Vila Militar) — 15 terminais ZEX, pátio neutro circular, parque abandonado com riachos.',
  }),
  Barburhen: Object.freeze({
    id: 'W1',
    canonical: 'Barburhen',
    docxTitle: 'Barburhen — Mundo da Destruição',
    biome: 'cidade pós-guerra devorada pela floresta (chuva ácida)',
    sectors: Object.freeze([
      { id: 0, name: 'Área Urbana e Comercial', fraction: '2/8' },
      { id: 1, name: 'Setor Industrial (Desembarque/spawn — Estação ferroviária)', fraction: '3/8' },
      { id: 2, name: 'Parque Abandonado (Centro — anel fecha aqui)', fraction: '3/8' },
      { id: 3, name: 'Zona de Extração (borda N — Estação Ferroviária)', fraction: '—' },
    ]),
    flora: Object.freeze(['deadtree', 'moss', 'grasstuft', 'gazebo', 'brokenbench', 'drylake', 'rubble', 'burntcar', 'collapse']),
    floraDocx: Object.freeze([
      'DOCX W1: "a floresta tomando a cidade, MUSGO e GRAMAS por todos os lados, pouco concreto, pouco asfalto".',
      'DOCX W1 (Parque): CORETO, LAGO SECO RACHADO, BANCOS QUEBRADOS — vestígios civis.',
    ]),
    faunaDocx: Object.freeze(['Abutres e chacais famintos (alimentam-se dos caídos)', 'Cães raivosos', 'Ratos']),
    forbidden: Object.freeze([
      { id: 'R-SC-05', msg: 'chuva ácida é o clima canônico (ACID_RAIN F42) — sem céu limpo ensolarado', ref: 'shared/worlds.ts F42' },
    ]),
    docxQuote: 'Barburhen — Mundo da Destruição: floresta devorando a cidade, musgo e gramas por todos os lados; abutres e chacais sobre os caídos.',
  }),
  Priadus: Object.freeze({
    id: 'W2',
    canonical: 'Priadus',
    docxTitle: 'Priadus — Floresta da Escuridão',
    biome: 'selva hostil, pântanos, neblina alucinógena (SPORE_FOG F42)',
    sectors: Object.freeze([
      { id: 0, name: 'Área Pantanosa', fraction: '²⁄₈' },
      { id: 1, name: 'Bosque (desembarque)', fraction: '⅜' },
      { id: 2, name: 'Área de Caça + Templo Antigo', fraction: '⅜' },
      { id: 3, name: 'Zona de Extração (matadouro)', fraction: '—' },
    ]),
    // PRIADUS REALISMO: coral neon fora da flora canônica da selva
    flora: Object.freeze(['carnplant', 'snaptrap', 'mangrove', 'sporesac', 'roots', 'fallenlog', 'walkway', 'mist', 'lake', 'mudpatch', 'waterpool', 'templestep', 'totem', 'statue']),
    floraDocx: Object.freeze([
      'DOCX W2: "selva hostil, neblina alucinógena, pântanos, FLORA CARNÍVORA, jacarés. Teste de sanidade mental diante do invisível."',
      'DOCX W2: "o mundo deve ter um LAGO, onde deve haver PONTES EM DETERIORAÇÃO, com pequenas ilhas espalhadas."',
      'DOCX W2: "esqueletos e corpos apodrecendo em meio às folhagens".',
    ]),
    faunaDocx: Object.freeze(['Abutres', 'Chacais', 'Jacarés (crocodilo do pântano)', 'Corpos apodrecendo (lore)']),
    forbidden: Object.freeze([
      { id: 'R-SC-06', msg: 'lago canônico: espelho DENTRO da Área Pantanosa com ilhotas + pontes deterioradas na borda — sem lago em outros setores', ref: 'DOCX W2 / F66' },
    ]),
    docxQuote: 'Priadus — Floresta da Escuridão: lago com pontes em deterioração e pequenas ilhas; abutres, chacais e corpos apodrecendo; flora carnívora e jacarés.',
  }),
  Ckesalth: Object.freeze({
    id: 'W3',
    canonical: 'Ckesalth',
    docxTitle: 'Ckesalth — Deserto das Almas Esquecidas',
    biome: 'deserto árido, lagoas de petróleo em chamas, fumaça tóxica (TOXIC_SMOKE F42)',
    sectors: Object.freeze([
      { id: 0, name: 'Resort Abandonado', fraction: '⅜' },
      { id: 1, name: 'Vilarejo dos Beduínos', fraction: '²⁄₈' },
      { id: 2, name: 'Refinaria de Petróleo (centro)', fraction: '⅜' },
      { id: 3, name: 'Cemitério de Areia (areia movediça)', fraction: '—' },
    ]),
    flora: Object.freeze(['fallenpalm', 'palmstump', 'dune', 'banner', 'tent', 'campfire', 'bones', 'refinetower', 'oiltank', 'pipeline', 'oilpool', 'quicksand', 'resortwall']),
    floraDocx: Object.freeze([
      'DOCX W3: "palmeiras DERRUBADAS nos três setores de areia" (fallenpalm 0/1/3).',
      'DOCX W3: "lagoas de petróleo em chamas, fumaça tóxica e areia movediça".',
      'DOCX W3: resort "SEM as montanhas e o mar ao fundo — apenas deserto e palmeiras caídas".',
    ]),
    faunaDocx: Object.freeze(['Abutres (alimentam-se dos caídos, circulam o Cemitério de Areia)']),
    forbidden: Object.freeze([
      { id: 'R-SC-01', msg: 'skyline SEM montanhas e SEM mar — apenas deserto e palmeiras caídas', ref: 'DOCX W3 (resort) / F66 skyline' },
      { id: 'R-SC-02', msg: 'areia movediça só no setor canônico (Cemitério de Areia)', ref: 'DOCX W3 / F43' },
    ]),
    docxQuote: 'Ckesalth — Deserto das Almas Esquecidas: lagoas de petróleo em chamas, fumaça tóxica, areia movediça e palmeiras derrubadas nos três setores de areia. Os caídos são alimento dos abutres, que circulam o Cemitério de Areia.',
  }),
  Arukheea: Object.freeze({
    id: 'W4',
    canonical: 'Arukheea',
    docxTitle: 'Arukheea — Ilha dos Gritos Calados',
    biome: 'ilha pirata canon-pura, tsunami (TSUNAMI_WAVE F42)',
    sectors: Object.freeze([
      { id: 0, name: 'Bosque dos Perdidos (chalés de palha)', fraction: '⁴⁄₈' },
      { id: 1, name: 'Prisão do Sol da Noite', fraction: '⅜' },
      { id: 2, name: 'Fábrica / Cemitério das Baleias', fraction: '⅛' },
      { id: 3, name: 'Marina Fantasma', fraction: '—' },
    ]),
    flora: Object.freeze(['palmtree', 'burnthut', 'strawhut', 'prisonwall', 'prisonkeep', 'heli', 'lighthouse', 'barbwire', 'whaleribs', 'whalefactory', 'shipwreck', 'oilbarrel', 'bones']),
    floraDocx: Object.freeze([
      'DOCX W4: "chalés de palha em ruínas/destruídos PELO FOGO" (burnthut + strawhut).',
      'DOCX W4 (Prisão): "grades enferrujadas, SEM painéis solares ou horta, tom mais ameaçador, arames farpados, cercas em curto circuito e faíscas".',
      'DOCX W4: "fábrica de óleo de baleia enferrujada com chaminé fumegando, barris de óleo em chamas na marina".',
    ]),
    faunaDocx: Object.freeze(['Tubarões no mar', 'Aves carnicentas em círculo BAIXO sobre o Cemitério das Baleias']),
    forbidden: Object.freeze([
      { id: 'R-SC-03', msg: 'ZERO identidade "quantum" (a Singularidade saiu dos distritos — ilha pirata canon-pura)', ref: 'DOCX W4 / T74' },
      { id: 'R-SC-07', msg: 'prisão SEM painéis solares e SEM horta', ref: 'DOCX W4 (Prisão do Sol da Noite)' },
    ]),
    docxQuote: 'Arukheea — Ilha dos Gritos Calados: ilha pirata canon-pura; chalés de palha destruídos pelo fogo; Prisão do Sol da Noite com torre de ameias; fábrica de óleo de baleia; tubarões no mar e aves carnicentas sobre o Cemitério das Baleias.',
  }),
});

/** Ids operacionais aceitos nas tools (aceita nome canônico também). */
const ID_ALIASES = Object.freeze({
  cigkv: 'CIGKV', w1: 'Barburhen', barburhen: 'Barburhen',
  w2: 'Priadus', priadus: 'Priadus',
  w3: 'Ckesalth', ckesalth: 'Ckesalth',
  w4: 'Arukheea', arukheea: 'Arukheea',
});

export function normalizeWorldId(raw) {
  const k = String(raw ?? '').trim().toLowerCase();
  return ID_ALIASES[k] ?? null;
}

/** Fact sheet canônico do mundo (usado pelas tools MCP world_facts / brief). */
export function worldFactSheet(world) {
  const w = WORLDS[world];
  if (!w) return null;
  return {
    id: w.id,
    canonical: w.canonical,
    docxTitle: w.docxTitle,
    biome: w.biome,
    sectors: w.sectors,
    faunaDocx: w.faunaDocx,
    floraDocx: w.floraDocx,
    flora: w.flora,
    forbidden: w.forbidden,
    docxQuote: w.docxQuote,
    docxAnimals: DOCX_ANIMALS,
  };
}

/** Espécies DOCX ("Animais do Jogo") presentes no mundo, dado o plano do runtime. */
export function docxSpeciesInWorld(faunaPlanForWorld) {
  const ids = Object.keys(faunaPlanForWorld ?? {});
  return Object.entries(DOCX_ANIMALS)
    .filter(([planId]) => ids.includes(planId))
    .map(([planId, docxName]) => ({ planId, docxName }));
}
