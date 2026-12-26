import { matchDurationSecondsFor } from './scenarios.js';

// Khaaos Run — Fase 61: ZONA SEGURA NO CÂNON DE CADA MUNDO (fim do anel genérico).
// ==============================================================================
// Problema: a sim fechava o anel com um schedule ÚNICO para os 5 mundos
// (pulsos de 45 s, raio 168−30×pulso, dano (4+1.4×pulso)×mult) — a "zona
// segura" não obedecia à especificação oficial de cada cenário
// (shared/worlds.ts safeZonePhases) e a parede era sempre a mesma grade
// amarela, que não é o visual canônico de nenhum mundo.
//
// Cânon (SSOT = shared/worlds.ts): 5 fases; CIGKV = 3 h (instrução),
// W1–W4 = ring de 7 min + resgate de 2 min (Lucas, 2026-12-26).
//   CIGKV     "Calibração Inicial → Colapso ZU"           1000→700→450→220→60  dps 1/2/5/10/20
//   Barburhen "Anel Industrial → Colapso da Refinaria"    1500→1000→600→300→50 dps 1/2/5/10/20
//   Priadus   "Neblina Crescente → Coração do Templo"     1750→1200→750→380→60 dps 1.5/3/6/12/25
//   Ckesalth  "Duna Exterior → Vila Sombria Suffocada"    2000→1350→800→400→65 dps 2/4/8/15/30
//   Arukheea  "Maré Baixa → Prisão do Sol da Noite"       2250→1500→900→450→70 dps 2.5/5/10/18/40
//
// O mapa do runtime é uma arena condensada (WORLD.size 400 na escala 1×,
// anel inicial 170), então os raios oficiais são projetados PRESERVANDO A
// FRAÇÃO DO RAIO CANÔNICO de cada fase sobre a janela jogável [floor, start]
// do mundo — a janela escala com a Fase 12 (CIGKV 5× área ⇒ [94, 380]):
//   arena_i = floor_mundo + (raioOficial_i / raioOficial_0) × (start_mundo − floor_mundo)
// O DPS é o número OFICIAL por fase (sem multiplicador legado) — o contraste
// entre mundos (W4 colapsa a 40 dps vs CIGKV 20) vem do cânon.
//
// Encolhimento CONTÍNUO dentro da fase (como no servidor MatchFlow):
// radiusFrom → radiusTo por smoothstep da fase — a zona segura DIMINUI sem
// saltos, e o centro deriva em passos de fase para o setor canônico do mundo.
//
// Headless-safe: puro e determinístico (zero THREE, zero Math.random).
export const PHASE_COUNT = 5;
export const RING_TOTAL_SECONDS = 420; // W1–W4: teto de 7 min do ring
// Curva das fases: respira para loot/posicionamento no início e aperta no
// fecho. A aceleração por sobreviventes (abaixo) só encurta o relógio de
// parede — o teto contratual continua 420 s de schedule.
export const RING_PHASE_SECONDS = Object.freeze([105, 95, 85, 75, 60]);
export const PHASE_SECONDS = RING_TOTAL_SECONDS / PHASE_COUNT; // média W1–W4 (84 s)
export const TOTAL_SECONDS = RING_TOTAL_SECONDS;
export const ARENA_RING_START = 170;  // raio inicial do anel na arena runtime (escala 1×)
export const ARENA_RING_FLOOR = 42;   // colapso final (mesmo piso do runtime F42, escala 1×)

export function phaseDurationsFor(scenarioId) {
  const worldId = normalizeWorldId(scenarioId);
  if (worldId === 'CIGKV') return Object.freeze(Array(PHASE_COUNT).fill(2160));
  return RING_PHASE_SECONDS;
}

/** Duração média da fase (compatibilidade); a curva real é phaseDurationsFor. */
export function phaseSecondsFor(scenarioId) {
  return matchDurationSecondsFor(scenarioId) / PHASE_COUNT;
}

/**
 * Ritmo do ring por sobreviventes em campo (W1–W4). Partida cheia respira;
 * conforme o campo esvazia, o schedule avança mais rápido e força o fecho.
 * Com 13 vivos (teste do Lucas) o teto de parede cai para 300 s.
 */
export function ringPaceForAlive(scenarioId, alive) {
  if (normalizeWorldId(scenarioId) === 'CIGKV') return 1;
  const n = Number.isFinite(alive) ? Math.max(0, Math.floor(alive)) : 100;
  if (n > 35) return 1;
  if (n > 25) return 1.12;
  if (n > 15) return 1.25;
  if (n > 8) return 1.4;
  if (n > 4) return 1.6;
  return 1.85;
}

export function advanceRingElapsed(scenarioId, elapsed, dt, alive) {
  const base = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  return base + step * ringPaceForAlive(scenarioId, alive);
}

export function totalSecondsFor(scenarioId) {
  return matchDurationSecondsFor(scenarioId);
}

