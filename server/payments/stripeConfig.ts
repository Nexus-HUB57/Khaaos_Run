import { z } from "zod";
import { KRC_PURCHASE_TERMS_VERSION } from "@shared/krcPurchase";

export const krcPackSchema = z.object({
  id: z.string().min(1).max(64).regex(/^[a-z0-9][a-z0-9_-]*$/),
  name: z.string().trim().min(1).max(80),
  priceBrlMinor: z.number().finite().int().safe().min(50).max(999_999_999_999),
  krcMinorUnits: z.number().finite().int().safe().min(1),
}).strict();

export type KrcPack = z.infer<typeof krcPackSchema>;
export type StripePaymentMethod = "card" | "pix";
export type StripeCheckoutMode = "test" | "live";

export interface StripeCheckoutConfig {
  mode: StripeCheckoutMode;
  testMode: boolean;
  secretKey: string;
  webhookSecret: string;
  publicOrigin: string;
  paymentMethodTypes: StripePaymentMethod[];
  compliance: null | {
    identityProvider: string;
    termsVersion: string;
    sellerLegalName: string;
    sellerTaxId: string;
    supportEmail: string;
    dailyLimitBrlMinor: bigint;
    monthlyLimitBrlMinor: bigint;
  };
}

export type StripeTestConfig = StripeCheckoutConfig;

export function parseKrcPackCatalog(raw: string | undefined): KrcPack[] {
  if (!raw?.trim()) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error("STRIPE_KRC_PACKS_JSON must be valid JSON"); }
  const result = z.array(krcPackSchema).min(1).max(24).safeParse(parsed);
  if (!result.success) throw new Error("STRIPE_KRC_PACKS_JSON has an invalid package catalog");
  const ids = new Set<string>();
  for (const pack of result.data) {
    if (ids.has(pack.id)) throw new Error("STRIPE_KRC_PACKS_JSON contains duplicate package IDs");
    ids.add(pack.id);
  }
  return result.data;
}

function parsePositiveMinorLimit(raw: string | undefined): bigint | null {
  if (!raw || !/^[1-9]\d*$/.test(raw.trim())) return null;
  const value = BigInt(raw.trim());
  return value <= 100_000_000n ? value : null;
}

function parsePublicOrigin(raw: string | undefined, mode: StripeCheckoutMode): string | null {
  if (!raw) return null;
  let publicOrigin: URL;
  try { publicOrigin = new URL(raw); } catch { return null; }
  const isLocal = publicOrigin.hostname === "localhost" || publicOrigin.hostname === "127.0.0.1";
  if (publicOrigin.origin !== raw.replace(/\/$/, "")) return null;
  if (publicOrigin.protocol !== "https:" && !(mode === "test" && isLocal)) return null;
  return publicOrigin.origin;
}

function parsePaymentMethods(env: NodeJS.ProcessEnv): StripePaymentMethod[] | null {
  const raw = env.STRIPE_PAYMENT_METHOD_TYPES?.trim() || "card";
  const methods = raw.split(",").map((m) => m.trim());
  if (methods.length === 0 || methods.some((m) => m !== "card" && m !== "pix")
    || new Set(methods).size !== methods.length) return null;
  return methods as StripePaymentMethod[];
}

/**
 * Fail-closed: live exige flag geral + flag de saldo real + modo live +
 * chave live + webhook + HTTPS + KYC nomeado + termos aprovados + vendedor/
 * suporte + limites explícitos. Faltar qualquer item retorna null (503).
 */
export function getStripeCheckoutConfig(env: NodeJS.ProcessEnv = process.env): StripeCheckoutConfig | null {
  if (env.KRC_CHECKOUT_ENABLED !== "true") return null;
  const mode = env.KRC_PAYMENT_MODE?.trim() || "test";
  if (mode !== "test" && mode !== "live") return null;
  const secretKey = env.STRIPE_SECRET_KEY;
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  if (!secretKey?.startsWith(mode === "live" ? "sk_live_" : "sk_test_")
    || !webhookSecret?.startsWith("whsec_")) return null;
  const publicOrigin = parsePublicOrigin(env.PUBLIC_ORIGIN, mode);
  const paymentMethodTypes = parsePaymentMethods(env);
  if (!publicOrigin || !paymentMethodTypes) return null;
  if (mode === "test") {
    return { mode, testMode: true, secretKey, webhookSecret, publicOrigin, paymentMethodTypes, compliance: null };
  }
  if (env.KRC_REAL_MONEY_ENABLED !== "true") return null;
  const identityProvider = env.KRC_KYC_PROVIDER?.trim();
  const sellerLegalName = env.KRC_SELLER_LEGAL_NAME?.trim();
  const sellerTaxId = env.KRC_SELLER_TAX_ID?.trim();
  const supportEmail = env.KRC_SUPPORT_EMAIL?.trim();
  const dailyLimitBrlMinor = parsePositiveMinorLimit(env.KRC_PURCHASE_DAILY_LIMIT_BRL_MINOR);
  const monthlyLimitBrlMinor = parsePositiveMinorLimit(env.KRC_PURCHASE_MONTHLY_LIMIT_BRL_MINOR);
  if (!identityProvider || !sellerLegalName || !sellerTaxId || !supportEmail
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)
    || env.KRC_PURCHASE_TERMS_APPROVED_VERSION?.trim() !== KRC_PURCHASE_TERMS_VERSION
    || dailyLimitBrlMinor === null || monthlyLimitBrlMinor === null
    || monthlyLimitBrlMinor < dailyLimitBrlMinor) return null;
  return {
    mode, testMode: false, secretKey, webhookSecret, publicOrigin, paymentMethodTypes,
    compliance: {
      identityProvider, termsVersion: KRC_PURCHASE_TERMS_VERSION,
      sellerLegalName, sellerTaxId, supportEmail,
      dailyLimitBrlMinor, monthlyLimitBrlMinor,
    },
  };
}

/** Gateway sandbox legado: nunca retorna live. */
export function getStripeTestConfig(env: NodeJS.ProcessEnv = process.env): StripeCheckoutConfig | null {
  const config = getStripeCheckoutConfig({ ...env, KRC_PAYMENT_MODE: "test" });
  return config?.mode === "test" ? config : null;
}
