// Khaaos Run — Fase 42: BIOMECÂNICA DA PASSADA (stride-locked locomotion).
//
// Problema eliminado por este módulo: a fase da passada era função do RELÓGIO
// (sin(t·W)) — quando a velocidade mudava, os pés continuavam varrendo no
// ritmo antigo e PATINAVAM no chão ("foot skating"/moonwalk). Em avatares
// remotos era pior: speedNorm binário (.9/.15) + relógio compartilhado.
//
// Solução (padrão de estúdios AAA em locomoção procedural — stride/phase
// matching): a fase avança pelos METROS percorridos, com comprimento de
// passada calibrado pela velocidade suavizada (EWMA). Invariante central:
//
//     Δfase = 2π · distância / strideLength(velocidade)
//
//   → por construção, cadência × comprimento do passo = velocidade do corpo:
//   os pés aterrisam exatamente onde o corpo chega. Zero patinação em regime,
//   transição suave entre regimes (EWMA), teleporte nunca vira fase fantasma.
//
// Aterrissagens (heel strikes) são detectadas por cruzamento de fase — são o
// relógio físico do personagem: áudio de passos, poeira e VFX de impacto
// sincronizam NELE, não no relógio de parede.
//
// Tudo determinístico (sem Math.random), node-puro (sem THREE/document).

// velocidade base do sim (sim3d.js — `speed: 5.2` m/s; sprint ×1.42 ≈ 7.4)
export const SPEED_REF_MPS = 5.2;
// acima disto (m/s) é teleporte/respawn — NÃO integra passada.
// Teto físico do jogo: deriva de queda 5.2 × 2.6 (DROP_SPEED_MULT) = 13.5.
export const TELEPORT_MPS = 14;
// Sem eventos, todas as instâncias podem compartilhar esta lista imutável.
// Isso evita uma alocação por ator por frame na maior parte do tempo.
const EMPTY_GAIT_EVENTS = Object.freeze([]);

// comprimento da passada (m por ciclo completo = 2 passos). Calibrado para
// REPRODUZIR a cadência legada W = 8.6 + 2.2·speedNorm quando v = 5.2·sn:
//   strideLen = v · T(ciclo) = 5.2·sn · 2π / (8.6 + 2.2·sn)
// → transição visual perfeita do regime antigo para o novo (mesma cadência
// no cruise), monotônica, satura em sprint (anatomia: passada alonga mais
// que a cadência). Limites: 0.55 m (rastejar) a 4.2 m (sprint de elite).
export function strideLengthM(speedNorm) {
  const sn = Math.max(.05, Math.min(1.25, speedNorm || 0));
  const m = (SPEED_REF_MPS * sn) * (2 * Math.PI / (8.6 + 2.2 * sn));
  return Math.min(4.2, Math.max(.55, m));
}

// EWMA — suavização exponencial; alpha = fração do novo amostra por passo.
// Primeira amostra (prev não finito) é absorvida integralmente.
export function ewma(prev, x, alpha = .15) {
  if (!Number.isFinite(prev)) return x;
  return prev + (x - prev) * Math.min(1, Math.max(0, alpha));
}

// velocidade instantânea (m/s) → speedNorm do rig (0..1.25, sprint incl.)
export function speedNormFromMps(mps) {
  return Math.max(0, Math.min(1.25, (mps || 0) / SPEED_REF_MPS));
}

// estado inicial da passada de um ator (px/pz nulos → primeira amostra só
// ancora a referência, sem gerar deslocamento fantasma)
export const newGait = () => ({ phase: 0, speed: 0, px: null, pz: null, events: [], moveYaw: null, pendingDt: 0 });

/**
 * Avança a passada pelo DESLOCAMENTO REAL do avatar (frame a frame).
 * state: { phase, speed, px, pz, events } — mutado e retornado.
 * opts:  { x, z, dt, teleportMps? }
 * Efeito: phase ∝ distância integrada (invariante anti-patinação);
 * speed = EWMA da velocidade real normalizada (0..1.25);
 * events = heel strikes ['L'|'R', ...] cruzados NESTE frame.
 * Teleporte (> teleportMps): reinicia a referência SEM integrar fase.
 */