// Fase 12 — ESCALA 5× (área) por mundo: fator de ÁREA por mundo (1 = escala
// original). O fator LINEAR é √área (5× área ⇒ raio ×√5 ≈ 2,236). CIGKV é o
// piloto (5, PR #461); Barburhen entra na Fase 12.1 (5); Priadus entra na
// Fase 12.2 (5); Ckesalth entra na Fase 12.3 (5); Arukheea fecha a série na
// Fase 12.4 (5) — os cinco mundos em 5× área. SSOT única: todo
// raio/distância que depende da escala deriva daqui — nunca hardcode
// 380/94/335 em outro módulo.
export const WORLD_AREA_SCALE = Object.freeze({ CIGKV: 5, Barburhen: 5, Priadus: 5, Ckesalth: 5, Arukheea: 5 });
/** Fator LINEAR de escala do mundo (√área): os cinco mundos ≈ 2,236. */
export function linearScaleFor(worldId) {
  const key = normalizeWorldId(worldId);
  return Math.sqrt(WORLD_AREA_SCALE[key] ?? 1);
}
/** Raio inicial do anel na arena do mundo (170 × linear; CIGKV = 380). */
export function arenaRingStartFor(worldId) {
  return Math.round(ARENA_RING_START * linearScaleFor(worldId));
}
/** Piso de colapso do anel na arena do mundo (42 × linear; CIGKV = 94). */
export function arenaRingFloorFor(worldId) {
  return Math.round(ARENA_RING_FLOOR * linearScaleFor(worldId));
}

// Cânon por mundo — verbatim de shared/worlds.ts safeZonePhases (nome, raio em
// metros, dano por segundo). Qualquer mudança no contrato vira falha no
// teste de paridade tests/official/safezone-parity.test.ts.
export const CANON_PHASES = Object.freeze({
  CIGKV: Object.freeze([
    Object.freeze({ name: 'Calibração Inicial', radiusMeters: 1000, dps: 1.0 }),
    Object.freeze({ name: 'Compressão Alfa', radiusMeters: 700, dps: 2.0 }),
    Object.freeze({ name: 'Compressão Beta', radiusMeters: 450, dps: 5.0 }),
    Object.freeze({ name: 'Fechamento Crítico', radiusMeters: 220, dps: 10.0 }),
    Object.freeze({ name: 'Colapso ZU', radiusMeters: 60, dps: 20.0 }),
  ]),
  Barburhen: Object.freeze([
    Object.freeze({ name: 'Anel Industrial 1', radiusMeters: 1500, dps: 1.0 }),
    Object.freeze({ name: 'Anel Industrial 2', radiusMeters: 1000, dps: 2.0 }),
    Object.freeze({ name: 'Anel Ácido 3', radiusMeters: 600, dps: 5.0 }),
    Object.freeze({ name: 'Anel Térmico 4', radiusMeters: 300, dps: 10.0 }),
    Object.freeze({ name: 'Colapso da Refinaria', radiusMeters: 50, dps: 20.0 }),
  ]),
  Priadus: Object.freeze([
    Object.freeze({ name: 'Neblina Crescente 1', radiusMeters: 1750, dps: 1.5 }),
    Object.freeze({ name: 'Neblina Crescente 2', radiusMeters: 1200, dps: 3.0 }),
    Object.freeze({ name: 'Esporos Densos 3', radiusMeters: 750, dps: 6.0 }),
    Object.freeze({ name: 'Floresta Sufocante 4', radiusMeters: 380, dps: 12.0 }),
    Object.freeze({ name: 'Coração do Templo', radiusMeters: 60, dps: 25.0 }),
  ]),
  Ckesalth: Object.freeze([
    Object.freeze({ name: 'Duna Exterior 1', radiusMeters: 2000, dps: 2.0 }),
    Object.freeze({ name: 'Duna Exterior 2', radiusMeters: 1350, dps: 4.0 }),
    Object.freeze({ name: 'Areia Movediça 3', radiusMeters: 800, dps: 8.0 }),
    Object.freeze({ name: 'Refinaria em Chamas 4', radiusMeters: 400, dps: 15.0 }),
    Object.freeze({ name: 'Vila Sombria Suffocada', radiusMeters: 65, dps: 30.0 }),
  ]),
  Arukheea: Object.freeze([
    Object.freeze({ name: "Maré Baixa 1", radiusMeters: 2250, dps: 2.5 }),
    Object.freeze({ name: "Maré Baixa 2", radiusMeters: 1500, dps: 5.0 }),
    Object.freeze({ name: "Tromba d'água 3", radiusMeters: 900, dps: 10.0 }),
    Object.freeze({ name: 'Tsunami Iminente 4', radiusMeters: 450, dps: 18.0 }),
    Object.freeze({ name: 'Prisão do Sol da Noite', radiusMeters: 70, dps: 40.0 }),
  ]),
});

/** Fração canônica do raio (raio da fase / raio da fase 0) — 1 → ~0.03-0.06. */
export function canonFraction(worldId, phaseIndex) {
  const phases = CANON_PHASES[worldId] ?? CANON_PHASES.CIGKV;
  const r0 = phases[0]?.radiusMeters ?? 1;
  const r = phases[phaseIndex]?.radiusMeters ?? r0;
  return r0 > 0 ? r / r0 : 1;
}

