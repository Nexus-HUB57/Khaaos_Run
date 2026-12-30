// Khaaos Run — COMBOIO DE CAMINHÕES DE GUERRA DO ZU (Ckesalth + Arukheea).
//
// FONTE ÚNICA DE VERDADE do transporte por comboio — o MESMO protocolo do
// trem (SSOT src/shared/zuTrain.js), trocando o veículo: 5 caminhões
// militares 6×6 em coluna, 20 operativos por caminhão NA CARROCERIA ABERTA
// (bancos laterais 2×10, torsos e cabeças visíveis acima da mureta).
// 5 × 20 = 100 jogadores. Formação em coluna única, pitch 20 m.
//
// O QUE É REUSO (literal, sem copiar): o relógio do protocolo (embarque
// 3400 / portas 8000 / chegada 16000 / desbloqueio 31000 / grace 15 s), a
// rota P0→P1 (trainRoute), a pose (trainPoseAt), o sorteio do evento
// (drawZuEvent — MESMO stream `<seed>:zu-event:ring-<n>`, mesmos 3 eventos
// e mesmos números), a anatomia sentada e a respiração (zuRideFx), o
// revestimento (zuInteriorDressing) e os temas por mundo (zuTrainTheme —
// nenhum hex inventado: o comboio DERIVA do tema do trem).
//
// O QUE É NOVO (só isto): alocação 5×20, escalonagem dos caminhões
// (último para aos 36 s), altura de salto 1,5 m (piso da carroceria a
// 1,35 m — não o viaduto de 5,5 m do trem), grade de desembarque 20×5,
// recibo de prevenção do comboio (capotamento/colisão/atropelamento/
// queda), grade de assentos da carroceria (CONVOY_BED_SEATS), textos do
// evento adaptados ("vagão" → "caminhão") e o anúncio com vocabulário
// `trucks`.
//
// Tudo aqui é FUNÇÃO PURA de (elapsedMs, rota) — determinístico entre
// pares, como o trem: sim offline, autoridade online e cliente chegam à
// MESMA pose do comboio no MESMO elapsed. Nenhuma regra vive na
// apresentação (convoyRide3d.js). Não toca zuTrain.js nem o mode 'train'.
import {
  ZU_TRAIN, COMBAT_UNLOCK_MS,
  zuTrainPhase, canAttackAt, combatUnlockEpoch, canAttackEpoch,
  trainRoute, trainPoseAt, trainPoseAtInto, safeJumpPose, seedHashOf,
  faceCenterYaw,
} from './zuTrain.js';
import { drawZuEvent, zuInteriorDressing, shade } from './zuInterior.js';
import { ZU_SEAT_ANATOMY, seatBreathAt } from './zuRideFx.js';

export const ZU_CONVOY = Object.freeze({
  TRUCKS: 5,                    // comboio de 5 caminhões em coluna única
  TRUCK_CAPACITY: 20,           // 20 operativos por caminhão (2 bancos × 10)
  TRUCK_GAP_MS: 5000,           // caminhões param a cada 5 s (mesmo relógio do trem)
  CONVOY_PITCH_M: 20,           // passo da coluna: caminhão (8 m) + vão (12 m)
  TRUCK_LEN_M: 8,               // comprimento do caminhão (cabine 2,2 + vão 0,2 + carroceria 5,6)
  TRUCK_WIDTH_M: 2.5,           // largura total (carroceria 2,4 + espelhos)
  BED_LEN_M: 5.6,               // carroceria aberta (caçamba)
  BED_WIDTH_M: 2.4,
  BED_FLOOR_Y: 1.35,            // piso da carroceria acima do solo (o trem usa 4,2 m no viaduto)
  BED_WALL_H_M: 0.45,           // mureta lateral — baixa de propósito: torso/cabeça visíveis
  BED_SEAT_PITCH_M: 0.55,       // passo entre lugares no banco corrido (10 × 0,55 = 5,5 ≤ 5,6 m)
  BENCH_TOP_M: 0.30,            // topo do banco sobre o piso (mesmo contrato da anatomia do trem)
  BENCH_LEN_M: 5.0,             // banco corrido cobre os 10 lugares da fileira
  WHEEL_R: 0.5,                 // roda do caminhão militar 6×6 (maior que a do trem, 0,4)
  WHEEL_GAUGE: 2.0,             // bitola
  JUMP_HEIGHT: 1.5,             // salto da carroceria (piso 1,35 m + margem) — NÃO os 5,5 m do trem
  // Relógio — REUSO literal do trem (o relógio do comboio É o relógio do trem):
  EMBARQUE_MS: ZU_TRAIN.EMBARQUE_MS,     // 3400
  DOOR_OPEN_MS: ZU_TRAIN.DOOR_OPEN_MS,   // 8000 — aqui: MURETA ABERTA
  ARRIVAL_MS: ZU_TRAIN.ARRIVAL_MS,       // 16000 — chegada do CAMINHÃO 0 (líder)
  GRACE_S: ZU_TRAIN.GRACE_S,             // 15 — escudo de pouso
  COMBAT_UNLOCK_MS,                      // 31000
});

