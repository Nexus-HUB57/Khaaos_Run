// Khaaos Run — REGISTRY DE MASCOTES DERIVADO DA SSOT (gated).
// =============================================================================
// Traducao JS da casa do schema/registry/validator trazidos por Lucas em
// 2027-01-01 (TypeScript/Next). NENHUM numero de combate, AH ou rating e
// copiado aqui: tudo e lido de guildMascot3d.js (SSOT #768) e de
// Docs/Guildas_Mascotes.md. Registry externo que divergir da SSOT e
// REJEITADO pelo guard — monotonicidade sozinha nao prova canon.
//
// O que este modulo NAO faz: nao liga mascote na sim/UI, nao inventa
// attachment id, massa/fisica ou aura VFX, e nao promete asset. Pecas
// attach_* nascem na arte julgada contra a referencia oficial e entram
// como manifest visual; aqui attachments fica pendente de gate de arte.

import {
  MASCOT_LEVEL_AH,
  MASCOT_SPECIES,
  MASCOT_PANEL_SHEET_BY_LEVEL,
  MASCOT_ATTACK_BY_LEVEL,
  MASCOT_TARGET_RANGE_M_BY_LEVEL,
  MASCOT_DEFENSE_LOSS_BY_LEVEL,
  MASCOT_TACTICAL_ROLE,
} from './guildMascot3d.js';

/** Adapter de entrega (manifest/arquivo), nao identidade canonica. */
export const MASCOT_ASSET_KEY_BY_SPECIES = Object.freeze({
  gorila_costas_brancas: 'gorilla',
  pastor_alemao: 'shepherd',
  aguia_americana: 'eagle',
});

const SPECIES_IDS = Object.freeze(Object.keys(MASCOT_SPECIES));
const ASSET_KEYS = Object.freeze(Object.values(MASCOT_ASSET_KEY_BY_SPECIES));

/**
 * Material de dentes/bico/garras por nivel, lido das fichas: natural
 * N1-N8, prata N9, ouro puro N10. E material compartilhado em cache no
 * viewer (troca de referencia), nunca geometria nova nem scale cego.
 */
export function mascotMaterialForLevel(level) {
  if (!(level >= 1)) return null;
  if (level >= 10) return 'pure_gold_pbr';
  if (level === 9) return 'silver_chrome';
  return 'natural';
}

/**
 * Gates abertos registrados na SSOT. Registry que os omitir esta
 * incompleto: funcao de area/controle nao vira gameplay sem decisao.
 */
function gatesFor(speciesId, level) {
  const gates = ['area-controle: cooldown/duracao/raio gated, gatilho = identificacao exata'];
  if (speciesId === 'aguia_americana' && level === 6) {
    gates.push('plumagem N6: brilho prateado sobre marrom, cabeca/cauda brancas sempre — imagem quase toda branca e desvio, nao canon de cor');
  }
  if (speciesId === 'aguia_americana' && level === 8) {
    gates.push('Garra de ferro N8 agarra mascotes E jogadores e solta em queda livre: gate, cooldown, teto de altura, escape/contra-jogo e decisao de Lucas antes de qualquer sim; nunca nos 15 s protegidos');
  }
  if (speciesId === 'aguia_americana' && level === 9) {
    gates.push('grito N9 ate 80 m vs identificacao exata: raio gated por balanceamento');
  }
  if (speciesId === 'aguia_americana' && level === 10) {
    gates.push('Impacto Sonico N10 ate 120 m vs identificacao exata maxima 100 m; dano segue tabela exata (15), nao "dano massivo"');
  }
  return Object.freeze(gates);
}

/** Uma entrada derivada; null fora da SSOT. Rating != gameplay. */
export function mascotRegistryEntry(speciesId, level) {
  const species = MASCOT_SPECIES[speciesId];
  const sheet = MASCOT_PANEL_SHEET_BY_LEVEL[speciesId];
  if (!species || !sheet || !(level >= 1) || level > 10) return null;
  const row = sheet[level - 1];
  return Object.freeze({
    speciesId,
    assetKey: MASCOT_ASSET_KEY_BY_SPECIES[speciesId],
    displayName: species.label,
    tacticalRole: MASCOT_TACTICAL_ROLE[speciesId],
    level,
    ahThreshold: MASCOT_LEVEL_AH[level - 1],
    // Rating de painel/perfil (ficha de Lucas). Nao e dano, defesa nem HP.
    panelRating: Object.freeze({
      attack: row.attack, defense: row.defense, resistance: row.resistance,
      kind: 'panel-rating-not-gameplay',
    }),
    visual: row.visual,
    role: row.role,
    material: mascotMaterialForLevel(level),
    // Tabelas exatas que governam gameplay (Lucas 2026-12-31).
    exact: Object.freeze({
      attackVitality: MASCOT_ATTACK_BY_LEVEL[speciesId][level - 1],
      targetRangeM: MASCOT_TARGET_RANGE_M_BY_LEVEL[speciesId][level - 1],
      defenseLossByWeapon: Object.freeze({
        '9mm': MASCOT_DEFENSE_LOSS_BY_LEVEL[speciesId]['9mm'][level - 1],
        escopeta: MASCOT_DEFENSE_LOSS_BY_LEVEL[speciesId].escopeta[level - 1],
        fuzil: MASCOT_DEFENSE_LOSS_BY_LEVEL[speciesId].fuzil[level - 1],
      }),
    }),
    // Sem id inventado: peca attach_* so existe quando a arte aprovada
    // a nomear contra a referencia oficial do nivel.
    attachments: Object.freeze({ status: 'pending-art-gate', ids: Object.freeze([]) }),
    gates: gatesFor(speciesId, level),
  });
}

