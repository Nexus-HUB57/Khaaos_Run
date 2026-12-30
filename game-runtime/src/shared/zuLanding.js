// Khaaos Run — DESEMBARQUE NAVAL DO ZU (Arukheea, Lucas 2026-12-26).
//
// FONTE ÚNICA DE VERDADE da chegada de Arukheea: frota de 10 lanchas de
// desembarque blindadas × 10 Zheers (10×10 = 100), duas ondas de 5,
// encalhe em leque na praia, rampa de proa articulada que baixa no
// encalhe e desembarque correndo pela rampa. Aposenta caminhões e ponte
// SÓ em Arukheea — Ckesalth mantém o comboio (zuConvoy.js) intacto.
//
// O QUE É REUSO (literal, sem copiar): o relógio do protocolo (embarque
// 3400 / borda livre 8000 / primeira chegada 16000 / desbloqueio 31000 /
// grace 15 s), a rota P0→P1 (trainRoute), o sorteio do evento por ring
// (drawZuEvent — MESMO stream, mesmos números, dano ≤10 VL, counterplay
// cinto/máscara/salto) e os temas por mundo (zuTrainTheme).
//
// O QUE É NOVO (só isto): alocação 10×10, ondas/enclahes em arco,
// pose pura da frota, ângulo da rampa por elapsed, grade de desembarque
// na areia em frente a cada lancha, salto pra água rasa com vadeio
// (nunca preso, nunca dano), textos do evento reencenados no mar,
// elenco 9+10 da cena live action aprovada e o rasante do Apache
// como beat cinematográfico determinístico e não interativo.
//
// Tudo aqui é FUNÇÃO PURA de (elapsedMs, rota) — determinístico entre
// pares, como trem/comboio: sim offline, autoridade online e cliente
// chegam à MESMA pose da frota no MESMO elapsed. Nenhuma regra vive na
// apresentação (landingRide3d.js).
import {
  ZU_TRAIN, COMBAT_UNLOCK_MS,
  zuTrainPhase, canAttackAt, combatUnlockEpoch, canAttackEpoch,
  trainRoute, seedHashOf, faceCenterYaw,
} from './zuTrain.js';
import { drawZuEvent, zuInteriorDressing, shade } from './zuInterior.js';

export const ZU_LANDING = Object.freeze({
  CRAFT: 10,                    // frota de 10 lanchas de desembarque
  CRAFT_CAPACITY: 10,           // 10 Zheers por lancha (2 fileiras de 5 em pé)
  WAVES: 2,                     // duas ondas de 5
  CRAFT_PER_WAVE: 5,
  WAVE_GAP_MS: 11000,           // 2ª onda encalha 11 s depois da 1ª
  CRAFT_GAP_MS: 2200,           // escalonamento dentro da onda
  CRAFT_LEN_M: 11,              // casco (popa → rampa de proa)
  CRAFT_WIDTH_M: 3.4,           // boca da lancha
  DECK_Y: 0.55,                 // convés acima da linha d'água (mar y=0,30)
  GUNWALE_H_M: 1.05,            // borda blindada acima do convés
  RAMP_LEN_M: 2.6,              // rampa de proa articulada (pivô na base)
  RAMP_LOWER_MS: 1200,          // tempo de baixa da rampa no encalhe
  RAMP_DOWN_RAD: 1.92,          // ângulo final (fechada=0 vertical; baixa≈110°)
  BEACH_ARC_SPACING_M: 14,      // passo lateral dos encalhes em leque
  JUMP_HEIGHT: 0.9,             // salto da borda pra água rasa (pouso amortecido)
  WADE_DEPTH_M: 0.45,           // água rasa do salto — vadeio curto, sem prender
  // Relógio — REUSO literal do trem/comboio:
  EMBARQUE_MS: ZU_TRAIN.EMBARQUE_MS,     // 3400
  DOOR_OPEN_MS: ZU_TRAIN.DOOR_OPEN_MS,   // 8000 — aqui: BORDA LIVRE
  ARRIVAL_MS: ZU_TRAIN.ARRIVAL_MS,       // 16000 — encalhe da LANCHA 0
  GRACE_S: ZU_TRAIN.GRACE_S,             // 15 — escudo de pouso
  COMBAT_UNLOCK_MS,                      // 31000
  // Lucas 2026-12-26: a frente do barco abre e inicia a contagem de
  // 15 s para o início do Ring (encalhe/rampa 16 s → Ring 31 s).
  RING_COUNTDOWN_S: 15,
});

