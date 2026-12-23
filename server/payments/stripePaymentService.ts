import { createHash, randomUUID } from "node:crypto";
import Stripe from "stripe";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import {
  bankAccounts, economyLedgerEntries, paymentAdjustments,
  paymentComplianceProfiles, paymentOrders, paymentWebhookEvents, transactions,
} from "@shared/schema";
import { KRC_PURCHASE_TERMS_VERSION } from "@shared/krcPurchase";
import { fromMinorUnits, hashEconomicRequest, toMinorUnits } from "../game/economyMoney";
import type { KrcPack, StripeCheckoutConfig } from "./stripeConfig";
import {
  evaluateKrcPurchaseCompliance, krcMinorToReverse, purchaseLimitExceeded,
  type KrcComplianceProfile, type KrcComplianceReason,
} from "./krcPurchaseCompliance";

export type StripeGateway = Pick<Stripe, "checkout" | "webhooks">;
type Database = typeof db;

export type CheckoutResult =
  | { kind: "ready"; orderId: string; checkoutUrl: string }
  | { kind: "idempotency_conflict" }
  | { kind: "order_closed" }
  | { kind: "compliance_required"; reasons: KrcComplianceReason[] }
  | { kind: "limit_exceeded"; limit: "DAILY_LIMIT" | "MONTHLY_LIMIT" };

export interface KrcPurchaseAcceptance {
  termsVersion: string;
  acknowledgedInternalOnly: boolean;
}

