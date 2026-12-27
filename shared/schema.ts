import { pgTable, text, serial, integer, boolean, timestamp, numeric, jsonb, uuid, varchar, index, uniqueIndex, check, bigserial, bigint, foreignKey } from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export * from "./models/auth";

// === CONSTANTS ===
export const KRC_TO_USD = 100;

export const PatenteKR = {
  ZHEERS: "ZHEERS", ONITH: "ONITH", SKEETW: "SKEETW", HURAN: "HURAN",
  VENEX: "VENEX", KHAEL: "KHAEL", MALAKOR: "MALAKOR", OVERLORD: "OVERLORD",
} as const;

export type Rank = keyof typeof PatenteKR;

/** Canonical EP555 command ladder. Keep the same cutoffs in the UE5 config. */
export const EP555_RANKS = [
  { id: "ZHEERS", xpRequired: 0, designation: "Unidade de Infantaria de Base" },
  { id: "ONITH", xpRequired: 15_000, designation: "Operador Tático de Incursão" },
  { id: "SKEETW", xpRequired: 45_000, designation: "SubOficial de Operações" },
  { id: "HURAN", xpRequired: 100_000, designation: "Líder de Esquadrão" },
  { id: "VENEX", xpRequired: 250_000, designation: "Comandante de Regimento" },
  { id: "KHAEL", xpRequired: 500_000, designation: "Estrategista de Divisão" },
  { id: "MALAKOR", xpRequired: 1_000_000, designation: "Alto Comissário de Guerra" },
  { id: "OVERLORD", xpRequired: 5_000_000, designation: "General Supremo do Khaaos" },
] as const satisfies readonly { id: Rank; xpRequired: number; designation: string }[];

export const RANK_XP_THRESHOLDS = Object.fromEntries(
  EP555_RANKS.map(({ id, xpRequired }) => [id, xpRequired]),
) as Record<Rank, number>;

export interface RankProgress {
  rank: Rank;
  currentXp: number;
  currentThreshold: number;
  nextRank: Rank | null;
  nextThreshold: number | null;
  xpToNext: number;
  progressPct: number;
}

export function getRankProgress(xp: number): RankProgress {
  const currentXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  let currentIndex = 0;
  for (let index = 1; index < EP555_RANKS.length; index += 1) {
    if (currentXp < EP555_RANKS[index].xpRequired) break;
    currentIndex = index;
  }

  const current = EP555_RANKS[currentIndex];
  const next = EP555_RANKS[currentIndex + 1] ?? null;
  const span = next ? next.xpRequired - current.xpRequired : 0;

  return {
    rank: current.id,
    currentXp,
    currentThreshold: current.xpRequired,
    nextRank: next?.id ?? null,
    nextThreshold: next?.xpRequired ?? null,
    xpToNext: next ? Math.max(0, next.xpRequired - currentXp) : 0,
    progressPct: next
      ? Math.min(100, Math.max(0, ((currentXp - current.xpRequired) / span) * 100))
      : 100,
  };
}

export function rankFromXp(xp: number): Rank {
  return getRankProgress(xp).rank;
}

export const SPECIALIZATION_IDS = [
  "INFANTARIA",
  "FUZILEIROS",
  "RASTREADORES",
  "COMUNICACOES_HACKER",
  "PILOTO_AERONAVES",
  "SNIPER",
  "ENGENHARIA_TATICA",
  "COMANDOS_SELVA",
  "MOTORISTA_PESADOS",
  "PARAQUEDISTAS",
  "ANTI_BOMBAS",
  "MEDICO_COMBATE",
] as const;

export type SpecializationId = typeof SPECIALIZATION_IDS[number];

/** EP555 minimum rank and Morth requirements; Morth currently maps to confirmed PvP kills. */
export const EP555_SPECIALIZATIONS = [
  { id: "INFANTARIA", name: "Infantaria", callsign: "Uuivo", rank: "ZHEERS", morthRequired: 25, focus: "Combate corpo a corpo" },
  { id: "FUZILEIROS", name: "Fuzileiros", callsign: "Avalanche", rank: "ZHEERS", morthRequired: 50, focus: "Operações táticas" },
  { id: "RASTREADORES", name: "Rastreadores", callsign: "Ferro", rank: "ZHEERS", morthRequired: 50, focus: "Exploração e adaptação" },
  { id: "COMUNICACOES_HACKER", name: "Comunicações / Hacker", callsign: "Abismo", rank: "ZHEERS", morthRequired: 75, focus: "IA e espionagem avançada" },
  { id: "PILOTO_AERONAVES", name: "Piloto de Aeronaves", callsign: "Asa", rank: "ONITH", morthRequired: 100, focus: "Ataques aéreos" },
  { id: "SNIPER", name: "Sniper de Elite", callsign: "Mira", rank: "SKEETW", morthRequired: 150, focus: "Precisão de longo alcance" },
  { id: "ENGENHARIA_TATICA", name: "Engenharia Tática", callsign: "Névoa", rank: "HURAN", morthRequired: 200, focus: "Ações estratégicas" },
  { id: "COMANDOS_SELVA", name: "Comandos Selva", callsign: "ComNoes", rank: "VENEX", morthRequired: 250, focus: "Perímetros e emboscadas" },
  { id: "MOTORISTA_PESADOS", name: "Motorista de Pesados", callsign: "Couraça", rank: "VENEX", morthRequired: 300, focus: "Blindados e logística" },
  { id: "PARAQUEDISTAS", name: "Paraquedistas", callsign: "Raio", rank: "KHAEL", morthRequired: 500, focus: "Ação secreta e infiltração" },
  { id: "ANTI_BOMBAS", name: "Anti-Bombas", callsign: "Nulo", rank: "MALAKOR", morthRequired: 750, focus: "Explosivos e demolição" },
  { id: "MEDICO_COMBATE", name: "Médico de Combate", callsign: "Égide", rank: "OVERLORD", morthRequired: 1_000, focus: "Salvamento e suporte" },
] as const satisfies readonly {
  id: SpecializationId;
  name: string;
  callsign: string;
  rank: Rank;
  morthRequired: number;
  focus: string;
}[];

export function canUnlockSpecialization(
  specialization: typeof EP555_SPECIALIZATIONS[number],
  xp: number,
  morth: number,
): boolean {
  const currentRankIndex = EP555_RANKS.findIndex(({ id }) => id === rankFromXp(xp));
  const requiredRankIndex = EP555_RANKS.findIndex(({ id }) => id === specialization.rank);
  return currentRankIndex >= requiredRankIndex && morth >= specialization.morthRequired;
}

export const Rarity = {
  COMUM: "COMUM", RARO: "RARO", EPICO: "EPICO", LENDARIO: "LENDARIO", MITICO: "MITICO",
} as const;

export const ItemType = {
  ARMA: "ARMA", DEFESA: "DEFESA", CURATIVO: "CURATIVO", UTILIDADE: "UTILIDADE", RECURSO: "RECURSO",
} as const;

// Player status (BP_Character equivalent states)
export const PlayerStatus = {
  VIVO: "VIVO",
  ELIMINADO: "ELIMINADO",
  ESPECTADOR: "ESPECTADOR",
} as const;

export type PlayerStatusType = keyof typeof PlayerStatus;