// Contagem do Ring a partir da abertura da proa da lancha do jogador:
// 15 s no encalhe, 0 no início do Ring/combate. null antes da proa abrir.
export function ringCountdownSAt(elapsedMs) {
  const t = Number(elapsedMs);
  if (!Number.isFinite(t) || t < ZU_LANDING.ARRIVAL_MS) return null;
  return Math.max(0, ZU_LANDING.RING_COUNTDOWN_S - (t - ZU_LANDING.ARRIVAL_MS) / 1000);
}

// Encalhe da ÚLTIMA lancha: 16000 + 11000 + 4×2200 = 35800 (o último
// caminhão parava aos 36000 — mesmo relógio de chegada, combate intacto).
export const LAST_CRAFT_STOP_MS = ZU_LANDING.ARRIVAL_MS
  + (ZU_LANDING.WAVES - 1) * ZU_LANDING.WAVE_GAP_MS
  + (ZU_LANDING.CRAFT_PER_WAVE - 1) * ZU_LANDING.CRAFT_GAP_MS; // 35800

// Recibo canônico de PREVENÇÃO DE ACIDENTES do salto pra água rasa:
//   • afogamento  — água rasa (0,45 m) e vadeio garantido até a areia
//   • colisao     — pose fora do casco e jamais à frente da proa
//   • atropelamento — fluxos das lanchas distintos nunca colidem
//   • queda       — dropPhase 'door' (queda curta de rampa, sem paraquedas, sem dano)
export const ZU_LANDING_ACCIDENTS = Object.freeze(['afogamento', 'colisao', 'atropelamento', 'queda']);

export const ZU_LANDING_PHASES = Object.freeze(['embarque', 'em_rota', 'portas', 'grace', 'combate']);
export const zuLandingPhase = zuTrainPhase;
export { canAttackAt, combatUnlockEpoch, canAttackEpoch, seedHashOf };

// Janela GERAL da borda livre: [DOOR_OPEN_MS, LAST_CRAFT_STOP_MS).
export function landingDoorWindowOpen(elapsedMs) {
  const t = Number(elapsedMs);
  return Number.isFinite(t) && t >= ZU_LANDING.DOOR_OPEN_MS && t < LAST_CRAFT_STOP_MS;
}

// ---------- alocação 10×10 ----------

export function craftOfIndex(actorIndex) {
  const i = Math.max(0, Math.floor(Number(actorIndex) || 0));
  return Math.floor(i / ZU_LANDING.CRAFT_CAPACITY) % ZU_LANDING.CRAFT;
}

export function craftSeatOfIndex(actorIndex) {
  const i = Math.max(0, Math.floor(Number(actorIndex) || 0));
  return i % ZU_LANDING.CRAFT_CAPACITY;
}

const clampCraft = (craft) => Math.max(0, Math.min(ZU_LANDING.CRAFT - 1, Math.floor(Number(craft) || 0)));

// Momento (ms) em que a lancha c ENCALHA (duas ondas de 5).
export function craftStopMs(craft) {
  const c = clampCraft(craft);
  const wave = Math.floor(c / ZU_LANDING.CRAFT_PER_WAVE);
  const slot = c % ZU_LANDING.CRAFT_PER_WAVE;
  return ZU_LANDING.ARRIVAL_MS + wave * ZU_LANDING.WAVE_GAP_MS + slot * ZU_LANDING.CRAFT_GAP_MS;
}

export function craftStopped(elapsedMs, craft) {
  const t = Number(elapsedMs);
  return Number.isFinite(t) && t >= craftStopMs(craft);
}

