// Khaaos Run — EXTRAÇÃO POR DRONES (decisão do Lucas, 2026-12-18).
// =============================================================================
// "Quando o relógio zera... ou resta apenas um sobrevivente... ao contrário
// de encerrar o Rings... os sobreviventes devem seguir para a área de
// extração onde ao chegarem... são retirados por drones."
// Complemento do Lucas: "cada mundo deve ter a sua área de extração...
// considerando que é o ultimo espaço da Safe Zone" — a área de extração de
// cada mundo É o último círculo da Safe Zone daquele mundo (o setor
// canônico ringFinal onde o anel fecha), com identidade própria por mundo.
//
// SSOT pura e headless (zero THREE, zero Math.random): sim offline (sim3d),
// sala autoritativa (room3d) e cliente (HUD/minimapa/visual do drone)
// consomem ESTA fonte — nenhuma segunda cópia da regra.
//
// Regras:
// - Gatilho: relógio da partida zerado OU resta 1 sobrevivente em campo.
//   A partida NÃO encerra: abre a fase de EXTRAÇÃO.
// - Janela justa: 150 s. A 5,2 m/s (velocidade base) são 780 m de travessia
//   — cobre o pior caso (sobrevivente único longe do círculo final) sem
//   virar espera; quem já está no círculo final só precisa do canal.
// - Chegada: dentro do pátio (raio 16 m no centro do círculo final) o
//   drone desce e retira o operativo num canal de 4 s parado no pátio
//   (sair do pátio decai o progresso, não zera de uma vez). Caído (DBNO)
//   não extrai: precisa de revive antes.
// - Resultado: só vence quem é retirado. Quem não extrai na janela NÃO
//   vence "de graça" — fica para trás (extractionFailed). Combate segue
//   valendo durante a fase: dá para impedir a extração do rival.
import { arenaRadiusFor, PHASE_COUNT } from './safeZone.js';

export const EXTRACTION = Object.freeze({
  windowSeconds: 150,   // janela da fase (travessia + canal, ver acima)
  channelSeconds: 4,    // drone desce, engata e sobe com o operativo
  padRadius: 16,        // pátio de extração no centro do círculo final (m)
  decayPerSecond: 0.5,  // progresso do canal decai fora do pátio (×dt)
});

// Identidade da área por mundo — o pátio mora no setor canônico do fecho
// (ringFinal); o CIGKV fecha no centro (Nexus), sem ringFinal no cenário.
const WORLD_EXTRACTION = Object.freeze({
  CIGKV: Object.freeze({
    name: 'Pátio Nexus', sector: 'Nexus of Khaaos', padKind: 'plataforma-nexus',
    color: '#42d9e2', center: Object.freeze({ x: 0, z: 0 }),
  }),
  Barburhen: Object.freeze({
    name: 'Clareira de Extração', sector: 'Parque Abandonado', padKind: 'clareira-parque',
    color: '#c8ff3d',
  }),
  Priadus: Object.freeze({
    name: 'Pátio do Templo', sector: 'Templo Antigo', padKind: 'patio-templo',
    color: '#b48cff',
  }),
  Ckesalth: Object.freeze({
    name: 'Pátio da Vila', sector: 'Vila Sombria', padKind: 'patio-vila',
    color: '#ffb52e',
  }),
  Arukheea: Object.freeze({
    name: 'Pátio da Prisão', sector: 'Prisão do Sol da Noite', padKind: 'patio-prisao',
    color: '#8fd8ff',
  }),
});

/**
 * Zona de extração do mundo: centro = setor canônico do fecho (ringFinal;
 * CIGKV = Nexus no centro), raio final = raio de arena da ÚLTIMA fase da
 * Safe Zone daquele mundo, pátio = disco de retirada no centro.
 */
export function extractionZoneFor(scenario) {
  const id = scenario?.id ?? 'CIGKV';
  const identity = WORLD_EXTRACTION[id] ?? WORLD_EXTRACTION.CIGKV;
  const fin = scenario?.ringFinal ?? identity.center ?? { x: 0, z: 0 };
  return Object.freeze({
    worldId: id,
    name: identity.name,
    sector: scenario?.ringFinal?.name ?? identity.sector,
    padKind: identity.padKind,
    color: identity.color,
    x: fin.x, z: fin.z,
    finalRadius: Math.round(arenaRadiusFor(id, PHASE_COUNT - 1) * 10) / 10,
    padRadius: EXTRACTION.padRadius,
  });
}

/** Gatilho da fase: 'time' | 'last_alive' | null (sem sobrevivente, nada abre). */
export function extractionTrigger({ time, aliveInField, hadOpponents = true }) {
  if (!(aliveInField >= 1)) return null;
  if (time <= 0) return 'time';
  // Solo/treino (nunca houve oponente) não é "último sobrevivente".
  if (aliveInField === 1 && hadOpponents) return 'last_alive';
  return null;
}

