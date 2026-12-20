// Khaaos Run — Fase 9a — O ZU POR DENTRO: bancos corridos militares,
// revestimento do interior e EVENTO ALEATÓRIO por ring.
//
// FONTE ÚNICA (pura — sem three.js, sem DOM, sem Math.random) de tudo que a
// Fase 9a define sobre o INTERIOR do trem do Zu. A apresentação
// (trainRide3d.js) CONSUME estes valores; a autoridade (sim3d.js) sorteia o
// evento e aplica o dano; nenhuma regra vive na apresentação.
//
// O QUE ESTE MÓDULO É — e o que NÃO é:
//   • É o interior: BANCOS CORRIDOS de transporte militar (2 por vagão, 5
//     lugares cada — 100 lugares do protocolo 10×10), revestimento
//     (painéis rebitados, piso antiderrapante, bagageiro, barra de apoio,
//     luz de emergência) e o EVENTO do ring. Não contém fase, pose ou tempo
//     do protocolo — isso continua 100% na SSOT src/shared/zuTrain.js.
//   • NÃO duplica a Fase 6 (#454, zuTrainTheme.js): o tema EXTERIOR do trem
//     por mundo vive lá. Este módulo recebe um tema no MESMO formato
//     ({body, livery, stripe, seatPlayer, interiorLight, windowGlow, wear,
//     windowView, trainName}) e deriva SÓ o interior dele. Sem tema (main
//     sem #454), o default é o CIGKV canônico bit a bit — os mesmos valores
//     que trainRide3d.js usava antes da Fase 9a e a mesma linha CIGKV da
//     #454 (mesma fonte P1), então a convergência pós-#454 é só passar o
//     tema no construtor (main3d — 1 linha, ver comentário lá).
//   • NÃO cria gameplay novo fora do evento: o evento é um incidente
//     SOBREVIVÍVEL do trem — nunca mata sozinho (dano total ≤ 10 VL de 100),
//     nunca trava portas, salto, desembarque ou combate.
//
// Diagnóstico que motivou a fase (evidência em Docs/Fase9a_Zu_Interior.md):
//   • Os 10 lugares do vagão da câmera eram POLTRONAS ferroviárias
//     (pedestal + coxim + encosto inclinado + apoio de cabeça + braços —
//     trainRide3d.js F68) e só existiam no vagão 0: os outros 9 vagões eram
//     cascas vazias — 90 dos 100 operativos do protocolo não tinham assento.
//   • O interior era artificial: piso/teto/paredes em caixas lisas DARK
//     uniformes, 2 PointLights quentes idênticas, zero revestimento, zero
//     desgaste e zero identidade de mundo por dentro (a identidade da P1
//     parava na porta — errata p. 44: tinta descascada, bancos quebrados,
//     desgaste; é o que o revestimento desta fase traz).
import { ZU_TRAIN, wagonOfIndex, wagonSeatOfIndex } from './zuTrain.js';
import { SeededRng } from './rng.js';
import { CAMERA_WAGON_SEATS } from './zuRideFx.js';

export const ZU_INTERIOR = Object.freeze({
  BENCHES_PER_WAGON: 2,    // um banco corrido por lateral do vagão
  SEATS_PER_BENCH: 5,      // 5 lugares por banco — 10 por vagão (protocolo)
  BENCH_LEN_M: 10.6,       // cobre os 5 lugares da fileira (x −7,5..3,1 local)
  BENCH_DEPTH_M: 0.78,     // mesma profundidade do assento antigo (anatomia intacta)
  BENCH_TOP_M: 0.30,       // topo do banco sobre o piso (assento militar baixo)
  BENCH_BACK_H_M: 0.55,    // encosto reto de chapa (sem inclinação de poltrona)
  BENCH_LEGS_PER_BENCH: 3, // pés de aço (sem pedestal central de poltrona)
  TOTAL_SEATS: ZU_TRAIN.WAGONS * ZU_TRAIN.WAGON_CAPACITY, // 100 lugares
  EVENT_WARN_LEAD_MS: 1200, // aviso (alarme + luz) 1,2 s ANTES do disparo
  EVENT_MAX_DAMAGE_VL: 10,  // teto de dano do evento (de 100 VL de partida)
});

// ---------- bancos: lugares ----------

