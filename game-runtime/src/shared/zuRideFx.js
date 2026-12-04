// Khaaos Run — Fase 70 — REALISMO DA VIAGEM DO ZU: FX FÍSICOS da viagem a bordo.
//
// FONTE ÚNICA dos efeitos de realismo da viagem (motion, som, luz e vida a
// bordo) — MESMA gramática da SSOT zuTrain.js: tudo FUNÇÃO PURA de
// (elapsedMs, rota) — determinístico entre cliente e autoridade. A classe de
// apresentação (trainRide3d.js) CONSUME estes valores; nenhuma regra vive lá.
//
// Documento canônico (Fase 67-69): o comboio é um TREM DE PASSAGEIROS real —
// esta fase fecha o que faltava para "não parecer um trem de mentira":
//   • RODAS RODANDO na velocidade real do comboio (rolamento sem deslizamento:
//     spin = distância percorrida / raio);
//   • CLACK-DUPLO nos JUNTAS dos trilhos (a cada RAIL_JOINT_M de via percorrida),
//     com impulso vertical proporcional à velocidade;
//   • PASSAGEIROS VIVOS: respiração e olhar por lugar (protocolo 10×10 —
//     cada um dos 10 lugares do vagão da câmera tem fase própria);
//   • PANTÓGRAFO com FAÍSCA de captação (padrão determinístico — janelas de
//     tempo com hash; nunca aleatório);
//   • FAROL com curva de intensidade (liga no embarque, aceso durante a rota).
//
// Velocidade: derivada ANALÍTICA da pose pura — o trem usa easeInOutQuad
// (trainPoseAtInto): progress k(raw), raw = t/ARRIVAL_MS.
//   raw < ½ : k = 2·raw²            → dk/draw = 4·raw
//   raw ≥ ½ : k = 1 − (−2raw+2)²/2  → dk/draw = 4·(1 − raw)
//   velocidade(t) = dk/draw / ARRIVAL_S × len   (m/s; pico = 2·len/ARRIVAL_S em raw ½)
import { ZU_TRAIN, trainPoseAt } from './zuTrain.js';

export const ZU_RIDE_FX = Object.freeze({
  WHEEL_R_DEFAULT: 0.4,     // raio canônico da roda (m — trainRide3d WHEEL_R)
  WHEEL_SPIN_SIGN: -1,      // rolamento para FRENTE: topo da roda avança (+X) com eixo +Z
  RAIL_JOINT_M: 24,         // junta de trilho a cada 24 m — clack duplo canônico
  BREATH_HZ: 0.31,          // respiração de repouso (~18 ciclos/min)
  BREATH_BOB_M: 0.014,      // amplitude do bob do tronco (m)
  BREATH_HEAD_YAW: 0.16,    // variação lenta de olhar (rad)
  BREATH_PHASE_STEP: 2.399963, // separação de fase entre lugares (ângulo áureo — nunca sincronizados)
  PANTO_WINDOW_MS: 6800,    // janela entre captações com faísca (hash determinístico)
  PANTO_FLASH_MS: 240,      // duração da faísca
  HEADLIGHT_WARMUP_MS: 400, // fade-in do farol no embarque
  HEADLIGHT_INTENSITY: 95,  // intensidade canônica do farol (SpotLight)
  RUMBLE_BASE: 0.3,         // intensidade base do rumble contínuo
  RUMBLE_SPEED_GAIN: 0.45,  // ganho do rumble pela velocidade normalizada

  // F71 — PARTIDA REAL DO COMBOIO: após o desembarque o trem PERMANECE na
  // estação (dwell na cadência canônica do protocolo ~5 s entre vagões) e
  // PARTE para frente com rampa de aceleração quadrática até a MESMA
  // velocidade de pico da rota. Nada desaparece: dispose só quando o ÚLTIMO
  // vagão limpa a estação (via total ≥ alvo de partida).
  DEPART_DWELL_MS: 4500,    // permanência na estação antes da partida
  DEPART_ACCEL_MS: 9000,    // rampa de aceleração (arrancada de trem carregado)
  DEPART_GONE_LEN: 1.3,     // alvo de via total p/ "id" (múltiplo da rota)
  DEPART_GONE_M_MIN: 210,   // piso ABSOLUTO do alvo (comboio ~197 m + folga — o ÚLTIMO vagão limpa a estação)

  // F71 — ESTEIRA DA VIA: paralaxe REAL sob o comboio. O viaduto do frame
  // desliza PARA TRÁS pela via total percorrida — travessas (passo curto) e
  // pilares/mastros (passo longo, ENROLADOS dentro do deck) PASSAM pelo trem.
  SLEEPER_PITCH_M: 0.65,    // passo das travessas (MESMA grade do deck F70)
  PIER_PITCH_M: 24,         // passo dos pilares/mastros (mesma grade do viaduto)
});