// === SAFE ZONE PHASES (BP_SafeZone Timeline config) ===
export const ZONE_PHASES = [
  { phase: 1, radiusPct: 75, waitSeconds: 30, shrinkSeconds: 15, damagePerTick: 5 },
  { phase: 2, radiusPct: 55, waitSeconds: 25, shrinkSeconds: 12, damagePerTick: 10 },
  { phase: 3, radiusPct: 35, waitSeconds: 20, shrinkSeconds: 10, damagePerTick: 18 },
  { phase: 4, radiusPct: 18, waitSeconds: 15, shrinkSeconds: 8, damagePerTick: 28 },
  { phase: 5, radiusPct: 5, waitSeconds: 10, shrinkSeconds: 6, damagePerTick: 45 },
] as const;

export type ZonePhaseConfig = typeof ZONE_PHASES[number];

// === LOOT SPAWN PRESETS (ST_ItemData struct equivalent) ===
// Positions are % of map (0-100). Matches BP_LootBase spawn locations.
export const LOOT_PRESETS = [
  { posX: 15, posY: 20, type: "ARMA",     rarity: "RARO",     name: "Fuzil Khaaos-47",         stats: { damage: 35, accuracy: 72, ammo: 30 } },
  { posX: 30, posY: 45, type: "CURATIVO", rarity: "COMUM",    name: "Kit Médico I",             stats: { heal: 25 } },
  { posX: 60, posY: 25, type: "ARMA",     rarity: "EPICO",    name: "Sniper Malakor",           stats: { damage: 80, accuracy: 90, ammo: 5 } },
  { posX: 75, posY: 60, type: "DEFESA",   rarity: "RARO",     name: "Colete Khaaos",           stats: { defense: 40 } },
  { posX: 20, posY: 70, type: "UTILIDADE",rarity: "EPICO",    name: "Granada Zheers",           stats: { damage: 60, radius: 5 } },
  { posX: 50, posY: 50, type: "ARMA",     rarity: "LENDARIO", name: "Espada do Overlord",      stats: { damage: 120, accuracy: 85 } },
  { posX: 85, posY: 35, type: "CURATIVO", rarity: "RARO",     name: "Seringa Venex",           stats: { heal: 50 } },
  { posX: 40, posY: 80, type: "ARMA",     rarity: "COMUM",    name: "Pistola Onith",           stats: { damage: 18, accuracy: 60, ammo: 12 } },
  { posX: 65, posY: 75, type: "DEFESA",   rarity: "EPICO",    name: "Escudo Khael",            stats: { defense: 65 } },
  { posX: 10, posY: 50, type: "UTILIDADE",rarity: "COMUM",    name: "Mochila Tática",          stats: { capacity: 20 } },
  { posX: 90, posY: 15, type: "ARMA",     rarity: "MITICO",   name: "Canhão Khaaos Prime",     stats: { damage: 200, accuracy: 95, ammo: 2 } },
  { posX: 55, posY: 15, type: "CURATIVO", rarity: "COMUM",    name: "Bandagem",                stats: { heal: 10 } },
  { posX: 35, posY: 35, type: "ARMA",     rarity: "COMUM",    name: "Faca Skeetw",             stats: { damage: 12, accuracy: 99 } },
  { posX: 80, posY: 80, type: "DEFESA",   rarity: "LENDARIO", name: "Armadura Huran",          stats: { defense: 90 } },
  { posX: 25, posY: 15, type: "UTILIDADE",rarity: "RARO",     name: "Drone de Reconhecimento", stats: { vision: 80 } },
  { posX: 70, posY: 45, type: "ARMA",     rarity: "RARO",     name: "SMG Huran",               stats: { damage: 22, accuracy: 65, ammo: 25 } },
  { posX: 45, posY: 20, type: "CURATIVO", rarity: "EPICO",    name: "Adrenalina Khael",        stats: { heal: 75, speed: 20 } },
  { posX: 18, posY: 85, type: "DEFESA",   rarity: "COMUM",    name: "Capacete Simples",        stats: { defense: 15 } },
  { posX: 12, posY: 28, type: "RECURSO", rarity: "COMUM", name: "Metal Recuperado", stats: { materialCode: 1, quantity: 4, weight: 2 } },
  { posX: 26, posY: 62, type: "RECURSO", rarity: "COMUM", name: "Madeira Estrutural", stats: { materialCode: 2, quantity: 3, weight: 2 } },
  { posX: 38, posY: 12, type: "RECURSO", rarity: "COMUM", name: "Polímero", stats: { materialCode: 3, quantity: 3, weight: 2 } },
  { posX: 52, posY: 34, type: "RECURSO", rarity: "RARO", name: "Pólvora", stats: { materialCode: 4, quantity: 2, weight: 2 } },
  { posX: 68, posY: 52, type: "RECURSO", rarity: "RARO", name: "Componente Eletrônico", stats: { materialCode: 5, quantity: 2, weight: 2 } },
  { posX: 82, posY: 24, type: "RECURSO", rarity: "COMUM", name: "Fibra Tática", stats: { materialCode: 6, quantity: 4, weight: 2 } },
  { posX: 46, posY: 78, type: "RECURSO", rarity: "COMUM", name: "Gel Médico", stats: { materialCode: 7, quantity: 3, weight: 2 } },
  { posX: 91, posY: 68, type: "RECURSO", rarity: "EPICO", name: "Liga Cristalina", stats: { materialCode: 8, quantity: 1, weight: 3 } },
] as const;

// === TABLE DEFINITIONS ===

export const playerStats = pgTable("player_stats", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  rank: text("rank").notNull().default(PatenteKR.ZHEERS),
  xp: integer("xp").notNull().default(0),
  health: integer("health").notNull().default(100),
  maxHealth: integer("max_health").notNull().default(100),
  energy: integer("energy").notNull().default(100),
  maxEnergy: integer("max_energy").notNull().default(100),
  // BP_Character death system fields
  status: text("status").notNull().default(PlayerStatus.VIVO),
  kills: integer("kills").notNull().default(0),
  deaths: integer("deaths").notNull().default(0),
  lastSalaryDate: timestamp("last_salary_date"),
  specializationId: text("specialization_id"),
  selectedOperativeId: text("selected_operative_id").notNull().default("OP_MALE_VANGUARD"),
  // Persistent competitive ranking
  rating: integer("rating").notNull().default(1000), // ELO-like
  matchesPlayed: integer("matches_played").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  top5: integer("top5").notNull().default(0),
  seasonKills: integer("season_kills").notNull().default(0),
});

export const bankAccounts = pgTable("bank_accounts", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  weaponsBalance: numeric("weapons_balance").notNull().default("0"),
  bonusBalance: numeric("bonus_balance").notNull().default("0"),
  fbmBalance: numeric("fbm_balance").notNull().default("0"),
}, (table) => ({
  weaponsNonnegative: check("bank_weapons_nonnegative", sql`${table.weaponsBalance} >= 0`),
  bonusNonnegative: check("bank_bonus_nonnegative", sql`${table.bonusBalance} >= 0`),
  fbmNonnegative: check("bank_fbm_nonnegative", sql`${table.fbmBalance} >= 0`),
}));

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  type: text("type").notNull(),
  amountKrc: numeric("amount_krc").notNull(),
  amountUsd: numeric("amount_usd"),
  description: text("description"),
  operationId: uuid("operation_id"),
  timestamp: timestamp("timestamp").defaultNow(),
}, (table) => ({
  amountKrcNonnegative: check("transactions_amount_krc_nonnegative", sql`${table.amountKrc} >= 0`),
  amountUsdNonnegative: check("transactions_amount_usd_nonnegative", sql`${table.amountUsd} IS NULL OR ${table.amountUsd} >= 0`),
}));