// Parada do ÚLTIMO caminhão: base + 4 intervalos de 5 s = 36 s (o trem para
// o último vagão aos 61 s). Quem ainda está A BORDO segue protegido — mesma
// regra do trem para os vagões tardios.
export const LAST_TRUCK_STOP_MS = ZU_CONVOY.ARRIVAL_MS + (ZU_CONVOY.TRUCKS - 1) * ZU_CONVOY.TRUCK_GAP_MS; // 36000

// Recibo canônico de PREVENÇÃO DE ACIDENTES do salto controlado do comboio
// (a mesma gramática do ZU_ACCIDENTS do trem, com a lista do comboio):
//   • capotamento — rota reta e plana, sem curva nem terreno inclinado
//   • colisão     — pose fora da via e jamais à frente da coluna
//   • atropelamento — fluxos de caminhões distintos nunca colidem (folga por caminhão)
//   • queda       — dropPhase 'door' (queda curta de porta/rampa, sem paraquedas, sem dano)
export const ZU_CONVOY_ACCIDENTS = Object.freeze(['capotamento', 'colisao', 'atropelamento', 'queda']);

// Fases canônicas — as MESMAS do trem (o relógio é o mesmo).
export const ZU_CONVOY_PHASES = Object.freeze(['embarque', 'em_rota', 'portas', 'grace', 'combate']);
export const zuConvoyPhase = zuTrainPhase;
export { canAttackAt, combatUnlockEpoch, canAttackEpoch, seedHashOf };

// Janela GERAL das muretas: elapsed dentro de [DOOR_OPEN_MS, LAST_TRUCK_STOP_MS).
// (O doorWindowOpen do trem vai até 61000 — o último vagão; o comboio tem o
// seu próprio fim de janela, aos 36 s.)
export function convoyDoorWindowOpen(elapsedMs) {
  const t = Number(elapsedMs);
  return Number.isFinite(t) && t >= ZU_CONVOY.DOOR_OPEN_MS && t < LAST_TRUCK_STOP_MS;
}

// ---------- alocação 5×20 ----------

// Caminhão do operativo de índice i (determinístico: 5 caminhões × 20 lugares).
// Jogador é o índice 0 → caminhão 0, lugar 0; bots seguem na ordem de spawn.
// Acima de 100, cicla (mesma regra do trem).
export function truckOfIndex(actorIndex) {
  const i = Math.max(0, Math.floor(Number(actorIndex) || 0));
  return Math.floor(i / ZU_CONVOY.TRUCK_CAPACITY) % ZU_CONVOY.TRUCKS;
}

// Lugar (assento) do operativo de índice i dentro do próprio caminhão (0..19).
export function truckSeatOfIndex(actorIndex) {
  const i = Math.max(0, Math.floor(Number(actorIndex) || 0));
  return i % ZU_CONVOY.TRUCK_CAPACITY;
}

