// Khaaos Run — Fase 35: performance adaptativa (DRS + auto-tier) — módulo PURO.
//
// Revisão PhD-level da otimização gráfica achou que o tier de qualidade
// (quality3d) é resolvido UMA vez por sessão: em combate pesado (24 atores +
// SSR + partículas + grama) o frametime colapsa e NADA reage até a próxima
// partida. Este módulo fecha o laço de controle em duas escalas:
//
//   1. DRS (Dynamic Resolution Scaling) — ajusta a ESCALA de resolução
//      (0.55..1.0 × pixelRatio do tier) a cada janela de dwell: descida
//      agressiva (overload dói AGORA), subida conservadora (recupera nitidez
//      só quando o orçamento folga SUSTENTADAMENTE — anti-oscilação).
//   2. Auto-tier — se mesmo no piso do DRS o frametime estoura o orçamento
//      de forma SUSTENTADA, desce o tier (high→medium→low), que reduz custo
//      ESTRUTURAL (sombras, SSR, densidade de grama/props no próximo mundo);
//      subida de tier exige folga longa — dwell assimétrico anti ping-pong.
//
// Tudo headless-testável (decisões puras sobre estados explícitos) — mesma
// disciplina dos módulos audiomix/gfxsettings. O main3d só APLICA as
// decisões (renderer.setPixelRatio / post.setSize / sombras / pós-FX).

/** Orçamento de frametime por tier (ms). high/medium miram 60 fps com folha
 * de 10% (15.0 ms); low aceita ~45 fps — touch prioriza bateria/térmica. */
export const BUDGET_MS = { low: 22, medium: 15, high: 15 };

/** Piso/teto da escala de resolução. 0.55 preserva legibilidade da UI de mira
 * (abaixo disso a crosshair serrilhaha em 1080p); teto 1.0 = nativo do tier. */
export const DRS_MIN = 0.55;
export const DRS_MAX = 1.0;

/** Overload: EMA acima de budget × 1.12 dispara descida — 12% de folha acima
 * do alvo evita reagir a ruído de ±1 frame. */
export const DRS_OVERLOAD_RATIO = 1.12;
/** Recuperação: EMA abaixo de budget × 0.82 SUSTENTADA sobe a escala. */
export const DRS_RECOVER_RATIO = 0.82;
/** Passos assimétricos: desce 12% de uma vez (resposta rápida), sobe 5%
 * (espalha a recuperação por várias janelas — nunca passa do ponto estável). */
export const DRS_STEP_DOWN = 0.12;
export const DRS_STEP_UP = 0.05;
/** Dwell entre mudanças: descida ≥0.9 s (máx ~1 mudança/s), subida ≥2.5 s. */
export const DRS_DWELL_DOWN_S = 0.9;
export const DRS_DWELL_UP_S = 2.5;
/** Sustentação exigida p/ cada direção (s). */
export const DRS_OVERLOAD_HOLD_S = 0.6;
export const DRS_RECOVER_HOLD_S = 2.5;

/** Auto-tier: com DRS no piso, EMA > budget × 1.35 por 6 s desce o tier;
 * subida exige EMA < budget × 0.65 por 20 s na escala máxima — um mundo
 * vazio não deve empurrar o tier pra cima no meio do combate seguinte. */
export const TIER_OVERLOAD_RATIO = 1.35;
export const TIER_RECOVER_RATIO = 0.65;
export const TIER_OVERLOAD_HOLD_S = 6;
export const TIER_RECOVER_HOLD_S = 20;
/** Dwell mínimo ENTRE mudanças de tier (s) — troca de tier reconfigura
 * sombras/pós-FX (custo pontual); evitar encadear trocas. */
export const TIER_DWELL_S = 10;

const TIERS_ORDER = ['low', 'medium', 'high'];

/** Monitor de frametime com EMA de constante de TEMPO (não de frames):
 * alpha = 1 − exp(−dt/τ), τ=0.5 s — igualmente estável a 30 e 144 Hz.
 * Aquecimento (30 primeiras amostras válidas) descarta hitches de carga de
 * mundo; dt > 0.5 s (aba em background) é descartado, não diluído. */