export const economyIdempotency = pgTable("economy_idempotency", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  requestHash: text("request_hash").notNull(),
  responseStatus: integer("response_status"),
  responseBody: jsonb("response_body").$type<Record<string, unknown>>(),
  operationId: uuid("operation_id").notNull().defaultRandom(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userKeyUnique: uniqueIndex("economy_idempotency_user_key_unique").on(table.userId, table.idempotencyKey),
  operationIdUnique: uniqueIndex("economy_idempotency_operation_id_unique").on(table.operationId),
  createdAtIndex: index("economy_idempotency_created_at_idx").on(table.createdAt),
  idempotencyKeyFormat: check("economy_idem_key_format", sql`${table.idempotencyKey} ~ '^[A-Za-z0-9._~-]{16,128}$'`),
  requestHashSha256: check("economy_idem_hash_sha256", sql`length(${table.requestHash}) = 64`),
  responseStatusValid: check("economy_idem_response_status_valid", sql`${table.responseStatus} IS NULL OR ${table.responseStatus} BETWEEN 100 AND 599`),
}));

export const economyLedgerEntries = pgTable("economy_ledger_entries", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  operationId: uuid("operation_id").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  userId: text("user_id").notNull(),
  lineNumber: integer("line_number").notNull(),
  accountCode: text("account_code").notNull(),
  side: text("side").notNull(),
  amountKrc: numeric("amount_krc").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  operationLineUnique: uniqueIndex("economy_ledger_operation_line_unique").on(table.operationId, table.lineNumber),
  userKeyLineUnique: uniqueIndex("economy_ledger_user_key_line_unique").on(table.userId, table.idempotencyKey, table.lineNumber),
  userAccountTime: index("economy_ledger_user_account_time_idx").on(table.userId, table.accountCode, table.createdAt, table.id),
  idempotencyKeyFormat: check("economy_ledger_key_format", sql`${table.idempotencyKey} ~ '^[A-Za-z0-9._~-]{16,128}$'`),
  positiveLineNumber: check("economy_ledger_line_number_positive", sql`${table.lineNumber} > 0`),
  validSide: check("economy_ledger_side_valid", sql`${table.side} IN ('DEBIT', 'CREDIT')`),
  positiveAmount: check("economy_ledger_amount_positive", sql`${table.amountKrc} > 0`),
  validAccount: check("economy_ledger_account_valid", sql`${table.accountCode} IN ('wallet.weapons', 'wallet.bonus', 'wallet.fbm', 'external.deposit', 'system.loan_receivable', 'system.loan_interest_income', 'system.item_sales', 'system.item_repairs', 'system.armorer_fees', 'system.salary_expense', 'system.2pc_escrow', 'system.payment_receivable', 'equity.opening_balance', 'treasury.match_rewards', 'payout.in_transit')`),
}));

// ─── Economy 2PC (Two-Phase Commit) ─────────────────────────────────────────
// Escrow registry for atomic KRC transactions driven by the UE5 client
// (UKhaaosEconomyBridge2PC) or trusted game servers.
//
// Lifecycle: PREPARED (funds debited into escrow) → COMMITTED (destination
// credited) or ABORTED (funds refunded). Rows past expires_at are aborted by
// the GC loop (default TTL 60s, GC every 15s).
export const economy2pcTransactions = pgTable("economy_2pc_transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** ID gerado pelo cliente UE5 quando é um UUID canônico; senão só referência. */
  clientTransactionId: text("client_transaction_id"),
  /** Canonical actor: web userId or synthetic "ue5-player-<id>". */
  actorId: text("actor_id").notNull(),
  /** UE5 numeric player id, when the request came from the game client. */
  playerId: integer("player_id"),
  idempotencyKey: text("idempotency_key").notNull(),
  /** SHA-256 of the prepare payload; replays with a different payload are rejected. */
  requestHash: text("request_hash").notNull(),
  amountKrc: numeric("amount_krc").notNull(),
  description: text("description").notNull().default(""),
  itemId: text("item_id"),
  destinationAccount: text("destination_account").notNull().default("system.item_sales"),
  status: text("status").notNull().default("PREPARED"),
  coordinatorNodeId: text("coordinator_node_id"),
  prepareOperationId: uuid("prepare_operation_id"),
  commitOperationId: uuid("commit_operation_id"),
  abortOperationId: uuid("abort_operation_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
  committedAt: timestamp("committed_at"),
  abortedAt: timestamp("aborted_at"),
  abortReason: text("abort_reason"),
}, (table) => ({
  actorKeyUnique: uniqueIndex("economy_2pc_actor_key_unique").on(table.actorId, table.idempotencyKey),
  clientTxUnique: uniqueIndex("economy_2pc_client_tx_unique").on(table.clientTransactionId),
  statusIdx: index("economy_2pc_status_expires_idx").on(table.status, table.expiresAt),
  keyFormat: check("economy_2pc_key_format", sql`${table.idempotencyKey} ~ '^[A-Za-z0-9._~-]{16,128}$'`),
  requestHashSha256: check("economy_2pc_hash_sha256", sql`length(${table.requestHash}) = 64`),
  validStatus: check("economy_2pc_status_valid", sql`${table.status} IN ('PREPARED', 'COMMITTED', 'ABORTED')`),
  positiveAmount: check("economy_2pc_amount_positive", sql`${table.amountKrc} > 0`),
  validDestination: check("economy_2pc_destination_valid", sql`${table.destinationAccount} IN ('system.item_sales', 'system.item_repairs', 'external.deposit')`),
}));

export const paymentOrders = pgTable("payment_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  provider: text("provider").notNull().default("stripe"),
  productId: text("product_id").notNull(),
  productName: text("product_name").notNull(),
  priceBrlMinor: numeric("price_brl_minor", { precision: 12, scale: 0 }).notNull(),
  krcMinorUnits: numeric("krc_minor_units", { precision: 20, scale: 0 }).notNull(),
  currency: text("currency").notNull().default("brl"),
  status: text("status").notNull().default("created"),
  idempotencyKey: text("idempotency_key").notNull(),
  requestHash: text("request_hash").notNull(),
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  checkoutUrl: text("checkout_url"),
  livemode: boolean("livemode").notNull().default(false),
  refundedBrlMinor: numeric("refunded_brl_minor", { precision: 12, scale: 0 }).notNull().default("0"),
  reversedKrcMinorUnits: numeric("reversed_krc_minor_units", { precision: 20, scale: 0 }).notNull().default("0"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  paidAt: timestamp("paid_at"),
  fulfilledAt: timestamp("fulfilled_at"),
}, (table) => ({
  userIdempotencyUnique: uniqueIndex("payment_orders_user_idempotency_unique").on(table.userId, table.idempotencyKey),
  stripeSessionUnique: uniqueIndex("payment_orders_stripe_session_unique").on(table.stripeSessionId),
  stripePaymentIntentUnique: uniqueIndex("payment_orders_stripe_payment_intent_unique").on(table.stripePaymentIntentId),
  userCreatedIndex: index("payment_orders_user_created_idx").on(table.userId, table.createdAt),
  providerValid: check("payment_orders_provider_valid", sql`${table.provider} = 'stripe'`),
  currencyBrl: check("payment_orders_currency_brl", sql`${table.currency} = 'brl'`),
  statusValid: check("payment_orders_status_valid", sql`${table.status} IN ('created', 'pending', 'fulfilled', 'failed', 'expired', 'rejected', 'partially_refunded', 'refunded', 'disputed')`),
  pricePositive: check("payment_orders_price_positive", sql`${table.priceBrlMinor} >= 50`),
  krcPositive: check("payment_orders_krc_positive", sql`${table.krcMinorUnits} > 0`),
  requestHashSha256: check("payment_orders_request_hash_sha256", sql`length(${table.requestHash}) = 64`),
}));

