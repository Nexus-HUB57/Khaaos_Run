import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { CieOutboxWorker } from "../../server/game/cieOutboxWorker.ts";

const INITIAL_TIME = new Date("2026-12-26T12:00:00.000Z");

type Status = "PENDING" | "PROCESSING" | "DELIVERED" | "DEAD";
type Row = {
  id: string;
  dedupe_key: string;
  event_id: string;
  player_id: string | null;
  event_type: string;
  payload: unknown;
  status: Status;
  attempts: number;
  available_at: Date;
  delivered_at: Date | null;
  claim_token: string | null;
  locked_until: Date | null;
  last_error: string | null;
};
type FakeResult = { rows: Array<Record<string, unknown>>; rowCount: number };

/** Implements the SQL subset used by CieOutboxWorker, including SKIP LOCKED. */
class FakeOutboxPool {
  readonly rows: Row[] = [];
  readonly locks = new Map<string, number>();
  private nextConnectionId = 1;
  failAcknowledge = 0;
  failRenew = 0;

  add(eventType = "TEST_EVENT", payload: unknown = { ok: true }): Row {
    const row: Row = {
      id: `outbox-${this.rows.length + 1}`,
      dedupe_key: `dedupe-${this.rows.length + 1}`,
      event_id: "cie-event-1",
      player_id: "player-1",
      event_type: eventType,
      payload,
      status: "PENDING",
      attempts: 0,
      available_at: new Date(INITIAL_TIME),
      delivered_at: null,
      claim_token: null,
      locked_until: null,
      last_error: null,
    };
    this.rows.push(row);
    return row;
  }

  async connect() {
    const connectionId = this.nextConnectionId++;
    const heldLocks = new Set<string>();
    const unlock = () => {
      for (const id of heldLocks) {
        if (this.locks.get(id) === connectionId) this.locks.delete(id);
      }
      heldLocks.clear();
    };
    return {
      query: async (sql: string, values: unknown[] = []): Promise<FakeResult> => {
        const normalized = sql.toLowerCase().replace(/\s+/g, " ").trim();
        if (["begin", "commit", "rollback"].includes(normalized)) {
          if (normalized !== "begin") unlock();
          return { rows: [], rowCount: 0 };
        }
        if (normalized.includes("select id, dedupe_key, event_id, player_id, event_type")) {
          const now = values[0] as Date;
          const row = this.rows.find((candidate) => {
            const ready = (candidate.status === "PENDING" && candidate.available_at <= now)
              || (candidate.status === "PROCESSING" && candidate.locked_until !== null && candidate.locked_until <= now);
            return ready && !this.locks.has(candidate.id);
          });
          if (!row) return { rows: [], rowCount: 0 };
          this.locks.set(row.id, connectionId);
          heldLocks.add(row.id);
          return { rows: [{
            id: row.id, dedupe_key: row.dedupe_key, event_id: row.event_id, player_id: row.player_id,
            event_type: row.event_type, payload: row.payload, attempts: row.attempts, claim_token: row.claim_token,
          }], rowCount: 1 };
        }
        if (normalized.includes("set status = 'processing'")) {
          const [id, token, lockedUntil] = values as [string, string, Date];
          const row = this.rows.find((candidate) => candidate.id === id);
          if (!row || this.locks.get(id) !== connectionId) return { rows: [], rowCount: 0 };
          row.status = "PROCESSING";
          row.claim_token = token;
          row.locked_until = lockedUntil;
          row.attempts += 1;
          row.last_error = null;
          return { rows: [{
            id: row.id, dedupe_key: row.dedupe_key, event_id: row.event_id, player_id: row.player_id,
            event_type: row.event_type, payload: row.payload, attempts: row.attempts, claim_token: token,
          }], rowCount: 1 };
        }
        if (normalized.includes("set status = 'dead'")) {
          const [id, token, error] = values as [string, string, string];
          const row = this.rows.find((candidate) => candidate.id === id);
          if (!this.owns(row, token)) return { rows: [], rowCount: 0 };
          row!.status = "DEAD";
          row!.claim_token = null;
          row!.locked_until = null;
          row!.last_error = error;
          return { rows: [], rowCount: 1 };
        }
        throw new Error(`Unexpected client query: ${normalized}`);
      },
      release: () => unlock(),
    };
  }