export class FrametimeMonitor {
  constructor({ tau = 0.5, warmupFrames = 30 } = {}) {
    this.tau = tau;
    this.warmupFrames = warmupFrames;
    this.reset();
  }
  reset() {
    this.ema = null;            // ms
    this.samples = 0;           // amostras válidas desde o reset
    this.spikes = 0;            // frames > budget×1.5 desde o reset (telemetria)
    this._overloadHold = 0;
    this._recoverHold = 0;
  }
  /** Alimenta com um dt (s) válido (0 < dt ≤ 0.5). Retorna a EMA (ms) ou null. */
  push(dt, budgetMs = 15) {
    const ms = dt * 1000;
    if (!Number.isFinite(ms) || ms <= 0 || ms > 500) return this.ema;
    this.samples += 1;
    const alpha = 1 - Math.exp(-dt / this.tau);
    this.ema = this.ema == null ? ms : this.ema + alpha * (ms - this.ema);
    if (ms > budgetMs * 1.5) this.spikes += 1;
    return this.ema;
  }
  get warmed() { return this.samples >= this.warmupFrames; }
  fps() { return this.ema == null ? null : 1000 / this.ema; }
}

/** Decisão DRS pura. `state` carrega os acumuladores de sustentação entre
 * frames ({ overloadHold, recoverHold, lastChangeAgo }); a função NUNCA
 * muta inputs — devolve { scale, changed, reason, state }. */
export function drsDecision({ emaMs, budgetMs = 15, scale = 1, state = {}, dt = 0 } = {}) {
  const overloadHold = (state.overloadHold ?? 0) + dt;
  const recoverHold = (state.recoverHold ?? 0) + dt;
  const lastChangeAgo = (state.lastChangeAgo ?? Infinity) + dt;
  const next = { overloadHold, recoverHold, lastChangeAgo };
  if (!Number.isFinite(emaMs) || emaMs == null) {
    return { scale, changed: false, reason: 'warmup', state: next };
  }
  const overloaded = emaMs > budgetMs * DRS_OVERLOAD_RATIO;
  const recovering = emaMs < budgetMs * DRS_RECOVER_RATIO;
  if (overloaded) { next.overloadHold = overloadHold; next.recoverHold = 0; }
  else if (recovering) { next.recoverHold = recoverHold; next.overloadHold = 0; }
  else { next.overloadHold = 0; next.recoverHold = 0; }
  // descida: sustentou overload E dwell de descida respeitado
  if (overloaded && overloadHold >= DRS_OVERLOAD_HOLD_S && lastChangeAgo >= DRS_DWELL_DOWN_S && scale > DRS_MIN) {
    const ns = Math.max(DRS_MIN, scale - DRS_STEP_DOWN);
    return { scale: ns, changed: ns !== scale, reason: 'overload', state: { overloadHold: 0, recoverHold: 0, lastChangeAgo: 0 } };
  }
  // subida: folga SUSTENTADA E dwell de subida respeitado
  if (recovering && recoverHold >= DRS_RECOVER_HOLD_S && lastChangeAgo >= DRS_DWELL_UP_S && scale < DRS_MAX) {
    const ns = Math.min(DRS_MAX, scale + DRS_STEP_UP);
    return { scale: ns, changed: ns !== scale, reason: 'recover', state: { overloadHold: 0, recoverHold: 0, lastChangeAgo: 0 } };
  }
  return { scale, changed: false, reason: overloaded ? 'overload-hold' : recovering ? 'recover-hold' : 'stable', state: next };
}

/** Decisão de tier pura. Só age quando o DRS já está no PISO (a alternativa
 * estrutural é o tier) — downgrade; ou folga longa na escala máxima — upgrade.
 * Devolve { tier, changed, reason, state } (estado: hold/dwell acumulados). */
