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
// - Janela de resgate: 120 s (Lucas, 2026-12-26: ring de 7 min fecha e
//   abre a contagem de 2 min). Vale em TODOS os mundos — sobrevivência/
//   resgate não é exclusivo dos primeiros; em Arukheea o fluxo reverte
//   para o Pátio da Prisão (Apache do resgate é frente separada #704).
// - Chegada: dentro do pátio (raio 16 m no centro do círculo final) o
//   drone desce e retira o operativo num canal de 4 s parado no pátio
//   (sair do pátio decai o progresso, não zera de uma vez). Caído (DBNO)
//   não extrai: precisa de revive antes.
// - Resultado: só vence quem é retirado. Quem não extrai na janela NÃO
//   vence "de graça" — fica para trás (extractionFailed). Combate segue
//   valendo durante a fase: dá para impedir a extração do rival.
import { arenaRadiusFor, PHASE_COUNT } from './safeZone.js';

export const EXTRACTION = Object.freeze({
  windowSeconds: 120,   // janela da fase (travessia + canal, ver acima)
  channelSeconds: 4,    // drone desce, engata e sobe com o operativo
  padRadius: 16,        // pátio de extração no centro do círculo final (m)
  decayPerSecond: 0.5,  // progresso do canal decai fora do pátio (×dt)
});

