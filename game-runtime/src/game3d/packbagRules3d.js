// Khaaos Run — regra canônica da Packbag (Lucas, 2026-12-27, resumo).
//
// Os 5 espaços limitados são para armamentos e explosivos que vão aos
// Rings. Equipamentos constantes vivem no coldre/segmento inferior, sem
// ocupar espaço, sempre disponíveis; o jogador decide equipar/usar.
// Kits/medicamentos e munições são limitados e mostram número. Água e
// alimento são infinitos. Colete/capacete começam nível 1 (25% cada um
// na sua zona) e atualizam a cada Ring, sem se perder.
export const PACKBAG_SPACES = 5;
export const PACKBAG_SPACE_ITEMS = Object.freeze([
  'pistola', 'rifle', 'escopeta', 'granada', 'mina',
]);
export const PACKBAG_CONSTANT_ITEMS = Object.freeze([
  'agua', 'racao', 'faca', 'kravmaga', 'lanterna', 'mascara-gas', 'muro',
  'kit', 'bandagem', 'adrenalina', 'energetico', 'municoes', 'colete', 'capacete',
  'luva', 'joelheira', 'coturno',
]);
// Lucas 2026-12-28: equipamentos de defesa equipam TODOS ao mesmo tempo
// (borda azul na Packbag; arma é uma por vez, borda amarela). Cada peça
// equipada soma defesa (VD) e o dano atinge a defesa ANTES da vitalidade.
export const PACKBAG_DEFENSE_ITEMS = Object.freeze({
  colete: Object.freeze({ pointsPerLevel: 25 }),
  capacete: Object.freeze({ pointsPerLevel: 25 }),
  luva: Object.freeze({ pointsPerLevel: 10 }),
  joelheira: Object.freeze({ pointsPerLevel: 10 }),
  coturno: Object.freeze({ pointsPerLevel: 10 }),
});
export function packbagIsDefense(itemId) { return itemId in PACKBAG_DEFENSE_ITEMS; }
export function packbagDefensePoints(itemId, level = 1) {
  const def = PACKBAG_DEFENSE_ITEMS[itemId];
  return def ? def.pointsPerLevel * Math.max(1, Math.floor(Number(level) || 1)) : 0;
}
// Cores por nível (Lucas 2026-12-28): até o 4, cores sóbrias; do nível 5
// em diante, cores vibrantes como sinal de poder.
export const PACKBAG_DEFENSE_COLORS = Object.freeze([
  null, 'preta', 'azul marinho', 'camuflado verde', 'camuflado cinza',
  'vermelho vibrante', 'camuflado vermelho vibrante', 'vermelho escuro',
  'laranja vibrante', 'camuflado laranja vibrante', 'laranja escuro',
]);
export function packbagDefenseColor(level = 1) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  return PACKBAG_DEFENSE_COLORS[Math.min(lv, PACKBAG_DEFENSE_COLORS.length - 1)];
}
// Hex canônico de cada cor acima (Lucas 2026-12-28, foto G100 "equipamentos
// laranjas" com VD nível 3): até o nível 4 só tons sóbrios e escuros —
// nenhum laranja/vibrante antes do nível 5, quando a cor vibrante vira
// sinal de poder. Nos níveis "camuflado" o hex é o tom-base da peça.
// Índice 0 = sem equipamento (null), espelhando PACKBAG_DEFENSE_COLORS.
export const PACKBAG_DEFENSE_COLOR_HEX = Object.freeze([
  null, '#1d1e20', '#16283f', '#3d4a2f', '#4a4d4f',
  '#d61f26', '#c2182f', '#7f1218',
  '#ff7a00', '#e85d04', '#8c3a00',
]);
export function packbagDefenseColorHex(level = 1) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  return PACKBAG_DEFENSE_COLOR_HEX[Math.min(lv, PACKBAG_DEFENSE_COLOR_HEX.length - 1)];
}
// Mina terrestre da Packbag (Lucas 2026-12-28): armar leva 1,2 s, dispara
// num raio de 2,2 m e cada jogador mantém no máximo 3 minas armadas.
export const PACKBAG_MINE = Object.freeze({ armSeconds: 0.8, triggerRadius: 2.2, maxArmed: 3, forward: 1.2 });
export const PACKBAG_MEDICINE = Object.freeze({
  // Três kits iniciais no total: um de cada.
  kit: Object.freeze({ inventoryKey: 'medkit', start: 1, healFraction: 1 }),
  bandagem: Object.freeze({ inventoryKey: 'bandage', start: 1, healFraction: 0.5 }),
  adrenalina: Object.freeze({ inventoryKey: 'adrenaline', start: 1, healFraction: 0.25 }),
});
export const PACKBAG_STARTING_AMMO = Object.freeze({
  '9MM': 100, '5.56': 100, SHELL: 100,
});
export const PACKBAG_ENERGETICO_RECOVERY = 200; // como água: constante/infinito, recupera 200 de fôlego (teto da barra)
export const PACKBAG_GEAR_LIMITS = Object.freeze({ vest: 4, helmet: 3 });
export const PACKBAG_GEAR_START_LEVEL = 1;
export const PACKBAG_GEAR_LEVEL1_PROTECTION = 0.25;

export function packbagOccupiesSpace(itemId) {
  return PACKBAG_SPACE_ITEMS.includes(itemId);
}
export function packbagIsConstant(itemId) {
  return PACKBAG_CONSTANT_ITEMS.includes(itemId);
}
// Ring 1 = nível 1; cada Ring seguinte atualiza +1 até o teto do gear.
// Nunca rebaixa um nível já conquistado (loot/progressão anterior).
export function packbagGearLevelForRing(ringNumber = 1, kind = 'vest', currentLevel = 0) {
  const limit = PACKBAG_GEAR_LIMITS[kind] ?? 1;
  const ring = Math.max(1, Math.floor(Number(ringNumber) || 1));
  const current = Math.max(0, Math.floor(Number(currentLevel) || 0));
  return Math.min(limit, Math.max(PACKBAG_GEAR_START_LEVEL, ring, current));
}
export function packbagMedicineHeal(itemId, maxLife = 100) {
  const med = PACKBAG_MEDICINE[itemId];
  return med ? Math.round(Math.max(0, Number(maxLife) || 0) * med.healFraction) : 0;
}