// Comprimento da rota (m) — MESMA matemática do frame do trem (hypot dx/dz).
export function routeLengthOf(route) {
  const dx = Number(route?.x1) - Number(route?.x0);
  const dz = Number(route?.z1) - Number(route?.z0);
  const len = Math.hypot(dx, dz);
  return Number.isFinite(len) ? len : 0;
}

// Velocidade instantânea do comboio (m/s) — derivada analítica da pose pura.
// routeLen ausente/inválido → 0 (nenhuma NaN escapa daqui).
export function trainSpeedAt(elapsedMs, routeLen = 0) {
  const len = Number(routeLen);
  if (!Number.isFinite(len) || len <= 0) return 0;
  const t = Math.min(Math.max(Number(elapsedMs) || 0, 0), ZU_TRAIN.ARRIVAL_MS);
  const raw = ZU_TRAIN.ARRIVAL_MS > 0 ? t / ZU_TRAIN.ARRIVAL_MS : 1;
  const dk = raw < 0.5 ? 4 * raw : 4 * (1 - raw); // dk/draw analítico (contínuo em raw=½)
  return (dk / (ZU_TRAIN.ARRIVAL_MS / 1000)) * len;
}

// Velocidade NORMALIZADA (0..1; 1 = pico no meio da rota) — sway/rumble/som.
export function trainSpeedNormAt(elapsedMs, routeLen = 0) {
  const len = Number(routeLen);
  if (!Number.isFinite(len) || len <= 0) return 0;
  const peak = (2 * len) / (ZU_TRAIN.ARRIVAL_MS / 1000); // velocidade no raw ½
  if (!(peak > 0)) return 0;
  return Math.min(1, Math.max(0, trainSpeedAt(elapsedMs, len) / peak));
}

// Ângulo de rolamento da roda (rad, MAGNITUDE crescente — sinal canônico em
// WHEEL_SPIN_SIGN): rolamento sem deslizamento = distância percorrida / raio.
// A distância percorrida É o progress da pose (k × len) — zero drift com a SSOT.
export function wheelSpinAt(elapsedMs, routeLen = 0, wheelR = ZU_RIDE_FX.WHEEL_R_DEFAULT) {
  const r = Number(wheelR);
  if (!Number.isFinite(r) || r <= 0) return 0;
  const len = Number(routeLen);
  if (!Number.isFinite(len) || len <= 0) return 0;
  const pose = trainPoseAt(elapsedMs, { x0: 0, z0: 0, x1: len, z1: 0 });
  const traveled = Math.max(0, Number(pose?.progress) || 0) * len;
  return traveled / r;
}

// Índice do JUNTA de trilho atual (via percorrida / RAIL_JOINT_M) — o clack
// dispara quando o índice MUDA; o período em segundos = RAIL_JOINT_M / speed.
export function railJointIndex(traveledM) {
  const d = Math.max(0, Number(traveledM) || 0);
  return Math.floor(d / ZU_RIDE_FX.RAIL_JOINT_M);
}

// Via percorrida (m) no instante elapsedMs — progress da pose × comprimento.
export function traveledAt(elapsedMs, routeLen = 0) {
  const len = Number(routeLen);
  if (!Number.isFinite(len) || len <= 0) return 0;
  const pose = trainPoseAt(elapsedMs, { x0: 0, z0: 0, x1: len, z1: 0 });
  return Math.max(0, Number(pose?.progress) || 0) * len;
}