// Momento (ms) em que o caminhão t PARA na chegada (chegada escalonada).
export function truckStopMs(truck) {
  const t = Math.max(0, Math.min(ZU_CONVOY.TRUCKS - 1, Math.floor(Number(truck) || 0)));
  return ZU_CONVOY.ARRIVAL_MS + t * ZU_CONVOY.TRUCK_GAP_MS;
}

// O caminhão t já parou neste elapsed (ms)?
export function truckStopped(elapsedMs, truck) {
  const t = Number(elapsedMs);
  return Number.isFinite(t) && t >= truckStopMs(truck);
}

// Janela de salto DO CAMINHÃO t: muretas abertas E o próprio caminhão ainda
// em rota. Depois da parada do caminhão o desembarque é OBRIGATÓRIO.
export function truckJumpWindowOpen(elapsedMs, truck) {
  return convoyDoorWindowOpen(elapsedMs) && !truckStopped(elapsedMs, truck);
}

// ---------- rota e pose (REUSO do trem — a rota do comboio é a mesma reta) ----------

// Rota do comboio: P0 (borda do Ring, 150 m do spawn) → P1 (spawn do mundo).
export const convoyRoute = trainRoute;

// Pose do comboio (do CAMINHÃO 0 — líder) na rota no instante elapsedMs.
export const convoyPoseAt = trainPoseAt;
export const convoyPoseAtInto = trainPoseAtInto;

// Pose do CENTRO do caminhão `truck` (0 = líder, na frente) no instante
// elapsedMs: o líder segue a pose pura; os demais seguem `pitch` metros
// atrás, na MESMA linha (desvio lateral zero — coluna única).
export function convoyTruckPoseAt(elapsedMs, route, truck) {
  const t = Math.max(0, Math.min(ZU_CONVOY.TRUCKS - 1, Math.floor(Number(truck) || 0)));
  const pose = trainPoseAt(elapsedMs, route);
  const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len;
  return {
    x: pose.x - ux * t * ZU_CONVOY.CONVOY_PITCH_M,
    z: pose.z - uz * t * ZU_CONVOY.CONVOY_PITCH_M,
    progress: pose.progress,
    truck: t,
  };
}

// Comprimento total da coluna: 5×8 + 4×12 = 88 m.
export const CONVOY_COLUMN_LEN_M = ZU_CONVOY.TRUCKS * ZU_CONVOY.TRUCK_LEN_M
  + (ZU_CONVOY.TRUCKS - 1) * (ZU_CONVOY.CONVOY_PITCH_M - ZU_CONVOY.TRUCK_LEN_M); // 88

// ---------- salto controlado da carroceria ----------

// Pose de SALTO CONTROLADO no instante elapsedMs para o caminhão `truck`:
// a MESMA matemática do safeJumpPose do trem (corredor seguro lateral
// direito, clamp que desliza ao longo da rota até dentro do anel, nunca
// para trás), com a altura do comboio (1,5 m, não 5,5 m) e o recibo de
// prevenção do comboio. `safeRadius` é o raio DO MUNDO (anel − 15 m; a
// autoridade passa arenaRingStartFor(worldId) − 15 — nunca hardcode aqui).
export function safeConvoyJumpPose(elapsedMs, route, truck, safeRadius = ZU_TRAIN.JUMP_SAFE_RADIUS_M) {
  const jump = safeJumpPose(elapsedMs, route, truck, safeRadius);
  return { ...jump, y: ZU_CONVOY.JUMP_HEIGHT, truck: jump.wagon, prevented: ZU_CONVOY_ACCIDENTS };
}

// ---------- desembarque obrigatório (grade 20×5) ----------