export function advanceGait(state, { x = 0, z = 0, dt = 1 / 60, teleportMps = TELEPORT_MPS, cadenceScale = 1 } = {}) {
  if (!Number.isFinite(state.px)) {          // primeira amostra: ancora
    state.px = x; state.pz = z;
    state.events = EMPTY_GAIT_EVENTS;
    return state;
  }
  const frameDt = Math.max(1e-3, dt);
  const dx = x - state.px, dz = z - state.pz;
  const dist = Math.hypot(dx, dz);
  // Simulação a 30 Hz + render a 60+ fps quantiza a posição: frames sem
  // deslocamento acumulam tempo e o salto seguinte divide pelo intervalo
  // real. Sem isto sprint virava falso teleporte e a fase congelava.
  if (dist <= 1e-6) {
    state.pendingDt = (state.pendingDt || 0) + frameDt;
    if (state.pendingDt > .25) {
      state.speed = ewma(state.speed, 0, 1 - Math.exp(-12 * frameDt));
      state.pendingDt = .25;
    }
    state.events = EMPTY_GAIT_EVENTS;
    return state;
  }
  const dtn = frameDt + (state.pendingDt || 0);
  state.pendingDt = 0;
  const v = dist / dtn;
  state.px = x; state.pz = z;
  if (v > teleportMps) {                     // teleporte/respawn: fase intacta
    state.moveYaw = null;
    state.events = EMPTY_GAIT_EVENTS;
    return state;
  }
  // Direção REAL do deslocamento na convenção do modelo (olha −Z local:
  // frente = (−sin yaw, −cos yaw) → yaw = atan2(−dx, −dz)). É o que o
  // corpo encara correndo sem mirar (Lucas 2026-12-21: strafe andava de
  // lado porque o corpo só encarava a mira). Deslocamento ínfimo não
  // redefine direção — ruído de interpolação não gira o avatar.
  if (dist > 1e-4) state.moveYaw = Math.atan2(-dx, -dz);
  const prev = state.phase;
  const snInst = speedNormFromMps(v);
  // Escala anatômica compartilha o relógio entre animação, heel strikes e áudio.
  const cadence = Math.max(.75, Math.min(1.25, Number.isFinite(cadenceScale) ? cadenceScale : 1));
  // EWMA alimenta a AMPLITUDE do rig (pose suave, sem estrobo)…
  // Task 66 — alpha INDEPENDENTE DE FPS (1−e^(−k·dt), k≈12/s preserva o
  // alpha .18 no render a 60 fps): em máquinas lentas a amplitude chegava
  // ao regime em ~1 s+ (pernas mais lentas que o chão → patinação sentida
  // na arrancada); agora converge em TEMPO fixo (~0,25 s) a qualquer fps.
  state.speed = ewma(state.speed, snInst, 1 - Math.exp(-12 * dtn));
  // …mas a GEOMETRIA do passo usa a velocidade INSTANTÂNEA: strideLen(v) é
  // a definição de zero patinação — os pés varrem o chão exatamente à
  // velocidade do corpo, frame a frame (aceleração incluída), e a cadência
  // nunca ultrapassa o regime de destino.
  state.phase = prev + (2 * Math.PI * dist * cadence) / strideLengthM(snInst);
  state.events = appendGaitEvents(prev, state.phase);
  return state;
}

/**
 * Aterrissagens (heel strikes) cruzando de prevPhase até phase, em ORDEM
 * CRONOLÓGICA. Esquerda toca em fase ≡ π/2 (perna à frente máxima → contato),
 * direita em ≡ 3π/2. Wrap-aware e multi-ciclo (lag alto conta os passos
 * perdidos e ainda os devolve na sequência real L→R→L→R).
 */
function nextStrikeAfter(prevPhase, mark, tau) {
  let next = prevPhase + (((mark - prevPhase) % tau) + tau) % tau;
  if (next <= prevPhase) next += tau;
  return next;
}

function appendGaitEvents(prevPhase, phase) {
  const TAU = 2 * Math.PI;
  if (!(phase > prevPhase)) return EMPTY_GAIT_EVENTS;
  // primeiro cruzamento de cada marca APÓS prevPhase — intervalo semi-aberto
  // (prev, phase]: strike exatamente no início pertence ao passo anterior;
  // strike exatamente no fim pertence a este intervalo.
  let nextL = nextStrikeAfter(prevPhase, Math.PI / 2, TAU);
  let nextR = nextStrikeAfter(prevPhase, (3 * Math.PI) / 2, TAU);
  if (nextL > phase && nextR > phase) return EMPTY_GAIT_EVENTS;
  const out = [];
  // intercalação por fase: avança sempre a marca mais próxima (prova de
  // ordem: a marca escolhida é ≤ a outra e o loop só entra com uma ≤ phase)
  while (nextL <= phase || nextR <= phase) {
    if (nextL <= nextR) { out.push('L'); nextL += TAU; }
    else { out.push('R'); nextR += TAU; }
  }
  return out;
}