// Janela de salto DA LANCHA c: borda livre E a própria lancha ainda em
// rota. Depois do encalhe o desembarque é OBRIGATÓRIO pela rampa.
export function craftJumpWindowOpen(elapsedMs, craft) {
  return landingDoorWindowOpen(elapsedMs) && !craftStopped(elapsedMs, craft);
}

// ---------- rota, leque de encalhe e pose pura ----------

export function landingRoute(spawn) {
  const x = Number(spawn?.x) || 0, z = Number(spawn?.z) || 0;
  const len = Math.hypot(x, z) || 1;
  // Frota nasce no mar (para fora do centro) e encalha na praia do spawn;
  // rota por ângulo de seed podia vir de dentro da ilha e esconder os barcos.
  return { x0: x + (x / len) * 150, z0: z + (z / len) * 150, x1: x, z1: z };
}

// Desvio lateral do encalhe da lancha c em relação ao spawn (P1): leque
// em arco, lancha do jogador (0) no setor de spawn, vizinhas alternando
// lados — cada esquadrão despeja num setor de praia, sem coluna única.
export const CRAFT_BEACH_LATERAL_M = Object.freeze(
  [0, 14, -14, 28, -28, 42, -42, 56, -56, 70].map((v) => v),
);

function routeFrame(route) {
  const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len;
  return { ux, uz, rx: -uz, rz: ux, len };
}

// Ponto de encalhe (centro do casco parado) da lancha c: P1 deslocado
// lateralmente pelo leque e recuado pelo arco (as pontas do leque
// encalham um pouco mais longe da praia — arco, não linha reta).
export function craftBeachPoint(route, craft) {
  const c = clampCraft(craft);
  const { ux, uz, rx, rz } = routeFrame(route);
  const lat = CRAFT_BEACH_LATERAL_M[c];
  const arcBack = 6 + Math.abs(lat) * 0.18; // encalhe 6 m antes do spawn: slot da rampa cai no setor de spawn
  return {
    x: route.x1 + rx * lat - ux * arcBack,
    z: route.z1 + rz * lat - uz * arcBack,
    lateralM: lat,
    craft: c,
  };
}

// Pose pura da lancha c no instante elapsedMs: parte de P0 deslocado
// pelo mesmo leque (formação em alto mar), aproxima com ease-in-out até
// o encalhe no seu stopMs e fica encalhada. `progress` 0→1 da própria
// lancha; `speedNorm` p/ esteira/spray da apresentação.
export function craftPoseAt(elapsedMs, route, craft) {
  const c = clampCraft(craft);
  const { ux, uz, rx, rz } = routeFrame(route);
  const lat = CRAFT_BEACH_LATERAL_M[c];
  const beach = craftBeachPoint(route, c);
  const startX = route.x0 + rx * lat, startZ = route.z0 + rz * lat;
  const stop = craftStopMs(c);
  const t = Math.min(Math.max(Number(elapsedMs) || 0, 0), stop);
  const raw = stop > 0 ? t / stop : 1;
  const k = raw < 0.5 ? 2 * raw * raw : 1 - (-2 * raw + 2) ** 2 / 2;
  // Derivada do ease (norm): pico no meio da aproximação, zero no encalhe.
  const speedNorm = raw >= 1 ? 0 : Math.min(1, (raw < 0.5 ? 4 * raw : 4 * (1 - raw)));
  return {
    x: startX + (beach.x - startX) * k,
    z: startZ + (beach.z - startZ) * k,
    progress: k,
    speedNorm,
    beached: (Number(elapsedMs) || 0) >= stop,
    craft: c,
    headingX: ux, headingZ: uz,
  };
}

// Ângulo da rampa de proa (rad; 0 = fechada vertical): só baixa DEPOIS
// do encalhe, em RAMP_LOWER_MS, com ease-out (bate na areia molhada).
export function rampAngleAt(elapsedMs, craft) {
  const t = Number(elapsedMs);
  if (!Number.isFinite(t)) return 0;
  const since = t - craftStopMs(craft);
  if (since <= 0) return 0;
  const k = Math.min(1, since / ZU_LANDING.RAMP_LOWER_MS);
  const eased = 1 - (1 - k) ** 3;
  return eased * ZU_LANDING.RAMP_DOWN_RAD;
}