// Pose de DESEMBARQUE do lugar `seat` do caminhão `truck`: grade
// determinística em solo aberto (fileiras ao longo da rota por lugar, faixas
// laterais por caminhão) — 100 operativos pousam SEM sobreposição. Mesmos
// passos do trem (1,8 m por lugar × 2,4 m por caminhão): grade 36 × 12 m.
// `alongOffsetM` desloca o slot ao longo da rota (bots: +35 m de folga).
export function convoySlotPose(route, truck, seat, alongOffsetM = 0) {
  const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len;         // direção da rota
  const rx = -uz, rz = ux;                    // lateral direita da rota
  const t = Math.max(0, Math.min(ZU_CONVOY.TRUCKS - 1, Math.floor(Number(truck) || 0)));
  const s = Math.max(0, Math.min(ZU_CONVOY.TRUCK_CAPACITY - 1, Math.floor(Number(seat) || 0)));
  const along = (s - (ZU_CONVOY.TRUCK_CAPACITY - 1) / 2) * ZU_TRAIN.PLATFORM_SEAT_SPACING + (Number(alongOffsetM) || 0);
  const lat = (t - (ZU_CONVOY.TRUCKS - 1) / 2) * ZU_TRAIN.PLATFORM_WAGON_SPACING;
  const x = route.x1 + ux * along + rx * lat;
  const z = route.z1 + uz * along + rz * lat;
  // Fase 12.3 — yaw p/ o CENTRO via faceCenterYaw (convenção frente =
  // (-sin,-cos)): o atan2(-x,-z) antigo olhava p/ FORA, de costas p/ a
  // vitrine/centro (mesmo BUG 2 já corrigido no trem; vale Ckesalth+Arukheea).
  return { x, z, y: 0, yaw: faceCenterYaw(x, z), truck: t, seat: s };
}

// ---------- grade de assentos da carroceria ----------

// Os 20 LUGARES da carroceria de UM caminhão (frame local do caminhão:
// +X = sentido da rota, cabine à frente; carroceria de x −4,0 a +1,6,
// centro −1,2): 10 na fileira −Z (face +1, para a lateral do salto) + 10 na
// fileira +Z (face −1), FRENTE A FRENTE como tropa em transporte militar.
// Passo 0,55 m ao longo da carroceria; bancos a ±0,81 m do eixo (banco de
// 0,78 m de profundidade numa caçamba de 2,4 m).
export const CONVOY_BED_SEATS = Object.freeze(Array.from({ length: ZU_CONVOY.TRUCK_CAPACITY }, (_, s) => {
  const i = s % 10;
  const row = s < 10 ? 0 : 1; // fileira −Z (0..9) / fileira +Z (10..19)
  return Object.freeze({
    sx: -1.2 + (i - 4.5) * ZU_CONVOY.BED_SEAT_PITCH_M,
    sz: row === 0 ? -0.81 : 0.81,
    face: row === 0 ? 1 : -1,
  });
}));

// Âncora LOCAL (no frame do caminhão) do lugar `seat` (0..19).
export function convoyBenchAnchorOf(seat) {
  const s = Math.max(0, Math.min(ZU_CONVOY.TRUCK_CAPACITY - 1, Math.floor(Number(seat) || 0)));
  const a = CONVOY_BED_SEATS[s];
  return { sx: a.sx, sz: a.sz, face: a.face };
}

// Lugares OCUPADOS do comboio para `operativeCount` operativos (índice 0 =
// jogador, resto = bots na ordem de spawn — MESMA alocação truckOfIndex /
// truckSeatOfIndex da SSOT). Retorna [{index, truck, seat, sx, sz, face}]
// ordenado por índice.
export function occupiedConvoySeats(operativeCount = 0) {
  const n = Math.max(0, Math.min(ZU_CONVOY.TRUCKS * ZU_CONVOY.TRUCK_CAPACITY, Math.floor(Number(operativeCount) || 0)));
  const out = [];
  for (let i = 0; i < n; i++) {
    const truck = truckOfIndex(i);
    const seat = truckSeatOfIndex(i);
    const a = convoyBenchAnchorOf(seat);
    out.push({ index: i, truck, seat, sx: a.sx, sz: a.sz, face: a.face });
  }
  return out;
}

// ---------- anatomia sentada na carroceria (espelho de zuRideFx) ----------

