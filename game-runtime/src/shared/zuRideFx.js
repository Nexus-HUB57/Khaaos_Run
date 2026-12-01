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