export function rampDown(elapsedMs, craft) {
  return rampAngleAt(elapsedMs, craft) >= ZU_LANDING.RAMP_DOWN_RAD * 0.98;
}

// ---------- salto pra água rasa ----------

// Pose de SALTO da borda da lancha c: lateral livre, água rasa,
// pouso amortecido e vadeio curto até a areia (wadeTarget). Clamp de
// zona segura igual ao do trem/comboio: avança ao longo da rota até
// dentro do anel, nunca para trás, nunca preso no mar.
export function safeLandingJumpPose(elapsedMs, route, craft, safeRadius = ZU_TRAIN.JUMP_SAFE_RADIUS_M) {
  const c = clampCraft(craft);
  const pose = craftPoseAt(elapsedMs, route, c);
  const { ux, uz, rx, rz } = routeFrame(route);
  const lateral = ZU_LANDING.CRAFT_WIDTH_M / 2 + 1.6 + c * 0.45;
  const beach = craftBeachPoint(route, c);
  const jump = {
    x: pose.x + rx * lateral,
    z: pose.z + rz * lateral,
    y: ZU_LANDING.JUMP_HEIGHT,
    yaw: faceCenterYaw(pose.x + rx * lateral, pose.z + rz * lateral),
    craft: c,
    wagon: c,
    early: true,
    shallowWater: true,
    wadeDepthM: ZU_LANDING.WADE_DEPTH_M,
    wadeTarget: { x: beach.x + ux * (ZU_LANDING.CRAFT_LEN_M / 2 + 3), z: beach.z + uz * (ZU_LANDING.CRAFT_LEN_M / 2 + 3) },
    prevented: ZU_LANDING_ACCIDENTS,
  };
  const safeR = safeRadius;
  if (Math.hypot(jump.x, jump.z) <= safeR) return jump;
  // Avança ao longo da rota mantendo o offset lateral (mesmo clamp do trem).
  const s0 = (pose.x - route.x0) * ux + (pose.z - route.z0) * uz;
  const sStar = Math.min(routeFrame(route).len,
    Math.max(s0, -((route.x0 + rx * (CRAFT_BEACH_LATERAL_M[c] + lateral)) * ux
      + (route.z0 + rz * (CRAFT_BEACH_LATERAL_M[c] + lateral)) * uz)));
  const ax = route.x0 + ux * sStar + rx * (CRAFT_BEACH_LATERAL_M[c] + lateral);
  const az = route.z0 + uz * sStar + rz * (CRAFT_BEACH_LATERAL_M[c] + lateral);
  if (Math.hypot(ax, az) <= safeR) {
    return { ...jump, x: ax, z: az, yaw: faceCenterYaw(ax, az) };
  }
  const fx = beach.x + rx * lateral, fz = beach.z + rz * lateral;
  if (Math.hypot(fx, fz) <= safeR) return { ...jump, x: fx, z: fz, yaw: faceCenterYaw(fx, fz) };
  const k = (safeR - 1e-6) / (Math.hypot(fx, fz) || 1);
  return { ...jump, x: fx * k, z: fz * k, yaw: faceCenterYaw(fx * k, fz * k) };
}

// ---------- desembarque obrigatório pela rampa (grade na areia) ----------

// Pose de DESEMBARQUE do lugar `seat` da lancha c: grade 2×5 na areia em
// frente à rampa baixada, sem sobreposição entre os 100 (leque de 14 m
// separa as lanchas; grade de 3,6×7,2 m por lancha). `alongOffsetM`
// desloca ao longo da rota (bots: +35 m de folga, como trem/comboio).
export function landingSlotPose(route, craft, seat, alongOffsetM = 0) {
  const c = clampCraft(craft);
  const s = Math.max(0, Math.min(ZU_LANDING.CRAFT_CAPACITY - 1, Math.floor(Number(seat) || 0)));
  const { ux, uz, rx, rz } = routeFrame(route);
  const beach = craftBeachPoint(route, c);
  const row = Math.floor(s / 5);        // 0 = fileira da frente
  const col = s % 5;
  const ahead = ZU_LANDING.CRAFT_LEN_M / 2 + ZU_LANDING.RAMP_LEN_M + 1.2 + row * 1.8
    + (Number(alongOffsetM) || 0);
  const lat = (col - 2) * 1.8;
  const x = beach.x + ux * ahead + rx * lat;
  const z = beach.z + uz * ahead + rz * lat;
  return { x, z, y: 0, yaw: faceCenterYaw(x, z), craft: c, wagon: c, seat: s };
}

