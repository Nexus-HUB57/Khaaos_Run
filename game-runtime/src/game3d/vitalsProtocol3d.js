// Khaaos Run — Protocolo de Sede e Fome por mundo (Lucas, 2026-12-28).
// =============================================================================
// Cânone inteiro teor em Docs/Protocolo_Sede_Fome_Mundos_v1.md.
//
// Taxas EXATAS do Lucas: cada vital reduz 25 pontos a cada X minutos do
// mundo (dreno contínuo equivalente: 25/(X*60) por segundo, sem
// multiplicador de sprint/anel/calor por cima — a taxa do mundo é a taxa).
// CIGKV é base de treino: sede e fome NÃO são gastas.
//
// Regras:
// - Sede em 50% ou abaixo: velocidade reduzida e NÃO corre (sprint travado).
// - Fome em 50% ou abaixo: recuperação reduzida (regen de fôlego pela
//   metade) e kits de medicamentos só recuperam 50% do potencial.
// - Cantil/ração SELECIONADOS na Warbag/Packbag estabilizam o vital
//   correspondente: enquanto selecionado, ele não drena. A seleção é uma
//   por vez (mesma gramática da arma, borda amarela) — trocar a seleção
//   estabiliza o outro vital e o anterior volta a drenar.

/** Minutos para reduzir 25 pontos, por mundo. null = não gasta (CIGKV). */
export const VITALS_PROTOCOL = Object.freeze({
  CIGKV: Object.freeze({ hungerMinutesPer25: null, thirstMinutesPer25: null }),
  Barburhen: Object.freeze({ hungerMinutesPer25: 3, thirstMinutesPer25: 4 }),
  Priadus: Object.freeze({ hungerMinutesPer25: 3, thirstMinutesPer25: 3 }),
  Ckesalth: Object.freeze({ hungerMinutesPer25: 4, thirstMinutesPer25: 2 }),
  Arukheea: Object.freeze({ hungerMinutesPer25: 2, thirstMinutesPer25: 3 }),
});

/** Limiar canônico das regras de 50% (sede e fome). */
export const VITALS_HALF_THRESHOLD = 50;
/** Velocidade com sede em 50% ou abaixo (além de não correr). */
export const THIRST_HALF_SPEED_MUL = 0.85;
/** Recuperação (fôlego e kits) com fome em 50% ou abaixo. */
export const HUNGER_HALF_RECOVERY_MUL = 0.5;

/**
 * Dreno por segundo do vital no mundo (0 = não gasta).
 * @param {string} worldId id do cenário (CIGKV/Barburhen/Priadus/Ckesalth/Arukheea)
 * @param {'hunger'|'thirst'} kind
 */
export function vitalsDrainPerSecond(worldId, kind) {
  const rule = VITALS_PROTOCOL[worldId];
  if (!rule) return 0; // mundo desconhecido: não inventa gasto
  const minutes = kind === 'thirst' ? rule.thirstMinutesPer25 : rule.hungerMinutesPer25;
  if (!minutes) return 0;
  return 25 / (minutes * 60);
}

/** Sede em 50% ou abaixo impede correr. */
export function thirstBlocksSprint(thirst) {
  return Number.isFinite(thirst) && thirst <= VITALS_HALF_THRESHOLD;
}

/** Multiplicador de cura/recuperação conforme a fome (1 ou 0,5). */
export function hungerRecoveryMul(hunger) {
  return Number.isFinite(hunger) && hunger <= VITALS_HALF_THRESHOLD
    ? HUNGER_HALF_RECOVERY_MUL : 1;
}

/**
 * O vital está estabilizado pela seleção da Packbag?
 * 'agua' (cantil) estabiliza a sede; 'racao' estabiliza a fome.
 */
export function vitalsStabilized(packbagSelected, kind) {
  return kind === 'thirst' ? packbagSelected === 'agua' : packbagSelected === 'racao';
}