// zuRideFx.seatAnatomyPose/interiorEyeLocal são a gramática canônica da
// anatomia sentada — mas leem a grade de 10 lugares do vagão
// (CAMERA_WAGON_SEATS, zuRideFx.js — NÃO se toca o trem). O comboio usa a
// MESMA matemática com a grade de 20 lugares da carroceria e o piso a
// 1,35 m: pelve/coxas/canelas/pés/braços/antebraços/mãos em coordenadas
// LOCAIS do caminhão, com a respiração (seatBreathAt) por lugar.
const clampConvoySeat = (seat) => Math.max(0, Math.min(ZU_CONVOY.TRUCK_CAPACITY - 1, Math.floor(Number(seat) || 0)));

export function convoySeatAnatomyPose(seat, elapsedMs, floorY = ZU_CONVOY.BED_FLOOR_Y) {
  const a = CONVOY_BED_SEATS[clampConvoySeat(seat)];
  const s = clampConvoySeat(seat);
  const F = Number.isFinite(Number(floorY)) ? Number(floorY) : ZU_CONVOY.BED_FLOOR_Y;
  const C = ZU_SEAT_ANATOMY;
  const f = a.face >= 0 ? 1 : -1;
  const br = seatBreathAt(s, elapsedMs);
  const bob = br.bobY;
  const half = (n) => (n === 0 ? 1 : -1);

  const delta = Math.asin(Math.min(1, C.KNEE_DROP / C.THIGH_L));
  const kneeY = F + C.PELVIS_Y + 0.02 - C.KNEE_DROP;
  const thighRx = f * (Math.PI / 2 + delta);
  const shinRx = -f * C.SHIN_TILT;
  const armRx = -f * C.ARM_TILT;
  const elbowDropY = C.UPPER_ARM_L * Math.cos(C.ARM_TILT);
  const elbowFwdZ = C.UPPER_ARM_L * Math.sin(C.ARM_TILT);
  const elbowY = F + C.SHOULDER_Y - elbowDropY;

  const parts = {
    pelvis: { x: a.sx, y: F + C.PELVIS_Y + bob, z: a.sz + f * 0.06, rx: 0, ry: 0, rz: 0 },
  };
  for (const i of [0, 1]) {
    const hx = a.sx + half(i) * C.HIP_X;
    parts[`thigh${i === 0 ? 'L' : 'R'}`] = {
      x: hx,
      y: (F + C.PELVIS_Y + 0.02 + kneeY) / 2 + 0.02,
      z: a.sz + f * (C.HIP_Z + Math.cos(delta) * C.THIGH_L / 2),
      rx: thighRx, ry: 0, rz: 0,
    };
    const ankleZ = a.sz + f * (C.HIP_Z + Math.cos(delta) * C.THIGH_L + Math.sin(C.SHIN_TILT) * C.SHIN_L);
    parts[`shin${i === 0 ? 'L' : 'R'}`] = {
      x: hx,
      y: kneeY - Math.cos(C.SHIN_TILT) * C.SHIN_L / 2,
      z: a.sz + f * (C.HIP_Z + Math.cos(delta) * C.THIGH_L) + f * Math.sin(C.SHIN_TILT) * C.SHIN_L / 2,
      rx: shinRx, ry: 0, rz: 0,
    };
    parts[`foot${i === 0 ? 'L' : 'R'}`] = {
      x: hx, y: F + C.FOOT_H / 2, z: ankleZ + f * C.FOOT_FWD,
      rx: -f * 0.06, ry: 0, rz: 0,
    };
    const shx = a.sx + half(i) * C.SHOULDER_X;
    const elbowZ = a.sz + f * 0.05 + f * elbowFwdZ;
    parts[`upperArm${i === 0 ? 'L' : 'R'}`] = {
      x: shx, y: F + C.SHOULDER_Y + bob - elbowDropY / 2, z: a.sz + f * 0.05 + f * elbowFwdZ / 2,
      rx: armRx, ry: 0, rz: 0,
    };
    parts[`forearm${i === 0 ? 'L' : 'R'}`] = {
      x: shx, y: elbowY + bob - 0.02, z: elbowZ + f * C.FOREARM_L * 0.46,
      rx: f * (Math.PI / 2 - 0.04), ry: 0, rz: 0,
    };
    parts[`hand${i === 0 ? 'L' : 'R'}`] = {
      x: shx, y: elbowY + bob - 0.03, z: elbowZ + f * C.FOREARM_L * 0.92 + f * 0.05,
      rx: 0, ry: 0, rz: 0,
    };
  }
  return { breath: br, parts };
}