// Âncora LOCAL (no frame do vagão) do lugar `seat` (0..9): a MESMA grade de
// 10 lugares da SSOT zuRideFx (CAMERA_WAGON_SEATS) — 5 na fileira −Z
// (face +1, para a porta) + 5 no lado da porta (face −1), frente a frente.
// Reaproveitar a grade preserva a anatomia sentada (seatAnatomyPose) e o POV
// interior (interiorEyeLocal) bit a bit: só o MÓVEL muda (banco corrido no
// lugar da poltrona), nunca a posição de quem senta.
export function benchAnchorOf(seat) {
  const s = Math.max(0, Math.min(ZU_TRAIN.WAGON_CAPACITY - 1, Math.floor(Number(seat) || 0)));
  const a = CAMERA_WAGON_SEATS[s];
  return { sx: a.sx, sz: a.sz, face: a.face };
}

// Lugares OCUPADOS do comboio para `operativeCount` operativos (índice 0 =
// jogador, resto = bots na ordem de spawn — MESMA alocação wagonOfIndex /
// wagonSeatOfIndex da SSOT do protocolo). Acima de 100, o protocolo cicla —
// aqui o teto é 100 (não há 101º lugar no trem). Retorna [{index, wagon,
// seat, sx, sz, face}] ordenado por índice.
export function occupiedBenchSeats(operativeCount = 0) {
  const n = Math.max(0, Math.min(ZU_INTERIOR.TOTAL_SEATS, Math.floor(Number(operativeCount) || 0)));
  const out = [];
  for (let i = 0; i < n; i++) {
    const wagon = wagonOfIndex(i);
    const seat = wagonSeatOfIndex(i);
    const a = benchAnchorOf(seat);
    out.push({ index: i, wagon, seat, sx: a.sx, sz: a.sz, face: a.face });
  }
  return out;
}

// ---------- revestimento: derivação do tema ----------

// Escurece/clareia um hex por fator (canal a canal, com clamp) — puro.
export function shade(hex, f) {
  const h = Number(hex) >>> 0;
  const k = Number(f);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return ((c((h >> 16) & 0xff) << 16) | (c((h >> 8) & 0xff) << 8) | c(h & 0xff)) >>> 0;
}

// Defaults CIGKV — valores EXATOS pré-Fase 9a de trainRide3d.js (aço inox
// 0x8f97a3, âmbar 0xd99a2b, stripe ácido 0xffd75e, luz de cabine 0xffd9a0) e a
// mesma linha CIGKV da #454 (fonte P1 comum). Qualquer teste que pinava a
// aparência única antiga continua verde com o default (sem `theme` → CIGKV).
export const ZU_INTERIOR_DEFAULT_THEME = Object.freeze({
  worldId: 'CIGKV',
  trainName: 'Trem militar — ida ao treino',
  body: 0x8f97a3,
  livery: 0xd99a2b,
  stripe: 0xffd75e,
  seatPlayer: 0xd99a2b,
  interiorLight: 0xffd9a0,
  windowGlow: 0xffcf7a,
  wear: 'aço limpo de treino, holowall de instrução no interior',
  windowView: 'pátio de armamento visível pela janela',
});

// Revestimento do interior a partir de um tema no formato da #454
// (zuTrainTheme.js) ou null → default CIGKV. Só o interior é derivado aqui:
// painel (carcaça escurecida — tinta descascada da errata p. 44), banco de
// aço militar FIXO (o banco é equipamento ZU, não identidade de mundo),
// acento = lituraria do mundo, marcador do lugar do jogador = seatPlayer,
// luz = interiorLight do mundo. Nenhum hex inventado: tudo vem do tema P1
// ou do default canônico.
export function zuInteriorDressing(theme = null) {
  const t = (theme && typeof theme === 'object') ? theme : {};
  const pick = (key, fallback) => (Number.isFinite(t[key]) ? (t[key] >>> 0) : fallback);
  const d = ZU_INTERIOR_DEFAULT_THEME;
  const body = pick('body', d.body);
  return Object.freeze({
    worldId: typeof t.worldId === 'string' && t.worldId ? t.worldId : d.worldId,
    trainName: typeof t.trainName === 'string' && t.trainName ? t.trainName : d.trainName,
    wear: typeof t.wear === 'string' && t.wear ? t.wear : d.wear,
    windowView: typeof t.windowView === 'string' && t.windowView ? t.windowView : d.windowView,
    panel: shade(body, 0.42),       // lambril rebitado (carcaça escurecida)
    panelDark: shade(body, 0.30),   // faixas do piso / nervuras do teto
    benchMetal: 0x4a4f57,           // aço militar do banco corrido (fixo ZU)
    benchSlat: shade(body, 0.55),   // ripas do banco (leve identidade do mundo)
    accent: pick('livery', d.livery),
    stripe: pick('stripe', d.stripe),
    playerMarker: pick('seatPlayer', d.seatPlayer),
    light: pick('interiorLight', d.interiorLight),
    windowGlow: pick('windowGlow', d.windowGlow),
  });
}

