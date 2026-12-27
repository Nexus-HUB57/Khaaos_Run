import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { KRC_PURCHASE_DISCLOSURES, KRC_PURCHASE_TERMS_VERSION } from "../../shared/krcPurchase";
import {
  evaluateKrcPurchaseCompliance, krcMinorToReverse, purchaseLimitExceeded,
  type KrcComplianceProfile,
} from "../../server/payments/krcPurchaseCompliance";
import { getStripeCheckoutConfig, getStripeTestConfig } from "../../server/payments/stripeConfig";

const liveEnv: NodeJS.ProcessEnv = {
  KRC_CHECKOUT_ENABLED: "true",
  KRC_REAL_MONEY_ENABLED: "true",
  KRC_PAYMENT_MODE: "live",
  STRIPE_SECRET_KEY: "sk_live_unit_only_not_a_credential",
  STRIPE_WEBHOOK_SECRET: "whsec_unit_only_not_a_credential",
  PUBLIC_ORIGIN: "https://khaaos.example",
  STRIPE_PAYMENT_METHOD_TYPES: "pix,card",
  KRC_KYC_PROVIDER: "kyc-provider-exemplo",
  KRC_SELLER_LEGAL_NAME: "Empresa Exemplo LTDA",
  KRC_SELLER_TAX_ID: "CNPJ 00.000.000/0001-00",
  KRC_SUPPORT_EMAIL: "suporte@khaaos.example",
  KRC_PURCHASE_TERMS_APPROVED_VERSION: KRC_PURCHASE_TERMS_VERSION,
  KRC_PURCHASE_DAILY_LIMIT_BRL_MINOR: "20000",
  KRC_PURCHASE_MONTHLY_LIMIT_BRL_MINOR: "100000",
};

test("live é fail-closed: falta qualquer trava, não há checkout real", () => {
  assert.equal(getStripeCheckoutConfig(liveEnv)?.mode, "live");
  assert.deepEqual(getStripeCheckoutConfig(liveEnv)?.paymentMethodTypes, ["pix", "card"]);
  for (const key of [
    "KRC_CHECKOUT_ENABLED", "KRC_REAL_MONEY_ENABLED", "KRC_PAYMENT_MODE",
    "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "PUBLIC_ORIGIN",
    "KRC_KYC_PROVIDER", "KRC_SELLER_LEGAL_NAME", "KRC_SELLER_TAX_ID",
    "KRC_SUPPORT_EMAIL", "KRC_PURCHASE_TERMS_APPROVED_VERSION",
    "KRC_PURCHASE_DAILY_LIMIT_BRL_MINOR", "KRC_PURCHASE_MONTHLY_LIMIT_BRL_MINOR",
  ]) {
    assert.equal(getStripeCheckoutConfig({ ...liveEnv, [key]: undefined })?.mode === "live", false, key);
  }
  assert.equal(getStripeCheckoutConfig({ ...liveEnv, STRIPE_SECRET_KEY: "sk_test_x" }), null);
  assert.equal(getStripeCheckoutConfig({ ...liveEnv, PUBLIC_ORIGIN: "http://khaaos.example" }), null);
  assert.equal(getStripeCheckoutConfig({ ...liveEnv, KRC_PURCHASE_TERMS_APPROVED_VERSION: "outra" }), null);
  assert.equal(getStripeCheckoutConfig({
    ...liveEnv, KRC_PURCHASE_DAILY_LIMIT_BRL_MINOR: "100000",
    KRC_PURCHASE_MONTHLY_LIMIT_BRL_MINOR: "20000",
  }), null);
  assert.equal(getStripeTestConfig(liveEnv), null);
});

const verifiedProfile: KrcComplianceProfile = {
  userId: "player-1", countryCode: "BR",
  ageVerifiedAt: new Date("2026-12-23T00:00:00Z"),
  identityStatus: "verified", identityProvider: "kyc-provider-exemplo",
  identityReferenceHash: "a".repeat(64), amlRiskLevel: "low",
  termsVersion: KRC_PURCHASE_TERMS_VERSION,
  termsAcceptedAt: new Date("2026-12-23T00:00:00Z"),
  purchaseBlockedUntil: null, blockReasonCode: null,
};