// POV INTERIOR da carroceria (lugar 0 — o jogador sentado): o olhar cruza
// o salão pela direção `face` e SAI POR CIMA DA MURETA (não há janela — há
// borda aberta): a paisagem passa por cima da mureta durante a viagem.
export function convoyEyeLocal(elapsedMs, seat = 0, floorY = ZU_CONVOY.BED_FLOOR_Y) {
  const s = clampConvoySeat(seat);
  const a = CONVOY_BED_SEATS[s];
  const F = Number.isFinite(Number(floorY)) ? Number(floorY) : ZU_CONVOY.BED_FLOOR_Y;
  const C = ZU_SEAT_ANATOMY;
  const br = seatBreathAt(s, elapsedMs);
  const t = Math.max(0, Number(elapsedMs) || 0) / 1000;
  const microYaw = Math.sin(t * 0.23 + s * 1.7) * 0.05;
  return {
    eye: { x: a.sx + microYaw * 1.4, y: F + C.EYE_Y + br.bobY, z: a.sz + a.face * 0.04 },
    look: { x: a.sx + microYaw * 3.0, y: F + C.EYE_Y - 0.22 + br.bobY * 1.1, z: a.sz + a.face * C.LOOK_AHEAD_M },
    headYaw: br.headYaw,
  };
}

// ---------- revestimento do comboio (derivado do tema do trem) ----------

// Nome do transporte por mundo (a identidade do comboio — o tema do trem
// traz `trainName`; o comboio tem o seu próprio nome canônico).
export const CONVOY_NAMES = Object.freeze({
  Ckesalth: 'Comboio de expedição no deserto',
  Arukheea: 'Comboio de suprimento do porto',
});

// Rádio do Zu no embarque, por mundo (texto canônico da spec §6).
export const CONVOY_RADIO = Object.freeze({
  Ckesalth: 'Comboio de expedição — Ckesalth. Embarque na carroceria; desembarque pela lateral só quando o caminhão parar.',
  Arukheea: 'Comboio de suprimento — Arukheea. Embarque na carroceria; desembarque pela lateral só quando o caminhão parar.',
});

export function convoyNameFor(worldId) {
  const key = String(worldId ?? '').trim();
  if (key === 'Ckesalth' || key === 'ckesalth') return CONVOY_NAMES.Ckesalth;
  if (key === 'Arukheea' || key === 'arukheea') return CONVOY_NAMES.Arukheea;
  return 'Comboio do Zu';
}

export function convoyRadioFor(worldId) {
  const key = String(worldId ?? '').trim();
  if (key === 'Ckesalth' || key === 'ckesalth') return CONVOY_RADIO.Ckesalth;
  if (key === 'Arukheea' || key === 'arukheea') return CONVOY_RADIO.Arukheea;
  return 'Comboio do Zu — embarque na carroceria; desembarque pela lateral só quando o caminhão parar.';
}