/** Registry completo derivado: { speciesId: [N1..N10] }. */
export function derivedMascotRegistry() {
  const out = {};
  for (const speciesId of SPECIES_IDS) {
    out[speciesId] = Object.freeze(
      Array.from({ length: 10 }, (_, i) => mascotRegistryEntry(speciesId, i + 1)),
    );
  }
  return Object.freeze(out);
}

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const result = (errors) => Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors) });

/**
 * Guard de payload de registry externo (JSON/hook/manifest de combate).
 * Compara EXATO contra a SSOT: numero monotonico mas divergente falha.
 * Nunca lanca em payload corrompido; devolve { ok, errors }.
 */
export function validateMascotRegistryPayload(payload) {
  const errors = [];
  if (!isObj(payload)) return result(['registry: payload nao e objeto']);
  for (const key of Object.keys(payload)) {
    if (!SPECIES_IDS.includes(key)) errors.push(`registry: especie desconhecida "${key}" (ids canonicos: ${SPECIES_IDS.join(', ')})`);
  }
  for (const speciesId of SPECIES_IDS) {
    const levels = payload[speciesId];
    if (!Array.isArray(levels) || levels.length !== 10) {
      errors.push(`${speciesId}: esperados 10 niveis`);
      continue;
    }
    levels.forEach((entry, i) => {
      const expected = mascotRegistryEntry(speciesId, i + 1);
      const at = `${speciesId} N${i + 1}`;
      if (!isObj(entry)) { errors.push(`${at}: entrada nao e objeto`); return; }
      if (entry.level !== expected.level) errors.push(`${at}: level divergente`);
      if (entry.ahThreshold !== expected.ahThreshold) errors.push(`${at}: AH ${entry.ahThreshold} != SSOT ${expected.ahThreshold}`);
      const r = entry.panelRating;
      if (!isObj(r) || r.attack !== expected.panelRating.attack
        || r.defense !== expected.panelRating.defense
        || r.resistance !== expected.panelRating.resistance) {
        errors.push(`${at}: rating de painel divergente da ficha SSOT`);
      }
      if (r?.kind !== 'panel-rating-not-gameplay') errors.push(`${at}: rating sem rotulo panel-rating-not-gameplay`);
      const x = entry.exact;
      if (!isObj(x) || x.attackVitality !== expected.exact.attackVitality
        || x.targetRangeM !== expected.exact.targetRangeM
        || x.defenseLossByWeapon?.['9mm'] !== expected.exact.defenseLossByWeapon['9mm']
        || x.defenseLossByWeapon?.escopeta !== expected.exact.defenseLossByWeapon.escopeta
        || x.defenseLossByWeapon?.fuzil !== expected.exact.defenseLossByWeapon.fuzil) {
        errors.push(`${at}: tabelas exatas ausentes ou divergentes (dano/identificacao/defesa por calibre)`);
      }
      if (entry.material !== expected.material) errors.push(`${at}: material ${entry.material} != ${expected.material}`);
      if ('physics' in entry || 'mass' in entry) errors.push(`${at}: massa/fisica sem consumidor na sim — rejeitado`);
      if (!Array.isArray(entry.gates) || entry.gates.length === 0) errors.push(`${at}: gates abertos omitidos`);
    });
  }
  // Gate critico nomeado: Garra de ferro em jogador nunca some do payload.
  const eagle8 = payload.aguia_americana?.[7];
  if (isObj(eagle8) && !(eagle8.gates || []).some((g) => String(g).includes('jogadores'))) {
    errors.push('aguia_americana N8: gate da Garra de ferro em jogadores omitido');
  }
  return result(errors);
}

/**
 * Guard do manifest estatico de entrega (contrato #783): schema 1,
 * chaves fechadas, ready so com GLB versionado por hash no nome.
 * Payload corrompido nao quebra render: ok=false e o painel cai para
 * ficha + referencia 2D oficial, sem placeholder procedural.
 */
export function validateForge3dManifestPayload(payload) {
  const errors = [];
  if (!isObj(payload)) return result(['manifest: payload nao e objeto']);
  if (payload.schema !== 1) errors.push('manifest: schema deve ser 1');
  if (!isObj(payload.mascots)) return result([...errors, 'manifest: mascots ausente']);
  for (const [key, entry] of Object.entries(payload.mascots)) {
    if (!ASSET_KEYS.includes(key)) { errors.push(`manifest: chave desconhecida "${key}"`); continue; }
    if (!isObj(entry) || typeof entry.ready !== 'boolean') {
      errors.push(`manifest ${key}: ready booleano obrigatorio`); continue;
    }
    const lod1 = entry.assets?.web_lod1;
    if (entry.ready) {
      if (!isObj(lod1) || typeof lod1.url !== 'string' || typeof lod1.sha256 !== 'string') {
        errors.push(`manifest ${key}: ready sem web_lod1 url+sha256`);
      } else {
        if (!/^[0-9a-f]{64}$/.test(lod1.sha256)) errors.push(`manifest ${key}: sha256 invalido`);
        if (!lod1.url.endsWith(`.${lod1.sha256.slice(0, 12)}.glb`)) {
          errors.push(`manifest ${key}: hash tem que estar no nome do arquivo (immutable so ai)`);
        }
        if (lod1.url.includes('..') || lod1.url.includes('\\')) errors.push(`manifest ${key}: url com path traversal`);
      }
    }
    const warnings = entry.audit?.warnings;
    if (warnings != null && (!Array.isArray(warnings) || warnings.some((w) => typeof w !== 'string'))) {
      errors.push(`manifest ${key}: audit.warnings deve ser lista de strings`);
    }
  }
  return result(errors);
}