export const paymentWebhookEvents = pgTable("payment_webhook_events", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  provider: text("provider").notNull().default("stripe"),
  eventId: text("event_id").notNull(),
  eventType: text("event_type").notNull(),
  payloadHash: text("payload_hash").notNull(),
  orderId: uuid("order_id"),
  status: text("status").notNull().default("received"),
  errorCode: text("error_code"),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
  processedAt: timestamp("processed_at"),
}, (table) => ({
  providerEventUnique: uniqueIndex("payment_webhook_events_provider_event_unique").on(table.provider, table.eventId),
  orderIndex: index("payment_webhook_events_order_idx").on(table.orderId, table.receivedAt),
  providerValid: check("payment_webhook_events_provider_valid", sql`${table.provider} = 'stripe'`),
  statusValid: check("payment_webhook_events_status_valid", sql`${table.status} IN ('received', 'processed', 'ignored', 'rejected')`),
  payloadHashSha256: check("payment_webhook_events_payload_hash_sha256", sql`length(${table.payloadHash}) = 64`),
}));

export const paymentComplianceProfiles = pgTable("payment_compliance_profiles", {
  userId: text("user_id").primaryKey(),
  countryCode: text("country_code"),
  ageVerifiedAt: timestamp("age_verified_at"),
  identityStatus: text("identity_status").notNull().default("unverified"),
  identityProvider: text("identity_provider"),
  identityReferenceHash: text("identity_reference_hash"),
  amlRiskLevel: text("aml_risk_level").notNull().default("medium"),
  termsVersion: text("terms_version"),
  termsAcceptedAt: timestamp("terms_accepted_at"),
  purchaseBlockedUntil: timestamp("purchase_blocked_until"),
  blockReasonCode: text("block_reason_code"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  countryValid: check("payment_compliance_country_valid", sql`${table.countryCode} IS NULL OR ${table.countryCode} ~ '^[A-Z]{2}$'`),
  identityStatusValid: check("payment_compliance_identity_status_valid", sql`${table.identityStatus} IN ('unverified', 'pending', 'verified', 'rejected', 'blocked')`),
  identityHashValid: check("payment_compliance_identity_hash_valid", sql`${table.identityReferenceHash} IS NULL OR length(${table.identityReferenceHash}) = 64`),
  amlRiskValid: check("payment_compliance_aml_risk_valid", sql`${table.amlRiskLevel} IN ('low', 'medium', 'high', 'blocked')`),
}));

export const paymentAdjustments = pgTable("payment_adjustments", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull(),
  providerEventId: text("provider_event_id").notNull(),
  kind: text("kind").notNull(),
  amountBrlMinor: numeric("amount_brl_minor", { precision: 12, scale: 0 }).notNull().default("0"),
  krcMinorUnits: numeric("krc_minor_units", { precision: 20, scale: 0 }).notNull().default("0"),
  receivableKrcMinorUnits: numeric("receivable_krc_minor_units", { precision: 20, scale: 0 }).notNull().default("0"),
  status: text("status").notNull(),
  operationId: uuid("operation_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  providerEventUnique: uniqueIndex("payment_adjustments_provider_event_unique").on(table.providerEventId),
  orderIndex: index("payment_adjustments_order_idx").on(table.orderId, table.createdAt),
  kindValid: check("payment_adjustments_kind_valid", sql`${table.kind} IN ('refund', 'dispute_created', 'dispute_won', 'dispute_lost')`),
  statusValid: check("payment_adjustments_status_valid", sql`${table.status} IN ('applied', 'manual_review', 'ignored')`),
  amountsNonnegative: check("payment_adjustments_amounts_nonnegative", sql`${table.amountBrlMinor} >= 0 AND ${table.krcMinorUnits} >= 0 AND ${table.receivableKrcMinorUnits} >= 0`),
}));

export const loans = pgTable("loans", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  principal: numeric("principal").notNull(),
  interest: numeric("interest").notNull(),
  totalDue: numeric("total_due").notNull(),
  daysRemaining: integer("days_remaining").notNull(),
  isPaid: boolean("is_paid").default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  principalNonnegative: check("loans_principal_nonnegative", sql`${table.principal} >= 0`),
  interestNonnegative: check("loans_interest_nonnegative", sql`${table.interest} >= 0`),
  totalDueNonnegative: check("loans_total_due_nonnegative", sql`${table.totalDue} >= 0`),
  daysRemainingNonnegative: check("loans_days_remaining_nonnegative", sql`${table.daysRemaining} >= 0`),
  isPaidPresent: check("loans_is_paid_present", sql`${table.isPaid} IS NOT NULL`),
}));

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  rarity: text("rarity").notNull().default(Rarity.COMUM),
  durability: numeric("durability").notNull().default("100"),
  maxDurability: numeric("max_durability").notNull().default("100"),
  isEquipped: boolean("is_equipped").default(false),
  stats: jsonb("stats").$type<Record<string, number>>(),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  durabilityNonnegative: check("items_durability_nonnegative", sql`${table.durability} >= 0`),
  maxDurabilityNonnegative: check("items_max_durability_nonnegative", sql`${table.maxDurability} >= 0`),
  durabilityWithinMaximum: check("items_durability_within_maximum", sql`${table.durability} <= ${table.maxDurability}`),
}));

/** Empilhamento de matérias-primas coletadas; receitas/custos vêm do catálogo compartilhado. */
export const playerMaterials = pgTable("player_materials", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  materialId: text("material_id").notNull(),
  quantity: integer("quantity").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  ownerMaterialUnique: uniqueIndex("player_materials_owner_material_uq").on(table.userId, table.materialId),
  ownerIndex: index("player_materials_owner_idx").on(table.userId, table.materialId),
  quantityNonnegative: check("player_materials_quantity_nonnegative", sql`${table.quantity} >= 0`),
}));

// BP_SafeZone Actor equivalent
export const zoneSessions = pgTable("zone_sessions", {
  id: serial("id").primaryKey(),
  isActive: boolean("is_active").notNull().default(false),
  currentPhase: integer("current_phase").notNull().default(1),
  phaseStartedAt: timestamp("phase_started_at").notNull().defaultNow(),
  isShrinking: boolean("is_shrinking").notNull().default(false),
  centerX: integer("center_x").notNull().default(50),
  centerY: integer("center_y").notNull().default(50),
  createdAt: timestamp("created_at").defaultNow(),
});