// Vida a bordo — respiração e olhar do passageiro do LUGAR `seat` (0..9 do
// protocolo 10×10). Determinístico por (seat, elapsedMs): lugares nunca
// sincronizados (separação de fase áurea), olhar deriva MAIS LENTO que o bob.
export function seatBreathAt(seat, elapsedMs) {
  const s = Math.max(0, Math.floor(Number(seat) || 0));
  const t = Math.max(0, Number(elapsedMs) || 0) / 1000;
  const phase = 2 * Math.PI * ZU_RIDE_FX.BREATH_HZ * t + s * ZU_RIDE_FX.BREATH_PHASE_STEP;
  const bobY = Math.sin(phase) * ZU_RIDE_FX.BREATH_BOB_M;
  const headYaw = Math.sin(phase * 0.37 + s * 1.7) * ZU_RIDE_FX.BREATH_HEAD_YAW;
  return { bobY, headYaw };
}

// FAÍSCA do pantógrafo: 1 captação por janela PANTO_WINDOW_MS, com POSIÇÃO
// dentro da janela por HASH determinístico (nunca Math.random). Retorna
// { on, intensity, atMs } — intensity decai linearmente dentro do flash.
export function pantographFlashAt(elapsedMs) {
  const t = Math.max(0, Number(elapsedMs) || 0);
  const win = ZU_RIDE_FX.PANTO_WINDOW_MS;
  const window = Math.floor(t / win);
  // hash 32-bit estável por janela (mesma família do seedHashOf da SSOT)
  const hash = ((window * 2654435761) ^ 0x9e3779b9) >>> 0;
  // posição do flash DENTRO da janela atual (offset estável por hash)
  const offset = hash % Math.max(1, win - ZU_RIDE_FX.PANTO_FLASH_MS);
  const local = t - window * win;
  const on = local >= offset && local < offset + ZU_RIDE_FX.PANTO_FLASH_MS;
  const frac = on ? (local - offset) / ZU_RIDE_FX.PANTO_FLASH_MS : 1;
  const intensity = on ? (1 - frac) * (0.45 + 0.55 * ((hash >>> 8) % 97) / 96) : 0;
  return { on, intensity, atMs: window * win + offset, window, offset };
}

// FAROL: 0 no instante 0, fade-in em HEADLIGHT_WARMUP_MS, aceso durante toda
// a viagem (intensidade canônica HEADLIGHT_INTENSITY).
export function headlightIntensityAt(elapsedMs) {
  const t = Number(elapsedMs);
  if (!Number.isFinite(t) || t <= 0) return 0;
  const warm = ZU_RIDE_FX.HEADLIGHT_WARMUP_MS;
  const k = Math.min(1, t / warm);
  return k * ZU_RIDE_FX.HEADLIGHT_INTENSITY;
}

// ===========================================================================
// F71 — PARTIDA REAL DO COMBOIO (pós-desembarque) + ESTEIRA DA VIA
// ===========================================================================
// A viagem canônica (pose da SSOT zuTrain) termina na estação; a PARTIDA é a
// continuação física do MESMO trem: dwell canônico → rampa quadrática →
// cruzeiro na velocidade de pico da rota. Todas as funções são PURAS de
// (departMs, routeLen) — a apresentação nunca improvisa números.

// Velocidade instantânea NA PARTIDA (m/s, `departMs` = ms desde o FIM do
// dwell): ease-in QUADRÁTICO até a velocidade de PICO da rota (2·len/16 s —
// a mesma VMAX canônica da chegada). Antes do fim do dwell → 0 (parado).
export function departSpeedAt(departMs, routeLen = 0) {
  const len = Number(routeLen);
  if (!Number.isFinite(len) || len <= 0) return 0;
  const t = Math.max(0, Number(departMs) || 0);
  if (t <= 0) return 0;
  const vmax = (2 * len) / (ZU_TRAIN.ARRIVAL_MS / 1000);
  const k = Math.min(1, t / ZU_RIDE_FX.DEPART_ACCEL_MS);
  return vmax * k * k; // arrancada de trem carregado (aceleração cresce e satura)
}