// ---------- lugares em pé a bordo (2 fileiras de 5, frente pra rampa) ----------

// Frame local da lancha: +X = proa/rampa. Fileiras em pé de frente pra
// rampa (desembarque é correndo, não sentado): sx de -3,4 a +3,4,
// sz ±0,62. Jogador = lugar 0 (fileira −Z, popa — vê os 9 à frente).
export const CRAFT_STAND_SLOTS = Object.freeze(Array.from({ length: ZU_LANDING.CRAFT_CAPACITY }, (_, s) => {
  const i = s % 5;
  const row = s < 5 ? 0 : 1;
  return Object.freeze({
    sx: -3.4 + i * 1.7,
    sz: row === 0 ? -0.62 : 0.62,
    face: 1, // todos de frente pra rampa (+X)
  });
}));

export function craftStandAnchorOf(seat) {
  const s = Math.max(0, Math.min(ZU_LANDING.CRAFT_CAPACITY - 1, Math.floor(Number(seat) || 0)));
  const a = CRAFT_STAND_SLOTS[s];
  return { sx: a.sx, sz: a.sz, face: a.face };
}

export function occupiedCraftSeats(operativeCount = 0) {
  const n = Math.max(0, Math.min(ZU_LANDING.CRAFT * ZU_LANDING.CRAFT_CAPACITY,
    Math.floor(Number(operativeCount) || 0)));
  const out = [];
  for (let i = 0; i < n; i++) {
    const craft = craftOfIndex(i);
    const seat = craftSeatOfIndex(i);
    const a = craftStandAnchorOf(seat);
    out.push({ index: i, craft, wagon: craft, seat, sx: a.sx, sz: a.sz, face: a.face });
  }
  return out;
}

// POV de primeira pessoa a bordo (lugar 0 — o jogador em pé entre os 9):
// olho sobre o convés, olhar pra rampa/praia, cabeça chacoalhando com as
// ondas (bob determinístico por elapsed — a apresentação soma spray).
export function landingEyeLocal(elapsedMs, seat = 0) {
  const s = Math.max(0, Math.min(ZU_LANDING.CRAFT_CAPACITY - 1, Math.floor(Number(seat) || 0)));
  const a = CRAFT_STAND_SLOTS[s];
  const t = Math.max(0, Number(elapsedMs) || 0) / 1000;
  const waveBob = Math.sin(t * 1.9) * 0.045 + Math.sin(t * 3.7 + 1.3) * 0.02;
  const sway = Math.sin(t * 1.3 + s) * 0.05;
  return {
    // Olho recuado e puxado pro corredor entre as fileiras: vê os 9 à
    // frente/lados e a praia pela fenda da rampa, sem torso enchendo o quadro.
    eye: { x: a.sx - 0.55, y: ZU_LANDING.DECK_Y + 1.72 + waveBob, z: a.sz * 0.3 + sway },
    look: { x: a.sx + 9, y: ZU_LANDING.DECK_Y + 1.45 + waveBob * 0.6, z: a.sz * 0.15 },
    waveBob,
  };
}

// ---------- revestimento (derivado do tema do mundo) ----------

export const LANDING_NAME = 'Frota de desembarque do Zu — Arukheea';
export const LANDING_RADIO = 'Frota de desembarque — Arukheea. Em pé, de frente pra rampa; desembarque pela rampa só quando a lancha encalhar.';