// BP_LootBase / ST_ItemData equivalent — items spawned on the map ground
export const lootItems = pgTable("loot_items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  rarity: text("rarity").notNull().default(Rarity.COMUM),
  posX: integer("pos_x").notNull(),
  posY: integer("pos_y").notNull(),
  isPickedUp: boolean("is_picked_up").notNull().default(false),
  pickedUpBy: text("picked_up_by"),
  pickedUpAt: timestamp("picked_up_at"),
  stats: jsonb("stats").$type<Record<string, number>>(),
  sessionId: integer("session_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Elimination log (BP_Character death event equivalent)
export const eliminations = pgTable("eliminations", {
  id: serial("id").primaryKey(),
  eliminatedUserId: text("eliminated_user_id").notNull(),
  eliminatedName: text("eliminated_name"),
  eliminatorUserId: text("eliminator_user_id"),
  eliminatorName: text("eliminator_name"),
  cause: text("cause").notNull().default("ZONA"), // ZONA | PVP | QUEDA | AMBIENTE
  sessionId: integer("session_id"),
  timestamp: timestamp("timestamp").defaultNow(),
});

// Match results for ranking history / leaderboard
export const matchResults = pgTable("match_results", {
  id: serial("id").primaryKey(),
  roomId: text("room_id").notNull(),
  userId: text("user_id").notNull(),
  placement: integer("placement").notNull(), // 1 = winner
  kills: integer("kills").notNull().default(0),
  damageDealt: integer("damage_dealt").notNull().default(0),
  survivedMs: integer("survived_ms").notNull().default(0),
  ratingBefore: integer("rating_before").notNull(),
  ratingAfter: integer("rating_after").notNull(),
  xpGained: integer("xp_gained").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  roomUserUnique: uniqueIndex("match_results_room_user_uq").on(table.roomId, table.userId),
}));

// Special Class governance audit; isolated from player profiles, banks and match state.
export const marshalCouncils = pgTable("marshal_councils", {
  id: uuid("id").primaryKey(),
  actorId: text("actor_id").notNull(),
  idempotencyKey: uuid("idempotency_key").notNull(),
  payloadHash: varchar("payload_hash", { length: 64 }).notNull(),
  subject: varchar("subject", { length: 120 }).notNull(),
  worldId: varchar("world_id", { length: 8 }).notNull(),
  periodSeconds: integer("period_seconds"),
  telemetrySnapshot: jsonb("telemetry_snapshot").$type<Record<string, unknown>>().notNull(),
  status: varchar("status", { length: 16 }).notNull().default("queued"),
  result: jsonb("result").$type<Record<string, unknown>>(),
  errorCode: varchar("error_code", { length: 64 }),
  attemptId: uuid("attempt_id"),
  leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  actorIdempotency: uniqueIndex("marshal_councils_actor_idempotency_uq").on(table.actorId, table.idempotencyKey),
  actorCreated: index("marshal_councils_actor_created_idx").on(table.actorId, table.createdAt),
  statusUpdated: index("marshal_councils_status_updated_idx").on(table.status, table.updatedAt),
  statusLease: index("marshal_councils_status_lease_idx").on(table.status, table.leaseExpiresAt),
}));

export const marshalProposals = pgTable("marshal_proposals", {
  id: uuid("id").primaryKey(),
  councilId: uuid("council_id").notNull().references(() => marshalCouncils.id, { onDelete: "cascade" }),
  actorId: text("actor_id").notNull(),
  subject: varchar("subject", { length: 120 }).notNull(),
  governance: jsonb("governance").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  councilSubject: uniqueIndex("marshal_proposals_council_subject_uq").on(table.councilId, table.subject),
  actorCreated: index("marshal_proposals_actor_created_idx").on(table.actorId, table.createdAt),
}));

// === RELATIONS ===
export const playerStatsRelations = relations(playerStats, ({ one }) => ({
  user: one(users, { fields: [playerStats.userId], references: [users.id] }),
}));
export const bankAccountsRelations = relations(bankAccounts, ({ one }) => ({
  user: one(users, { fields: [bankAccounts.userId], references: [users.id] }),
}));
export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, { fields: [transactions.userId], references: [users.id] }),
}));
export const loansRelations = relations(loans, ({ one }) => ({
  user: one(users, { fields: [loans.userId], references: [users.id] }),
}));
export const itemsRelations = relations(items, ({ one }) => ({
  user: one(users, { fields: [items.userId], references: [users.id] }),
}));

// === BASE SCHEMAS ===
export const insertTransactionSchema = createInsertSchema(transactions).omit({ id: true, timestamp: true });
export const insertLoanSchema = createInsertSchema(loans).omit({ id: true, createdAt: true, isPaid: true });
export const insertItemSchema = createInsertSchema(items).omit({ id: true, createdAt: true });

// === TYPES ===
export type BankAccount = typeof bankAccounts.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type EconomyIdempotency = typeof economyIdempotency.$inferSelect;
export type Economy2PCTransaction = typeof economy2pcTransactions.$inferSelect;
export type Loan = typeof loans.$inferSelect;
export type Item = typeof items.$inferSelect;
export type PlayerMaterial = typeof playerMaterials.$inferSelect;
export type PlayerStats = typeof playerStats.$inferSelect;
export type ZoneSession = typeof zoneSessions.$inferSelect;
export type LootItem = typeof lootItems.$inferSelect;
export type Elimination = typeof eliminations.$inferSelect;
export type MatchResult = typeof matchResults.$inferSelect;
export interface DepositRequest { amountUsd: number | string; }
export interface TransferRequest { amountKrc: number | string; destination: "fbm" | "bonus"; }
export interface LoanRequest { amountKrc: number; days: number; }
export interface CreateItemRequest { name: string; type: keyof typeof ItemType; rarity?: keyof typeof Rarity; }

// Zone computed response
export interface ZoneStatus {
  isActive: boolean;
  sessionId: number | null;
  currentPhase: number;
  totalPhases: number;
  isShrinking: boolean;
  currentRadiusPct: number;
  targetRadiusPct: number;
  prevRadiusPct: number;
  waitTimeRemaining: number;
  shrinkTimeRemaining: number;
  shrinkProgress: number;
  damagePerTick: number;
  centerX: number;
  centerY: number;
}

// === DISCORD INTEGRATION TABLES ===