export function tierDecision({ emaMs, budgetMs = 15, tier = 'high', drsScale = 1, state = {}, dt = 0 } = {}) {
  const idx = TIERS_ORDER.indexOf(tier);
  const overloadHold = (state.overloadHold ?? 0) + dt;
  const recoverHold = (state.recoverHold ?? 0) + dt;
  const lastChangeAgo = (state.lastChangeAgo ?? Infinity) + dt;
  const next = { overloadHold, recoverHold, lastChangeAgo };
  if (!Number.isFinite(emaMs) || emaMs == null) return { tier, changed: false, reason: 'warmup', state: next };
  const atFloor = drsScale <= DRS_MIN + 1e-6;
  const atCeil = drsScale >= DRS_MAX - 1e-6;
  const overloaded = emaMs > budgetMs * TIER_OVERLOAD_RATIO;
  const recovering = emaMs < budgetMs * TIER_RECOVER_RATIO;
  if (overloaded && atFloor) { next.overloadHold = overloadHold; } else { next.overloadHold = 0; }
  if (recovering && atCeil) { next.recoverHold = recoverHold; } else { next.recoverHold = 0; }
  // downgrade: overload sustentado NO PISO do DRS
  if (idx > 0 && next.overloadHold >= TIER_OVERLOAD_HOLD_S && lastChangeAgo >= TIER_DWELL_S) {
    return { tier: TIERS_ORDER[idx - 1], changed: true, reason: 'overload', state: { overloadHold: 0, recoverHold: 0, lastChangeAgo: 0 } };
  }
  // upgrade: folga sustentada NO TETO do DRS (jogador voltou pra máquina boa)
  if (idx < TIERS_ORDER.length - 1 && next.recoverHold >= TIER_RECOVER_HOLD_S && lastChangeAgo >= TIER_DWELL_S) {
    return { tier: TIERS_ORDER[idx + 1], changed: true, reason: 'recover', state: { overloadHold: 0, recoverHold: 0, lastChangeAgo: 0 } };
  }
  return { tier, changed: false, reason: next.overloadHold > 0 ? 'overload-hold' : next.recoverHold > 0 ? 'recover-hold' : 'stable', state: next };
}

/** Orçamento de frametime do tier. */
export function budgetFor(tier = 'high') { return BUDGET_MS[tier] ?? BUDGET_MS.high; }

/** Fase 2 — separa o dt da SIMULAÇÃO do dt da TELEMETRIA.
 * O loop do main3d clampava o dt em 0,1 s (100 ms) e alimentava o monitor
 * com o valor clampado: a EMA nunca passava de 100 ms, então o HUD de FPS
 * nunca lia menos que 10 FPS e o DRS/auto-tier não enxergavam o custo real
 * do frame — 100 ms e 250 ms pareciam o mesmo "10 FPS". A simulação segue
 * com o dt clampado (estabilidade), mas o monitor de frametime, o DRS e o
 * auto-tier recebem o dt REAL (até o descarte de 500 ms de aba em
 * background). Puro — testável headless. */
export const SIM_DT_CAP_S = 0.1;
export const PERF_DT_CAP_S = 0.5;
export function splitFrameDt(rawSeconds) {
  const raw = Number.isFinite(rawSeconds) ? Math.max(0, rawSeconds) : 0;
  return { simDt: Math.min(raw, SIM_DT_CAP_S), perfDt: Math.min(raw, PERF_DT_CAP_S) };
}

/** Limitador de taxa genérico (minimapa 30 Hz, telemetria HUD 2 Hz, apply do
 * DRS ≥150 ms). ready(now) só passa uma vez por intervalo. */
export class RateLimiter {
  constructor(intervalMs) { this.interval = intervalMs; this.last = -Infinity; }
  ready(now = performance.now()) {
    if (now - this.last >= this.interval) { this.last = now; return true; }
    return false;
  }
}

/** Medição opcional por fase do frame. Com enabled=false, start/end são no-op
 * e não chamam o relógio: o caminho padrão não paga o custo de instrumentação. */
export class FramePhaseMonitor {
  constructor({ enabled = false, clock = () => performance.now(), historySize = 120 } = {}) {
    this.enabled = !!enabled;
    this.clock = clock;
    this.historySize = Math.max(1, historySize | 0);
    this.samples = new Map();
    this.active = new Map();
  }
  start(name) {
    if (!this.enabled) return;
    this.active.set(name, this.clock());
  }
  end(name) {
    if (!this.enabled) return;
    const started = this.active.get(name);
    if (started == null) return;
    this.active.delete(name);
    const elapsed = Math.max(0, this.clock() - started);
    const values = this.samples.get(name) ?? [];
    values.push(elapsed);
    if (values.length > this.historySize) values.shift();
    this.samples.set(name, values);
  }
  measure(name, fn) {
    if (!this.enabled) return fn();
    this.start(name);
    try { return fn(); } finally { this.end(name); }
  }
  snapshot() {
    const out = {};
    for (const [name, values] of this.samples) {
      if (!values.length) continue;
      const sorted = [...values].sort((a, b) => a - b);
      const at = (q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1))];
      out[name] = {
        samples: values.length,
        totalMs: values.reduce((sum, value) => sum + value, 0),
        averageMs: values.reduce((sum, value) => sum + value, 0) / values.length,
        p95Ms: at(.95),
        lastMs: values[values.length - 1],
      };
    }
    return out;
  }
  reset() { this.samples.clear(); this.active.clear(); }
}