/** Raio de ARENA projetado da fração canônica sobre [floor, start]. */
export function arenaRadiusFor(worldId, phaseIndex) {
  const f = canonFraction(worldId, phaseIndex);
  return arenaRingFloorFor(worldId) + f * (arenaRingStartFor(worldId) - arenaRingFloorFor(worldId));
}

/**
 * Schedule de zona segura: 5 fases com duração do cenário, raio de arena, dps
 * oficial e nome canônico. `radiusFrom` = raio de abertura da fase (igual ao
 * alvo da fase anterior) — o anel desliza contínuo dentro da fase.
 */
export function scheduleFor(scenarioId) {
  const worldId = normalizeWorldId(scenarioId);
  const canon = CANON_PHASES[worldId] ?? CANON_PHASES.CIGKV;
  const durations = phaseDurationsFor(worldId);
  let startAt = 0;
  return canon.map((c, i) => {
    const seconds = durations[i];
    const phase = Object.freeze({
      index: i,
      name: c.name,
      seconds,
      radius: arenaRadiusFor(worldId, i),
      radiusFrom: i === 0 ? arenaRingStartFor(worldId) : arenaRadiusFor(worldId, i - 1),
      dps: c.dps,
      startAt,
      endAt: startAt + seconds,
    });
    startAt += seconds;
    return phase;
  });
}

export function normalizeWorldId(value) {
  const v = String(value ?? '').trim().toLowerCase();
  if (v === 'barburhen' || v === 'w1') return 'Barburhen';
  if (v === 'priadus' || v === 'w2') return 'Priadus';
  if (v === 'ckesalth' || v === 'w3') return 'Ckesalth';
  if (v === 'arukheea' || v === 'w4') return 'Arukheea';
  return 'CIGKV';
}

const smooth = (k) => k * k * (3 - 2 * k);

/**
 * Estado do anel no instante `elapsed` (segundos de COMBATE):
 * { index, name, dps, radius (interpolado contínuo), phaseProgress }.
 * Depois da última fase o anel fica no raio de colapso com o dps final.
 */
export function phaseStateAt(schedule, elapsed) {
  if (!Array.isArray(schedule) || !schedule.length) return null;
  const e = Math.max(0, Number.isFinite(elapsed) ? elapsed : 0);
  const last = schedule[schedule.length - 1];
  if (e >= last.endAt) {
    return { index: last.index, name: last.name, dps: last.dps, radius: last.radius, radiusFrom: last.radiusFrom, radiusTo: last.radius, phaseProgress: 1, active: false };
  }
  const idx = Math.max(0, schedule.findIndex((phase) => e < phase.endAt));
  const ph = schedule[idx];
  const local = e - ph.startAt;
  const phaseSeconds = ph.seconds ?? PHASE_SECONDS;
  const progress = Math.max(0, Math.min(1, local / phaseSeconds));
  const radius = ph.radiusFrom + (ph.radius - ph.radiusFrom) * smooth(progress);
  return { index: ph.index, name: ph.name, dps: ph.dps, radius, radiusFrom: ph.radiusFrom, radiusTo: ph.radius, phaseProgress: progress, active: true };
}

/**
 * Deriva do centro do anel para o setor canônico do mundo em PASSOS DE FASE
 * (0, ¼, ½, ¾, 1 do caminho até ringFinal) — o anel FECHA SOBRE o setor
 * canônico (README, dinâmica de cada mundo).
 */
export function centerDrift(scenario, phaseIndex) {
  const fin = scenario?.ringFinal;
  if (!fin) return null;
  const k = Math.max(0, Math.min(1, phaseIndex / (PHASE_COUNT - 1)));
  // Trem nos 4 mundos (decisão 09-12) — normaliza -0 para +0: na fase 0,
  // k = 0 e um ringFinal.z negativo produz -95 * 0 = -0, que é igual a 0
  // em quase tudo (JSON, Math.abs, <) mas FALHA em assert.equal/Object.is.
  // Antes só o CIGKV passava pelo passo de desbloqueio do trem antes dos
  // testes lerem o centro; agora os 4 mundos passam, e o centro do anel
  // nascia -0 em Arukheea/Ckesalth. `v + 0` normaliza sem mudar nenhum valor.
  return { x: fin.x * k + 0, z: fin.z * k + 0 };
}

// ---------- Chuva ácida × safe zone (rebase pós-#519) ---------------------
// A exposição de apresentação (visual/áudio, cortina na borda) é SSOT em
// hazards3d.acidRainExposureAt (#519, preservada). O DANO é binário como o
// do anel: só fere quem está FORA da safe zone e não a bordo — sim3d (#519)
// e servidor room3d (paridade, gap do #519) compartilham esta pergunta.
/** true se (x,z) está FORA da safe zone (área de risco). Ring inválido → false. */
export function isOutsideSafeZone(x, z, ring) {
  if (!ring || !Number.isFinite(ring.radius) || ring.radius < 0) return false;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return Math.hypot(x - (ring.x ?? 0), z - (ring.z ?? 0)) > ring.radius;
}