/** Discord ↔ EOS account links (bidirectional) */
export const discordLinks = pgTable("discord_links", {
  id: serial("id").primaryKey(),
  discordId: varchar("discord_id", { length: 32 }).notNull(),
  discordUsername: varchar("discord_username", { length: 64 }).notNull().default("Unknown"),
  eosId: varchar("eos_id", { length: 64 }).notNull(),
  playerName: varchar("player_name", { length: 64 }).notNull().default("Unknown"),
  hasBetaRole: boolean("has_beta_role").notNull().default(false),
  linkedAt: timestamp("linked_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("idx_discord_links_discord_id").on(table.discordId),
  uniqueIndex("idx_discord_links_eos_id").on(table.eosId),
]);

/** Tournaments (persisted, replaces in-memory Map) */
export const tournaments = pgTable("tournaments", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  state: varchar("state", { length: 32 }).notNull().default("registration"),
  registeredCount: integer("registered_count").notNull().default(0),
  maxParticipants: integer("max_participants").notNull().default(64),
  currentRound: integer("current_round").notNull().default(0),
  rounds: integer("rounds").notNull().default(6),
  minElo: integer("min_elo").notNull().default(0),
  prizePool: integer("prize_pool").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type DiscordLink = typeof discordLinks.$inferSelect;
export type Tournament = typeof tournaments.$inferSelect;

/**
 * Fase 16 — livro de reclamações 2PC dos payouts de fim de partida.
 * PREPARE reserva o prêmio (treasury.match_rewards → payout.in_transit),
 * COMMIT credita a wallet do jogador, ABORT devolve à treasury. A chave de
 * idempotência é determinística (payout.<roomId>.<userId>) — retries e
 * concorrência convergem sem pagar duas vezes. Valor/identidade são
 * imutáveis após o prepare (trigger match_payout_identity_immutable).
 */
export const matchPayoutClaims = pgTable("match_payout_claims", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  roomId: text("room_id").notNull(),
  userId: text("user_id").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  krcAmount: numeric("krc_amount").notNull(),
  status: text("status").notNull(),
  prepareOperationId: uuid("prepare_operation_id").notNull(),
  resolveOperationId: uuid("resolve_operation_id"),
  reason: text("reason"),
  preparedAt: timestamp("prepared_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
}, (table) => ({
  roomUserUnique: uniqueIndex("match_payout_room_user_unique").on(table.roomId, table.userId),
  userKeyUnique: uniqueIndex("match_payout_user_key_unique").on(table.userId, table.idempotencyKey),
  statusPreparedIdx: index("match_payout_status_prepared_idx").on(table.status, table.preparedAt),
  statusValid: check("match_payout_status_valid", sql`${table.status} IN ('PREPARED', 'COMMITTED', 'ABORTED')`),
  amountPositive: check("match_payout_amount_positive", sql`${table.krcAmount} > 0`),
  keyFormat: check("match_payout_key_format", sql`${table.idempotencyKey} ~ '^[A-Za-z0-9._~-]{16,128}$'`),
  reasonBounded: check("match_payout_reason_bounded", sql`${table.reason} IS NULL OR length(${table.reason}) <= 256`),
}));

export type MatchPayoutClaim = typeof matchPayoutClaims.$inferSelect;

// ─── Fase 47.1 — Persistência PostgreSQL do alistamento (interface EnrollmentStore do #252) ──
// Materializa a store plugável do alistamento canônico: a MESMA shape de
// sessão (step/data/terms/fee), única por usuário, sobrevivente a restarts.
// O ledger double-entry da taxa vive em server/game/enrollmentLedger.ts
// (contas canônicas da whitelist 0010 — nenhuma constraint nova aqui).
export const enrollmentSessions = pgTable("enrollment_sessions", {
  userId: text("user_id").primaryKey(),
  protocol: varchar("protocol", { length: 32 }).notNull().unique(),
  step: text("step").notNull().default("AWAITING_DATA"),
  data: jsonb("data"),
  terms: jsonb("terms"),
  fee: jsonb("fee"),
  bonusKrcCredited: numeric("bonus_krc_credited").notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  stepIdx: index("enrollment_sessions_step_idx").on(table.step),
  protocolIdx: index("enrollment_sessions_protocol_idx").on(table.protocol),
  stepValid: check("enrollment_sessions_step_valid", sql`${table.step} IN ('AWAITING_DATA', 'AWAITING_TERMS', 'AWAITING_FEE', 'COMPLETED')`),
  protocolFormat: check("enrollment_sessions_protocol_format", sql`${table.protocol} ~ '^KR-REG-[0-9A-Z]{8}$'`),
  bonusNonnegative: check("enrollment_sessions_bonus_nonnegative", sql`${table.bonusKrcCredited} >= 0`),
}));

export type EnrollmentSessionRow = typeof enrollmentSessions.$inferSelect;

// ─── Campaign / Special Incursion Event persistence ────────────────────────
// Player IDs intentionally remain text without an auth.users FK: the game
// supports multiple identity providers and synthetic UE player identities.
export const cieCampaigns = pgTable("cie_campaigns", {
  campaignId: varchar("campaign_id", { length: 64 }).primaryKey(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("ACTIVE"),
  ruleVersion: varchar("rule_version", { length: 32 }).notNull().default("GDD-03A-03-v0.2"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  statusCheck: check("cie_campaigns_status_check", sql`${table.status} IN ('ACTIVE', 'COMPLETED', 'CANCELLED')`),
}));

export const cieCampaignPlayers = pgTable("cie_campaign_players", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  campaignId: varchar("campaign_id", { length: 64 }).notNull().references(() => cieCampaigns.campaignId, { onDelete: "cascade" }),
  playerId: text("player_id").notNull(),
  state: varchar("state", { length: 16 }).notNull(),
  currentDay: integer("current_day").notNull().default(1),
  returnUsed: boolean("return_used").notNull().default(false),
  presenceExpiresAt: timestamp("presence_expires_at", { withTimezone: true }),
  presenceUpdatedAt: timestamp("presence_updated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  campaignPlayerUnique: uniqueIndex("cie_campaign_players_campaign_player_uq").on(table.campaignId, table.playerId),
  eligiblePresenceIdx: index("cie_campaign_players_presence_idx").on(table.campaignId, table.currentDay, table.state, table.presenceExpiresAt),
  stateCheck: check("cie_campaign_players_state_check", sql`${table.state} IN ('SURVIVOR', 'ELIMINATED', 'COMPLETED')`),
  dayCheck: check("cie_campaign_players_day_check", sql`${table.currentDay} BETWEEN 1 AND 7`),
}));

export const cieEvents = pgTable("cie_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: varchar("campaign_id", { length: 64 }).notNull().references(() => cieCampaigns.campaignId, { onDelete: "cascade" }),
  campaignDay: integer("campaign_day").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("ARMED"),
  scheduledTriggerAt: timestamp("scheduled_trigger_at", { withTimezone: true }).notNull(),
  retryUntilAt: timestamp("retry_until_at", { withTimezone: true }).notNull(),
  nextCheckAt: timestamp("next_check_at", { withTimezone: true }).notNull(),
  regularRingsResolved: boolean("regular_rings_resolved").notNull().default(false),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  registrationClosesAt: timestamp("registration_closes_at", { withTimezone: true }),
  rosterLockedAt: timestamp("roster_locked_at", { withTimezone: true }),
  seed: varchar("seed", { length: 128 }),
  resultHash: varchar("result_hash", { length: 64 }),
  ruleVersion: varchar("rule_version", { length: 32 }).notNull().default("GDD-03A-03-v0.2"),
  failureReason: varchar("failure_reason", { length: 64 }),
  roomId: varchar("room_id", { length: 128 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  campaignDayUnique: uniqueIndex("cie_events_campaign_day_uq").on(table.campaignId, table.campaignDay),
  dueIdx: index("cie_events_due_idx").on(table.status, table.nextCheckAt),
  statusCheck: check("cie_events_status_check", sql`${table.status} IN ('ARMED', 'REGISTRATION', 'LOCKED', 'IN_PROGRESS', 'RESOLVING', 'COMPLETED', 'EXPIRED', 'CANCELLED')`),
  dayCheck: check("cie_events_day_check", sql`${table.campaignDay} BETWEEN 1 AND 6`),
  retryAfterTrigger: check("cie_events_retry_after_trigger_check", sql`${table.retryUntilAt} >= ${table.scheduledTriggerAt}`),
}));

export const cieParticipants = pgTable("cie_participants", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  eventId: uuid("event_id").notNull().references(() => cieEvents.id, { onDelete: "cascade" }),
  playerId: text("player_id").notNull(),
  role: varchar("role", { length: 16 }).notNull(),
  registeredAt: timestamp("registered_at", { withTimezone: true }).notNull().defaultNow(),
  selected: boolean("selected").notNull().default(false),
  presenceObservedAt: timestamp("presence_observed_at", { withTimezone: true }),
  placement: integer("placement"),
  aliveAtEnd: boolean("alive_at_end"),
  returnSealAtFinish: boolean("return_seal_at_finish").notNull().default(false),
  resolution: varchar("resolution", { length: 32 }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
}, (table) => ({
  eventPlayerUnique: uniqueIndex("cie_participants_event_player_uq").on(table.eventId, table.playerId),
  eventRoleIdx: index("cie_participants_event_role_idx").on(table.eventId, table.role, table.selected),
  placementCheck: check("cie_participants_placement_check", sql`${table.placement} IS NULL OR ${table.placement} > 0`),
  roleCheck: check("cie_participants_role_check", sql`${table.role} IN ('SURVIVOR', 'ELIMINATED')`),
  resolutionCheck: check("cie_participants_resolution_check", sql`${table.resolution} IS NULL OR ${table.resolution} IN ('RETURN_NEXT_DAY', 'REMAINS_ELIMINATED', 'SURVIVOR_REMAINS_ACTIVE', 'SURVIVOR_ELIMINATED_IN_CIE')`),
}));

export const cieOutbox = pgTable("cie_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  dedupeKey: varchar("dedupe_key", { length: 160 }).notNull().unique(),
  eventId: uuid("event_id").notNull().references(() => cieEvents.id, { onDelete: "cascade" }),
  playerId: text("player_id"),
  eventType: varchar("event_type", { length: 32 }).notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  status: varchar("status", { length: 16 }).notNull().default("PENDING"),
  attempts: integer("attempts").notNull().default(0),
  availableAt: timestamp("available_at", { withTimezone: true }).notNull().defaultNow(),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  claimToken: uuid("claim_token"),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lastError: varchar("last_error", { length: 512 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  pendingIdx: index("cie_outbox_pending_idx").on(table.status, table.availableAt),
  statusCheck: check("cie_outbox_status_check", sql`${table.status} IN ('PENDING', 'PROCESSING', 'DELIVERED', 'DEAD')`),
  attemptsCheck: check("cie_outbox_attempts_check", sql`${table.attempts} >= 0`),
  claimLeaseCheck: check("cie_outbox_claim_lease_check", sql`(${table.status} = 'PROCESSING' AND ${table.claimToken} IS NOT NULL AND ${table.lockedUntil} IS NOT NULL) OR (${table.status} <> 'PROCESSING' AND ${table.claimToken} IS NULL AND ${table.lockedUntil} IS NULL)`),
  deliveredAtCheck: check("cie_outbox_delivered_at_check", sql`(${table.status} = 'DELIVERED' AND ${table.deliveredAt} IS NOT NULL) OR (${table.status} <> 'DELIVERED' AND ${table.deliveredAt} IS NULL)`),
  lastErrorBounded: check("cie_outbox_last_error_bounded_check", sql`${table.lastError} IS NULL OR length(${table.lastError}) <= 512`),
}));

export type CieCampaign = typeof cieCampaigns.$inferSelect;
export type CieCampaignPlayer = typeof cieCampaignPlayers.$inferSelect;
export type CieEvent = typeof cieEvents.$inferSelect;
export type CieParticipant = typeof cieParticipants.$inferSelect;
export type CieOutboxMessage = typeof cieOutbox.$inferSelect;

// ─── Regular campaign intake / 100-player Ring persistence ──────────────────
// These tables model regular campaign progression. CIE retains its own event
// tables above; both reference the durable campaign identity in cie_campaigns.
export const campaignPlayers = pgTable("campaign_players", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  campaignId: varchar("campaign_id", { length: 64 }).notNull().references(() => cieCampaigns.campaignId, { onDelete: "cascade" }),
  playerId: text("player_id").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("READY"),
  currentDay: integer("current_day").notNull().default(1),
  attemptsUsedToday: integer("attempts_used_today").notNull().default(0),
  activeMatchId: varchar("active_match_id", { length: 128 }),
  ringProtectionUntil: timestamp("ring_protection_until", { withTimezone: true }),
  presenceExpiresAt: timestamp("presence_expires_at", { withTimezone: true }),
  returnUsed: boolean("return_used").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  campaignPlayerUnique: uniqueIndex("campaign_players_campaign_player_uq").on(table.campaignId, table.playerId),
  rosterLookupIdx: index("campaign_players_roster_lookup_idx").on(table.campaignId, table.currentDay, table.status, table.ringProtectionUntil),
  statusCheck: check("campaign_players_status_check", sql`${table.status} IN ('READY', 'IN_RING', 'ELIMINATED', 'COMPLETED')`),
  dayCheck: check("campaign_players_day_check", sql`${table.currentDay} BETWEEN 1 AND 7`),
  attemptsCheck: check("campaign_players_attempts_check", sql`${table.attemptsUsedToday} IN (0, 1)`),
  activeMatchCheck: check("campaign_players_active_match_check", sql`(${table.status} = 'IN_RING' AND ${table.attemptsUsedToday} = 1 AND ${table.activeMatchId} IS NOT NULL) OR (${table.status} <> 'IN_RING' AND ${table.activeMatchId} IS NULL)`),
}));