// ---------- evento aleatório do Zu por ring ----------

// REGRA DE DESIGN DO LUCAS: cada ring tem um Zu ALEATÓRIO — acidente,
// incêndio, bomba, gás, etc. O sorteio é determinístico por (seed da
// partida, índice do ring): cliente e autoridade chegam ao MESMO evento
// sem trocar mensagem. Um evento por ring, sempre um dos 4 — nunca
// "nenhum". Cada evento tem counterplay próprio (Lucas, 2026-12-20):
// acidente → APERTAR CINTO na janela de aviso; gás → MÁSCARA DE GÁS
// (aviso ou durante); incêndio/bomba → SALTAR. Proteção certa zera o
// dano do evento; errada não muda nada.
//
// SOBREVIVÊNCIA (contrato duro, pinado em teste):
//   • dano TOTAL ≤ 10 VL (de 100 de partida) — o evento NUNCA mata sozinho;
//   • só atinge quem está A BORDO no instante do disparo (quem saltou antes
//     escapa — o salto é o counterplay do evento);
//   • o incêndio é DoT (2 VL/s × 5 s) e PARA quando o operativo sai do trem;
//   • portas, salto, desembarque, escudo de pouso e desbloqueio de combate
//     NÃO mudam — o jogador joga normalmente depois do evento.
//   • o dano é AMBIENTAL (kind 'zu-event', sem autor): fura blindagem como
//     fumaça/ácido e nunca entra no feed como "RING" nem como abate.
export const ZU_RING_EVENTS = Object.freeze({
  acidente: Object.freeze({
    kind: 'acidente',
    label: 'ACIDENTE NO ZU',
    warnText: 'Solavanco forte à frente — segure-se no banco.',
    text: 'Colisão no comboio — vagão sacudido, faíscas no teto. Dano leve a bordo.',
    damageVL: 5, dotDps: 0, dotS: 0, visualS: 4,
    light: 0xffb020, shake: 0.6,
    sound: Object.freeze(['metalCrash', 'alarm']),
    smoke: true, fire: false, counterplay: 'belt',
  }),
  incendio: Object.freeze({
    kind: 'incendio',
    label: 'INCÊNDIO A BORDO',
    warnText: 'Cheiro de fumaça no vagão — incêndio a bordo.',
    text: 'Incêndio a bordo — fumaça e fogo no vagão traseiro. Dano leve por exposição; salte pela porta para escapar.',
    damageVL: 0, dotDps: 2, dotS: 5, visualS: 6,
    light: 0xff3d00, shake: 0.35,
    sound: Object.freeze(['alarm', 'smoke']),
    smoke: true, fire: true, counterplay: 'jump',
  }),
  bomba: Object.freeze({
    kind: 'bomba',
    label: 'EXPLOSÃO CONTIDA',
    warnText: 'Dispositivo a bordo — explosão contida em instantes.',
    text: 'Explosão contida no comboio — clarão e tremor forte. Dano leve a bordo.',
    damageVL: 8, dotDps: 0, dotS: 0, visualS: 5,
    light: 0xff6a00, shake: 1.0,
    sound: Object.freeze(['explosion', 'alarm', 'tinnitus']),
    smoke: true, fire: true, counterplay: 'jump',
  }),
  gas: Object.freeze({
    kind: 'gas',
    label: 'VAZAMENTO DE GÁS',
    warnText: 'Vazamento de gás a bordo — pegue a máscara de gás.',
    text: 'Gás vazando no vagão — dano leve por exposição; máscara de gás zera, salte pela porta para escapar.',
    damageVL: 0, dotDps: 2, dotS: 4, visualS: 6,
    light: 0x39ff6a, shake: 0.15,
    sound: Object.freeze(['alarm', 'smoke']),
    smoke: true, fire: false, counterplay: 'mask',
  }),
});

export const ZU_RING_EVENT_KINDS = Object.freeze(['acidente', 'incendio', 'bomba', 'gas']);

