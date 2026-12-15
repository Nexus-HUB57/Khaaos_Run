// Khaaos Run — Fase 6 — TREM DO ZU POR MUNDO (identidade visual).
//
// FONTE ÚNICA da variação visual do Trem do Zu por mundo (P1 — Bíblia de
// Identidade, seção "O que muda no Trem do Zu neste mundo" de cada mundo, +
// Errata Visual p. 44: "estação quente e seca x estação fria e enevoada —
// usar isso como base da variação por mundo (Fase 6), não um único modelo
// de estação").
//
// O QUE ESTE MÓDULO É — e o que NÃO é:
//   • É APENAS apresentação (cores/materiais/luz/textos de identidade). Não
//     contém regra, tempo, fase ou pose: o protocolo continua 100% na SSOT
//     src/shared/zuTrain.js (zu_train_v1/zu_convoy_v1) e o modo de entrada
//     continua em scenarios.js/sim3d.js — os 5 mundos entram de trem/comboio
//     (zuIngress pino por test/zu-ingress-contract.test.js; o fallback
//     zu_portal_v1 foi REMOVIDO na limpeza pós-#473 — PR #524 — e nada aqui
//     o ressuscita).
//   • É PURO (sem three.js, sem DOM, sem rng): os mesmos hexes alimentam o
//     TrainRide (vagão), a ZuStation (estação de chegada) e o rádio de
//     embarque (main3d) — um mundo, uma identidade, em todo o transporte.
//   • NÃO cria gameplay, sistema novo, mesh nova ou draw call nova: o trem e
//     a estação trocam SÓ a cor/luz dos materiais que já existem.
//
// REGRAS DE DERIVAÇÃO (para não inventar paleta):
//   • `body`/`livery`/`stripe`/`windowGlow`/`seatPlayer`/`portal.accent` são
//     SEMPRE um dos 5 cores dominantes da P1 do mundo — nunca um hex inventado.
//   • O campo `portal` (accent/accentName/label) é nome da época em que o
//     ingresso podia ser pelo portal — hoje é o acento do holowall/estação,
//     consumido pelo rádio de embarque (main3d). Nome mantido para não tocar
//     main3d; os RÓTULOS não dizem mais "portal" (reteste ao vivo 15-12
//     mostrou "portal laranja-chama…" no rádio do comboio).
//   • `glass`/`glassEmissive`/`interiorLight`/`liveryEmissive` são DERIVADOS
//     (escurecido/clareado da cor P1 correspondente) e marcados como tal.
//   • `seatPlayer` segue a regra do CIGKV canônico: o lugar 0 usa a cor da
//     lituraria (`livery`) do mundo — no CIGKV é o âmbar 0xd99a2b pinado
//     pelos testes F68; nos outros mundos é a lituraria daquele mundo.
//   • CIGKV é o tema de referência BIT A BIT: cada valor dele é o valor exato
//     que trainRide3d.js/station3d.js usavam antes da Fase 6 (aço 0x8f97a3,
//     âmbar 0xd99a2b, stripe ácido 0xffd75e, luz de cabine 0xffd9a0, vidro
//     0x39606f). Qualquer teste que pinava a aparência única antiga continua
//     verde com o default (sem `worldId` → CIGKV).
//   • O que NÃO varia por mundo (cânone ZU, não identidade de mundo): o fecho
//     ciano 0x42d9de dos caixotes de armamentos e os pads ciano da doca de
//     resgate (sinal de resgate ZU), o farol do trem e o vidro da cabine como
//     função. O ciano holowall 0x00e5ff é primária SÓ do CIGKV (P1.1: "não
//     aparece como primária em nenhum outro mundo").
//   • Priadus: o `body` é o verde-pântano #1E3A24 da P1 CLAREADO para 0x2e4a33.
//     Motivo documentado (Fase 2): o verde quase-preto original deixava
//     Priadus ilegível (tela preta em 1ª pessoa no pouso); um trem quase-preto
//     repetiria o problema. A assinatura continua verde-pântano escuro — só
//     legível. Nenhum outro mundo precisou de clareamento.
//
// CUSTO: zero meshes novas, zero InstancedMesh novos, zero texturas novas —
// só uniformes de cor/luz diferentes. Orçamento de 147 draw calls do comboio
// e 12 da estação intactos (pinados em teste).
export const ZU_TRAIN_THEMES = Object.freeze({
  CIGKV: Object.freeze({
    worldId: 'CIGKV',
    trainName: 'Trem militar — ida ao treino',
    // P1.1 — dia claro travado pelo Lucas (errata, opção A): aço inox de trem
    // militar + âmbar (lugar do jogador) + stripe ácido; luz clara de dia.
    body: 0x8f97a3, bodyMetal: 0.82, bodyRough: 0.34,
    livery: 0xd99a2b, liveryEmissive: 0x5a3c08,
    stripe: 0xffd75e,
    seatPlayer: 0xd99a2b,
    interiorLight: 0xffd9a0, windowGlow: 0xffcf7a,
    glass: 0x39606f, glassEmissive: 0x1c3a46,
    station: 'Estação de treino',
    windowView: 'pátio de armamento visível pela janela',
    wear: 'aço limpo de treino, holowall de instrução no interior',
    portal: Object.freeze({ accent: 0x00e5ff, accentName: 'ciano holowall', label: 'ciano do holowall de instrução' }),
  }),
  BARBURHEN: Object.freeze({
    worldId: 'Barburhen',
    trainName: 'Vagão industrial',
    // P1.2 — cinza-verde de chuva #5C6B66 + ferrugem #8C4A26 + verde-ácido
    // #B8D94A (cor de perigo). Estação de chegada com trilhos paralelos e
    // torre de controle; ferrugem e musgo entrando pelas frestas.
    body: 0x5c6b66, bodyMetal: 0.6, bodyRough: 0.55,
    livery: 0x8c4a26, liveryEmissive: 0x3a1e0e, // derivado: ferrugem escurecida
    stripe: 0xb8d94a,
    seatPlayer: 0x8c4a26,
    interiorLight: 0xb8c4bd, windowGlow: 0xb8d94a, // derivado: cinza de chuva clareado
    glass: 0x46564e, glassEmissive: 0x243029, // derivado: cinza-verde escurecido
    station: 'Estação de chegada — trilhos paralelos e torre de controle',
    windowView: 'cidade tomada por vegetação; trilhos paralelos e torre de controle',
    wear: 'ferrugem e musgo entrando pelas frestas; chuva em metal',
    portal: Object.freeze({ accent: 0xb8d94a, accentName: 'verde-ácido', label: 'verde-ácido da estação em ruínas' }),
  }),
  PRIADUS: Object.freeze({
    worldId: 'Priadus',
    trainName: 'Vagão coberto de vegetação',
    // P1.3 — verde-pântano #1E3A24 (clareado p/ legibilidade, ver cabeçalho)
    // + mangue #4A3220 + violeta de esporo #7A4A8C (o acento que separa
    // Priadus de Barburhen, onde o acento é verde-ácido). Estação tomada por
    // vegetação; luz verde filtrada; névoa entrando na estação.
    body: 0x2e4a33, bodyMetal: 0.45, bodyRough: 0.7,
    livery: 0x4a3220, liveryEmissive: 0x1e1408, // derivado: mangue escurecido
    stripe: 0x7a4a8c,
    seatPlayer: 0x4a3220,
    interiorLight: 0x9dbb8a, windowGlow: 0x7ed957, // derivado: verde filtrado clareado
    glass: 0x2f4a38, glassEmissive: 0x1a2e22, // derivado: verde-pântano escurecido
    station: 'Estação tomada por vegetação',
    windowView: 'pântano e mangue; névoa entrando na estação',
    wear: 'vegetação e limo sobre a madeira; madeira rangendo',
    portal: Object.freeze({ accent: 0x7a4a8c, accentName: 'violeta de esporo', label: 'violeta de esporos do pântano' }),
  }),
  CKESALTH: Object.freeze({
    worldId: 'Ckesalth',
    trainName: 'Vagão enferrujado de deserto',
    // P1.4 — areia pálida #E8D9A8 + ferrugem de refinaria #9A4A1A +
    // laranja-chama #FF6A00 (luz primária). Estação de expedição no deserto;
    // luz branca de meio-dia; calor e poeira entrando no vagão.
    body: 0xe8d9a8, bodyMetal: 0.5, bodyRough: 0.6,
    livery: 0x9a4a1a, liveryEmissive: 0x3d1d08, // derivado: ferrugem escurecida
    stripe: 0xff6a00,
    seatPlayer: 0x9a4a1a,
    interiorLight: 0xfff2d8, windowGlow: 0xffd9a0, // derivado: branco de meio-dia
    glass: 0x6b5a3a, glassEmissive: 0x3a2f1c, // derivado: areia escurecida
    station: 'Estação de expedição no deserto',
    windowView: 'dunas e refinaria ao longe',
    wear: 'poeira e calor; metal quente ao sol de meio-dia',
    portal: Object.freeze({ accent: 0xff6a00, accentName: 'laranja-chama', label: 'laranja-chama da expedição' }),
  }),
  ARUKHEEA: Object.freeze({
    worldId: 'Arukheea',
    trainName: 'Vagão pirata',
    // P1.5 — azul-marinho #0E2A3A + palha queimada #8A6A3A + vermelho de óleo
    // em chamas #C22E12. Estação portuária; luz fria de fim de tarde; mar,
    // prisão e fábrica pela janela. (Errata p. 38: o clima é o porto cinza
    // encoberto, não a costa clara — o azul-marinho é o mar/ céu desse porto.)
    body: 0x0e2a3a, bodyMetal: 0.55, bodyRough: 0.55,
    livery: 0x8a6a3a, liveryEmissive: 0x382a14, // derivado: palha escurecida
    stripe: 0xc22e12,
    seatPlayer: 0x8a6a3a,
    interiorLight: 0xd8e2e8, windowGlow: 0xffcf7a, // derivado: frio de fim de tarde
    glass: 0x1e3a4a, glassEmissive: 0x0f1e28, // derivado: azul-marinho escurecido
    station: 'Estação portuária',
    windowView: 'mar, prisão e fábrica',
    wear: 'ferrugem salgada e fuligem; faíscas de cerca em curto-circuito na chegada',
    portal: Object.freeze({ accent: 0xc22e12, accentName: 'vermelho de óleo', label: 'vermelho de óleo do porto' }),
  }),
});