export const campaignIntakes = pgTable("campaign_intakes", {
  intakeId: uuid("intake_id").primaryKey().defaultRandom(),
  campaignId: varchar("campaign_id", { length: 64 }).notNull().references(() => cieCampaigns.campaignId, { onDelete: "cascade" }),
  campaignDay: integer("campaign_day").notNull(),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
  closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("OPEN"),
  nextCheckAt: timestamp("next_check_at", { withTimezone: true }).notNull(),
  drawSeed: varchar("draw_seed", { length: 128 }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  intakeContextUnique: uniqueIndex("campaign_intakes_intake_context_uq").on(table.intakeId, table.campaignId, table.campaignDay),
  dueIdx: index("campaign_intakes_due_idx").on(table.status, table.nextCheckAt),
  statusCheck: check("campaign_intakes_status_check", sql`${table.status} IN ('OPEN', 'WAITING_FOR_POOL', 'CLOSED', 'CANCELLED')`),
  dayCheck: check("campaign_intakes_day_check", sql`${table.campaignDay} BETWEEN 1 AND 7`),
  timeCheck: check("campaign_intakes_time_check", sql`${table.closesAt} > ${table.openedAt}`),
  closedAtCheck: check("campaign_intakes_closed_at_check", sql`(${table.status} = 'CLOSED' AND ${table.closedAt} IS NOT NULL) OR (${table.status} <> 'CLOSED' AND ${table.closedAt} IS NULL)`),
}));

export const campaignIntakeSignups = pgTable("campaign_intake_signups", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  intakeId: uuid("intake_id").notNull(),
  campaignId: varchar("campaign_id", { length: 64 }).notNull(),
  campaignDay: integer("campaign_day").notNull(),
  playerId: text("player_id").notNull(),
  source: varchar("source", { length: 8 }).notNull().default("SIGNED"),
  registeredAt: timestamp("registered_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  intakePlayerUnique: uniqueIndex("campaign_intake_signups_intake_player_uq").on(table.intakeId, table.playerId),
  dailyPlayerUnique: uniqueIndex("campaign_intake_signups_daily_player_uq").on(table.campaignId, table.campaignDay, table.playerId),
  campaignPlayerIdx: index("campaign_intake_signups_campaign_idx").on(table.campaignId, table.campaignDay, table.intakeId),
  intakeContextFk: foreignKey({
    name: "campaign_intake_signups_intake_context_fk",
    columns: [table.intakeId, table.campaignId, table.campaignDay],
    foreignColumns: [campaignIntakes.intakeId, campaignIntakes.campaignId, campaignIntakes.campaignDay],
  }).onDelete("cascade"),
  campaignPlayerFk: foreignKey({
    name: "campaign_intake_signups_campaign_player_fk",
    columns: [table.campaignId, table.playerId],
    foreignColumns: [campaignPlayers.campaignId, campaignPlayers.playerId],
  }).onDelete("cascade"),
  sourceCheck: check("campaign_intake_signups_source_check", sql`${table.source} IN ('SIGNED', 'RANDOM')`),
  dayCheck: check("campaign_intake_signups_day_check", sql`${table.campaignDay} BETWEEN 1 AND 7`),
}));

