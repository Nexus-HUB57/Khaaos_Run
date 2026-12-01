// Khaaos Run — Fase 69 — VALIDADOR ANTI-INVENÇÃO de planos de gráficos/cenários.
//
// Fecha o laço do pipeline de IA: o LLM-director (zu_asset_plan) PROPOË uma
// cadeia de ferramentas; este validador aceita o PLANO DE GEOMETRIA resultante
// (estação/contagens) e o confere contra as ZONAS CANÔNICAS derivadas da SSOT
// — nunca de opinião do modelo:
//
//   R-ST-01  grade-livre   — colunas/lampes/props FORA da grade de desembarque
//                            (platformSlotPose: ao longo ±8.1 × lateral ±10.8)
//   R-ST-02  corredor      — NADA obstrui o corredor do salto controlado
//                            (safeJumpPose: lateral até 7.85 m — anti-acidente)
//   R-ST-03  pé-direito    — cobertura ACIMA do envelope do trem (base ≥ 8.9 m:
//                            o viaduto + comboio passam sob a marquise — o trem
//                            vai até 8.75 (AC), zero interseção)
//   R-ST-04  doca          — pads de resgate SOBRE as poses reais de
//                            armorySlotPose (ao longo 12.6+2.2c × lateral 4.9)
//   R-ST-05  orçamento     — draw calls do cenário ≤ 12 (instancing pinado)
//   R-CT-01  contagens     — vagões 10 · lugares 10 · caixotes 6 (protocolo 10×10)
//   R-CT-02  tempos        — chegada 16 s · passo 5 s · grace 15 s (SSOT)
//
// Uso:
//   import { validateAssetPlan, STATION_RULES } from './validate.mjs';
//   validateAssetPlan({ kind: 'station', parts: [...], drawCalls: 12 });
import { ZU_TRAIN, COMBAT_UNLOCK_MS } from '../../src/shared/zuTrain.js';
import { ZU_ARMORY } from '../../src/shared/zuArmory.js';
import { ZU_STATION } from '../../src/game3d/station3d.js';

// Regras e zonas exportadas (testes pinam DAQUI e da estação — fonte única).
export const STATION_RULES = Object.freeze({
  GRID_ALONG: ZU_STATION.GRID_ALONG_MAX,
  GRID_LAT: ZU_STATION.GRID_LAT_MAX,
  CORRIDOR_LAT: ZU_STATION.CORRIDOR_LAT_MAX,
  PROPS_LAT_MIN: ZU_STATION.PROPS_LAT_MIN,
  HEADROOM_MIN: ZU_STATION.HEADROOM_MIN,
  DOCK_LAT: ZU_STATION.DOCK_LAT,
  DOCK_TOLERANCE_M: 1.2,
  DOCK_ALONG_FIRST: ((ZU_TRAIN.WAGON_CAPACITY - 1) / 2) * ZU_TRAIN.PLATFORM_SEAT_SPACING + ZU_ARMORY.SLOT_FIRST_ALONG_M, // 12.6
  DOCK_ALONG_STEP: ZU_ARMORY.SLOT_SPACING_M, // 2.2
  MAX_DRAW_CALLS: ZU_STATION.DRAW_CALLS,
});

const PROP_ROLES = new Set(['column', 'lamp', 'prop', 'bench', 'sign']);
const ROOF_ROLES = new Set(['roof', 'marquise']);
const PAD_ROLES = new Set(['pad']);