// Via percorrida NA PARTIDA (m) — integral ANALÍTICA de departSpeedAt
// (t/accel em MS, velocidade em m/s → conversão /1000 embutida):
//   t ≤ ACCEL : vmax·(t/ACCEL)²·t/1000 / 3 = vmax·t³/(3·ACCEL²·1000)
//   t > ACCEL : vmax·(t − 2·ACCEL/3)/1000    (contínuo em t = ACCEL)
export function departTraveledAt(departMs, routeLen = 0) {
  const len = Number(routeLen);
  if (!Number.isFinite(len) || len <= 0) return 0;
  const t = Math.max(0, Number(departMs) || 0);
  if (t <= 0) return 0;
  const accel = ZU_RIDE_FX.DEPART_ACCEL_MS;
  const vmax = (2 * len) / (ZU_TRAIN.ARRIVAL_MS / 1000);
  if (t <= accel) return (vmax * t * t * t) / (3 * accel * accel * 1000);
  return (vmax * (t - (2 * accel) / 3)) / 1000;
}

// Velocidade de partida NORMALIZADA (0..1; 1 = VMAX da rota) — sway/rumble.
export function departNormAt(departMs, routeLen = 0) {
  const len = Number(routeLen);
  if (!Number.isFinite(len) || len <= 0) return 0;
  const vmax = (2 * len) / (ZU_TRAIN.ARRIVAL_MS / 1000);
  if (!(vmax > 0)) return 0;
  return Math.min(1, Math.max(0, departSpeedAt(departMs, len) / vmax));
}

// Instante (ms desde o FIM do dwell) em que o ÚLTIMO vagão limpa a estação:
// via total de partida ≥ alvo = max(DEPART_GONE_LEN·len, DEPART_GONE_M_MIN).
// Inversão analítica da integral (t em ms, vmax em m/s → ×1000):
// t = alvo/vmax·1000 + 2·ACCEL/3.
export function departGoneMs(routeLen = 0) {
  const len = Number(routeLen);
  if (!Number.isFinite(len) || len <= 0) return 0;
  const accel = ZU_RIDE_FX.DEPART_ACCEL_MS;
  const vmax = (2 * len) / (ZU_TRAIN.ARRIVAL_MS / 1000);
  if (!(vmax > 0)) return 0;
  const target = Math.max(ZU_RIDE_FX.DEPART_GONE_LEN * len, ZU_RIDE_FX.DEPART_GONE_M_MIN);
  return ((target / vmax) * 1000 + (2 * accel) / 3);
}

// ESTEIRA DA VIA — deslocamento LOCAL (m) dos elementos repetidos do viaduto
// pela via TOTAL percorrida (rota + partida): `−(via mod passo)`. A pista
// desliza PARA TRÁS sob o comboio — paralaxe real de trem em movimento.
export function trackShiftAt(traveledM, pitchM = ZU_RIDE_FX.SLEEPER_PITCH_M) {
  const d = Math.max(0, Number(traveledM) || 0);
  const p = Number(pitchM);
  if (!Number.isFinite(p) || p <= 0) return 0;
  const m = d % p;
  return m > 0 ? -m : 0; // alinhamento exato → shift 0 (sem −0)
}

// Posição ENROLADA dentro do deck (pilares/mastros/capiteis/braços: nunca
// saem da ponte — repetição infinita): min + ((x − min + shift) mod span).
// Em shift = 0 devolve EXATAMENTE a posição base (build = frame 0 idêntico).
export function trackWrapAt(baseX, deckMinX, spanM, shiftM = 0) {
  const span = Number(spanM);
  if (!Number.isFinite(span) || span <= 0) return Number(baseX) || 0;
  const rel = (Number(baseX) || 0) - deckMinX + (Number(shiftM) || 0);
  return deckMinX + ((rel % span) + span) % span;
}

// =============================================================================
// F72 — VIAGEM HABITADA: anatomia do passageiro SENTADO + POV INTERNO.
//
// O documento canônico manda um trem de passageiros REAL; a F68 deu a cada
// operativo o SEU lugar (poltrona ferroviária com identidade) e a F70 deu
// vida (respiração/olhar) — mas os ocupantes ainda eram VOLUMES IMPOSTORES
// (tronco/cabeça em caixa, sem membros). Esta seção define, em FUNÇÃO PURA,
// a anatomia sentada do ocupante de cada lugar (gramática Fase 9: membros em
// cápsula com juntas esféricas, pelve elíptica, crânio oval) e a CÂMERA
// INTERIOR do lugar 0 (o jogador sentado vê o salão, os co-passageiros e a
// paisagem passando pelas janelas). Determinístico por (seat, elapsedMs) —
// a apresentação (trainRide3d.js) apenas ESCREVE as matrizes aqui definidas.
// =============================================================================

