// Khaaos Run — SISTEMA DE COMBATE (design aprovado Lucas + Ben57 AI-1).
//
// SSOT leve e PURA dos números de combate 3D: envelopes por arma (alcance
// máximo = vida do projétil, falloff, alcance audível), zonas de dano e
// redução de colete. Consumida por:
//   • sim3d.js   — deriva WEAPONS3D e re-exporta bulletDamage (autoridade offline)
//   • room3d.js  — mesma função de dano na sala online (paridade)
//   • audio3d.js — audibleRange por arma (som audível além do dano)
// Sem THREE/DOM: importável em Node e no servidor sem arrastar o render.
//
// DESIGN APROVADO:
//   vitalidade 100 · headshot ×2,5 · corpo ×1 · membros ×0,7
//   colete L1 −25% / L2 −40% / L3 −55% no corpo; capacete mesma tabela
//   na cabeça (Lucas 2026-12-27: nível 1 protege 25% cada um)
//   pistola 9MM máx. 30 m (cheio ~12 m, ~40% aos 30 m, zero além)
//   espingarda 12 até 40 m em leque (brutal ≤10 m, supressão aos 40 m)
//   fuzil até 100 m com mira de precisão (cheio ~60 m, queda suave)
//   som procedural por arma, audível além do alcance de dano, eco por mundo

export const VITALITY = 100;

// Zonas de impacto (rayCharacter em sim3d.js classifica pela altura do hit:
// cabeça >1,5 m · corpo 0,75–1,5 m · membros <0,75 m — pernas; braços não
// são separáveis num cilindro r=0,45 m).
export const ZONE_MULT = Object.freeze({ head: 2.5, body: 1, limbs: 0.7 });
export const HEADSHOT_MULT = ZONE_MULT.head;

// Redução de dano do colete por nível — SÓ corpo. Índice = nível do gear
// (gear3d.js): 0 sem colete, 1/2/3 do design, 4 (Nv4 Blindado existente no
// loot/silhueta) mapeado para o teto do design (L3, −55%) nesta frente —
// nenhum nível acima do aprovado sem decisão nova do Lucas.
export const VEST_REDUCTION = Object.freeze([0, 0.25, 0.40, 0.55, 0.55]);

export const HELMET_REDUCTION = VEST_REDUCTION;
export function vestReductionFor(level = 0, zone = 'body') {
  if (zone !== 'body') return 0; // colete protege o corpo
  const lv = Math.max(0, Math.min(VEST_REDUCTION.length - 1, Math.floor(level) || 0));
  return VEST_REDUCTION[lv];
}
export function helmetReductionFor(level = 0, zone = 'head') {
  if (zone !== 'head') return 0; // capacete protege a cabeça
  const lv = Math.max(0, Math.min(HELMET_REDUCTION.length - 1, Math.floor(level) || 0));
  return HELMET_REDUCTION[lv];
}
export function gearReductionFor(gear = {}, zone = 'body') {
  return zone === 'head'
    ? helmetReductionFor(gear.helmet ?? 0, zone)
    : vestReductionFor(gear.vest ?? 0, zone);
}
export function applyGearProtection(dmg, gear = {}, zone = 'body') {
  const reduction = gearReductionFor(gear, zone);
  const absorbed = dmg * reduction;
  return { dmg: dmg - absorbed, absorbed, reduction };
}
// Lucas 2026-12-28: a defesa (VD, soma das peças equipadas) é atingida
// ANTES da vitalidade — o dano drena a defesa e só o excedente fere.
// Retorna { dmg: excedente p/ vida, absorbed: drenado da defesa }.
export function soakDefense(dmg, defense = 0) {
  const pool = Math.max(0, Number(defense) || 0);
  const absorbed = Math.min(pool, Math.max(0, Number(dmg) || 0));
  return { dmg: Math.max(0, dmg - absorbed), absorbed, defenseLeft: pool - absorbed };
}

// Aplica a redução do colete a um dano já zonado. Retorna { dmg, absorbed } —
// `absorbed` desgasta a durabilidade VD (campo armor) como feedback; a
// proteção em si é o NÍVEL, não o pool (o soak de 60% foi aposentado).
export function applyVest(dmg, level = 0, zone = 'body') {
  const reduction = vestReductionFor(level, zone);
  const absorbed = dmg * reduction;
  return { dmg: dmg - absorbed, absorbed };
}

