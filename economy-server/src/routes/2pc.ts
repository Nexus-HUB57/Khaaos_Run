// ==============================================================================
// KHAAOS RUN - Economy 2PC Server
// Internal service endpoints for the two-phase commit protocol.
// ==============================================================================

import { Router, type Request, type Response, type NextFunction } from "express";
import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { twoPcTransactions, krcBalances, krcLedger } from "../db/schema.js";
import { z } from "zod";

export const twoPcRouter = Router();

/** Credential injected only into the trusted dedicated-server process. */
export const INTERNAL_AUTH_HEADER = "x-2pc-node-secret";
function authenticateInternalService(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.ECONOMY_2PC_NODE_SECRET;
  if (!expected) {
    // In production, misconfiguration is an outage, never an authentication bypass.
    res.status(503).json({ code: "SERVICE_AUTH_NOT_CONFIGURED" });
    return;
  }
  const supplied = req.get(INTERNAL_AUTH_HEADER);
  if (!supplied) {
    res.status(401).json({ code: "UNAUTHORIZED" });
    return;
  }
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    res.status(401).json({ code: "UNAUTHORIZED" });
    return;
  }
  next();
}
twoPcRouter.use(authenticateInternalService);

const TransactionIdSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const PrepareSchema = z.object({
  transactionId: TransactionIdSchema,
  idempotencyKey: z.string().min(1).max(128),
  amountKrc: z.number().int().positive(),
  playerId: z.number().int().positive(),
  itemId: z.string().optional(),
  description: z.string().optional(),
  coordinatorNodeId: z.string().optional(),
  expiryTimestamp: z.string().optional(),
});
const CommitSchema = z.object({ transactionId: TransactionIdSchema, playerId: z.number().int().positive() });
const AbortSchema = z.object({ transactionId: TransactionIdSchema, playerId: z.number().int().positive(), reason: z.string().optional() });

// PREPARE: transaction row, locked balance, and ledger entry commit or roll back together.
twoPcRouter.post("/prepare", async (req: Request, res: Response) => {
  try {
    const body = PrepareSchema.parse(req.body);
    const result = await db.transaction(async (txdb) => {
      const existing = await txdb.select().from(twoPcTransactions)
        .where(eq(twoPcTransactions.idempotencyKey, body.idempotencyKey)).for("update").limit(1);
      if (existing.length) {
        const tx = existing[0]!;
        if (tx.playerId !== body.playerId || tx.amountKrc !== body.amountKrc || tx.transactionId !== body.transactionId)
          return { conflict: true as const };
        if (tx.status === "aborted" || tx.status === "timeout") return { conflict: true as const };
        return { replay: true as const, prepared: tx.status === "prepared" || tx.status === "committed", transactionId: tx.transactionId };
      }
      const balanceRows = await txdb.select().from(krcBalances).where(eq(krcBalances.playerId, body.playerId)).for("update").limit(1);
      if (!balanceRows.length) return { missing: true as const };
      const balance = balanceRows[0]!;
      // A concurrent request may have observed no idempotency row before waiting
      // on this balance lock. Re-read under the lock so same-player replays do not
      // race the unique constraint or reserve funds twice.
      const serializedReplay = await txdb.select().from(twoPcTransactions)
        .where(eq(twoPcTransactions.idempotencyKey, body.idempotencyKey)).for("update").limit(1);
      if (serializedReplay.length) {
        const tx = serializedReplay[0]!;
        if (tx.playerId !== body.playerId || tx.amountKrc !== body.amountKrc || tx.transactionId !== body.transactionId)
          return { conflict: true as const };
        if (tx.status === "aborted" || tx.status === "timeout") return { conflict: true as const };
        return { replay: true as const, prepared: tx.status === "prepared" || tx.status === "committed", transactionId: tx.transactionId };
      }
      const available = balance.balanceKrc - balance.lockedKrc;
      if (available < body.amountKrc) return { insufficient: true as const, available };

      await txdb.insert(twoPcTransactions).values({
        transactionId: body.transactionId, idempotencyKey: body.idempotencyKey, playerId: body.playerId,
        amountKrc: body.amountKrc, itemId: body.itemId ?? null, description: body.description ?? null,
        coordinatorNodeId: body.coordinatorNodeId ?? "unknown", phase: "prepare", status: "prepared",
        expiryTimestamp: body.expiryTimestamp ? new Date(body.expiryTimestamp) : null,
      });
      await txdb.update(krcBalances).set({ lockedKrc: balance.lockedKrc + body.amountKrc, updatedAt: new Date() })
        .where(eq(krcBalances.playerId, body.playerId));
      await txdb.insert(krcLedger).values({ transactionId: body.transactionId, playerId: body.playerId, amountKrc: -body.amountKrc, type: "lock" });
      return { prepared: true as const, transactionId: body.transactionId };
    });
    if ("conflict" in result) return res.status(409).json({ prepared: false, code: "IDEMPOTENCY_CONFLICT" });
    if ("missing" in result) return res.status(404).json({ prepared: false, code: "PLAYER_NOT_FOUND" });
    if ("insufficient" in result) return res.status(402).json({ prepared: false, code: "INSUFFICIENT_FUNDS", availableKrc: result.available });
    return res.json({ prepared: result.prepared, transactionId: result.transactionId, ...( "replay" in result ? { duplicate: true } : {}) });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ prepared: false, code: "VALIDATION_ERROR", errors: error.issues });
    // Unique-key races are retried as an idempotent replay on the next request.
    console.error("[2PC] Prepare error:", error);
    return res.status(500).json({ prepared: false, code: "INTERNAL_ERROR" });
  }
});