export function landingDressing(theme = null) {
  const base = zuInteriorDressing(theme);
  const t = (theme && typeof theme === 'object') ? theme : {};
  const body = Number.isFinite(t.body) ? (t.body >>> 0) : 0x0e2a3a;
  return Object.freeze({
    ...base,
    landingName: LANDING_NAME,
    hull: body,
    hullWorn: shade(body, 2.1),      // casco blindado gasto de sal (azul-aço legível, não preto)
    ramp: shade(body, 1.7),
    stripe: base.stripe,
    foam: 0xeaf6fb,                  // espuma da arrebentação/esteira
    smoke: base.light,
  });
}

// ---------- evento aleatório por ring reencenado no mar ----------

// Mesmos 4 eventos, mesmos números, mesmo sorteio (drawZuEvent) — só a
// encenação muda: acidente=banco de areia/recife (cinto), incêndio=motor
// na popa (salto), bomba=mina junto à proa (salto), gás=vapor de
// combustível (máscara). Counterplay idêntico em número.
export const LANDING_EVENT_TEXTS = Object.freeze({
  acidente: Object.freeze({
    warnText: 'Banco de areia à frente — segure-se na borda.',
    text: 'A lancha bateu no banco de areia — solavanco seco, rampa emperrada meio aberta. Dano leve a bordo.',
  }),
  incendio: Object.freeze({
    warnText: 'Fumaça na popa — incêndio no motor.',
    text: 'Incêndio no motor — fogo e fumaça na popa. Dano leve por exposição; trave o cinto e segure-se até encalhar.',
  }),
  bomba: Object.freeze({
    warnText: 'Mina junto à proa — explosão em instantes.',
    text: 'Mina explodiu junto à proa — coluna de água sobre a lancha. Dano leve a bordo; trave o cinto e segure-se até encalhar.',
  }),
  gas: Object.freeze({
    warnText: 'Vapor de combustível a bordo — pegue a máscara de gás.',
    text: 'Vapor de combustível na lancha — dano leve por exposição; máscara de gás zera; segure-se até encalhar.',
  }),
});

export function landingEventTexts(kind) {
  return LANDING_EVENT_TEXTS[kind]
    ?? { warnText: 'Incidente na frota — segure-se na borda.', text: 'Incidente na frota. Dano leve a bordo.' };
}

export function landingEventOf(seed, ringIndex = 0) {
  const ev = drawZuEvent(seed, ringIndex);
  const texts = landingEventTexts(ev.kind);
  return Object.freeze({ ...ev, warnText: texts.warnText, text: texts.text });
}

// ---------- elenco da cena (9 + 10, sem repetir — catálogo de 33) ----------

// Catálogo: 33 operativos (17 militares, 8 Milícia Urbana, 8 Gangue
// Urbana), todos misturados no desembarque (Lucas 2026-12-26). Os 19
// nomeados abaixo são os dois barcos em quadro; os 14 restantes do
// catálogo (9 militares, 2 milícia, 3 gangue — aritmética do catálogo,
// nomes NÃO inventados aqui) povoam as outras lanchas da frota.
export const LANDING_CATALOG = Object.freeze({ total: 33, military: 17, militia: 8, gang: 8 });

export const PLAYER_CRAFT_CAST = Object.freeze([
  Object.freeze({ name: 'Khael Vance', faction: 'military' }),
  Object.freeze({ name: 'Nyra Vex', faction: 'military' }),
  Object.freeze({ name: 'Ren Tanaka', faction: 'military' }),
  Object.freeze({ name: 'Amara Diallo', faction: 'military' }),
  Object.freeze({ name: 'Vulto', faction: 'militia' }),
  Object.freeze({ name: 'Sirene', faction: 'militia' }),
  Object.freeze({ name: 'Coruja', faction: 'militia' }),
  Object.freeze({ name: 'Spray', faction: 'gang' }),
  Object.freeze({ name: 'Ventania', faction: 'gang' }),
]);