// Os 10 LUGARES do vagão da câmera (protocolo 10×10): 5 na fileira −Z
// (facing +Z, para a porta) + 5 no lado da porta (facing −Z), FRENTE A FRENTE
// como num salão de passageiros real. FONTE ÚNICA — trainRide3d consome.
export const CAMERA_WAGON_SEATS = Object.freeze([
  { sx: -6.2, sz: -1.05, face: 1 },
  { sx: -4.0, sz: -1.05, face: 1 },
  { sx: -1.8, sz: -1.05, face: 1 },
  { sx: 0.4, sz: -1.05, face: 1 },
  { sx: 2.6, sz: -1.05, face: 1 },
  { sx: -7.0, sz: 1.0, face: -1 },
  { sx: -5.6, sz: 1.0, face: -1 },
  { sx: -4.2, sz: 1.0, face: -1 },
  { sx: -2.8, sz: 1.0, face: -1 },
  { sx: -1.4, sz: 1.0, face: -1 },
]);

// Proporções canônicas do ocupante SENTADO (m, gramática Fase 9).
export const ZU_SEAT_ANATOMY = Object.freeze({
  PELVIS_Y: 0.565,        // centro da pelve sobre o coxim (topo coxim ≈ +0.30)
  PELVIS_R: 0.17,
  HIP_X: 0.115,           // meia-largura do quadril
  HIP_Z: 0.10,            // quadril à frente do eixo do assento (encosto atrás)
  THIGH_L: 0.34,          // comprimento da coxa (quadril → joelho)
  THIGH_R: 0.082,
  KNEE_DROP: 0.12,        // coxa desce do quadril ao joelho
  SHIN_L: 0.38,           // joelho → tornozelo
  SHIN_R: 0.062,
  SHIN_TILT: 0.20,        // pé levemente à frente (tíbia inclinada)
  FOOT_H: 0.07,
  FOOT_FWD: 0.10,         // pé à frente do tornozelo
  SHOULDER_X: 0.19,
  SHOULDER_Y: 0.855,
  UPPER_ARM_L: 0.27,      // ombro → cotovelo
  UPPER_ARM_R: 0.055,
  ARM_TILT: 0.5,          // braço pende levemente à frente
  FOREARM_L: 0.24,        // cotovelo → punho (repousa sobre o braço da poltrona)
  FOREARM_R: 0.05,
  HAND_R: 0.048,
  CHEST_Y: 0.65,          // contrato _torsoIM (F70, pinado)
  HEAD_Y: 1.14,           // contrato _headIM (F70, pinado)
  EYE_Y: 1.46,            // altura do olho do passageiro sentado (POV interior)
  LOOK_AHEAD_M: 4.6,      // olhar cruza o salão e SAI pela banda de janelas +Z
});

const clampSeat = (seat) => Math.max(0, Math.min(9, Math.floor(Number(seat) || 0)));

// Face canônica do lugar (fileiras frente a frente): −Z face +1, +Z face −1.
export function seatFacingOf(seat) {
  return CAMERA_WAGON_SEATS[clampSeat(seat)].face;
}