  async query(sql: string, values: unknown[] = []): Promise<FakeResult> {
    const normalized = sql.toLowerCase().replace(/\s+/g, " ").trim();
    if (normalized.includes("set status = 'delivered'")) {
      if (this.failAcknowledge > 0) {
        this.failAcknowledge -= 1;
        throw new Error("transient acknowledge failure");
      }
      const [id, token, deliveredAt] = values as [string, string, Date];
      const row = this.rows.find((candidate) => candidate.id === id);
      if (!this.owns(row, token)) return { rows: [], rowCount: 0 };
      row!.status = "DELIVERED";
      row!.delivered_at = deliveredAt;
      row!.claim_token = null;
      row!.locked_until = null;
      row!.last_error = null;
      return { rows: [], rowCount: 1 };
    }
    if (normalized.includes("set status = $3")) {
      const [id, token, status, availableAt, error] = values as [string, string, Status, Date, string];
      const row = this.rows.find((candidate) => candidate.id === id);
      if (!this.owns(row, token)) return { rows: [], rowCount: 0 };
      row!.status = status;
      row!.available_at = availableAt;
      row!.delivered_at = null;
      row!.claim_token = null;
      row!.locked_until = null;
      row!.last_error = error;
      return { rows: [], rowCount: 1 };
    }
    if (normalized.includes("set locked_until = now()")) {
      if (this.failRenew > 0) {
        this.failRenew -= 1;
        throw new Error("transient lease renewal failure");
      }
      const [id, token, leaseMs] = values as [string, string, number];
      const row = this.rows.find((candidate) => candidate.id === id);
      if (!this.owns(row, token)) return { rows: [], rowCount: 0 };
      row!.locked_until = new Date(Date.now() + leaseMs);
      return { rows: [], rowCount: 1 };
    }
    throw new Error(`Unexpected pool query: ${normalized}`);
  }

  private owns(row: Row | undefined, token: string): boolean {
    return !!row && row.status === "PROCESSING" && row.claim_token === token;
  }
}

function makeWorker(pool: FakeOutboxPool, handlers: Record<string, (event: any) => Promise<void>>, options = {}) {
  return new CieOutboxWorker(pool as unknown as Pool, handlers, {
    batchSize: 1,
    leaseMs: 1_000,
    retryBaseMs: 0,
    retryMaxMs: 0,
    ...options,
  });
}

test("SKIP LOCKED evita dispatch duplo entre dois workers concorrentes", async () => {
  const pool = new FakeOutboxPool();
  pool.add("TEST_EVENT");
  let dispatches = 0;
  const handler = async () => { dispatches += 1; };
  const first = makeWorker(pool, { TEST_EVENT: handler });
  const second = makeWorker(pool, { TEST_EVENT: handler });

  const results = await Promise.all([first.pollOnce(INITIAL_TIME), second.pollOnce(INITIAL_TIME)]);

  assert.equal(results.reduce((total, result) => total + result.claimed, 0), 1);
  assert.equal(results.reduce((total, result) => total + result.delivered, 0), 1);
  assert.equal(dispatches, 1);
  assert.equal(pool.rows[0]?.status, "DELIVERED");
});