export const RIVAL_CRAFT_CAST = Object.freeze([
  Object.freeze({ name: 'Draxen Korr', faction: 'military' }),
  Object.freeze({ name: 'Lyra Solis', faction: 'military' }),
  Object.freeze({ name: 'Tariq Bakari', faction: 'military' }),
  Object.freeze({ name: 'Mei-Ling Zhou', faction: 'military' }),
  Object.freeze({ name: 'Eco', faction: 'militia' }),
  Object.freeze({ name: 'Ferraz', faction: 'militia' }),
  Object.freeze({ name: 'Nota', faction: 'militia' }),
  Object.freeze({ name: 'Corta', faction: 'gang' }),
  Object.freeze({ name: 'Baile', faction: 'gang' }),
  Object.freeze({ name: 'Pixel', faction: 'gang' }),
]);

export const LANDING_CAST_REMAINING = Object.freeze({
  count: 14, military: 9, militia: 2, gang: 3,
  note: 'restantes do catálogo de 33 povoam as outras lanchas; nomes vêm do catálogo na produção, não inventados nesta spec',
});

// ---------- rasante do Apache (beat cinematográfico, não interativo) ----------

// Sobrevoo ambiente determinístico logo após o desembarque do jogador:
// cruza baixo e lateral sobre a praia rumo ao Ponto de Resgate (Pátio da
// Prisão, ringFinal de Arukheea). NÃO atira, NÃO é derrubável, SEM
// colisor, SEM dano, NÃO revela inimigo, NÃO antecipa a extração.
export const APACHE_FLYBY = Object.freeze({
  startAfterPlayerBeachMs: 1500,
  durationMs: 6000,
  altitudeM: 26,
  interactive: false,
  damage: 0,
  collider: false,
  revealsEnemies: false,
  triggersExtraction: false,
  destination: 'Ponto de Resgate (Pátio da Prisão)',
  soundProfile: 'batida grave crescendo, pico no cruzamento, Doppler se afastando — mesmo perfil do resgate final',
});

// Pose pura do rasante: de lateral à praia (perto do encalhe do jogador)
// rumo ao destino (ringFinal). null fora da janela do beat.
export function apacheFlybyPoseAt(elapsedMs, route, destination = { x: 212, z: -212 }) {
  const t = Number(elapsedMs);
  const start = craftStopMs(0) + APACHE_FLYBY.startAfterPlayerBeachMs;
  if (!Number.isFinite(t) || t < start || t > start + APACHE_FLYBY.durationMs) return null;
  const k = (t - start) / APACHE_FLYBY.durationMs;
  const { rx, rz } = routeFrame(route);
  const beach = craftBeachPoint(route, 0);
  const from = { x: beach.x - rx * 90, z: beach.z - rz * 90 };
  const eased = k * k * (3 - 2 * k);
  return {
    x: from.x + (destination.x - from.x) * eased,
    z: from.z + (destination.z - from.z) * eased,
    y: APACHE_FLYBY.altitudeM + Math.sin(k * Math.PI) * 6,
    progress: k,
    interactive: false,
  };
}

// ---------- live action (master aprovado por Lucas 2026-12-27) ----------