/** Estado inicial da fase (serializável — vai no snapshot offline e online). */
export function createExtractionState(scenario, reason) {
  return {
    active: true,
    resolved: false,
    reason,
    zone: extractionZoneFor(scenario),
    remaining: EXTRACTION.windowSeconds,
    total: EXTRACTION.windowSeconds,
    channelSeconds: EXTRACTION.channelSeconds,
    extractedIds: [],
    failedIds: [],
  };
}

// Avisos do Ponto de Resgate (Lucas 2026-12-20 noite): quando a fase
// abre (um sobrevivente ou fim do tempo dos Rings) e o cronômetro da
// retirada começa, dois pop-ups anunciam a virada — o primeiro por
// 5 segundos ("Vá até o Ponto de Resgate") e, 7 segundos depois dele,
// o segundo ("O Ponto de Resgate está marcado com KR no Mapa", também
// 5 s). Decisão PURA sobre o tempo decorrido da fase: HUD offline e
// online leem o mesmo estado de extração (total − remaining), nenhuma
// segunda cópia da regra no cliente.
export const RESCUE_ALERT = Object.freeze({
  firstText: 'Vá até o Ponto de Resgate',
  secondText: 'O Ponto de Resgate está marcado com KR no Mapa',
  firstSeconds: 5,
  gapSeconds: 7,    // silêncio entre o fim do 1º aviso e o 2º
  secondSeconds: 5,
});

/** Aviso visível aos `elapsedSeconds` da fase, ou null no silêncio. */
export function rescueAlertAt(elapsedSeconds) {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return null;
  if (elapsedSeconds < RESCUE_ALERT.firstSeconds) {
    return { id: 'go', text: RESCUE_ALERT.firstText };
  }
  const secondStart = RESCUE_ALERT.firstSeconds + RESCUE_ALERT.gapSeconds;
  if (elapsedSeconds >= secondStart && elapsedSeconds < secondStart + RESCUE_ALERT.secondSeconds) {
    return { id: 'map', text: RESCUE_ALERT.secondText };
  }
  return null;
}

/** Sobrevivente ainda em campo: vivo e não retirado pelo drone. */
export function inField(actor) {
  return !!actor?.alive && !actor.extractedOut;
}

export function insideExtractionPad(actor, zone) {
  return Math.hypot(actor.x - zone.x, actor.z - zone.z) <= zone.padRadius;
}

/**
 * Avança a fase um tick sobre os atores (muta extractT/extractedOut/
 * extractionFailed) e devolve os eventos do tick:
 *   { type:'actorExtracting', id, name }  — drone começou a descer p/ ele
 *   { type:'actorExtracted', id, name }   — retirado
 *   { type:'extractionResolved', extractedIds, failedIds }
 * A fase resolve quando todos os sobreviventes saíram/morreram ou a janela
 * fecha (quem ficou em campo falha a extração).
 */
export function stepExtraction(state, actors, dt) {
  const events = [];
  if (!state?.active || state.resolved) return events;
  state.remaining = Math.max(0, state.remaining - dt);
  for (const a of actors) {
    if (!inField(a)) continue;
    const canChannel = !a.knocked && !a.trainOnboard && !a.dropPhase;
    if (canChannel && insideExtractionPad(a, state.zone)) {
      if ((a.extractT ?? 0) <= 0) events.push({ type: 'actorExtracting', id: a.id, name: a.name ?? a.id });
      a.extractT = Math.min(EXTRACTION.channelSeconds, (a.extractT ?? 0) + dt);
      if (a.extractT >= EXTRACTION.channelSeconds) {
        a.extractedOut = true;
        a.moving = false;
        state.extractedIds.push(a.id);
        events.push({ type: 'actorExtracted', id: a.id, name: a.name ?? a.id });
      }
    } else if ((a.extractT ?? 0) > 0) {
      a.extractT = Math.max(0, a.extractT - dt * EXTRACTION.decayPerSecond);
    }
  }
  const remaining = actors.filter(inField);
  if (remaining.length === 0 || state.remaining <= 0) {
    for (const a of remaining) {
      a.extractionFailed = true;
      state.failedIds.push(a.id);
    }
    state.active = false;
    state.resolved = true;
    events.push({
      type: 'extractionResolved',
      extractedIds: [...state.extractedIds],
      failedIds: [...state.failedIds],
    });
  }
  return events;
}

/**
 * Pose pura do drone durante o canal (progresso 0..1): desce de 18 m ao
 * operativo (0–45%), engata e sobe com ele (45–100%, operativo levanta até
 * 10 m no fim do canal — a retirada é visível, não um sumiço).
 */
export function dronePose(progress) {
  const p = Math.max(0, Math.min(1, progress ?? 0));
  const smooth = (k) => k * k * (3 - 2 * k);
  if (p < 0.45) {
    const k = smooth(p / 0.45);
    return { phase: 'descend', droneY: 18 + (2.6 - 18) * k, actorLift: 0, cable: 18 + (2.6 - 18) * k - 1.8 };
  }
  const k = smooth((p - 0.45) / 0.55);
  const lift = 10 * k;
  return { phase: 'lift', droneY: 2.6 + lift, actorLift: lift, cable: 0.8 };
}