function checkoutReturnUrl(origin: string, payment: "success" | "cancelled", orderId: string): string {
  const url = new URL("/bank", origin);
  url.searchParams.set("payment", payment);
  url.searchParams.set("orderId", orderId);
  return url.toString();
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export class StripePaymentService {
  constructor(private readonly database: Database = db) {}

  async createCheckout(
    userId: string,
    idempotencyKey: string,
    pack: KrcPack,
    stripe: StripeGateway,
    config: StripeCheckoutConfig,
    acceptance?: KrcPurchaseAcceptance,
  ): Promise<CheckoutResult> {
    if (!userId.trim()) throw new Error("Authenticated user ID is required");
    const requestHash = hashEconomicRequest("stripe.checkout", {
      productId: pack.id,
      productName: pack.name,
      priceBrlMinor: pack.priceBrlMinor,
      krcMinorUnits: pack.krcMinorUnits,
      mode: config.mode ?? "test",
      termsVersion: acceptance?.termsVersion ?? null,
    });
    const candidateOrderId = randomUUID();

    const order = await this.database.transaction(async (tx) => {
      if (config.mode === "live") {
        if (!config.compliance) return { _compliance: ["PROFILE_MISSING"] as KrcComplianceReason[] };
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`krc-purchase:${userId}`}, 0))`);
        if (acceptance?.acknowledgedInternalOnly
          && acceptance.termsVersion === KRC_PURCHASE_TERMS_VERSION) {
          await tx.insert(paymentComplianceProfiles).values({
            userId, termsVersion: acceptance.termsVersion, termsAcceptedAt: new Date(),
          }).onConflictDoUpdate({
            target: paymentComplianceProfiles.userId,
            set: { termsVersion: acceptance.termsVersion, termsAcceptedAt: new Date(), updatedAt: new Date() },
          });
        }
        const [profile] = await tx.select().from(paymentComplianceProfiles)
          .where(eq(paymentComplianceProfiles.userId, userId)).for("update").limit(1);
        const decision = evaluateKrcPurchaseCompliance(
          profile as KrcComplianceProfile | undefined,
          { expectedIdentityProvider: config.compliance.identityProvider },
        );
        if (!decision.eligible) return { _compliance: decision.reasons };
      }
      const [existing] = await tx.select().from(paymentOrders).where(and(
        eq(paymentOrders.userId, userId),
        eq(paymentOrders.idempotencyKey, idempotencyKey),
      )).for("update").limit(1);
      if (existing) {
        if (existing.requestHash !== requestHash) return { ...existing, _conflict: true as const };
        return existing;
      }
      if (config.mode === "live" && config.compliance) {
        const totals = await tx.execute(sql`
          select
            coalesce(sum(price_brl_minor) filter (where created_at >= now() - interval '24 hours'), 0)::text as last_24h,
            coalesce(sum(price_brl_minor) filter (where created_at >= now() - interval '30 days'), 0)::text as last_30d
          from payment_orders
          where user_id = ${userId} and livemode = true
            and status in ('created', 'pending', 'fulfilled', 'partially_refunded', 'disputed')
        `);
        const row = (totals as unknown as { rows: Array<{ last_24h: string; last_30d: string }> }).rows[0];
        const limit = purchaseLimitExceeded({
          priceBrlMinor: BigInt(pack.priceBrlMinor),
          spentLast24hBrlMinor: BigInt(row?.last_24h ?? "0"),
          spentLast30dBrlMinor: BigInt(row?.last_30d ?? "0"),
          dailyLimitBrlMinor: config.compliance.dailyLimitBrlMinor,
          monthlyLimitBrlMinor: config.compliance.monthlyLimitBrlMinor,
        });
        if (limit) return { _limit: limit };
      }
      const [inserted] = await tx.insert(paymentOrders).values({
        id: candidateOrderId, userId, provider: "stripe",
        productId: pack.id, productName: pack.name,
        priceBrlMinor: String(pack.priceBrlMinor),
        krcMinorUnits: String(pack.krcMinorUnits),
        currency: "brl", status: "created", idempotencyKey, requestHash,
        livemode: config.mode === "live",
      }).onConflictDoNothing({
        target: [paymentOrders.userId, paymentOrders.idempotencyKey],
      }).returning();
      if (inserted) return inserted;
      const [raced] = await tx.select().from(paymentOrders).where(and(
        eq(paymentOrders.userId, userId),
        eq(paymentOrders.idempotencyKey, idempotencyKey),
      )).for("update").limit(1);
      if (!raced) throw new Error("Payment order idempotency record disappeared");
      if (raced.requestHash !== requestHash) return { ...raced, _conflict: true as const };
      return raced;
    });

    if ("_compliance" in order && order._compliance) {
      return { kind: "compliance_required", reasons: order._compliance };
    }
    if ("_limit" in order && order._limit) {
      return { kind: "limit_exceeded", limit: order._limit };
    }
    if ("_conflict" in order) return { kind: "idempotency_conflict" };
    if (order.status === "pending" && order.checkoutUrl) {
      return { kind: "ready", orderId: order.id, checkoutUrl: order.checkoutUrl };
    }
    if (order.status !== "created") return { kind: "order_closed" };

    const amount = Number(order.priceBrlMinor);
    if (!Number.isSafeInteger(amount) || amount < 50) throw new Error("Stored Stripe amount is invalid");
    const params: Stripe.Checkout.SessionCreateParams = {
      mode: "payment",
      billing_address_collection: "required",
      allowed_payment_method_types: config.paymentMethodTypes,
      locale: "pt-BR",
      client_reference_id: order.id,
      metadata: {
        orderId: order.id, productId: order.productId,
        mode: config.mode ?? "test", termsVersion: KRC_PURCHASE_TERMS_VERSION,
      },
      payment_intent_data: {
        metadata: {
          orderId: order.id, productId: order.productId,
          mode: config.mode ?? "test", termsVersion: KRC_PURCHASE_TERMS_VERSION,
        },
      },
      custom_text: {
        submit: { message: "KRC é saldo interno do Khaaos Run: sem saque, sem conversão de volta e sem prêmio externo." },
      },
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: amount,
          product_data: {
            name: order.productName,
            description: `${fromMinorUnits(BigInt(order.krcMinorUnits))} KRC internos do Khaaos Run; sem saque, sem conversão de volta e sem prêmio externo.`,
          },
        },
      }],
      success_url: checkoutReturnUrl(config.publicOrigin, "success", order.id),
      cancel_url: checkoutReturnUrl(config.publicOrigin, "cancelled", order.id),
    };

    const session = await stripe.checkout.sessions.create(params, {
      idempotencyKey: `khaaos-checkout-${order.id}`,
    });
    if (!session.url || !session.url.startsWith("https://checkout.stripe.com/")) {
      throw new Error("Stripe returned an invalid hosted checkout URL");
    }

    await this.database.update(paymentOrders).set({
      stripeSessionId: session.id,
      checkoutUrl: session.url,
      status: "pending",
      updatedAt: new Date(),
    }).where(and(
      eq(paymentOrders.id, order.id),
      eq(paymentOrders.userId, userId),
      eq(paymentOrders.status, "created"),
    ));

    return { kind: "ready", orderId: order.id, checkoutUrl: session.url };
  }

  async getOrderForUser(userId: string, orderId: string) {
    if (!isUuid(orderId)) return null;
    const [order] = await this.database.select({
      id: paymentOrders.id,
      productId: paymentOrders.productId,
      productName: paymentOrders.productName,
      priceBrlMinor: paymentOrders.priceBrlMinor,
      krcMinorUnits: paymentOrders.krcMinorUnits,
      currency: paymentOrders.currency,
      status: paymentOrders.status,
      livemode: paymentOrders.livemode,
      refundedBrlMinor: paymentOrders.refundedBrlMinor,
      reversedKrcMinorUnits: paymentOrders.reversedKrcMinorUnits,
      createdAt: paymentOrders.createdAt,
      paidAt: paymentOrders.paidAt,
      fulfilledAt: paymentOrders.fulfilledAt,
    }).from(paymentOrders).where(and(
      eq(paymentOrders.id, orderId),
      eq(paymentOrders.userId, userId),
    )).limit(1);
    return order ?? null;
  }

  async getPurchaseEligibility(userId: string, config: StripeCheckoutConfig) {
    if (config.mode !== "live" || !config.compliance) {
      return { eligible: true, reasons: [] as KrcComplianceReason[] };
    }
    const [profile] = await this.database.select().from(paymentComplianceProfiles)
      .where(eq(paymentComplianceProfiles.userId, userId)).limit(1);
    return evaluateKrcPurchaseCompliance(
      profile as KrcComplianceProfile | undefined,
      { expectedIdentityProvider: config.compliance.identityProvider },
    );
  }

  async processEvent(
    event: Stripe.Event,
    payloadHash: string,
    config?: Pick<StripeCheckoutConfig, "mode">,
  ): Promise<"processed" | "ignored" | "rejected" | "duplicate"> {
    const expectedLivemode = (config?.mode ?? "test") === "live";
    return this.database.transaction(async (tx) => {
      const [eventRow] = await tx.insert(paymentWebhookEvents).values({
        provider: "stripe",
        eventId: event.id,
        eventType: event.type,
        payloadHash,
        status: "received",
      }).onConflictDoNothing().returning({ id: paymentWebhookEvents.id });

      if (!eventRow) {
        const [existingEvent] = await tx.select().from(paymentWebhookEvents).where(and(
          eq(paymentWebhookEvents.provider, "stripe"),
          eq(paymentWebhookEvents.eventId, event.id),
        )).for("update").limit(1);
        if (!existingEvent) throw new Error("Stripe webhook event conflict record disappeared");
        if (existingEvent.payloadHash !== payloadHash || existingEvent.eventType !== event.type) {
          await tx.update(paymentWebhookEvents).set({ errorCode: "EVENT_ID_PAYLOAD_MISMATCH" })
            .where(eq(paymentWebhookEvents.id, existingEvent.id));
          return "rejected";
        }
        return "duplicate";
      }
      const now = new Date();
      const finishEvent = async (status: "processed" | "ignored" | "rejected", errorCode?: string, orderId?: string) => {
        await tx.update(paymentWebhookEvents).set({
          status,
          errorCode: errorCode ?? null,
          orderId: orderId ?? null,
          processedAt: now,
        }).where(eq(paymentWebhookEvents.id, eventRow.id));
      };

      const recognized = new Set([
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
        "checkout.session.async_payment_failed",
        "checkout.session.expired",
        "charge.refunded",
        "charge.dispute.created",
        "charge.dispute.closed",
      ]);
      if (!recognized.has(event.type)) {
        await finishEvent("ignored");
        return "ignored";
      }

      if (event.type.startsWith("charge.")) {
        const object = event.data.object as Stripe.Charge | Stripe.Dispute;
        const metadata = (object as Stripe.Charge).metadata ?? {};
        const paymentIntentId = typeof (object as Stripe.Charge).payment_intent === "string"
          ? (object as Stripe.Charge).payment_intent as string
          : typeof (object as Stripe.Dispute).payment_intent === "string"
            ? (object as Stripe.Dispute).payment_intent as string
            : null;
        let order;
        if (isUuid(metadata.orderId)) {
          [order] = await tx.select().from(paymentOrders)
            .where(eq(paymentOrders.id, metadata.orderId)).for("update").limit(1);
        }
        if (!order && paymentIntentId) {
          [order] = await tx.select().from(paymentOrders)
            .where(eq(paymentOrders.stripePaymentIntentId, paymentIntentId)).for("update").limit(1);
        }
        if (!order) { await finishEvent("rejected", "ORDER_NOT_FOUND"); return "rejected"; }
        if (event.livemode !== expectedLivemode || order.livemode !== expectedLivemode
          || (object as Stripe.Charge).currency !== "brl"
          || (paymentIntentId && order.stripePaymentIntentId && paymentIntentId !== order.stripePaymentIntentId)) {
          await finishEvent("rejected", "CHARGE_ORDER_MISMATCH", order.id);
          return "rejected";
        }
        const orderPrice = BigInt(order.priceBrlMinor);
        const orderKrc = BigInt(order.krcMinorUnits);
        const alreadyReversed = BigInt(order.reversedKrcMinorUnits);
        const lockWallet = async () => {
          await tx.insert(bankAccounts).values({ userId: order.userId }).onConflictDoNothing();
          const [account] = await tx.select().from(bankAccounts)
            .where(eq(bankAccounts.userId, order.userId)).for("update").limit(1);
          if (!account) throw new Error("Payment adjustment could not lock the player wallet");
          return account;
        };
        const recordAdjustment = async (input: {
          kind: "refund" | "dispute_created" | "dispute_won" | "dispute_lost";
          amountBrlMinor: bigint; krcMinorUnits: bigint;
          receivableKrcMinorUnits?: bigint;
          status: "applied" | "manual_review" | "ignored"; operationId?: string;
        }) => {
          await tx.insert(paymentAdjustments).values({
            orderId: order.id, providerEventId: event.id, kind: input.kind,
            amountBrlMinor: String(input.amountBrlMinor),
            krcMinorUnits: String(input.krcMinorUnits),
            receivableKrcMinorUnits: String(input.receivableKrcMinorUnits ?? 0n),
            status: input.status, operationId: input.operationId ?? null,
          }).onConflictDoNothing({ target: paymentAdjustments.providerEventId });
        };
        const reverseKrc = async (delta: bigint, kind: "refund" | "dispute_created", amountBrlMinor: bigint) => {
          if (delta <= 0n) {
            await recordAdjustment({ kind, amountBrlMinor, krcMinorUnits: 0n, status: "ignored" });
            return;
          }
          const account = await lockWallet();
          const balanceMinor = toMinorUnits(account.weaponsBalance);
          const debitWallet = balanceMinor < delta ? balanceMinor : delta;
          const receivable = delta - debitWallet;
          const operationId = randomUUID();
          const idempotencyKey = `stripe-adjust-${event.id}`.slice(0, 128);
          if (debitWallet > 0n) {
            await tx.update(bankAccounts).set({
              weaponsBalance: sql`round(${bankAccounts.weaponsBalance} - ${fromMinorUnits(debitWallet)}::numeric, 2)`,
            }).where(eq(bankAccounts.userId, order.userId));
          }
          const lines: Array<{ operationId: string; idempotencyKey: string; userId: string; lineNumber: number; accountCode: string; side: string; amountKrc: string; description: string }> = [];
          let line = 1;
          if (debitWallet > 0n) lines.push({ operationId, idempotencyKey, userId: order.userId, lineNumber: line++, accountCode: "wallet.weapons", side: "DEBIT", amountKrc: fromMinorUnits(debitWallet), description: `KRC reversal for payment order ${order.id}` });
          if (receivable > 0n) lines.push({ operationId, idempotencyKey, userId: order.userId, lineNumber: line++, accountCode: "system.payment_receivable", side: "DEBIT", amountKrc: fromMinorUnits(receivable), description: `KRC already spent; receivable for payment order ${order.id}` });
          lines.push({ operationId, idempotencyKey, userId: order.userId, lineNumber: line++, accountCode: "external.deposit", side: "CREDIT", amountKrc: fromMinorUnits(delta), description: `Payment reversal counterpart for order ${order.id}` });
          await tx.insert(economyLedgerEntries).values(lines);
          await tx.insert(transactions).values({
            userId: order.userId, type: "ESTORNO_KRC",
            amountKrc: fromMinorUnits(delta), amountUsd: null, operationId,
            description: `Reversão de compra KRC ${order.productId}`,
          });
          await recordAdjustment({ kind, amountBrlMinor, krcMinorUnits: delta, receivableKrcMinorUnits: receivable, status: receivable > 0n ? "manual_review" : "applied", operationId });
        };

        if (event.type === "charge.refunded") {
          const charge = object as Stripe.Charge;
          if (!Number.isSafeInteger(charge.amount) || BigInt(charge.amount) !== orderPrice
            || !Number.isSafeInteger(charge.amount_refunded)) {
            await finishEvent("rejected", "REFUND_AMOUNT_MISMATCH", order.id);
            return "rejected";
          }
          const cumulativeRefunded = BigInt(charge.amount_refunded);
          const delta = krcMinorToReverse({
            orderPriceBrlMinor: orderPrice, orderKrcMinorUnits: orderKrc,
            cumulativeRefundedBrlMinor: cumulativeRefunded,
            alreadyReversedKrcMinorUnits: alreadyReversed,
          });
          const fulfilledLike = ["fulfilled", "partially_refunded", "refunded", "disputed"].includes(order.status);
          if (fulfilledLike) await reverseKrc(delta, "refund", cumulativeRefunded);
          else await recordAdjustment({ kind: "refund", amountBrlMinor: cumulativeRefunded, krcMinorUnits: 0n, status: "ignored" });
          await tx.update(paymentOrders).set({
            refundedBrlMinor: String(cumulativeRefunded),
            reversedKrcMinorUnits: String(alreadyReversed + (fulfilledLike ? delta : 0n)),
            status: cumulativeRefunded >= orderPrice ? "refunded" : "partially_refunded",
            updatedAt: now,
          }).where(eq(paymentOrders.id, order.id));
          await finishEvent("processed", undefined, order.id);
          return "processed";
        }

        const dispute = object as Stripe.Dispute;
        if (event.type === "charge.dispute.created") {
          const remaining = orderKrc - alreadyReversed;
          const fulfilledLike = ["fulfilled", "partially_refunded", "refunded", "disputed"].includes(order.status);
          if (fulfilledLike && remaining > 0n) await reverseKrc(remaining, "dispute_created", BigInt(dispute.amount));
          else await recordAdjustment({ kind: "dispute_created", amountBrlMinor: BigInt(dispute.amount), krcMinorUnits: 0n, status: "ignored" });
          await tx.insert(paymentComplianceProfiles).values({
            userId: order.userId,
            purchaseBlockedUntil: new Date("2999-01-01T00:00:00.000Z"),
            blockReasonCode: "CHARGEBACK",
          }).onConflictDoUpdate({
            target: paymentComplianceProfiles.userId,
            set: { purchaseBlockedUntil: new Date("2999-01-01T00:00:00.000Z"), blockReasonCode: "CHARGEBACK", updatedAt: now },
          });
          await tx.update(paymentOrders).set({
            reversedKrcMinorUnits: String(alreadyReversed + (fulfilledLike && remaining > 0n ? remaining : 0n)),
            status: "disputed", updatedAt: now,
          }).where(eq(paymentOrders.id, order.id));
          await finishEvent("processed", undefined, order.id);
          return "processed";
        }

        if (dispute.status !== "won") {
          await recordAdjustment({ kind: "dispute_lost", amountBrlMinor: BigInt(dispute.amount), krcMinorUnits: 0n, status: "applied" });
          await finishEvent("processed", undefined, order.id);
          return "processed";
        }
        const prior = await tx.execute(sql`
          select
            coalesce(sum(krc_minor_units) filter (where kind = 'dispute_created'), 0)::text as created_krc,
            coalesce(sum(receivable_krc_minor_units) filter (where kind = 'dispute_created'), 0)::text as created_receivable,
            coalesce(sum(krc_minor_units) filter (where kind = 'dispute_won'), 0)::text as won_krc
          from payment_adjustments where order_id = ${order.id}
        `);
        const priorRow = (prior as unknown as { rows: Array<Record<string, string>> }).rows[0];
        const toRecredit = BigInt(priorRow?.created_krc ?? "0") - BigInt(priorRow?.won_krc ?? "0");
        if (toRecredit > 0n) {
          const receivableToClear = BigInt(priorRow?.created_receivable ?? "0") < toRecredit
            ? BigInt(priorRow?.created_receivable ?? "0") : toRecredit;
          const walletCredit = toRecredit - receivableToClear;
          await lockWallet();
          const operationId = randomUUID();
          const idempotencyKey = `stripe-adjust-${event.id}`.slice(0, 128);
          if (walletCredit > 0n) {
            await tx.update(bankAccounts).set({
              weaponsBalance: sql`round(${bankAccounts.weaponsBalance} + ${fromMinorUnits(walletCredit)}::numeric, 2)`,
            }).where(eq(bankAccounts.userId, order.userId));
          }
          const lines: Array<{ operationId: string; idempotencyKey: string; userId: string; lineNumber: number; accountCode: string; side: string; amountKrc: string; description: string }> = [];
          let line = 1;
          if (walletCredit > 0n) lines.push({ operationId, idempotencyKey, userId: order.userId, lineNumber: line++, accountCode: "wallet.weapons", side: "CREDIT", amountKrc: fromMinorUnits(walletCredit), description: `Dispute won; KRC restored for payment order ${order.id}` });
          if (receivableToClear > 0n) lines.push({ operationId, idempotencyKey, userId: order.userId, lineNumber: line++, accountCode: "system.payment_receivable", side: "CREDIT", amountKrc: fromMinorUnits(receivableToClear), description: `Dispute won; receivable cleared for payment order ${order.id}` });
          lines.push({ operationId, idempotencyKey, userId: order.userId, lineNumber: line++, accountCode: "external.deposit", side: "DEBIT", amountKrc: fromMinorUnits(toRecredit), description: `Dispute won counterpart for payment order ${order.id}` });
          await tx.insert(economyLedgerEntries).values(lines);
          await recordAdjustment({ kind: "dispute_won", amountBrlMinor: BigInt(dispute.amount), krcMinorUnits: toRecredit, status: "applied", operationId });
          await tx.update(paymentOrders).set({
            reversedKrcMinorUnits: String(alreadyReversed - toRecredit),
            status: BigInt(order.refundedBrlMinor) >= orderPrice ? "refunded"
              : BigInt(order.refundedBrlMinor) > 0n ? "partially_refunded" : "fulfilled",
            updatedAt: now,
          }).where(eq(paymentOrders.id, order.id));
        } else {
          await recordAdjustment({ kind: "dispute_won", amountBrlMinor: BigInt(dispute.amount), krcMinorUnits: 0n, status: "ignored" });
        }
        await tx.update(paymentComplianceProfiles).set({
          purchaseBlockedUntil: null, blockReasonCode: null, updatedAt: now,
        }).where(and(
          eq(paymentComplianceProfiles.userId, order.userId),
          eq(paymentComplianceProfiles.blockReasonCode, "CHARGEBACK"),
        ));
        await finishEvent("processed", undefined, order.id);
        return "processed";
      }

      const session = event.data.object as Stripe.Checkout.Session;
      const metadata = session.metadata ?? {};
      const orderId = metadata.orderId;
      if (!isUuid(orderId)) {
        await finishEvent("rejected", "INVALID_ORDER_METADATA");
        return "rejected";
      }

      const [order] = await tx.select().from(paymentOrders).where(eq(paymentOrders.id, orderId)).for("update").limit(1);
      if (!order) {
        await finishEvent("rejected", "ORDER_NOT_FOUND", orderId);
        return "rejected";
      }

      const expectedAmount = Number(order.priceBrlMinor);
      const sessionMatchesOrder = event.livemode === expectedLivemode
        && session.livemode === expectedLivemode
        && order.livemode === expectedLivemode
        && session.id === order.stripeSessionId
        && session.client_reference_id === order.id
        && session.mode === "payment"
        && session.currency === "brl"
        && Number.isSafeInteger(expectedAmount)
        && session.amount_total === expectedAmount
        && metadata.orderId === order.id
        && metadata.productId === order.productId;
      if (!sessionMatchesOrder) {
        if (order.status === "pending") {
          await tx.update(paymentOrders).set({ status: "rejected", updatedAt: now })
            .where(and(eq(paymentOrders.id, order.id), eq(paymentOrders.status, "pending")));
        }
        await finishEvent("rejected", "SESSION_ORDER_MISMATCH", order.id);
        return "rejected";
      }

      if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
        if (order.status === "pending") {
          await tx.update(paymentOrders).set({ status: event.type.endsWith("expired") ? "expired" : "failed", updatedAt: now })
            .where(and(eq(paymentOrders.id, order.id), eq(paymentOrders.status, "pending")));
        }
        await finishEvent("processed", undefined, order.id);
        return "processed";
      }

      if (event.type === "checkout.session.completed" && session.payment_status !== "paid") {
        await finishEvent("ignored", undefined, order.id);
        return "ignored";
      }
      if (session.status !== "complete" || session.payment_status !== "paid") {
        await finishEvent("rejected", "PAYMENT_NOT_FINAL", order.id);
        return "rejected";
      }
      if (order.status === "fulfilled") {
        await finishEvent("processed", undefined, order.id);
        return "processed";
      }
      if (order.status !== "pending") {
        await finishEvent("rejected", "ORDER_NOT_PENDING", order.id);
        return "rejected";
      }
      if (session.customer_details?.address?.country?.toUpperCase() !== "BR") {
        await tx.update(paymentOrders).set({ status: "rejected", updatedAt: now })
          .where(and(eq(paymentOrders.id, order.id), eq(paymentOrders.status, "pending")));
        await finishEvent("rejected", "CUSTOMER_COUNTRY_NOT_SUPPORTED", order.id);
        return "rejected";
      }

      const krcMinor = BigInt(order.krcMinorUnits);
      const amountKrc = fromMinorUnits(krcMinor);
      // M4 — idempotency_key dentro do formato canônico do ledger (0005:
      // "^[A-Za-z0-9._~-]{16,128}$") — ":" violava economy_ledger_key_format
      // e o fulfillment falhava sempre que a constraint estava aplicada.
      const idempotencyKey = `stripe-order-${order.id}`;
      const operationId = randomUUID();

      await tx.insert(bankAccounts).values({ userId: order.userId }).onConflictDoNothing();
      const [account] = await tx.select({ userId: bankAccounts.userId }).from(bankAccounts)
        .where(eq(bankAccounts.userId, order.userId)).for("update").limit(1);
      if (!account) throw new Error("Payment fulfillment could not lock the player wallet");

      await tx.update(bankAccounts).set({
        weaponsBalance: sql`round(${bankAccounts.weaponsBalance} + ${amountKrc}::numeric, 2)`,
      }).where(eq(bankAccounts.userId, order.userId));

      await tx.insert(economyLedgerEntries).values([
        {
          operationId,
          idempotencyKey,
          userId: order.userId,
          lineNumber: 1,
          accountCode: "wallet.weapons",
          side: "CREDIT",
          amountKrc,
          description: `KRC package fulfilled for payment order ${order.id}`,
        },
        {
          operationId,
          idempotencyKey,
          userId: order.userId,
          lineNumber: 2,
          accountCode: "external.deposit",
          side: "DEBIT",
          amountKrc,
          description: `Stripe ${expectedLivemode ? "live" : "test"}-mode payment counterpart for order ${order.id}`,
        },
      ]);
      await tx.insert(transactions).values({
        userId: order.userId,
        type: "COMPRA_KRC",
        amountKrc,
        amountUsd: null,
        operationId,
        description: `KRC package ${order.productId}`,
      });
      await tx.update(paymentOrders).set({
        status: "fulfilled",
        stripePaymentIntentId: typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id ?? order.stripePaymentIntentId,
        paidAt: order.paidAt ?? now,
        fulfilledAt: now,
        updatedAt: now,
      }).where(eq(paymentOrders.id, order.id));
      await finishEvent("processed", undefined, order.id);
      return "processed";
    });
  }
}

export function sha256Payload(payload: Buffer): string {
  return createHash("sha256").update(payload).digest("hex");
}

export const stripePaymentService = new StripePaymentService();