export const LANDING_LIVE_ACTION_SPEC = Object.freeze({
  status: 'approved',
  enabled: true,
  videoApproved: true,
  audioApproved: true,
  durationMs: 15000, // Lucas 2026-12-26: live action de 15 s
  skipAfterMs: 2000,
  pointOfView: 'primeira pessoa do jogador — observador, mas presente e integrante: mãos/antebraços na borda e na arma, cabeça chacoalhando com as ondas, gotas de água salgada na lente como no rosto; nenhum rosto/corpo do protagonista visível',
  command: 'Go Go Go... Run',
  commandVoice: 'Marechal (recomendação vetável); narração de entrada segue do King Krapulla',
  beats: Object.freeze([
    Object.freeze({ id: 'alto-mar-ondas', fromMs: 0, toMs: 3000, text: 'Alto mar: câmera baixa dentro da lancha do jogador, 9 operativos ao redor e à frente, frota em formação e atrás dela as ondas gigantes se aproximando (parede do tsunami crescendo); spray e gotas salgadas na lente, casco batendo na arrebentação.' }),
    Object.freeze({ id: 'provocacao', fromMs: 3000, toMs: 5000, text: 'Barco ao lado emparelha com 10 operativos diferentes dos 9: provocação cruzada, gritos de guerra, armas mostradas e erguidas, Cabeças de Prego rugindo como leões.' }),
    Object.freeze({ id: 'terror', fromMs: 5000, toMs: 7000, text: 'O terror por baixo do grito: mão tremendo na arma, olhar preso na praia, respiração curta, olhos fechados por um segundo — medo da guerra, da morte e da derrota legível nos rostos/corpos, sem discurso.' }),
    Object.freeze({ id: 'kamikaze-recife', fromMs: 7000, toMs: 9000, text: 'Terceiro barco mais veloz passa entre os dois e a poucos metros da praia colide com um recife: proa sobe, casco rasga, tripulação de Zheers recrutas genéricos (sem nome, sem rosto reconhecível) é jogada ao mar e o barco explode; gritos cortam, silêncio do choque. Sem gore: silhuetas, fogo, fumaça, câmera não demora nos corpos. Beat fixo cinematográfico: sem dano ao jogador, sem substituir o evento do Zu, sem alterar a alocação 10×10.' }),
    Object.freeze({ id: 'encalhe-zu', fromMs: 9000, toMs: 11000, text: 'Encalhe na areia com solavanco seco, seguido de um dos acidentes previstos para o Zu sorteado por ring (banco de areia/rampa emperrada, incêndio no motor, mina na proa ou vapor de combustível), counterplay nos mesmos números.' }),
    Object.freeze({ id: 'rampa-comando', fromMs: 11000, toMs: 12000, text: 'Rampa de proa baixa batendo na areia molhada, luz da praia inundando o quadro, Zheers desembarcam correndo ouvindo "Go Go Go... Run"; câmera avança com eles pela rampa.' }),
    Object.freeze({ id: 'rasante-apache', fromMs: 12000, toMs: 13000, text: 'Apache passa em rasante baixo e lateral sobre a praia e segue rumo ao Ponto de Resgate (Pátio da Prisão); câmera em primeira pessoa correndo inclina um instante — foreshadow do resgate final, sem marcador nem texto.' }),
    Object.freeze({ id: 'algo-errado', fromMs: 13000, toMs: 15000, text: 'Algo errado: o som corta, a câmera treme na areia entre as lanchas encalhadas, Zheers param e olham em volta — o vídeo termina no tremor e o jogo começa na praia com o evento aleatório do Zu já sorteado por ring e os jogadores desembarcados; a frente do barco abre e inicia a contagem de 15 s para o início do Ring.' }),
  ]),
  classificationNote: 'leitura, não selo oficial: morte implícita em explosão + armas + terror de guerra tende a faixa alta (ClassInd 16/18, ESRB M, PEGI 16/18 prováveis); decisão de faixa é de Lucas antes da produção; variante vetável com barco vazio/sem explosão nomeada no desenho',
  cutMatch: 'match cut no tremor: vídeo de 15 s termina com algo errado e câmera tremendo na praia; jogo abre em primeira pessoa no mesmo ponto/ângulo, lanchas encalhadas persistentes na cena (nunca evaporam nem recuam), jogadores na praia, evento aleatório do Zu sincronizado e contagem de 15 s da abertura da proa até o início do Ring no HUD',
});

// ---------- anúncio ----------

export function zuLandingAnnouncement(startedAtEpoch) {
  return {
    startedAt: Number(startedAtEpoch),
    mode: 'landing',
    protocol: 'zu_landing_v1',
    doorOpenAtMs: ZU_LANDING.DOOR_OPEN_MS,
    arrivalAtMs: ZU_LANDING.ARRIVAL_MS,
    graceS: ZU_LANDING.GRACE_S,
    combatLockedUntil: combatUnlockEpoch(startedAtEpoch),
    craft: ZU_LANDING.CRAFT,
    craftCapacity: ZU_LANDING.CRAFT_CAPACITY,
    waves: ZU_LANDING.WAVES,
    lastCraftStopMs: LAST_CRAFT_STOP_MS,
  };
}