export function validateAssetPlan(plan) {
  const violations = [];
  const checked = [];
  const kind = plan?.kind;

  if (!plan || typeof plan !== 'object') {
    return { ok: false, kind: null, checked, violations: [{ rule: 'R-IN-00', msg: 'plano ausente ou não-objeto', ref: 'tools/zu-ai/validate.mjs' }] };
  }

  // ---------- kind 'station' — zonas canônicas da estação da chegada ----------
  if (kind === 'station') {
    const parts = Array.isArray(plan.parts) ? plan.parts : [];
    if (!parts.length) violations.push({ rule: 'R-IN-01', msg: 'estação sem partes (parts[])', ref: 'tools/zu-ai/validate.mjs' });
    checked.push('R-IN-01');

    parts.forEach((p, i) => {
      const lat = Number(p?.lat), along = Number(p?.along), y = Number(p?.y);
      if (![lat, along].every(Number.isFinite)) {
        violations.push({ rule: 'R-IN-02', msg: `parte[${i}] (${p?.role ?? '?'}) sem along/lat numéricos`, ref: 'tools/zu-ai/validate.mjs' });
        return;
      }
      // R-ST-01 — props fora da grade de desembarque
      if (PROP_ROLES.has(p.role) && Math.abs(lat) < STATION_RULES.PROPS_LAT_MIN) {
        violations.push({ rule: 'R-ST-01', msg: `prop "${p.role}" DENTRO da grade de desembarque (|lat| ${Math.abs(lat).toFixed(2)} < ${STATION_RULES.PROPS_LAT_MIN})`, expected: `|lat| >= ${STATION_RULES.PROPS_LAT_MIN}`, got: lat, ref: 'src/shared/zuTrain.js platformSlotPose' });
      }
      // R-ST-02 — corredor do salto controlado intocável
      if (PROP_ROLES.has(p.role) && Math.abs(lat) <= STATION_RULES.CORRIDOR_LAT) {
        violations.push({ rule: 'R-ST-02', msg: `prop "${p.role}" obstrui o CORREDOR DO SALTO CONTROLADO (lat ${lat.toFixed(2)} <= ${STATION_RULES.CORRIDOR_LAT})`, expected: `|lat| > ${STATION_RULES.CORRIDOR_LAT}`, got: lat, ref: 'src/shared/zuTrain.js safeJumpPose' });
      }
      // R-ST-03 — pé-direito da marquise
      if (ROOF_ROLES.has(p.role) && Number.isFinite(y) && y < STATION_RULES.HEADROOM_MIN) {
        violations.push({ rule: 'R-ST-03', msg: `cobertura "${p.role}" abaixo do pé-direito canônico (${y} < ${STATION_RULES.HEADROOM_MIN})`, expected: `y >= ${STATION_RULES.HEADROOM_MIN}`, got: y, ref: 'src/game3d/station3d.js HEADROOM_MIN' });
      }
      // R-ST-04 — pads da doca sobre as poses REAIS do resgate
      if (PAD_ROLES.has(p.role)) {
        const idx = Math.round((along - STATION_RULES.DOCK_ALONG_FIRST) / STATION_RULES.DOCK_ALONG_STEP);
        const snap = STATION_RULES.DOCK_ALONG_FIRST + idx * STATION_RULES.DOCK_ALONG_STEP;
        const dAlong = Math.abs(along - snap);
        const dLat = Math.abs(lat - STATION_RULES.DOCK_LAT);
        if (!(idx >= 0 && idx < ZU_ARMORY.CRATES) || dAlong > STATION_RULES.DOCK_TOLERANCE_M || dLat > STATION_RULES.DOCK_TOLERANCE_M) {
          violations.push({ rule: 'R-ST-04', msg: `pad[${i}] fora da faixa de resgate canônica (along ${along.toFixed(2)}, lat ${lat.toFixed(2)}) — poses reais: ao longo ${STATION_RULES.DOCK_ALONG_FIRST}+${STATION_RULES.DOCK_ALONG_STEP}·c × lateral ${STATION_RULES.DOCK_LAT}`, expected: `along ~ ${STATION_RULES.DOCK_ALONG_FIRST}+2.2c, lat ~ ${STATION_RULES.DOCK_LAT}`, got: { along, lat }, ref: 'src/shared/zuArmory.js armorySlotPose' });
        }
      }
    });
    checked.push('R-ST-01', 'R-ST-02', 'R-ST-03', 'R-ST-04');

    // R-ST-05 — orçamento de draw calls
    if (Number.isFinite(Number(plan.drawCalls)) && Number(plan.drawCalls) > STATION_RULES.MAX_DRAW_CALLS) {
      violations.push({ rule: 'R-ST-05', msg: `orçamento de draw calls excedido (${plan.drawCalls} > ${STATION_RULES.MAX_DRAW_CALLS})`, expected: `<= ${STATION_RULES.MAX_DRAW_CALLS}`, got: plan.drawCalls, ref: 'src/game3d/station3d.js DRAW_CALLS' });
    }
    checked.push('R-ST-05');
    return { ok: violations.length === 0, kind, checked, violations, canonical: { zones: STATION_RULES } };
  }

  // ---------- kind 'counts' — contagens/tempos contra a SSOT ----------
  if (kind === 'counts') {
    const c = plan.counts ?? {};
    const t = plan.timings ?? {};
    const expectC = { wagons: ZU_TRAIN.WAGONS, seatsPerWagon: ZU_TRAIN.WAGON_CAPACITY, crates: ZU_ARMORY.CRATES };
    const expectT = { arrivalMs: ZU_TRAIN.ARRIVAL_MS, wagonGapMs: ZU_TRAIN.WAGON_GAP_MS, graceS: ZU_TRAIN.GRACE_S };
    for (const [k, v] of Object.entries(expectC)) {
      if (c[k] !== undefined && Number(c[k]) !== v) violations.push({ rule: 'R-CT-01', msg: `contagem "${k}" = ${c[k]} ≠ canônico ${v}`, expected: v, got: c[k], ref: 'src/shared/zuTrain.js/zuArmory.js' });
    }
    for (const [k, v] of Object.entries(expectT)) {
      if (t[k] !== undefined && Number(t[k]) !== v) violations.push({ rule: 'R-CT-02', msg: `tempo "${k}" = ${t[k]} ≠ canônico ${v}`, expected: v, got: t[k], ref: 'src/shared/zuTrain.js' });
    }
    checked.push('R-CT-01', 'R-CT-02');
    return { ok: violations.length === 0, kind, checked, violations, canonical: { counts: expectC, timings: expectT, combatUnlockMs: COMBAT_UNLOCK_MS } };
  }

  return { ok: false, kind: kind ?? null, checked, violations: [{ rule: 'R-IN-03', msg: `kind desconhecido: "${kind ?? '(ausente)'}" — use 'station' ou 'counts'`, ref: 'tools/zu-ai/validate.mjs' }] };
}