// Anatomia COMPLETA do ocupante do lugar `seat` no instante elapsedMs:
// 12 partes (pelve, coxas, canelas, pés, braços, antebraços, mãos) em
// coordenadas LOCAIS do vagão, com a respiração (seatBreathAt) aplicada ao
// corpo superior. Todas as rotações são EULER (cápsulas alinhadas em Y no
// repouso). Determinístico — mesma entrada → mesmas matrizes.
export function seatAnatomyPose(seat, elapsedMs, floorY = 4.2) {
  const a = CAMERA_WAGON_SEATS[clampSeat(seat)];
  const s = clampSeat(seat);
  const F = Number.isFinite(Number(floorY)) ? Number(floorY) : 4.2;
  const C = ZU_SEAT_ANATOMY;
  const f = a.face >= 0 ? 1 : -1;
  const br = seatBreathAt(s, elapsedMs);
  const bob = br.bobY;
  const half = (n) => (n === 0 ? 1 : -1); // lado do membro: 0 = +X, 1 = −X

  // ---- pernas: coxa quase horizontal (desce KNEE_DROP até o joelho) ----
  const delta = Math.asin(Math.min(1, C.KNEE_DROP / C.THIGH_L));
  const kneeY = F + C.PELVIS_Y + 0.02 - C.KNEE_DROP;
  const thighRx = f * (Math.PI / 2 + delta);
  const shinRx = -f * C.SHIN_TILT;

  // ---- braços: pende à frente, antebraço repousa no braço da poltrona ----
  const armRx = -f * C.ARM_TILT;
  const elbowDropY = C.UPPER_ARM_L * Math.cos(C.ARM_TILT);
  const elbowFwdZ = C.UPPER_ARM_L * Math.sin(C.ARM_TILT);
  const elbowY = F + C.SHOULDER_Y - elbowDropY;

  const parts = {
    pelvis: { x: a.sx, y: F + C.PELVIS_Y + bob, z: a.sz + f * 0.06, rx: 0, ry: 0, rz: 0 },
  };
  for (const i of [0, 1]) {
    const hx = a.sx + half(i) * C.HIP_X;
    // coxa: centro no meio do segmento quadril→joelho
    parts[`thigh${i === 0 ? 'L' : 'R'}`] = {
      x: hx,
      y: (F + C.PELVIS_Y + 0.02 + kneeY) / 2 + 0.02,
      z: a.sz + f * (C.HIP_Z + Math.cos(delta) * C.THIGH_L / 2),
      rx: thighRx, ry: 0, rz: 0,
    };
    // canela: desce do joelho, pé levemente à frente
    const ankleZ = a.sz + f * (C.HIP_Z + Math.cos(delta) * C.THIGH_L + Math.sin(C.SHIN_TILT) * C.SHIN_L);
    parts[`shin${i === 0 ? 'L' : 'R'}`] = {
      x: hx,
      y: kneeY - Math.cos(C.SHIN_TILT) * C.SHIN_L / 2,
      z: a.sz + f * (C.HIP_Z + Math.cos(delta) * C.THIGH_L) + f * Math.sin(C.SHIN_TILT) * C.SHIN_L / 2,
      rx: shinRx, ry: 0, rz: 0,
    };
    // pé no piso
    parts[`foot${i === 0 ? 'L' : 'R'}`] = {
      x: hx, y: F + C.FOOT_H / 2, z: ankleZ + f * C.FOOT_FWD,
      rx: -f * 0.06, ry: 0, rz: 0,
    };
    // braço: ombro → cotovelo (pende à frente)
    const shx = a.sx + half(i) * C.SHOULDER_X;
    const elbowZ = a.sz + f * 0.05 + f * elbowFwdZ;
    parts[`upperArm${i === 0 ? 'L' : 'R'}`] = {
      x: shx, y: F + C.SHOULDER_Y + bob - elbowDropY / 2, z: a.sz + f * 0.05 + f * elbowFwdZ / 2,
      rx: armRx, ry: 0, rz: 0,
    };
    // antebraço: horizontal à frente, sobre o braço da poltrona
    parts[`forearm${i === 0 ? 'L' : 'R'}`] = {
      x: shx, y: elbowY + bob - 0.02, z: elbowZ + f * C.FOREARM_L * 0.46,
      rx: f * (Math.PI / 2 - 0.04), ry: 0, rz: 0,
    };
    // mão no punho
    parts[`hand${i === 0 ? 'L' : 'R'}`] = {
      x: shx, y: elbowY + bob - 0.03, z: elbowZ + f * C.FOREARM_L * 0.92 + f * 0.05,
      rx: 0, ry: 0, rz: 0,
    };
  }
  return { breath: br, parts };
}

// POV INTERIOR (F72): câmera nos olhos do passageiro do LUGAR 0 (âmbar — o
// jogador). Olhar cruza o salão pela direção `face` e SAI pela banda de
// janelas (vidro real F71): a paisagem passa pela janela durante a viagem.
// Determinístico (respiração + micro-olhar da SSOT); coordenadas LOCAIS do
// vagão com Y ABSOLUTO (piso no viaduto floorY).
export function interiorEyeLocal(elapsedMs, seat = 0, floorY = 4.2) {
  const s = clampSeat(seat);
  const a = CAMERA_WAGON_SEATS[s];
  const F = Number.isFinite(Number(floorY)) ? Number(floorY) : 4.2;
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