export const campaignRings = pgTable("campaign_rings", {
  ringId: uuid("ring_id").primaryKey().defaultRandom(),
  intakeId: uuid("intake_id").notNull().unique().references(() => campaignIntakes.intakeId, { onDelete: "restrict" }),
  campaignId: varchar("campaign_id", { length: 64 }).notNull().references(() => cieCampaigns.campaignId, { onDelete: "cascade" }),
  campaignDay: integer("campaign_day").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("PREPARING"),
  drawSeed: varchar("draw_seed", { length: 128 }),
  roomId: varchar("room_id", { length: 128 }),
  finishReason: varchar("finish_reason", { length: 16 }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  ringContextUnique: uniqueIndex("campaign_rings_ring_context_uq").on(table.ringId, table.campaignId, table.campaignDay),
  roomUnique: uniqueIndex("campaign_rings_room_uq").on(table.roomId),
  dueIdx: index("campaign_rings_status_idx").on(table.status, table.updatedAt),
  statusCheck: check("campaign_rings_status_check", sql`${table.status} IN ('PREPARING', 'READY', 'IN_PROGRESS', 'FINISHED', 'CANCELLED')`),
  dayCheck: check("campaign_rings_day_check", sql`${table.campaignDay} BETWEEN 1 AND 7`),
  finishReasonCheck: check("campaign_rings_finish_reason_check", sql`${table.finishReason} IS NULL OR ${table.finishReason} IN ('LAST_SURVIVOR', 'TIME_LIMIT')`),
  finishTimeCheck: check("campaign_rings_finish_time_check", sql`${table.finishedAt} IS NULL OR (${table.startedAt} IS NOT NULL AND ${table.finishedAt} >= ${table.startedAt})`),
}));

export const campaignRingPlayers = pgTable("campaign_ring_players", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  ringId: uuid("ring_id").notNull(),
  campaignId: varchar("campaign_id", { length: 64 }).notNull(),
  campaignDay: integer("campaign_day").notNull(),
  playerId: text("player_id").notNull(),
  source: varchar("source", { length: 8 }).notNull(),
  selectedAt: timestamp("selected_at", { withTimezone: true }).notNull().defaultNow(),
  placement: integer("placement"),
  aliveAtFinish: boolean("alive_at_finish"),
  finalHealth: integer("final_health"),
  accountXp: numeric("account_xp"),
  battlesPlayed: integer("battles_played"),
  lifetimeKills: integer("lifetime_kills"),
  lifetimeDeaths: integer("lifetime_deaths"),
  randomTieBreak: bigint("random_tie_break", { mode: "number" }),
}, (table) => ({
  ringPlayerUnique: uniqueIndex("campaign_ring_players_ring_player_uq").on(table.ringId, table.playerId),
  dailyPlayerUnique: uniqueIndex("campaign_ring_players_campaign_day_player_uq").on(table.campaignId, table.campaignDay, table.playerId),
  ringRosterIdx: index("campaign_ring_players_roster_idx").on(table.ringId, table.source, table.placement),
  ringContextFk: foreignKey({
    name: "campaign_ring_players_ring_context_fk",
    columns: [table.ringId, table.campaignId, table.campaignDay],
    foreignColumns: [campaignRings.ringId, campaignRings.campaignId, campaignRings.campaignDay],
  }).onDelete("cascade"),
  campaignPlayerFk: foreignKey({
    name: "campaign_ring_players_campaign_player_fk",
    columns: [table.campaignId, table.playerId],
    foreignColumns: [campaignPlayers.campaignId, campaignPlayers.playerId],
  }).onDelete("cascade"),
  sourceCheck: check("campaign_ring_players_source_check", sql`${table.source} IN ('SIGNED', 'RANDOM')`),
  dayCheck: check("campaign_ring_players_day_check", sql`${table.campaignDay} BETWEEN 1 AND 7`),
  placementCheck: check("campaign_ring_players_placement_check", sql`${table.placement} IS NULL OR ${table.placement} > 0`),
  randomTieBreakCheck: check("campaign_ring_players_tiebreak_check", sql`${table.randomTieBreak} IS NULL OR ${table.randomTieBreak} BETWEEN 0 AND 4294967295`),
  metricsCheck: check("campaign_ring_players_metrics_check", sql`(${table.finalHealth} IS NULL OR ${table.finalHealth} >= 0) AND (${table.accountXp} IS NULL OR ${table.accountXp} >= 0) AND (${table.battlesPlayed} IS NULL OR ${table.battlesPlayed} >= 0) AND (${table.lifetimeKills} IS NULL OR ${table.lifetimeKills} >= 0) AND (${table.lifetimeDeaths} IS NULL OR ${table.lifetimeDeaths} >= 0)`),
}));

export const campaignOutbox = pgTable("campaign_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  dedupeKey: varchar("dedupe_key", { length: 200 }).notNull().unique(),
  eventType: varchar("event_type", { length: 64 }).notNull(),
  aggregateId: varchar("aggregate_id", { length: 128 }).notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  status: varchar("status", { length: 16 }).notNull().default("PENDING"),
  attempts: integer("attempts").notNull().default(0),
  availableAt: timestamp("available_at", { withTimezone: true }).notNull().defaultNow(),
  claimToken: uuid("claim_token"),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  lastError: varchar("last_error", { length: 512 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  pendingIdx: index("campaign_outbox_pending_idx").on(table.status, table.availableAt),
  statusCheck: check("campaign_outbox_status_check", sql`${table.status} IN ('PENDING', 'PROCESSING', 'DELIVERED', 'DEAD')`),
  attemptsCheck: check("campaign_outbox_attempts_check", sql`${table.attempts} >= 0`),
  deliveredAtCheck: check("campaign_outbox_delivered_at_check", sql`(${table.status} = 'DELIVERED' AND ${table.deliveredAt} IS NOT NULL) OR (${table.status} <> 'DELIVERED' AND ${table.deliveredAt} IS NULL)`),
  claimLeaseCheck: check("campaign_outbox_claim_lease_check", sql`(${table.status} = 'PROCESSING' AND ${table.claimToken} IS NOT NULL AND ${table.lockedUntil} IS NOT NULL) OR (${table.status} <> 'PROCESSING' AND ${table.claimToken} IS NULL AND ${table.lockedUntil} IS NULL)`),
}));

export type CampaignPlayerRow = typeof campaignPlayers.$inferSelect;
export type CampaignIntakeRow = typeof campaignIntakes.$inferSelect;
export type CampaignIntakeSignupRow = typeof campaignIntakeSignups.$inferSelect;
export type CampaignRingRow = typeof campaignRings.$inferSelect;
export type CampaignRingPlayerRow = typeof campaignRingPlayers.$inferSelect;
export type CampaignOutboxRow = typeof campaignOutbox.$inferSelect;