// Revestimento da carroceria a partir de um tema no formato da #454
// (zuTrainTheme.js) — o MESMO modelo de zuInteriorDressing, com a
// carroceria no lugar do vagão: painel = carcaça escurecida, banco de aço
// militar FIXO (equipamento ZU), ripas na cor do tema, acento = lituraria,
// marcador do lugar do jogador = seatPlayer, luz = interiorLight. A fumaça
// do evento deriva da luz do mundo (poeira clara em Ckesalth, fumaça
// cinza-azulada em Arukheea — sem hex novo). Nenhum hex inventado.
export function convoyDressing(theme = null) {
  const base = zuInteriorDressing(theme);
  const t = (theme && typeof theme === 'object') ? theme : {};
  const body = Number.isFinite(t.body) ? (t.body >>> 0) : 0x8f97a3;
  return Object.freeze({
    ...base,
    convoyName: convoyNameFor(t.worldId ?? base.worldId),
    // lona enrolada nas laterais (nunca cobrindo a carroceria) na lituraria
    livery: base.accent,
    // faixa lateral da carroceria + para-choque na cor do stripe do mundo
    stripe: base.stripe,
    // faixa de terra batida da rota: chão do mundo escurecido (só visual)
    dirt: shade(body, 0.55),
    // fumaça/poeira do evento na luz do mundo (pálida em Ckesalth, cinza em Arukheea)
    smoke: base.light,
  });
}

// ---------- evento aleatório por ring (REUSO + textos do comboio) ----------

// Os 4 eventos são os MESMOS do trem (mesmos números, mesmo sorteio —
// drawZuEvent, mesmo stream `<seed>:zu-event:ring-<n>`). Só a ENCENAÇÃO
// muda: "vagão" → "caminhão", "porta" → "lateral/mureta".
export const CONVOY_EVENT_TEXTS = Object.freeze({
  acidente: Object.freeze({
    warnText: 'Solavanco forte à frente — segure-se no banco.',
    text: 'Colisão no comboio — carroceria sacudida, faíscas no chassi. Dano leve a bordo.',
  }),
  incendio: Object.freeze({
    warnText: 'Cheiro de fumaça na coluna — incêndio a bordo.',
    text: 'Incêndio a bordo — fumaça e fogo no caminhão traseiro. Dano leve por exposição; trave o cinto e segure-se até a parada.',
  }),
  bomba: Object.freeze({
    warnText: 'Dispositivo na carga — explosão contida em instantes.',
    text: 'Explosão contida no comboio — clarão e tremor forte. Dano leve a bordo.',
  }),
  gas: Object.freeze({
    warnText: 'Vazamento de gás na coluna — pegue a máscara de gás.',
    text: 'Gás vazando na carroceria — dano leve por exposição; máscara de gás zera; segure-se até a parada.',
  }),
});

export function convoyEventTexts(kind) {
  return CONVOY_EVENT_TEXTS[kind] ?? { warnText: 'Incidente no comboio — segure-se.', text: 'Incidente no comboio. Dano leve a bordo.' };
}

// Sorteio do evento do ring para o comboio: o MESMO drawZuEvent do trem
// (mesma seed, mesmo ring, mesmo instante, mesmo dano ≤ 10 VL) com os
// textos do comboio. Autoridade e apresentação leem o MESMO evento.
export function convoyEventOf(seed, ringIndex = 0) {
  const ev = drawZuEvent(seed, ringIndex);
  const texts = convoyEventTexts(ev.kind);
  return Object.freeze({ ...ev, warnText: texts.warnText, text: texts.text });
}

// ---------- anúncio ----------

// Serialização do anúncio (evento zuIngress + snapshot.authoritative) —
// o mesmo contrato do trem, com o vocabulário do comboio.
export function zuConvoyAnnouncement(startedAtEpoch) {
  return {
    startedAt: Number(startedAtEpoch),
    mode: 'convoy',
    protocol: 'zu_convoy_v1',
    doorOpenAtMs: ZU_CONVOY.DOOR_OPEN_MS,
    arrivalAtMs: ZU_CONVOY.ARRIVAL_MS,
    graceS: ZU_CONVOY.GRACE_S,
    combatLockedUntil: combatUnlockEpoch(startedAtEpoch),
    trucks: ZU_CONVOY.TRUCKS,
    truckCapacity: ZU_CONVOY.TRUCK_CAPACITY,
    truckGapMs: ZU_CONVOY.TRUCK_GAP_MS,
    lastTruckStopMs: LAST_TRUCK_STOP_MS,
  };
}