export const ZU_TRAIN_THEME_IDS = Object.freeze(Object.keys(ZU_TRAIN_THEMES));

// Normaliza como resolveScenario (scenarios.js): id, 'w1'..'w4', 'w1/c1'..,
// caixa alta/baixa, objeto cenário com .id. Desconhecido/nulo → CIGKV (o
// trem canônico de referência — nunca quebra a construção do trem).
export function resolveTrainTheme(value = 'CIGKV') {
  const raw = typeof value === 'object' && value !== null ? value.id : value;
  const normalized = String(raw ?? '').trim().toLowerCase();
  if (normalized === 'barburhen' || normalized === 'w1' || normalized === 'w1/c1') return ZU_TRAIN_THEMES.BARBURHEN;
  if (normalized === 'priadus' || normalized === 'w2' || normalized === 'w2/c2') return ZU_TRAIN_THEMES.PRIADUS;
  if (normalized === 'ckesalth' || normalized === 'w3' || normalized === 'w3/c3') return ZU_TRAIN_THEMES.CKESALTH;
  if (normalized === 'arukheea' || normalized === 'w4' || normalized === 'w4/c4') return ZU_TRAIN_THEMES.ARUKHEEA;
  return ZU_TRAIN_THEMES.CIGKV;
}

// Hex do tema como string '#rrggbb' (rádio/HUD/eventos — sem three.js).
export function themeHex(hex) {
  return `#${(Number(hex) >>> 0).toString(16).padStart(6, '0')}`;
}