/**
 * API pública de heel strikes mantida. advanceGait chama o mesmo helper
 * diretamente para evitar criar uma lista temporária a cada atualização.
 */
export function gaitEvents(prevPhase, phase) {
  const events = appendGaitEvents(prevPhase, phase);
  // A API pública historicamente devolve uma lista nova e mutável; somente o
  // caminho interno de advanceGait compartilha a lista vazia congelada.
  return events === EMPTY_GAIT_EVENTS ? [] : events;
}

/**
 * Delay de interpolação ADAPTATIVO (ms): base 110 + 2.2·jitter(EWMA) +
 * folga de RTT acima de 120 ms. Piso 95 ms (responsividade), teto 240 ms
 * (jogabilidade). Jitter alto → buffer mais fundo ANTES do stutter.
 */
export function adaptiveDelayMs({ jitterMs = 0, rttMs = 60 } = {}) {
  const jitterPad = 2.2 * Math.max(0, jitterMs);
  const rttPad = Math.max(0, (rttMs || 0) - 120) * .3;
  return Math.round(Math.min(240, Math.max(95, 110 + jitterPad + rttPad)));
}

// interpolação angular pelo arco MAIS CURTO (yaws nunca dão "volante" 360°)
export function angleLerp(a, b, t) {
  const TAU = 2 * Math.PI;
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * Math.min(1, Math.max(0, t));
}

// ---------- corpo × movimento + balanço dos braços (Lucas, 2026-12-21) ----------
// Veredito G100 BUILD c66b500: "quando corre para o lado, o avatar anda
// de lado e não vira na direção correta" + "balanço dos braços mais real
// e sincronizado". Causa: rotation.y = yaw da mira sempre, e armSwing
// ~0 armado. Gramática de combate (visual apenas — sim/mira intactas):
//   · sem mirar/atirar e em movimento: corpo vira p/ a direção real do
//     deslocamento (moveYaw da passada), passada coerente com o rumo;
//   · mirando (ADS) ou atirando: corpo segue a mira e o strafe vira
//     passada lateral/diagonal de verdade;
//   · parado: corpo na mira, nunca gira sozinho.
// Giro com constante de tempo própria (independente de FPS), arco curto.
export function bodyYawStep(prevYaw, { aimYaw = 0, moveYaw = null, speedNorm = 0, aiming = false, dt = 1 / 60 } = {}) {
  const prev = Number.isFinite(prevYaw) ? prevYaw : aimYaw;
  const moving = speedNorm > .12 && Number.isFinite(moveYaw);
  const target = (!aiming && moving) ? moveYaw : aimYaw;
  return angleLerp(prev, target, 1 - Math.exp(-10 * Math.max(1e-3, dt)));
}

// Balanço REAL dos braços travado na fase da passada: ombros em
// contrafase com a pelve/pernas (braço direito avança quando a perna
// esquerda avança — swing das pernas é sin(PH) em entities3d), cotovelos
// com atraso natural (fase deslocada). Amplitude cresce com a velocidade
// e com o sprint (arma baixa libera o balanço), encolhe mirando (ADS
// firma a arma) e zera parado — sem balanço fantasma no idle.
export function armSwingForGait({ phase = 0, speedNorm = 0, ads = false, sprintK = 0, crouch = false, prone = false } = {}) {
  const ph = Number.isFinite(phase) ? phase : 0;
  const sn = Math.max(0, Math.min(1.25, Number.isFinite(speedNorm) ? speedNorm : 0));
  if (sn <= .02 || prone) return { shoulderR: 0, shoulderL: 0, elbowR: 0, elbowL: 0 };
  const sk = Math.max(0, Math.min(1, sprintK || 0));
  let amp = .11 * sn + .12 * sk * sn;          // sprint: até ~.29 rad de ombro
  if (ads) amp *= .12;                          // mirando: arma firme
  if (crouch) amp *= .55;                      // agachado: balanço curto
  const s = Math.sin(ph);
  return {
    shoulderR: -amp * s,                       // contrafase c/ perna direita
    shoulderL: amp * s * .82,                  // suporte apoia a arma: balança menos
    elbowR: amp * .45 * Math.sin(ph - .55),    // cotovelo atrasa o ombro
    elbowL: amp * .38 * Math.sin(ph + Math.PI - .55),
  };
}