// Dano total do evento (instantâneo + DoT) — sempre ≤ EVENT_MAX_DAMAGE_VL.
export function zuEventTotalDamage(event) {
  if (!event) return 0;
  const def = ZU_RING_EVENTS[event.kind];
  if (!def) return 0;
  return (Number(def.damageVL) || 0) + (Number(def.dotDps) || 0) * (Number(def.dotS) || 0);
}

// Sorteio do evento do ring `ringIndex` (0 = o ring da partida atual) para a
// seed `seed`. Stream próprio `<seed>:zu-event:ring-<n>` (SeededRng — o
// stream :sim permanece bit a bit). O instante cai em [9500, 13500] ms —
// fase 'portas' do protocolo (portas abertas, antes da chegada aos 16000):
// o jogador está a bordo, vê o evento e ainda pode saltar.
export function drawZuEvent(seed, ringIndex = 0) {
  const ring = Math.max(0, Math.floor(Number(ringIndex) || 0));
  const rng = new SeededRng(`${String(seed ?? 'CIGKV-DEFAULT')}:zu-event:ring-${ring}`);
  const kind = ZU_RING_EVENT_KINDS[Math.floor(rng.next() * ZU_RING_EVENT_KINDS.length)];
  const atMs = 9500 + Math.floor(rng.next() * 4000);
  const def = ZU_RING_EVENTS[kind];
  return Object.freeze({
    ...def,
    kind,
    atMs,
    warnAtMs: atMs - ZU_INTERIOR.EVENT_WARN_LEAD_MS,
    visualMs: def.visualS * 1000,
    totalDamageVL: zuEventTotalDamage(def),
    ringIndex: ring,
    seed: String(seed ?? ''),
  });
}

// Estado do evento no instante elapsedMs (ms desde o matchStart):
// 'idle' → 'warn' (1,2 s de aviso: alarme + luz piscando) → 'active'
// (disparo: luz do evento + fumaça/fogo + tremor + som + dano) → 'done'.
// Função pura — apresentação e autoridade leem o MESMO estado.
export function zuEventStateAt(event, elapsedMs) {
  if (!event || !ZU_RING_EVENTS[event.kind]) return 'idle';
  const t = Number(elapsedMs);
  if (!Number.isFinite(t)) return 'idle';
  if (t < event.warnAtMs) return 'idle';
  if (t < event.atMs) return 'warn';
  if (t < event.atMs + (Number(event.visualMs) || 0)) return 'active';
  return 'done';
}

// Counterplay legível por evento (prompt de toque acima de qualquer
// cena): ação + rótulo do botão grande. Salto é o counterplay de
// incêndio/bomba; cinto e máscara são ações próprias do Zu.
export const ZU_COUNTERPLAY = Object.freeze({
  belt: Object.freeze({ action: 'belt', label: 'APERTAR CINTO', hint: 'Acidente à frente — cinto travado zera o impacto.' }),
  mask: Object.freeze({ action: 'mask', label: 'PEGAR MÁSCARA DE GÁS', hint: 'Gás a bordo — máscara vestida zera a exposição.' }),
  jump: Object.freeze({ action: 'jump', label: 'SALTAR', hint: 'Salte pela porta/lateral para escapar do evento.' }),
});
export function zuCounterplayFor(event) {
  const action = ZU_RING_EVENTS[event?.kind]?.counterplay ?? 'jump';
  return ZU_COUNTERPLAY[action];
}
// Dano do evento após a proteção do operativo: cinto zera o acidente,
// máscara zera o gás; qualquer outra combinação cobra o dano cheio.
export function zuEventDamageFor(event, actor, baseDamage) {
  const dmg = Number(baseDamage) || 0;
  if (event?.kind === 'acidente' && actor?.zuBelt) return 0;
  if (event?.kind === 'gas' && actor?.zuGasMask) return 0;
  return dmg;
}
// Janela em que a ação de counterplay vale: cinto só ANTES do impacto
// (aviso); máscara no aviso ou durante o gás (pegar e vestir para o
// restante). Salto segue a janela das portas do protocolo.
export function zuCounterplayWindowOpen(event, action, elapsedMs) {
  if (!event || zuCounterplayFor(event).action !== action) return false;
  const t = Number(elapsedMs);
  if (!Number.isFinite(t)) return false;
  if (action === 'belt') return t >= event.warnAtMs && t < event.atMs;
  if (action === 'mask') return t >= event.warnAtMs && t < event.atMs + (Number(event.dotS) || 0) * 1000;
  return false;
}
