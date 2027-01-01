// Fase 42 — MUNDOS FIEIS AO README: rótulos, setores, dinâmicas e fecho de anel
// 1:1 com a seção "Ontologia dos Mundos" / "Mundos Oficiais (W1–W4)" do README.
// Dinâmica por mundo (README):
//   CIGKV     — Protocolo CIGKV + PULSO KHAAOS a cada 10 min; Ring de 3 h;
//   W1 Barburhen — "Água da Morte": anel + chuva ácida (acidRain no sim, id-gated);
//   W2 Priadus   — "Emboscada Verde": neblina com esporos tóxicos (SPORE_FOG);
//   W3 Ckesalth  — "Assassino Silencioso": fumaça tóxica (TOXIC_SMOKE);
//   W4 Arukheea  — "Tsunami": anel fecha na Prisão (TSUNAMI_WAVE).
// ringFinal = setor canônico onde o anel FECHA (README, linha "Dinâmica" de cada
// mundo) — a posição é a do distrito correspondente em layout3d.districts.
export const SCENARIOS = Object.freeze({
  CIGKV: Object.freeze({
    id: 'CIGKV',
    matchCapacity: 50,
    matchDurationSeconds: 10_800,
    label: 'CIGKV — Campo de Instrução',
    shortLabel: 'CIGKV',
    mapLabel: 'Khaaos Ville', // F42 — README: "Khaaos Ville" (antes: typo 'Khaoos Ville')
    // Ingresso canônico do campo: o esquadrão chega no trem do ZU, no solo.
    // O airdrop permanece somente como fixture legado explícito.
    zuIngress: Object.freeze({ protocol: 'ZU_VEHICLE_ENTRY_V1', eventProtocol: 'ZU_VEHICLE_ENTRY_V1', vehicle: 'train', mode: 'train', durationMs: 3400 }),
    sectorNames: ['Pátio de Armamento', 'Proving Grounds', 'Parque Abandonado', 'Urbano Denso', 'Terminal ZEX'],
    // Fase 12 — escala 5× área: 150 × √5 ≈ 335 (mesma fração do anel: 335/380 = 0,88 ≈ 150/170).
    playerSpawn: { x: 0, z: 335 },
    ringDamageMultiplier: 1,
    krcMultiplier: 0.5,
    xpMultiplier: 1.0,
    // F42 — PULSO KHAAOS (README, Protocolo CIGKV): "a cada 10 minutos, alteração
    // climática ou drop de loot lendário". A anomalia KHAOS (pilões de contenção
    // que drenam escudo/vida fora deles) é o Pulso do campo de instrução — números
    // pinados da F29/F30 (12 dps, âncora 28 m, gravidade 0.35, 4 pilões).
    // Fase 12 — âncoras e raio escalam ×√5 com o mundo (28 → 63 m; ±95 → ±212 m).
    // O Pulso é regra de tempo real do CIGKV, não uma função da escala geométrica.
    // O MP-ZEX-09 deve sobreviver à navegação dentro da janela real de 10 minutos.
    survival: Object.freeze({
      type: 'KHAOS_GRAVITY', intervalSeconds: 600, durationSeconds: 30,
      damagePerSecond: 12, gravityScale: 0.35, anchorRadius: 63,
      anchors: Object.freeze([
        Object.freeze({ id: 'NEXUS', name: 'Nexus of Khaaos', x: 0, z: 0 }),
        Object.freeze({ id: 'NORTH', name: 'North Astral Spire', x: 0, z: -212 }),
        Object.freeze({ id: 'EAST', name: 'East Void Sanctum', x: 212, z: 0 }),
        Object.freeze({ id: 'WEST', name: 'West Quantum Array', x: -212, z: 0 }),
      ]),
    }),
    // Decisão do Lucas (2026-12-16, Missão CIGKV Onda 1): FIM DE TARDE
    // DOURADO — supersede o dia claro da errata P1/opção A (as poças e a
    // lama no chão seguem). Sol quente e baixo a noroeste (~22° de
    // elevação: sombras longas, contraluz na aproximação spawn→centro),
    // zênite azul-aço dessaturado, banda média e horizonte quentes, névoa
    // dourada casando com o horizonte (sem corte duro). O contraste é
    // dourado quente × tecnologia fria (holowall ciano) × sombra azul.
    groundTint: '#8a6f4d',
    fogColor: '#d8af82',
    treeDensity: 1, // T71 — identidade da vegetação (CIGKV)
    sky: { top: '#4a6fa5', mid: '#cfa07a', horizon: '#f6cf9a' },
    sunDir: { x: -0.6, y: 0.38, z: -0.7 }, // sol baixo de fim de tarde
  }),
  BARBURHEN: Object.freeze({
    id: 'Barburhen',
    label: 'Barburhen — O Mundo da Destruição',
    shortLabel: 'BARBURHEN / W1',
    mapLabel: 'Ruínas Urbanas de Barburhen',
    // Decisão do Lucas (2026-12-09): trem nos mundos sem transporte — o
    // modo portal sai. Barburhen embarca no Zu como o CIGKV (mesmo
    // protocolo, tema industrial da #454). Ckesalth/Arukheea ficam no
    // comboio de guerra (zu_convoy_v1, #472, já na main).
    zuIngress: Object.freeze({ protocol: 'ZU_VEHICLE_ENTRY_V1', eventProtocol: 'ZU_VEHICLE_ENTRY_V1', vehicle: 'train', mode: 'train', durationMs: 3400 }),
    sectorNames: ['Área Urbana e Comercial', 'Setor Industrial', 'Parque Abandonado', 'Zona de Extração', 'Terminal ZEX'],
    // Fase 12.1 — Barburhen 5× em área (raio ×√5): spawn (80,125) → (179,280),
    // mesma fração do anel inicial (148 m de 170 → 332 m de 380). A geometria
    // maior alivia o spawn apertado (~37 s) sem mudar mecânica de bots/escudo.
    playerSpawn: { x: 179, z: 280 },
    ringDamageMultiplier: 1.5,
    krcMultiplier: 1.0,
    xpMultiplier: 1.25,
    // F42 — README W1: "anel de conflito fecha em 10 min em direção ao Parque".
    // Fase 12.1: centro do fecho escala com o mundo (-100,95) → (-224,212).
    ringFinal: Object.freeze({ x: -224, z: 212, name: 'Parque Abandonado' }),
    // Fase 3 (P1.2 + auditoria F2.2) — paleta travada da bíblia: barro
    // rachado no chão (#6E5138), névoa verde-ácida de chuva (#5C6B66), céu
    // cinza frio com horizonte verde-acinzentado, sol difuso de fim de
    // manhã nublada. Substitui o concreto pálido '#d9d4ca', a névoa bege
    // '#a89e92' e o horizonte de areia quente '#d8b894' — que faziam
    // Barburhen ler ao vivo como "concreto cinza" (F2.2). Não confundir
    // com CIGKV (terra/lama '#8a6f4d', névoa dourada '#d8af82', fim de tarde).
    groundTint: '#6e5138',
    fogColor: '#5c6b66',
    treeDensity: 1.4, // T71 — identidade da vegetação (BARBURHEN)
    sky: { top: '#4e5a64', mid: '#8e958f', horizon: '#a9b3a4' },
    sunDir: { x: -0.25, y: 0.65, z: -0.55 }, // fim de manhã nublada, sol difuso (P1.2)
  }),
  PRIADUS: Object.freeze({
    id: 'Priadus',
    label: 'Priadus — A Floresta da Escuridão',
    shortLabel: 'PRIADUS / W2',
    mapLabel: 'Selva Hostil de Priadus',
    // Decisão do Lucas (2026-12-09): trem nos mundos sem transporte.
    // Priadus embarca no Zu (tema de vegetação da #454).
    zuIngress: Object.freeze({ protocol: 'ZU_VEHICLE_ENTRY_V1', eventProtocol: 'ZU_VEHICLE_ENTRY_V1', vehicle: 'train', mode: 'train', durationMs: 3400 }),
    sectorNames: ['Área Pantanosa', 'Bosque', 'Área de Caça', 'Templo Antigo', 'Terminal ZEX'],
    // Fase 12.2 — Priadus 5× em área (raio ×√5): spawn (-80,125) → (-179,280),
    // mesma fração do anel inicial (148 m de 170 → 332 m de 380), padrão 12.1.
    playerSpawn: { x: -179, z: 280 },
    ringDamageMultiplier: 1.75,
    krcMultiplier: 1.5,
    xpMultiplier: 1.5,
    // F42 — README W2 ("Emboscada Verde"): "anel fecha no templo; neblina com
    // esporos tóxicos pune atraso". A neblina-teto sobe até sporeTopY (o tsunami
    // canônico migrou para W4/Arukheea).
    survival: Object.freeze({ type: 'SPORE_FOG', intervalSeconds: 150, durationSeconds: 45, damagePerSecond: 7, sporeTopY: 90 }),
    // Fase 12.2: centro do fecho escala com o mundo (100,95) → (224,212),
    // centro do distrito Templo Antigo ampliado (Docs/Fase12_Escala_5x.md §6.3).
    ringFinal: Object.freeze({ x: 224, z: 212, name: 'Templo Antigo' }),
    // Priadus A1 (2026-12-28, referência de qualidade CIGKV Onda 1/A1): o mundo
    // era o ÚNICO dos 5 sem sunDir — o sol caía no padrão histórico (-.55, .18,
    // -.82, ~11°) sem direção canônica própria. Sol frio e BAIXO de dossel
    // (canônico Fase 4a): ~16° de WNW — feixes rasantes atravessam a copa e
    // riscam o pântano com sombras longas de mangue/templo. Distinto do fim de
    // tarde dourado do CIGKV (22°) — a assinatura de luz de cada mundo fica
    // única no teste cego (Fase 10 do roadmap).
    sunDir: { x: -0.78, y: 0.28, z: -0.55 },
    groundTint: '#46543e', // PRIADUS REALISMO: musgo fundo de selva (pastel #86a58e lia Roblox no IBL/minimapa)
    // Fase 2 (P1) — neblina visível: o fog azul-marinho quase preto
    // (#2a2f45) deixava Priadus ilegível — em 1ª pessoa a tela ficava
    // totalmente preta no pouso. Fase 12.2 (P1.3 + errata): a assinatura é
    // a névoa ALUCINÓGENA CINZA, não verde — cinza fechado com o violeta
    // dos esporos como acento (sacos/pós-processo), densa mas legível,
    // nunca preta e nunca verde-clara.
    fogColor: '#525a58',
    treeDensity: 7, // T71 — identidade da vegetação (PRIADUS)
    // Fase 4a — PISO DE VISIBILIDADE EM 1ª PESSOA: o zênite quase preto
    // ('#0a0f1c') + meio '#252c44' deixavam o céu e o horizonte sem nenhuma
    // luz de referência — em 1ª pessoa, olhando para a selva escura, o
    // quadro lia como tela preta (o reteste ao vivo na nuvem confirmou o
    // preto total; no celular o mundo voltou a ser visível). O céu continua
    // fechado/entardecer (bem abaixo do fim de tarde dourado do CIGKV), mas agora há
    // luz no zênite e no meio para o olho se orientar. Névoa e chão intactos.
    sky: { top: '#26332c', mid: '#42544a', horizon: '#7e8a84' }, // PRIADUS REALISMO: céu de dossel fechado cinza-esverdeado (azul-noite lia espaço sem nexo); horizonte cinza da névoa intacto
  }),
  CKESALTH: Object.freeze({
    id: 'Ckesalth',
    label: 'Ckesalth — O Deserto das Almas Esquecidas',
    shortLabel: 'CKESALTH / W3',
    mapLabel: 'Refinaria de Ckesalth',
    // Comboio de caminhões de guerra do Zu (zu_convoy_v1, #472): Ckesalth
    // deixa de ser mundo de portal — o esquadrão chega em 5 caminhões 6×6
    // em coluna, 20 operativos por carroceria aberta. (Barburhen/Priadus
    // embarcam no trem — ver acima — nesta PR.)
    zuIngress: Object.freeze({ protocol: 'ZU_VEHICLE_ENTRY_V1', eventProtocol: 'ZU_VEHICLE_ENTRY_V1', vehicle: 'truck', mode: 'convoy', durationMs: 3400 }),
    sectorNames: ['Resort Abandonado', 'Vilarejo dos Beduínos', 'Refinaria de Petróleo', 'Areia Movediça', 'Terminal ZEX'],
    // Fase 12.3 — Ckesalth 5× em área (raio ×√5): spawn (125,-80) → (280,-179),
    // mesma fração do anel inicial (148 m de 170 → 332 m de 380), padrão 12.1/12.2.
    playerSpawn: { x: 280, z: -179 },
    ringDamageMultiplier: 2,
    krcMultiplier: 2.25,
    xpMultiplier: 2.0,
    // F42 — README W3 ("Assassino Silencioso"): "a partir de 5 min o anel fecha
    // na Vila Sombria sob fumaça tóxica". A fumaça-teto sobe até smokeTopY (a
    // erupção de lava saiu — as lagoas de óleo em chamas seguem como cenário).
    // Fase 4b — o fecho do anel segue 'Vila Sombria' (README W3: "o anel
    // fecha na Vila Sombria sob fumaça tóxica"; portão F44 R1 pinado em
    // fidelity-audit-lib.mjs). O SETOR canônico é o Vilarejo dos Beduínos
    // (P1.4; sectorNames[1]) — o nome do fecho é a âncora do README, não
    // o rótulo do setor. Fase 12.3: centro do fecho escala com o mundo
    // (95,-95) → (212,-212), centro do distrito do Vilarejo ampliado.
    survival: Object.freeze({ type: 'TOXIC_SMOKE', intervalSeconds: 140, durationSeconds: 35, damagePerSecond: 9, smokeTopY: 180 }),
    ringFinal: Object.freeze({ x: 212, z: -212, name: 'Vila Sombria' }),
    groundTint: '#cdbb9d', // T71 — "areia de refinaria" (pinado em world-identity-t71.test.js; a areia pálida #E8D9A8 da P1.4 vive nas dunas/mesas, não no tint do chão)
    // P1.4: atmosfera clara de meio-dia; a fumaça tóxica laranja-escura vem
    // do hazard/refinaria, não de um filtro global de pôr do sol.
    fogColor: '#b6a17d',
    treeDensity: 0.8, // T71 — identidade da vegetação (CKESALTH)
    sky: { top: '#92b0ba', mid: '#d9cfb6', horizon: '#f0dfb6' },
    // Fase 4b (P1.4) — MEIO-DIA no deserto: sol ALTO (y 0.85), não o sol baixo
    // padrão (-.55,.18,-.82). O sol alto é a assinatura de luz de Ckesalth
    // ("sol alto e branco, calor tremeluzindo"); a cor branca vem do perfil
    // de luz em world3d.js (LIGHTING_PROFILES.Ckesalth).
    sunDir: { x: -0.2, y: 0.85, z: -0.35 },
  }),
  ARUKHEEA: Object.freeze({
    id: 'Arukheea',
    label: 'Arukheea — A Ilha dos Gritos Calados',
    shortLabel: 'ARUKHEEA / W4',
    mapLabel: 'Ilha dos Gritos Calados', // F42 — README: "Ilha dos Gritos Calados" (antes: typo 'Ilha GriCa')
    // Desembarque naval do Zu (zu_landing_v1, Lucas 2026-12-26): Arukheea
    // aposenta caminhões e ponte — frota de 10 lanchas × 10 Zheers
    // encalhando na praia em leque, rampa de proa baixando. Ckesalth
    // mantém o comboio intacto.
    zuIngress: Object.freeze({ protocol: 'ZU_VEHICLE_ENTRY_V1', eventProtocol: 'ZU_VEHICLE_ENTRY_V1', vehicle: 'landing-craft', mode: 'landing', durationMs: 3400 }),
    sectorNames: ['Bosque dos Perdidos', 'Prisão do Sol da Noite', 'Fábrica / Cemitério das Baleias', 'Marina Fantasma', 'Terminal ZEX'],
    // Fase 12.4 — Arukheea 5× em área (raio ×√5): spawn (-100,-60) →
    // (-224,-134), mesma fração do anel inicial (116,6 m de 170 → 260,8 m
    // de 380), padrão 12.1/12.2/12.3. O spawn 1× era aberto (Fase 5: fora
    // da torre do distrito 0); no 5× o cluster do distrito mantém offsets
    // e a vitrine segue no corredor spawn→centro (worldmarks3d deriva do
    // playerSpawn, sem coordenada absoluta).
    playerSpawn: { x: -224, z: -134 }, // Fase 5 (origem 1×: -100,-60) — o spawn antigo (-125,-80) caía DENTRO da pegada 10×10 da torre de concreto do distrito 0 (layout3d.js: torre 10×10×9 m em (-125,-77)): o jogador nascia embutido na caixa, no eixo do olhar inicial (yaw 0 → -Z) — a "parede preta de textura ruidosa" do ao vivo. O novo spawn é aberto (nenhuma estrutura h>6 a <10 m, verificado em 200 seeds no teste da Fase 5), segue dentro do anel inicial (116,6 m do centro < 170 m) e mantém a vitrine no corredor spawn→centro.
    ringDamageMultiplier: 2.25,
    krcMultiplier: 3.5,
    xpMultiplier: 3.0,
    // F42 — README W4 ("Tsunami"): "anel fecha na Prisão; quem não sobe no
    // helicóptero torna-se 'grito calado'". A anomalia KHAOS migrou para o
    // Pulso do CIGKV (Protocolo CIGKV).
    survival: Object.freeze({ type: 'TSUNAMI_WAVE', intervalSeconds: 180, durationSeconds: 40, damagePerSecond: 6, submergeBelowY: 90 }),
    // Fase 12.4: centro do fecho escala com o mundo (95,-95) → (212,-212),
    // centro do distrito da Prisão ampliado.
    ringFinal: Object.freeze({ x: 212, z: -212, name: 'Prisão do Sol da Noite' }),
    groundTint: '#e0d0a4', // praia de areia clara (Lucas 2026-12-24)
    // Lucas 2026-12-24 (veredito G100, supersede o porto cinza da Fase 5):
    // "estamos falando de uma praia ... quero céu azul ... areia clara".
    // Praia tropical de dia: céu azul, névoa marinha clara, sol alto; a
    // prisão/fábrica seguem sombrias como LUGARES, não como clima da ilha.
    fogColor: '#bcd9e8',
    treeDensity: 2.5, // T71 — identidade da vegetação (ARUKHEEA)
    sky: { top: '#2e6fb8', mid: '#6fb1dd', horizon: '#cfe8f2' },
    sunDir: { x: -0.35, y: 0.8, z: -0.45 }, // sol alto de praia
  }),
});

export function resolveScenario(value = 'CIGKV') {
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'barburhen' || normalized === 'w1' || normalized === 'w1/c1') return SCENARIOS.BARBURHEN;
  if (normalized === 'priadus' || normalized === 'w2' || normalized === 'w2/c2') return SCENARIOS.PRIADUS;
  if (normalized === 'ckesalth' || normalized === 'w3' || normalized === 'w3/c3') return SCENARIOS.CKESALTH;
  if (normalized === 'arukheea' || normalized === 'w4' || normalized === 'w4/c4') return SCENARIOS.ARUKHEEA;
  return SCENARIOS.CIGKV;
}

export function matchDurationSecondsFor(value = 'CIGKV') {
  return resolveScenario(value).matchDurationSeconds ?? 420; // W1–W4: ring de 7 min (Lucas 2026-12-26)
}

export function matchCapacityFor(value = 'CIGKV') {
  return resolveScenario(value).matchCapacity ?? 100;
}
