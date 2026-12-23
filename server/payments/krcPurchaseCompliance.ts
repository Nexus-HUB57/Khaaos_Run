import { KRC_PURCHASE_TERMS_VERSION } from "@shared/krcPurchase";

export type KrcIdentityStatus = "unverified" | "pending" | "verified" | "rejected" | "blocked";
export type KrcAmlRiskLevel = "low" | "medium" | "high" | "blocked";

export interface KrcComplianceProfile {
  userId: string;
  countryCode: string | null;
  ageVerifiedAt: Date | null;
  identityStatus: KrcIdentityStatus;
  identityProvider: string | null;
  identityReferenceHash: string | null;
  amlRiskLevel: KrcAmlRiskLevel;
  termsVersion: string | null;
  termsAcceptedAt: Date | null;
  purchaseBlockedUntil: Date | null;
  blockReasonCode: string | null;
}

export type KrcComplianceReason =
  | "PROFILE_MISSING" | "COUNTRY_NOT_SUPPORTED" | "AGE_NOT_VERIFIED"
  | "IDENTITY_NOT_VERIFIED" | "IDENTITY_PROVIDER_MISMATCH"
  | "AML_RISK_BLOCKED" | "TERMS_NOT_ACCEPTED" | "PURCHASES_BLOCKED";

export interface KrcComplianceDecision { eligible: boolean; reasons: KrcComplianceReason[] }

/** Gate live fail-closed; sem CPF/documento/DOB, só resultado do provedor KYC. */
export function evaluateKrcPurchaseCompliance(
  profile: KrcComplianceProfile | null | undefined,
  options: { expectedIdentityProvider: string; now?: Date; termsVersion?: string },
): KrcComplianceDecision {
  if (!profile) return { eligible: false, reasons: ["PROFILE_MISSING"] };
  const now = options.now ?? new Date();
  const reasons: KrcComplianceReason[] = [];
  if (profile.countryCode?.toUpperCase() !== "BR") reasons.push("COUNTRY_NOT_SUPPORTED");
  if (!profile.ageVerifiedAt) reasons.push("AGE_NOT_VERIFIED");
  if (profile.identityStatus !== "verified" || !profile.identityReferenceHash) {
    reasons.push("IDENTITY_NOT_VERIFIED");
  } else if (profile.identityProvider !== options.expectedIdentityProvider) {
    reasons.push("IDENTITY_PROVIDER_MISMATCH");
  }
  if (profile.amlRiskLevel === "high" || profile.amlRiskLevel === "blocked") reasons.push("AML_RISK_BLOCKED");
  if (profile.termsVersion !== (options.termsVersion ?? KRC_PURCHASE_TERMS_VERSION) || !profile.termsAcceptedAt) {
    reasons.push("TERMS_NOT_ACCEPTED");
  }
  if (profile.purchaseBlockedUntil && profile.purchaseBlockedUntil > now) reasons.push("PURCHASES_BLOCKED");
  return { eligible: reasons.length === 0, reasons };
}

export function purchaseLimitExceeded(input: {
  priceBrlMinor: bigint; spentLast24hBrlMinor: bigint; spentLast30dBrlMinor: bigint;
  dailyLimitBrlMinor: bigint; monthlyLimitBrlMinor: bigint;
}): "DAILY_LIMIT" | "MONTHLY_LIMIT" | null {
  if (input.spentLast24hBrlMinor + input.priceBrlMinor > input.dailyLimitBrlMinor) return "DAILY_LIMIT";
  if (input.spentLast30dBrlMinor + input.priceBrlMinor > input.monthlyLimitBrlMinor) return "MONTHLY_LIMIT";
  return null;
}

export function krcMinorToReverse(input: {
  orderPriceBrlMinor: bigint; orderKrcMinorUnits: bigint;
  cumulativeRefundedBrlMinor: bigint; alreadyReversedKrcMinorUnits: bigint;
}): bigint {
  const price = input.orderPriceBrlMinor;
  if (price <= 0n) return 0n;
  const refunded = input.cumulativeRefundedBrlMinor < 0n ? 0n
    : input.cumulativeRefundedBrlMinor > price ? price : input.cumulativeRefundedBrlMinor;
  const target = refunded === price ? input.orderKrcMinorUnits
    : (input.orderKrcMinorUnits * refunded) / price;
  const delta = target - input.alreadyReversedKrcMinorUnits;
  return delta > 0n ? delta : 0n;
}