test("falha transitória reprograma e entrega no replay sem duplicar efeito idempotente", async () => {
  const pool = new FakeOutboxPool();
  const row = pool.add("TEST_EVENT");
  const effects = new Set<string>();
  let calls = 0;
  const worker = makeWorker(pool, { TEST_EVENT: async (event) => {
    calls += 1;
    effects.add(event.dedupeKey);
    if (calls === 1) throw new Error("temporary downstream failure");
  } });

  const first = await worker.pollOnce(INITIAL_TIME);
  assert.deepEqual(first, { claimed: 1, delivered: 0, retried: 1, dead: 0 });
  assert.equal(row.status, "PENDING");
  assert.equal(row.last_error, "temporary downstream failure");
  const second = await worker.pollOnce(new Date(row.available_at.getTime() + 1));
  assert.deepEqual(second, { claimed: 1, delivered: 1, retried: 0, dead: 0 });
  assert.equal(row.status, "DELIVERED");
  assert.equal(calls, 2);
  assert.equal(effects.size, 1);
});

test("tipo sem handler vai a DEAD e payload inválido não chega ao handler", async (t) => {
  await t.test("tipo desconhecido", async () => {
    const pool = new FakeOutboxPool();
    const row = pool.add("UNKNOWN_EVENT");
    const result = await makeWorker(pool, {}).pollOnce(INITIAL_TIME);
    assert.deepEqual(result, { claimed: 1, delivered: 0, retried: 0, dead: 1 });
    assert.equal(row.status, "DEAD");
    assert.match(row.last_error ?? "", /No CIE outbox handler/);
  });
  await t.test("payload JSON não objeto", async () => {
    const pool = new FakeOutboxPool();
    const row = pool.add("TEST_EVENT", ["invalid"]);
    let calls = 0;
    const result = await makeWorker(pool, { TEST_EVENT: async () => { calls += 1; } }).pollOnce(INITIAL_TIME);
    assert.deepEqual(result, { claimed: 1, delivered: 0, retried: 0, dead: 1 });
    assert.equal(row.status, "DEAD");
    assert.equal(row.claim_token, null);
    assert.equal(row.locked_until, null);
    assert.equal(calls, 0);
  });
});

test("renovação de lease falha fecha e não marca o evento como entregue", async () => {
  const pool = new FakeOutboxPool();
  const row = pool.add("TEST_EVENT");
  pool.failRenew = 1;
  let releaseHandler!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((resolve) => { releaseHandler = resolve; });
  const handlerStarted = new Promise<void>((resolve) => { started = resolve; });
  const worker = makeWorker(pool, { TEST_EVENT: async () => { started(); await gate; } });
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  const callbacks: Array<(...args: unknown[]) => void> = [];
  globalThis.setInterval = ((callback: (...args: unknown[]) => void) => {
    callbacks.push(callback);
    return { unref: () => undefined } as unknown as NodeJS.Timeout;
  }) as typeof setInterval;
  globalThis.clearInterval = (() => undefined) as typeof clearInterval;

  let poll: Promise<Awaited<ReturnType<typeof worker.pollOnce>>> | undefined;
  try {
    poll = worker.pollOnce(INITIAL_TIME);
    await handlerStarted;
    assert.equal(callbacks.length, 1);
    callbacks[0]!();
    await new Promise<void>((resolve) => setImmediate(resolve));
    releaseHandler();
    const result = await poll;
    assert.deepEqual(result, { claimed: 1, delivered: 0, retried: 1, dead: 0 });
    assert.equal(row.status, "PENDING");
    assert.equal(row.delivered_at, null);
    assert.equal(row.last_error, "CIE_OUTBOX_LEASE_LOST");
  } finally {
    releaseHandler();
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
    await poll?.catch(() => undefined);
  }
});

test("limite de tentativas envia falha permanente a DEAD", async () => {
  const pool = new FakeOutboxPool();
  const row = pool.add("TEST_EVENT");
  const worker = makeWorker(pool, { TEST_EVENT: async () => { throw new Error("downstream unavailable"); } }, { maxAttempts: 1 });
  const result = await worker.pollOnce(INITIAL_TIME);
  assert.deepEqual(result, { claimed: 1, delivered: 0, retried: 0, dead: 1 });
  assert.equal(row.status, "DEAD");
  assert.equal(row.attempts, 1);
});
