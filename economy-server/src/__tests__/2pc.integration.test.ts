// ==============================================================================
// KHAAOS RUN - Economy 2PC Server
// Integration test — valida o protocolo 2PC completo (prepare → commit / abort)
// ==============================================================================

import { randomInt, randomUUID } from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { and, eq, sql } from "drizzle-orm";
import { app } from "../index.js";
import { db } from "../db/index.js";
import { KHAADOS_SCHEMA_DDL } from "../db/ddl.js";
import { krcBalances, krcLedger, twoPcTransactions } from "../db/schema.js";

async function createPreparedTransaction() {
  const playerId = randomInt(1, 2_147_000_000);
  const transactionId = randomUUID();
  await db.insert(krcBalances).values({ playerId, balanceKrc: 1_000, lockedKrc: 0 });

  const prepared = await request(app)
    .post("/api/economy/2pc/prepare")
    .set("x-2pc-node-secret", process.env.ECONOMY_2PC_NODE_SECRET!)
    .set("x-2pc-node-secret", process.env.ECONOMY_2PC_NODE_SECRET!)
    .send({
      transactionId,
      idempotencyKey: `atomicity-${randomUUID()}`,
      amountKrc: 100,
      playerId,
    });
  expect(prepared.status).toBe(200);
  return { playerId, transactionId };
}

async function deleteTransactionFixture(playerId: number, transactionId: string) {
  await db.delete(krcLedger).where(eq(krcLedger.transactionId, transactionId));
  await db.delete(twoPcTransactions).where(eq(twoPcTransactions.transactionId, transactionId));
  await db.delete(krcBalances).where(eq(krcBalances.playerId, playerId));
}

describe("2PC Protocol — Integration Tests", () => {
  beforeAll(() => { process.env.ECONOMY_2PC_NODE_SECRET = "integration-test-2pc-secret"; });
  const playerId = 9001;
  let transactionId: string;

  beforeAll(async () => {
    // PGlite embutido (DATABASE_URL=pglite:memory no vitest.config.ts):
    // aplicar o DDL espelho do schema antes de qualquer request tocar as tabelas
    for (const statement of KHAADOS_SCHEMA_DDL) {
      await db.execute(sql.raw(statement));
    }
  });

  // Em testes, usamos IDs fixos para previsibilidade
  transactionId = "00000000-0000-0000-0000-000000000001";

  describe("POST /api/economy/2pc/prepare", () => {
    it("deve rejeitar request sem campos obrigatórios", async () => {
      const res = await request(app)
        .post("/api/economy/2pc/prepare")
        .set("x-2pc-node-secret", process.env.ECONOMY_2PC_NODE_SECRET!)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.prepared).toBe(false);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });

    it("deve rejeitar amountKrc negativo", async () => {
      const res = await request(app)
        .post("/api/economy/2pc/prepare")
        .set("x-2pc-node-secret", process.env.ECONOMY_2PC_NODE_SECRET!)
        .send({
          transactionId: "00000000-0000-0000-0000-000000000099",
          idempotencyKey: "test-negative-amount",
          amountKrc: -100,
          playerId,
        });

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/economy/2pc/commit", () => {
    it("deve retornar 404 para transação inexistente", async () => {
      const res = await request(app)
        .post("/api/economy/2pc/commit")
        .set("x-2pc-node-secret", process.env.ECONOMY_2PC_NODE_SECRET!)
        .send({
          transactionId: "00000000-0000-0000-0000-999999999999",
          playerId: 9999,
        });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("NOT_FOUND");
    });

    it("faz rollback de status e saldo se o insert do ledger falhar", async () => {
      const { playerId, transactionId } = await createPreparedTransaction();
      const testConstraint = "krc_ledger_commit_atomicity_test_unique";

      try {
        // Uma falha determinística depois das primeiras escritas deve reverter
        // status e saldo junto com o restante da fase commit.
        await db.execute(sql.raw(
          `ALTER TABLE krc_ledger ADD CONSTRAINT ${testConstraint} UNIQUE (transaction_id, type)`,
        ));
        await db.insert(krcLedger).values({
          transactionId,
          playerId,
          amountKrc: -100,
          type: "commit",
        });

        const response = await request(app)
          .post("/api/economy/2pc/commit")
          .set("x-2pc-node-secret", process.env.ECONOMY_2PC_NODE_SECRET!)
          .send({ transactionId, playerId });
        expect(response.status).toBe(500);

        const [transaction] = await db.select().from(twoPcTransactions)
          .where(eq(twoPcTransactions.transactionId, transactionId));
        const [balance] = await db.select().from(krcBalances)
          .where(eq(krcBalances.playerId, playerId));
        expect(transaction?.status).toBe("prepared");
        expect(balance).toMatchObject({ balanceKrc: 1_000, lockedKrc: 100 });
      } finally {
        await db.execute(sql.raw(`ALTER TABLE krc_ledger DROP CONSTRAINT IF EXISTS ${testConstraint}`));
        await deleteTransactionFixture(playerId, transactionId);
      }
    });

    it("serializa commits concorrentes e registra apenas um débito", async () => {
      const { playerId, transactionId } = await createPreparedTransaction();

      try {
        const commit = () => request(app)
          .post("/api/economy/2pc/commit")
          .set("x-2pc-node-secret", process.env.ECONOMY_2PC_NODE_SECRET!)
          .send({ transactionId, playerId });
        const responses = await Promise.all([commit(), commit()]);
        expect(responses.map((response) => response.status)).toEqual([200, 200]);
        expect(responses.filter((response) => response.body.duplicate === true)).toHaveLength(1);

        const [balance] = await db.select().from(krcBalances)
          .where(eq(krcBalances.playerId, playerId));
        const ledgerRows = await db.select().from(krcLedger)
          .where(and(eq(krcLedger.transactionId, transactionId), eq(krcLedger.type, "commit")));
        const [transaction] = await db.select().from(twoPcTransactions)
          .where(eq(twoPcTransactions.transactionId, transactionId));
        expect(balance).toMatchObject({ balanceKrc: 900, lockedKrc: 0 });
        expect(ledgerRows).toHaveLength(1);
        expect(transaction?.status).toBe("committed");
      } finally {
        await deleteTransactionFixture(playerId, transactionId);
      }
    });
  });

  describe("POST /api/economy/2pc/abort", () => {
    it("deve retornar 404 para transação inexistente", async () => {
      const res = await request(app)
        .post("/api/economy/2pc/abort")
        .set("x-2pc-node-secret", process.env.ECONOMY_2PC_NODE_SECRET!)
        .send({
          transactionId: "00000000-0000-0000-0000-999999999998",
          playerId: 9999,
          reason: "test",
        });

      expect(res.status).toBe(404);
    });
  });

  describe("GET /health", () => {
    it("deve retornar status ok", async () => {
      const res = await request(app)
        .get("/health");

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("ok");
      expect(res.body.service).toBe("khaaos-economy-2pc");
    });
  });

  describe("GET /metrics", () => {
    it("deve retornar métricas Prometheus", async () => {
      const res = await request(app)
        .get("/metrics");

      expect(res.status).toBe(200);
      expect(res.text).toContain("khaaos_2pc_transactions_total");
      expect(res.text).toContain("khaaos_krc_locked_total");
      expect(res.text).toContain("khaaos_http_requests_total");
    });
  });
});