/** Scheduler de cadência para trabalho visual não autoritativo. A primeira
 * chamada sempre passa; chamadas seguintes passam após o intervalo definido. */
export class CadenceScheduler {
  constructor({ clock = () => performance.now() } = {}) {
    this.clock = clock;
    this.last = new Map();
  }
  ready(key, intervalMs, now = this.clock()) {
    const interval = Math.max(0, Number(intervalMs) || 0);
    const previous = this.last.get(key);
    if (previous != null && now - previous < interval) return false;
    this.last.set(key, now);
    return true;
  }
  reset(key) {
    if (key == null) this.last.clear();
    else this.last.delete(key);
  }
}

/** Plano de pós-FX por tier — única fonte de verdade usada pelo createPostFX.
 * Corrige o achado G2 da revisão: o main3d passava quality:'high' HARDCODED,
 * fazendo o tier MEDIUM pagar SSR completo (custo de GPU alto demais p/ o
 * ganho visual em telas de touch). SSR permanece exclusivo do high.
 *
 * Onda 2/A2 (Missão CIGKV, 2026-12-16) — o LOW deixou de ser render direto:
 * era o tier do moto g(100) (onde Lucas julga) e o único SEM grade nenhum
 * (sem contraste/saturação/vinheta/split-tone, céu/cor divergindo dos outros
 * tiers). O plano low é GRADE-ONLY de 1 passe fundido (grade + ACES + sRGB
 * no mesmo shader, 1 tap de textura, sem grão/sharpen/bloom/SAO/SSR) +
 * AO fake estrutural (saia de contato instanciada, 1 draw). Custo extra vs
 * render direto: 1 quad fullscreen + RT HalfFloat com MSAA 2× (preserva o
 * antialias que o canvas direto tinha) na resolução do tier×DRS.
 * Grade calibrado p/ o fim de tarde dourado do PR #556 (altas luzes quentes,
 * sombras azuis — dourado × sombra azul); se o #556 não mergear, recalibrar. */
export function postFxPlanFor(tier = 'high') {
  if (tier === 'high') return {
    ssr: true, bloomStrength: 0.24, grain: 0.018, sharpen: 0.16,
    ssao: { resolutionScale: .62, intensity: 1.35, scale: 7, bias: .12, kernelRadius: 18, minResolution: .0001, blurRadius: 5, blurStdDev: 3 },
    grade: { contrast: 1.035, saturation: 1.045, vignette: 0.23, highlightRollOff: 0.28, shadowTint: [0.93, 0.985, 1.06], highTint: [1.05, 1.0, 0.94] },
  };
  if (tier === 'medium') return {
    ssr: false, bloomStrength: 0.18, grain: 0.012, sharpen: 0.12,
    ssao: { resolutionScale: .42, intensity: .95, scale: 5, bias: .16, kernelRadius: 12, minResolution: .0002, blurRadius: 3, blurStdDev: 2 },
    grade: { contrast: 1.035, saturation: 1.045, vignette: 0.23, highlightRollOff: 0.28, shadowTint: [0.93, 0.985, 1.06], highTint: [1.05, 1.0, 0.94] },
  };
  // low (moto g(100)): 1 passe de grade fundido + AO fake; NADA de SAO/bloom/SSR.
  // Contraste/saturação só um degrau acima do medium: em espaço linear o
  // grade morde forte — a 1ª calibração (1,07/1,09) avermelhou o chão do
  // fim de tarde dourado na captura; 1,045/1,055 mantém o punch sem virar
  // filtro. Legibilidade competitiva manda (vinheta contida).
  return {
    gradeOnly: true, ssr: false, bloomStrength: 0, grain: 0, sharpen: 0, ssao: null,
    samples: 2, // MSAA do RT — o render direto tinha antialias de canvas
    grade: { contrast: 1.045, saturation: 1.055, vignette: 0.26, highlightRollOff: 0.30, shadowTint: [0.925, 0.98, 1.065], highTint: [1.06, 1.0, 0.925] },
    fakeAo: { maxSkirts: 160, opacity: 0.5 },
  };
}