// Identidade da área por mundo — o pátio mora no setor canônico do fecho
// (ringFinal); o CIGKV fecha no centro (Nexus), sem ringFinal no cenário.
// Veículo do resgate por mundo (Lucas 2026-12-26): Arukheea aposenta o
// drone e o Apache forjado faz a retirada final; os outros 4 mundos
// seguem com drone. A REGRA não muda — só o veículo visual/sonoro, e a
// decisão mora AQUI (cliente lê zone.vehicle, sem segunda cópia).
const WORLD_EXTRACTION = Object.freeze({
  CIGKV: Object.freeze({
    name: 'Pátio Nexus', sector: 'Nexus of Khaaos', padKind: 'plataforma-nexus',
    color: '#42d9e2', center: Object.freeze({ x: 0, z: 0 }), vehicle: 'drone',
  }),
  Barburhen: Object.freeze({
    name: 'Clareira de Extração', sector: 'Parque Abandonado', padKind: 'clareira-parque',
    color: '#c8ff3d', vehicle: 'drone',
  }),
  Priadus: Object.freeze({
    name: 'Pátio do Templo', sector: 'Templo Antigo', padKind: 'patio-templo',
    color: '#b48cff', vehicle: 'drone',
  }),
  Ckesalth: Object.freeze({
    name: 'Pátio da Vila', sector: 'Vila Sombria', padKind: 'patio-vila',
    color: '#ffb52e', vehicle: 'drone',
  }),
  Arukheea: Object.freeze({
    name: 'Pátio da Prisão', sector: 'Prisão do Sol da Noite', padKind: 'patio-prisao',
    color: '#8fd8ff', vehicle: 'apache',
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
    vehicle: identity.vehicle ?? 'drone',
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
    outcomeMode: extractionOutcomeModeFor(scenario?.id),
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
export const RESCUE_COUNTDOWN = Object.freeze({
  flashFromSeconds: 30,
  sirenFromSeconds: 10,
  flashOpacity: 0.25,
  flashPeriodSeconds: 3,
});

/** Alerta puro da contagem final do resgate (HUD offline/online). */
export function rescueCountdownWarningAt(remainingSeconds) {
  const remaining = Number.isFinite(remainingSeconds) ? remainingSeconds : Infinity;
  const active = remaining > 0 && remaining <= RESCUE_COUNTDOWN.flashFromSeconds;
  return Object.freeze({
    flash: active,
    siren: remaining > 0 && remaining <= RESCUE_COUNTDOWN.sirenFromSeconds,
    opacity: RESCUE_COUNTDOWN.flashOpacity,
    periodSeconds: RESCUE_COUNTDOWN.flashPeriodSeconds,
  });
}

export const RESCUE_COUNTDOWN_ALERT = Object.freeze({
  seconds: 3,
  at30Text: 'Resgate fecha em 30 segundos',
  at10Text: 'Resgate fecha em 10 segundos',
});

/**
 * Pop-up textual da contagem final: pequeno e temporário (Lucas
 * 2026-12-28, foto G100). Aparece só nos 3 s após cruzar 30 s e 10 s;
 * o pulso vermelho e a sirene seguem pela janela inteira em
 * rescueCountdownWarningAt. Informação constante fica no relógio do topo.
 */
export function rescueCountdownAlertAt(remainingSeconds) {
  const remaining = Number(remainingSeconds);
  if (!Number.isFinite(remaining) || remaining <= 0) return null;
  const span = RESCUE_COUNTDOWN_ALERT.seconds;
  if (remaining <= RESCUE_COUNTDOWN.sirenFromSeconds
    && remaining > RESCUE_COUNTDOWN.sirenFromSeconds - span) {
    return { id: 'rescue-final-10', text: RESCUE_COUNTDOWN_ALERT.at10Text };
  }
  if (remaining <= RESCUE_COUNTDOWN.flashFromSeconds
    && remaining > RESCUE_COUNTDOWN.flashFromSeconds - span) {
    return { id: 'rescue-final-30', text: RESCUE_COUNTDOWN_ALERT.at30Text };
  }
  return null;
}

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

export const ARUKHEEA_WINNER_LIMIT = 4; // um esquadrão: os melhores sobreviventes

/**
 * Cânone de vitória (Lucas, 2026-12-26, corrigindo a leitura invertida):
 * - primeiros mundos: basta sobreviver e ser resgatado a tempo;
 * - Arukheea: sobreviver/resgatar NÃO basta — vencem só os melhores
 *   sobreviventes entre os resgatados. Os demais sobrevivem sem vitória.
 */
export function extractionOutcomeModeFor(worldId) {
  return worldId === 'Arukheea' ? 'best_survivors' : 'survive';
}

export function extractionOutcomeFor(worldId, actors = [], extractedIds = null) {
  const extracted = (actors ?? []).filter((a) => a?.extractedOut);
  const survivorIds = extracted.map((a) => a.id);
  const mode = extractionOutcomeModeFor(worldId);
  if (mode === 'survive') return Object.freeze({ mode, survivorIds, winnerIds: [...survivorIds] });
  const order = new Map((extractedIds ?? survivorIds).map((id, i) => [id, i]));
  const ranked = [...extracted].sort((a, b) =>
    (b.kills ?? 0) - (a.kills ?? 0)
    || (b.xp ?? 0) - (a.xp ?? 0)
    || ((b.life ?? 0) + (b.armor ?? 0)) - ((a.life ?? 0) + (a.armor ?? 0))
    || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
    || String(a.id).localeCompare(String(b.id)));
  return Object.freeze({
    mode,
    survivorIds,
    winnerIds: ranked.slice(0, ARUKHEEA_WINNER_LIMIT).map((a) => a.id),
  });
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
 * Drone de extração MILITAR (veredito do Lucas 2026-12-22: "parece que os
 * jogadores são abduzidos"). Causa da leitura alienígena, medida no #587:
 * caixa de 1,5 m + 4 discos brilhantes na cor do mundo, drone GIRANDO no
 * próprio eixo (rotation.y += 0,04/frame), feixe de luz cônico no pátio e
 * operativo levitando rígido a 0,8 m do drone, sem som. Extração militar
 * de verdade (guincho de resgate) é o oposto: aeronave pesada PAIRA alto,
 * o cabo desce até o operativo, ele se prende na cinta e sobe PENDURADO
 * metros abaixo, balançando com peso, sob downwash e barulho de rotor.
 *
 * Pose pura do canal (progresso 0..1), determinística (zero Math.random —
 * offline e online leem o mesmo extractT do snapshot e veem o mesmo):
 * - descend (0–35%): drone desce de 18 m e paira a ~8 m, inclinado na
 *   frenagem, cabo recolhido no guincho;
 * - hook (35–55%): pairando, o guincho SOLTA o cabo — o gancho desce até
 *   o peito do operativo (1,55 m), a cinta aparece e ele segura nela;
 * - lift (55–100%): cabo TAUTO de ~5,6 m, operativo sobe pendurado até
 *   10 m com balanço de pêndulo e atraso de peso; drone sobe junto,
 *   mantendo a distância — nunca colado na cabeça dele.
 * Regras: janela de resgate 120 s, canal 4 s, pátio 16 m.
 */
export const EXTRACTION_DRONE = Object.freeze({
  hoverY: 7.2,        // altura de pairagem sobre o operativo (m)
  cableTaut: 5.65,    // cabo esticado guincho→cinta (m)
  harnessY: 1.55,     // ponto de engate no peito do operativo (m)
  actorLiftMax: 10,   // operativo retirado a 10 m no fim do canal
  rotorAudibleM: 95,  // alcance do som de rotor ancorado
});

export function dronePose(progress) {
  const p = Math.max(0, Math.min(1, progress ?? 0));
  const smooth = (k) => k * k * (3 - 2 * k);
  const D = EXTRACTION_DRONE;
  // Balanço de pêndulo determinístico: cresce quando o peso sai do chão.
  const swayAmp = p < 0.55 ? 0.12 : 0.12 + 0.55 * smooth((p - 0.55) / 0.45);
  const swayX = Math.sin(p * 19.0) * swayAmp;
  const swayZ = Math.cos(p * 15.3) * swayAmp * 0.7;
  if (p < 0.35) {
    const k = smooth(p / 0.35);
    const droneY = 18 + (8 - 18) * k;
    return {
      phase: 'descend', droneY, actorLift: 0,
      cable: 0.7, hookY: droneY - 0.7, cableTautK: 0,
      harnessK: 0, gripK: 0,
      swayX, swayZ, actorSwayX: 0, actorSwayZ: 0,
      tiltX: 0.16 * Math.sin(k * Math.PI), tiltZ: swayX * 0.05,
      rotor: 0.75 + 0.25 * k, downwash: k * k,
    };
  }
  if (p < 0.55) {
    const k = smooth((p - 0.35) / 0.2);
    const droneY = 8 + (D.hoverY - 8) * k;
    const cable = 0.7 + (D.cableTaut - 0.7) * k;
    return {
      phase: 'hook', droneY, actorLift: 0,
      cable, hookY: droneY - cable, cableTautK: k,
      harnessK: k, gripK: smooth(Math.max(0, (k - 0.55) / 0.45)),
      swayX, swayZ, actorSwayX: 0, actorSwayZ: 0,
      tiltX: 0.03 * Math.sin(p * 22), tiltZ: swayX * 0.06,
      rotor: 1, downwash: 1,
    };
  }
  const k = smooth((p - 0.55) / 0.45);
  // Peso: sai do chão devagar (cabo tensiona), depois acelera a subida.
  const lift = D.actorLiftMax * (k * k * (3 - 2 * k));
  const droneY = D.hoverY + lift;
  return {
    phase: 'lift', droneY, actorLift: lift,
    cable: D.cableTaut, hookY: droneY - D.cableTaut, cableTautK: 1,
    harnessK: 1, gripK: 1,
    swayX, swayZ,
    // operativo atrasa o pêndulo do drone (massa pendurada, não levitação)
    actorSwayX: Math.sin(p * 19.0 - 0.9) * swayAmp * 1.15,
    actorSwayZ: Math.cos(p * 15.3 - 0.9) * swayAmp * 0.8,
    tiltX: 0.05 * Math.sin(p * 17), tiltZ: swayX * 0.07,
    rotor: 1 + 0.18 * Math.sin(k * Math.PI), // motor força sob carga
    downwash: Math.max(0.15, 1 - lift / 12),
  };
}

/**
 * Perfil puro do som de rotor ancorado no drone: ganho cai com a distância
 * (silêncio real além do alcance), frequência de batida das pás e corpo
 * grave sobem com a carga (lift). O GameAudio só sintetiza este perfil.
 */
export function droneRotorProfile(distance = 0, load = 1) {
  const d = Math.max(0, Number(distance) || 0);
  const audible = EXTRACTION_DRONE.rotorAudibleM;
  if (d >= audible) return { gain: 0, chopHz: 0, bodyHz: 0, audible: false };
  const att = Math.pow(1 - d / audible, 1.5);
  const L = Math.max(0.5, Math.min(1.3, Number(load) || 1));
  return {
    gain: Math.min(0.85, 0.8 * att * L),
    chopHz: 26 * L,          // batida das 4 pás (Hz)
    bodyHz: 82 * L,          // corpo grave do motor
    audible: true,
  };
}

/**
 * Apache de resgate de Arukheea (Lucas 2026-12-26) — pose pura do canal,
 * adaptada, não copiada do drone: aeronave pesada não paira a 7 m sobre a
 * cabeça. Aproxima de 26 m inclinada de frente (nariz baixo na frenagem),
 * paira a 13 m, o guincho lateral solta o cabo até a cinta no peito, o
 * operativo sobe pendurado com pêndulo maior e downwash mais forte, e no
 * fim do canal o Apache acelera PRA FRENTE e sobe com ele (forward) —
 * leitura de extração militar, não de elevador. Determinística (zero
 * Math.random): offline e online leem o mesmo extractT e veem o mesmo.
 * Regras reconciliadas: janela 120 s, canal 4 s, pátio 16 m, um Apache por
 * operativo em canal, canais simultâneos mantidos. O Apache não é alvo
 * nem arma e não tem colisor em voo — impedir o rival segue sendo atirar
 * no rival.
 */
export const EXTRACTION_APACHE = Object.freeze({
  approachY: 26,      // altura de aproximação (m)
  hoverY: 13,         // pairagem sobre o operativo (m) — drone: 7,2
  cableTaut: 11.45,   // cabo esticado guincho→cinta (hoverY − harnessY)
  harnessY: 1.55,     // ponto de engate no peito do operativo (m)
  actorLiftMax: 12,   // operativo retirado a 12 m no fim do canal
  forwardMax: 14,     // avanço na saída (m) — acelera pra frente subindo
  rotorAudibleM: 160, // aeronave pesada se ouve de longe (aviso tático)
});

export function apachePose(progress) {
  const p = Math.max(0, Math.min(1, progress ?? 0));
  const smooth = (k) => k * k * (3 - 2 * k);
  const A = EXTRACTION_APACHE;
  // Pêndulo maior que o do drone: massa pendurada sob aeronave pesada.
  const swayAmp = p < 0.55 ? 0.18 : 0.18 + 0.85 * smooth((p - 0.55) / 0.45);
  const swayX = Math.sin(p * 15.0) * swayAmp;
  const swayZ = Math.cos(p * 12.1) * swayAmp * 0.7;
  const base = { vehicle: 'apache', swayX, swayZ, forward: 0 };
  if (p < 0.35) {
    const k = smooth(p / 0.35);
    const vehicleY = A.approachY + (A.hoverY + 1.5 - A.approachY) * k;
    return {
      ...base, phase: 'descend', vehicleY, droneY: vehicleY, actorLift: 0,
      cable: 0.9, hookY: vehicleY - 0.9, cableTautK: 0,
      harnessK: 0, gripK: 0, actorSwayX: 0, actorSwayZ: 0,
      // nariz baixo na frenagem da aproximação (frente +Z: tiltX+ baixa o nariz)
      tiltX: 0.22 * Math.sin(k * Math.PI), tiltZ: swayX * 0.04,
      rotor: 0.8 + 0.2 * k, downwash: 1.25 * k * k,
    };
  }
  if (p < 0.55) {
    const k = smooth((p - 0.35) / 0.2);
    const vehicleY = A.hoverY + 1.5 * (1 - k);
    const cable = 0.9 + (A.cableTaut - 0.9) * k;
    return {
      ...base, phase: 'hook', vehicleY, droneY: vehicleY, actorLift: 0,
      cable, hookY: vehicleY - cable, cableTautK: k,
      harnessK: k, gripK: smooth(Math.max(0, (k - 0.55) / 0.45)),
      actorSwayX: 0, actorSwayZ: 0,
      tiltX: 0.04 * Math.sin(p * 18), tiltZ: swayX * 0.05,
      rotor: 1, downwash: 1.25,
    };
  }
  const k = smooth((p - 0.55) / 0.45);
  const lift = A.actorLiftMax * (k * k * (3 - 2 * k));
  const vehicleY = A.hoverY + lift;
  return {
    ...base, phase: 'lift', vehicleY, droneY: vehicleY, actorLift: lift,
    cable: A.cableTaut, hookY: vehicleY - A.cableTaut, cableTautK: 1,
    harnessK: 1, gripK: 1,
    actorSwayX: Math.sin(p * 15.0 - 0.9) * swayAmp * 1.15,
    actorSwayZ: Math.cos(p * 12.1 - 0.9) * swayAmp * 0.8,
    // saída: acelera pra frente (forward cresce com k²) com o nariz baixo
    forward: A.forwardMax * k * k,
    tiltX: 0.2 * k + 0.04 * Math.sin(p * 14), tiltZ: swayX * 0.06,
    rotor: 1 + 0.22 * Math.sin(k * Math.PI), // motor força sob carga
    downwash: Math.max(0.2, 1.25 - lift / 11),
  };
}

/**
 * Perfil puro do som do Apache: batida mais grave e lenta que o drone e
 * alcance maior — aeronave pesada denuncia a extração de longe, coerente
 * com o combate valendo na fase. Silêncio real além do alcance.
 */
export function apacheRotorProfile(distance = 0, load = 1) {
  const d = Math.max(0, Number(distance) || 0);
  const audible = EXTRACTION_APACHE.rotorAudibleM;
  if (d >= audible) return { gain: 0, chopHz: 0, bodyHz: 0, audible: false };
  const att = Math.pow(1 - d / audible, 1.2);
  const L = Math.max(0.5, Math.min(1.3, Number(load) || 1));
  return {
    gain: Math.min(0.95, 0.92 * att * L),
    chopHz: 13.5 * L,        // batida lenta das pás do rotor principal
    bodyHz: 48 * L,          // corpo grave de turbina/aeronave pesada
    audible: true,
  };
}

/** Perfil de rotor pelo veículo da zona (default drone — outros mundos). */
export function rotorProfileFor(vehicle, distance = 0, load = 1) {
  return vehicle === 'apache'
    ? apacheRotorProfile(distance, load)
    : droneRotorProfile(distance, load);
}