// Envelopes por ID de arma (não só categoria): `range` é o teto DURO — o
// projétil morre nele e o dano além é zero. `damage` sobrescreve o catálogo
// 2D só na derivação 3D (shared/weapons.js intacto, sim 2D legada preservada).
// `audibleRange` > `range` em toda arma de fogo (ouve-se o tiro antes de ele
// poder ferir); `silencedAudibleRange` é o teto com silenciador equipado.
//
// Calibragem do dano base (vitalidade 100):
//   • espingarda 16×7 = 112 ≤10 m no corpo sem colete → um tiro derruba;
//   • fuzil M4 44 / AR-47 48 → headshot 110/120 derruba mesmo com colete L3
//     (cabeça sem redução); corpo sem colete = 3 tiros, L3 = 6/5 tiros;
//   • pistola 22 → corpo 5 tiros sem colete, headshot 55 (2 na cabeça).
// Armas fora do trio aprovado mapeadas para a classe mais próxima:
//   • MP5 (SMG) entre pistola e fuzil: teto 45 m;
//   • Pulse/LMG na classe fuzil: teto 100 m;
//   • Barrett (precisão) acima do fuzil: teto 160 m — PENDÊNCIA registrada
//     para o Lucas confirmar o teto da sniper (design só fecha o fuzil);
//   • sucata é melee (alcance de arco 2,4 m na sim/sala, sem projétil).
export const COMBAT_ENVELOPES = Object.freeze({
  g19: Object.freeze({
    combatClass: 'pistola', range: 30, falloffStart: 12, falloffEnd: 30, minDamage: 0.40,
    audibleRange: 70, silencedAudibleRange: 35,
  }),
  shotgun: Object.freeze({
    combatClass: 'espingarda', damage: 16, range: 40, falloffStart: 10, falloffEnd: 40, minDamage: 0.18,
    audibleRange: 95, silencedAudibleRange: 45,
  }),
  m4: Object.freeze({
    combatClass: 'fuzil', damage: 44, range: 100, falloffStart: 60, falloffEnd: 100, minDamage: 0.60,
    audibleRange: 160, silencedAudibleRange: 55,
  }),
  ar47: Object.freeze({
    combatClass: 'fuzil', damage: 48, range: 100, falloffStart: 60, falloffEnd: 100, minDamage: 0.60,
    audibleRange: 165, silencedAudibleRange: 55,
  }),
  mp5: Object.freeze({
    combatClass: 'smg', range: 45, falloffStart: 15, falloffEnd: 45, minDamage: 0.35,
    audibleRange: 85, silencedAudibleRange: 40,
  }),
  barrett: Object.freeze({
    combatClass: 'precisao', range: 160, falloffStart: 60, falloffEnd: 160, minDamage: 0.70,
    audibleRange: 230, silencedAudibleRange: 75,
  }),
  pulse: Object.freeze({
    combatClass: 'fuzil', range: 100, falloffStart: 60, falloffEnd: 100, minDamage: 0.60,
    audibleRange: 160, silencedAudibleRange: 55,
  }),
  lmg: Object.freeze({
    combatClass: 'fuzil', range: 100, falloffStart: 50, falloffEnd: 100, minDamage: 0.55,
    audibleRange: 175, silencedAudibleRange: 60,
  }),
  sucata: Object.freeze({
    combatClass: 'melee', range: 2.4, falloffStart: 0, falloffEnd: 2.4, minDamage: 1,
    audibleRange: 14, silencedAudibleRange: 14,
  }),
  faca: Object.freeze({
    combatClass: 'melee', range: 2.2, falloffStart: 0, falloffEnd: 2.2, minDamage: 1,
    audibleRange: 10, silencedAudibleRange: 10,
  }),
  kravmaga: Object.freeze({
    combatClass: 'melee', range: 1.9, falloffStart: 0, falloffEnd: 1.9, minDamage: 1,
    audibleRange: 8, silencedAudibleRange: 8,
  }),
});

export function combatEnvelopeFor(weaponId) {
  return COMBAT_ENVELOPES[weaponId] ?? null;
}

export function audibleRangeFor(weaponId, silenced = false) {
  const env = combatEnvelopeFor(weaponId);
  if (!env) return silenced ? 40 : 90;
  return silenced ? env.silencedAudibleRange : env.audibleRange;
}

// Fator de falloff (0..1) de um envelope/arma na distância do impacto.
// Além do teto (`range`) é ZERO — não piso: o projétil nem vive até lá, e a
// função garante o mesmo contrato para qualquer chamador.
export function falloffFactorFor(envelope, distance) {
  if (!envelope) return 1;
  const d = Math.max(0, Number(distance) || 0);
  if (d > envelope.range) return 0;
  if (d <= envelope.falloffStart) return 1;
  if (d >= envelope.falloffEnd) return envelope.minDamage;
  const t = (d - envelope.falloffStart) / Math.max(0.001, envelope.falloffEnd - envelope.falloffStart);
  return 1 - t * (1 - envelope.minDamage);
}

// Dano final de UM projétil/pellet: base × falloff × zona × colete (só corpo).
// `weapon` é a entrada WEAPONS3D (damage/range/ballistic/audibleRange já
// derivados do envelope) — sim offline e sala online chamam ESTA função via
// bulletDamage (sim3d.js), sem segunda fonte de números.
// opts: baseDamage (escala de bot já aplicada no spawn), vest/helmetLevel da vítima.
export function bulletDamageFor(weapon, distance, zone = 'body', opts = {}) {
  if (!weapon) {
    // Projétil sintético/ambiental sem arma do catálogo, mas com dano
    // explícito no projétil (contrato legado: `damage` do bullet é a fonte,
    // ex. fixture de habilidade com weapon:'test'): carrega o baseDamage com
    // zona/colete, sem envelope de falloff. Armas reais sempre têm envelope
    // e teto duro acima; sem baseDamage, dano zero.
    if (opts.baseDamage == null) return 0;
    const zoned = opts.baseDamage * (ZONE_MULT[zone] ?? 1);
    return applyGearProtection(zoned, { vest: opts.vestLevel ?? 0, helmet: opts.helmetLevel ?? 0 }, zone).dmg;
  }
  const envelope = {
    range: weapon.range,
    falloffStart: weapon.ballistic?.falloffStart ?? 0,
    falloffEnd: weapon.ballistic?.falloffEnd ?? weapon.range,
    minDamage: weapon.ballistic?.minDamage ?? 1,
  };
  const base = opts.baseDamage ?? weapon.damage ?? 0;
  const zoned = base * falloffFactorFor(envelope, distance) * (ZONE_MULT[zone] ?? 1);
  return applyGearProtection(zoned, { vest: opts.vestLevel ?? 0, helmet: opts.helmetLevel ?? 0 }, zone).dmg;
}