// COMMIT: state transition, debit/unlock, and ledger are one transaction.
twoPcRouter.post("/commit", async (req: Request, res: Response) => {
  try {
    const { transactionId, playerId } = CommitSchema.parse(req.body);
    const result = await db.transaction(async (txdb) => {
      const rows = await txdb.select().from(twoPcTransactions).where(eq(twoPcTransactions.transactionId, transactionId)).for("update").limit(1);
      if (!rows.length) return { missing: true as const };
      const tx = rows[0]!;
      if (tx.playerId !== playerId) return { forbidden: true as const };
      if (tx.status === "committed") return { replay: true as const, amount: tx.amountKrc };
      if (tx.status !== "prepared") return { invalid: true as const, status: tx.status };
      const balances = await txdb.select().from(krcBalances).where(eq(krcBalances.playerId, tx.playerId)).for("update").limit(1);
      if (!balances.length) throw new Error("Prepared transaction has no balance row");
      const balance = balances[0]!;
      if (balance.lockedKrc < tx.amountKrc || balance.balanceKrc < tx.amountKrc) throw new Error("Prepared funds invariant violated");
      await txdb.update(krcBalances).set({ balanceKrc: balance.balanceKrc - tx.amountKrc, lockedKrc: balance.lockedKrc - tx.amountKrc, updatedAt: new Date() }).where(eq(krcBalances.playerId, tx.playerId));
      await txdb.insert(krcLedger).values({ transactionId, playerId: tx.playerId, amountKrc: -tx.amountKrc, type: "commit" });
      await txdb.update(twoPcTransactions).set({ phase: "commit", status: "committed", updatedAt: new Date() }).where(eq(twoPcTransactions.transactionId, transactionId));
      return { committed: true as const, amount: tx.amountKrc };
    });
    if ("missing" in result) return res.status(404).json({ code: "NOT_FOUND" });
    if ("forbidden" in result) return res.status(403).json({ code: "FORBIDDEN" });
    if ("invalid" in result) return res.status(409).json({ code: "INVALID_STATUS", status: result.status });
    return res.json({ committed: true, transactionId, amountKrc: result.amount, ...( "replay" in result ? { duplicate: true } : {}) });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ code: "VALIDATION_ERROR", errors: error.issues });
    console.error("[2PC] Commit error:", error);
    return res.status(500).json({ code: "INTERNAL_ERROR" });
  }
});

// ABORT: release a prepared lock and write the terminal status/ledger atomically.
twoPcRouter.post("/abort", async (req: Request, res: Response) => {
  try {
    const { transactionId, playerId, reason } = AbortSchema.parse(req.body);
    const result = await db.transaction(async (txdb) => {
      const rows = await txdb.select().from(twoPcTransactions).where(eq(twoPcTransactions.transactionId, transactionId)).for("update").limit(1);
      if (!rows.length) return { missing: true as const };
      const tx = rows[0]!;
      if (tx.playerId !== playerId) return { forbidden: true as const };
      if (tx.status === "committed") return { committed: true as const };
      if (tx.status === "aborted" || tx.status === "timeout") return { replay: true as const, amount: tx.amountKrc };
      if (tx.status !== "prepared" && tx.status !== "preparing") return { invalid: true as const };
      const balances = await txdb.select().from(krcBalances).where(eq(krcBalances.playerId, tx.playerId)).for("update").limit(1);
      if (!balances.length) throw new Error("Prepared transaction has no balance row");
      const balance = balances[0]!;
      if (balance.lockedKrc < tx.amountKrc) throw new Error("Prepared lock invariant violated");
      await txdb.update(krcBalances).set({ lockedKrc: balance.lockedKrc - tx.amountKrc, updatedAt: new Date() }).where(eq(krcBalances.playerId, tx.playerId));
      await txdb.insert(krcLedger).values({ transactionId, playerId: tx.playerId, amountKrc: tx.amountKrc, type: "refund" });
      await txdb.update(twoPcTransactions).set({ phase: "abort", status: "aborted", abortReason: reason ?? "Client abort", updatedAt: new Date() }).where(eq(twoPcTransactions.transactionId, transactionId));
      return { aborted: true as const, amount: tx.amountKrc };
    });
    if ("missing" in result) return res.status(404).json({ code: "NOT_FOUND" });
    if ("forbidden" in result) return res.status(403).json({ code: "FORBIDDEN" });
    if ("committed" in result) return res.status(409).json({ code: "ALREADY_COMMITTED" });
    if ("invalid" in result) return res.status(409).json({ code: "INVALID_STATUS" });
    return res.json({ aborted: true, transactionId, refundKrc: result.amount, ...( "replay" in result ? { duplicate: true } : {}) });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ code: "VALIDATION_ERROR", errors: error.issues });
    console.error("[2PC] Abort error:", error);
    return res.status(500).json({ code: "INTERNAL_ERROR" });
  }
});

twoPcRouter.get("/status/:transactionId", async (req: Request, res: Response) => {
  const { transactionId } = req.params;
  if (typeof transactionId !== "string" || !TransactionIdSchema.safeParse(transactionId).success)
    return res.status(400).json({ code: "VALIDATION_ERROR" });
  try {
    const rows = await db.select().from(twoPcTransactions).where(eq(twoPcTransactions.transactionId, transactionId)).limit(1);
    if (!rows.length) return res.status(404).json({ code: "NOT_FOUND" });
    return res.json(rows[0]);
  } catch (error) {
    console.error("[2PC] Status error:", error);
    return res.status(500).json({ code: "INTERNAL_ERROR" });
  }
});
