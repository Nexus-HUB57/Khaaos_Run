// Protocolo KR de Recompensa — camada interna gated (cânone de Lucas, 2026-12-26).
// KRC é moeda interna de Glória: sem conversão, saque, carteira, USDT ou
// promessa de pagamento enquanto lastro, regulamento e compliance não existirem.
// Nunca coletar seed, chave privada, endereço de carteira ou KYC nesta camada.

export const REWARD_PROTOCOL = {
  mode: "lore" as const,
  publicPhrase:
    "Recompensa canônica de Glória. KRC é moeda interna, sem conversão ou saque ativos. Nenhuma oferta real está aberta nesta campanha.",
  compliance: {
    legalApproved: false,
    rulesPublished: false,
    backingSegregated: false,
    buyerEntityIdentified: false,
    kycAmlReady: false,
    custodianApproved: false,
  },
  liveOfferEnabled: false,
  conversionEnabled: false,
  withdrawalEnabled: false,
  walletCollectionEnabled: false,
} as const;

export type RewardCompliance = {
  legalApproved: boolean;
  rulesPublished: boolean;
  backingSegregated: boolean;
  buyerEntityIdentified: boolean;
  kycAmlReady: boolean;
  custodianApproved: boolean;
};

export type RewardState =
  | "LORE_ONLY"
  | "RESULT_SNAPSHOT"
  | "INTEGRITY_REVIEW"
  | "IDENTITY_REVIEW"
  | "OFFER_BLOCKED_NO_COMPLIANCE";

export type ChampionSnapshot = {
  campaignId: string;
  accountId: string;
  position: number;
  gloryKrc: number;
  rulesVersion: string;
  matchIds: readonly string[];
};

export type GloryLot = {
  lotId: string;
  campaignId: string;
  accountId: string;
  gloryKrc: number;
  blocked: true;
  spendable: false;
  transferable: false;
  convertible: false;
  state: RewardState;
};

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** Congela o snapshot do campeão num lote de Glória bloqueado e idempotente. */
export function freezeChampionLot(snapshot: ChampionSnapshot): GloryLot {
  if (!snapshot.campaignId || !snapshot.accountId) {
    throw new Error("REWARD_SNAPSHOT_IDENTITY_REQUIRED");
  }
  if (!Number.isInteger(snapshot.position) || snapshot.position < 1) {
    throw new Error("REWARD_SNAPSHOT_POSITION_INVALID");
  }
  if (!Number.isFinite(snapshot.gloryKrc) || snapshot.gloryKrc < 0) {
    throw new Error("REWARD_SNAPSHOT_KRC_INVALID");
  }
  const lotId = `glory-${fnv1a(
    [snapshot.campaignId, snapshot.accountId, snapshot.position, snapshot.gloryKrc, snapshot.rulesVersion].join("|"),
  )}`;
  return {
    lotId,
    campaignId: snapshot.campaignId,
    accountId: snapshot.accountId,
    gloryKrc: snapshot.gloryKrc,
    blocked: true,
    spendable: false,
    transferable: false,
    convertible: false,
    state: "RESULT_SNAPSHOT",
  };
}

const NEXT: Record<RewardState, RewardState | null> = {
  LORE_ONLY: "RESULT_SNAPSHOT",
  RESULT_SNAPSHOT: "INTEGRITY_REVIEW",
  INTEGRITY_REVIEW: "IDENTITY_REVIEW",
  IDENTITY_REVIEW: "OFFER_BLOCKED_NO_COMPLIANCE",
  OFFER_BLOCKED_NO_COMPLIANCE: null,
};

/** Avança só pela trilha interna; oferta real nunca nasce nesta camada. */
export function advanceRewardState(state: RewardState): RewardState {
  const next = NEXT[state];
  if (!next) throw new Error("REWARD_STATE_TERMINAL_GATED");
  return next;
}

export function complianceComplete(c: RewardCompliance): boolean {
  return Object.values(c).every(Boolean);
}

/** Oferta do King só é real com todos os portões; King narra, não aprova. */
export function evaluateRewardOffer(c: RewardCompliance): {
  offerOpen: boolean;
  reason: string;
} {
  if (!complianceComplete(c)) {
    return { offerOpen: false, reason: "NO_BACKING_OR_COMPLIANCE" };
  }
  // Mesmo completo, abrir oferta exige autorização separada e camada financeira.
  return { offerOpen: false, reason: "FINANCIAL_LAYER_NOT_AUTHORIZED" };
}

const FORBIDDEN_KEYS = [
  "usd", "usdt", "wallet", "walletAddress", "seed", "privateKey",
  "conversion", "withdrawal", "payout", "kycDocument",
] as const;

/** Guarda fail-closed: nenhum campo financeiro/segredo entra na camada interna. */
export function assertNoFinancialPayload(payload: Record<string, unknown>): true {
  for (const key of FORBIDDEN_KEYS) {
    if (key in payload && payload[key] !== undefined && payload[key] !== null) {
      throw new Error(`REWARD_FINANCIAL_PAYLOAD_FORBIDDEN:${key}`);
    }
  }
  return true;
}