test("compliance exige maioridade, identidade, país, termos, AML e sem bloqueio", () => {
  const options = { expectedIdentityProvider: "kyc-provider-exemplo" };
  assert.deepEqual(evaluateKrcPurchaseCompliance(verifiedProfile, options), { eligible: true, reasons: [] });
  assert.deepEqual(evaluateKrcPurchaseCompliance(null, options).reasons, ["PROFILE_MISSING"]);
  for (const [patch, reason] of [
    [{ countryCode: "US" }, "COUNTRY_NOT_SUPPORTED"],
    [{ ageVerifiedAt: null }, "AGE_NOT_VERIFIED"],
    [{ identityStatus: "pending" }, "IDENTITY_NOT_VERIFIED"],
    [{ identityProvider: "outro" }, "IDENTITY_PROVIDER_MISMATCH"],
    [{ amlRiskLevel: "high" }, "AML_RISK_BLOCKED"],
    [{ termsVersion: "velha" }, "TERMS_NOT_ACCEPTED"],
    [{ purchaseBlockedUntil: new Date("2999-01-01T00:00:00Z") }, "PURCHASES_BLOCKED"],
  ] as const) {
    const decision = evaluateKrcPurchaseCompliance({ ...verifiedProfile, ...patch }, options);
    assert.equal(decision.eligible, false);
    assert.ok(decision.reasons.includes(reason), reason);
  }
});

test("limites e reversão proporcional são exatos em minor units", () => {
  assert.equal(purchaseLimitExceeded({
    priceBrlMinor: 1000n, spentLast24hBrlMinor: 19500n, spentLast30dBrlMinor: 0n,
    dailyLimitBrlMinor: 20000n, monthlyLimitBrlMinor: 100000n,
  }), "DAILY_LIMIT");
  assert.equal(purchaseLimitExceeded({
    priceBrlMinor: 1000n, spentLast24hBrlMinor: 0n, spentLast30dBrlMinor: 99500n,
    dailyLimitBrlMinor: 20000n, monthlyLimitBrlMinor: 100000n,
  }), "MONTHLY_LIMIT");
  assert.equal(krcMinorToReverse({
    orderPriceBrlMinor: 3000n, orderKrcMinorUnits: 10000n,
    cumulativeRefundedBrlMinor: 1000n, alreadyReversedKrcMinorUnits: 0n,
  }), 3333n);
  assert.equal(krcMinorToReverse({
    orderPriceBrlMinor: 3000n, orderKrcMinorUnits: 10000n,
    cumulativeRefundedBrlMinor: 3000n, alreadyReversedKrcMinorUnits: 3333n,
  }), 6667n);
});

test("rotulagem honesta e migration sem ligar cobrança sozinha", () => {
  const disclosures = KRC_PURCHASE_DISCLOSURES.join(" ");
  assert.match(disclosures, /Não há saque/i);
  assert.match(disclosures, /prêmio externo/i);
  assert.match(disclosures, /maioridade, identidade verificada/i);
  const migration = readFileSync(
    new URL("../../migrations/0017_krc_real_money_compliance.sql", import.meta.url), "utf8");
  assert.match(migration, /payment_compliance_profiles/);
  assert.match(migration, /payment_adjustments/);
  assert.match(migration, /system\.payment_receivable/);
  // União completa do ledger (0010 + payment_receivable): nenhuma conta some.
  for (const account of ["treasury.match_rewards", "payout.in_transit", "system.armorer_fees", "system.2pc_escrow"]) {
    assert.match(migration, new RegExp(account.replace(".", "\\.")));
  }
  assert.match(migration, /NÃO liga/);
  const service = readFileSync(
    new URL("../../server/payments/stripePaymentService.ts", import.meta.url), "utf8");
  assert.match(service, /charge\.refunded/);
  assert.match(service, /charge\.dispute\.created/);
  assert.match(service, /pg_advisory_xact_lock/);
});

test("whitelist do ledger permanece idêntica entre schema e migration final", () => {
  const schema = readFileSync(
    new URL("../../shared/schema.ts", import.meta.url), "utf8");
  const migration = readFileSync(
    new URL("../../migrations/0017_krc_real_money_compliance.sql", import.meta.url), "utf8");
  const schemaCheck = schema.match(
    /validAccount:\s*check\("economy_ledger_account_valid",\s*sql`[^`]*IN\s*\(([^)]*)\)`\)/s,
  );
  const migrationCheck = migration.match(
    /ADD CONSTRAINT economy_ledger_account_valid\s+CHECK\s*\(\s*account_code\s+IN\s*\(([^)]*)\)\s*\)/s,
  );
  assert.ok(schemaCheck, "schema.ts deve declarar a constraint economy_ledger_account_valid");
  assert.ok(migrationCheck, "migration 0017 deve substituir a constraint economy_ledger_account_valid");

  const extractCodes = (list: string, source: string) => {
    const codes = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);
    assert.ok(codes.length > 0, `${source}: whitelist não pode estar vazia`);
    assert.equal(new Set(codes).size, codes.length, `${source}: códigos duplicados na whitelist`);
    return codes.sort();
  };

  assert.deepEqual(
    extractCodes(schemaCheck[1], "shared/schema.ts"),
    extractCodes(migrationCheck[1], "migration 0017"),
  );
});