// ---------- vault + mantle: pose humanizada (Lucas, 2026-12-14) ----------
// "Movimentos sincronizados e humanizados: impulso, mãos no apoio, pernas
// recolhendo/passando, aterrissagem com absorção — sem deslize de boneco
// nem teleporte." Pose PURA por (kind, phase 0..1): a MESMA sequência roda
// no jogador, nos bots e nos remotos (phase vem do estado sincronizado),
// nos dois rigs (operativo procedural e humanoid GLB). Sem relógio, sem rng.
// Saídas em semântica do corpo (rad/m), consumidas pelos animadores:
//   hipDrop   quadril desce (carga do impulso / absorção) [m]
//   torsoPitch tronco inclina p/ frente sobre o apoio [rad]
//   armReachL/R mão busca o topo (0 = guarda, 1 = apoio plantado)
//   elbowL/R  flexão do cotovelo (puxada/empurrão)
//   hipFlexL/R coxa recolhe/passa sobre a borda [rad]
//   kneeL/R   joelho dobra [rad]
//   footL/R   ponta do pé procura apoio [rad]
//   headPitch olhar p/ o apoio e depois p/ frente [rad]
const _seg = (p, a, b) => { const k = Math.min(1, Math.max(0, (p - a) / (b - a))); return k * k * (3 - 2 * k); };
const _bell = (p, a, b, c, d) => _seg(p, a, b) * (1 - _seg(p, c, d));
export function climbPose(kind = 'vault', phase = 0) {
  const p = Math.min(1, Math.max(0, phase));
  const mantle = kind === 'mantle';
  // 1) impulso/carga: quadril desce e tronco carrega antes de sair do chão
  const load = _bell(p, 0, 0.14, 0.14, 0.34);
  // 2) apoio: mãos plantam no topo e seguram o peso (mantle segura mais)
  const support = mantle ? _bell(p, 0.1, 0.34, 0.72, 0.92) : _bell(p, 0.08, 0.3, 0.55, 0.82);
  // 3) passagem: quadril sobre a borda, perna de ataque passa primeiro
  const pass = _seg(p, mantle ? 0.45 : 0.35, mantle ? 0.85 : 0.8);
  // 4) absorção: aterrissagem com joelhos e quadril cedendo
  const absorb = _bell(p, 0.8, 0.93, 0.97, 1.15);
  const tuck = _bell(p, 0.18, 0.45, 0.7, 0.95); // pernas recolhidas no ar
  return {
    hipDrop: load * 0.14 + absorb * 0.16 + support * 0.05,
    torsoPitch: (load * 0.32 + support * (mantle ? 0.62 : 0.48)) * (1 - pass * 0.35) + absorb * 0.12,
    // mão esquerda planta cheia; direita guarda a arma (alcança menos)
    armReachL: support,
    armReachR: support * 0.55,
    elbowL: support * (mantle ? 1.15 : 0.7) + load * 0.3,
    elbowR: support * 0.5 + load * 0.3,
    // perna direita ataca a borda; esquerda recolhe e segue
    hipFlexR: tuck * (mantle ? 1.5 : 1.15) + pass * 0.35,
    hipFlexL: tuck * (mantle ? 1.25 : 0.95) - pass * 0.45,
    kneeR: tuck * (mantle ? 1.7 : 1.35) + absorb * 0.85,
    kneeL: tuck * (mantle ? 1.5 : 1.2) + absorb * 0.95,
    footR: support * 0.5 - absorb * 0.25,
    footL: support * 0.45 - absorb * 0.3,
    headPitch: support * 0.38 * (1 - pass * 0.7),
    load, support, pass, absorb,
  };
}
/** Absorção pós-escalada (climbLandT 0,3 s → 0): joelhos cedem e voltam. */
export function climbLandPose(landT = 0) {
  const k = Math.min(1, Math.max(0, landT / 0.3)); // 1 no toque → 0
  const bell = Math.sin(Math.PI * (1 - k) * 0.85 + 0.15);
  return { hipDrop: 0.13 * bell, knee: 0.8 * bell, torsoPitch: 0.22 * bell };
}
