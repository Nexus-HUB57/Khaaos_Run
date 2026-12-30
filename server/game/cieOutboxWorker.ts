import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

export interface CieOutboxEvent {
  id: string;
  dedupeKey: string;
  eventId: string;
  playerId: string | null;
  eventType: string;
  payload: Record<string, unknown>;
  attempts: number;
  claimToken: string;
}

export interface CieRoomProvisionRequest {
  eventId: string;
  playerId: string;
  campaignDay: number;
  role: "SURVIVOR" | "ELIMINATED";
  idempotencyKey: string;
}

export interface CieOpenedNotification {
  eventId: string;
  campaignId: string;
  campaignDay: number;
  closesAt: string;
}

export interface CieResultNotification {
  eventId: string;
  playerId: string;
  payload: Record<string, unknown>;
}

export type CieOutboxHandler = (event: CieOutboxEvent) => Promise<void>;
export type CieOutboxHandlers = Readonly<Record<string, CieOutboxHandler>>;

export interface CieOutboxWorkerOptions {
  pollIntervalMs?: number;
  leaseMs?: number;
  batchSize?: number;
  maxAttempts?: number;
  retryBaseMs?: number;
  retryMaxMs?: number;
}

export interface CieOutboxPollResult {
  claimed: number;
  delivered: number;
  retried: number;
  dead: number;
}

interface OutboxRow {
  id: string;
  dedupe_key: string;
  event_id: string;
  player_id: string | null;
  event_type: string;
  payload: unknown;
  attempts: number;
  claim_token: string;
}

type ClaimResult = { kind: "EMPTY" } | { kind: "DEAD" } | { kind: "EVENT"; event: CieOutboxEvent };

export class UnknownCieOutboxEventError extends Error {
  constructor(eventType: string) {
    super(`No CIE outbox handler registered for ${eventType}`);
    this.name = "UnknownCieOutboxEventError";
  }
}

export class PermanentCieOutboxError extends Error {
  constructor(code: string) {
    super(code);
    this.name = "PermanentCieOutboxError";
  }
}

/**
 * At-least-once dispatcher for cie_outbox. Claims are fenced by a PostgreSQL
 * lease/token; handlers run outside the claim transaction and must be
 * idempotent because a side effect can succeed immediately before an ack loss.
 */
export class CieOutboxWorker {
  private readonly pollIntervalMs: number;
  private readonly leaseMs: number;
  private readonly batchSize: number;
  private readonly maxAttempts: number;
  private readonly retryBaseMs: number;
  private readonly retryMaxMs: number;
  private timer: NodeJS.Timeout | null = null;
  private inFlight: Promise<CieOutboxPollResult> | null = null;
  private starting: Promise<void> | null = null;
  private stopping = false;

  constructor(
    private readonly pool: Pool,
    private readonly handlers: CieOutboxHandlers,
    options: CieOutboxWorkerOptions = {},
  ) {
    this.pollIntervalMs = options.pollIntervalMs ?? 1_000;
    this.leaseMs = options.leaseMs ?? 60_000;
    this.batchSize = options.batchSize ?? 20;
    this.maxAttempts = options.maxAttempts ?? 12;
    this.retryBaseMs = options.retryBaseMs ?? 1_000;
    this.retryMaxMs = options.retryMaxMs ?? 300_000;
    if (!Number.isInteger(this.pollIntervalMs) || this.pollIntervalMs < 250 || this.pollIntervalMs > 60_000
      || !Number.isInteger(this.leaseMs) || this.leaseMs < 1_000
      || !Number.isInteger(this.batchSize) || this.batchSize < 1 || this.batchSize > 500
      || !Number.isInteger(this.maxAttempts) || this.maxAttempts < 1
      || !Number.isInteger(this.retryBaseMs) || this.retryBaseMs < 0
      || !Number.isInteger(this.retryMaxMs) || this.retryMaxMs < this.retryBaseMs) {
      throw new RangeError("INVALID_CIE_OUTBOX_WORKER_OPTIONS");
    }
  }

  async pollOnce(now = new Date()): Promise<CieOutboxPollResult> {
    if (!Number.isFinite(now.getTime())) throw new RangeError("INVALID_CIE_OUTBOX_POLL_TIME");
    if (this.inFlight) return this.inFlight;
    const pass = this.processBatch(now);
    this.inFlight = pass;
    try {
      return await pass;
    } finally {
      if (this.inFlight === pass) this.inFlight = null;
    }
  }

  async start(): Promise<void> {
    if (this.timer) return;
    if (this.starting) return this.starting;
    this.stopping = false;
    const startWork = (async () => {
      await this.pool.query(`
        SELECT id, status, available_at, claim_token, locked_until, delivered_at
        FROM cie_outbox
        LIMIT 0
      `);
      if (this.stopping) return;
      await this.pollOnce();
      if (this.stopping || this.timer) return;
      this.timer = setInterval(() => {
        void this.pollOnce().catch((error) => this.log("poll failed", error));
      }, this.pollIntervalMs);
      this.timer.unref?.();
      console.info("[CieOutboxWorker] started", { pollIntervalMs: this.pollIntervalMs });
    })();
    this.starting = startWork;
    try {
      await startWork;
    } finally {
      if (this.starting === startWork) this.starting = null;
    }
  }

  async stop(): Promise<void> {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.starting?.catch(() => undefined);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.inFlight?.catch(() => undefined);
  }

  private async processBatch(now: Date): Promise<CieOutboxPollResult> {
    const result: CieOutboxPollResult = { claimed: 0, delivered: 0, retried: 0, dead: 0 };
    for (let index = 0; index < this.batchSize; index += 1) {
      const claim = await this.claimOne(now);
      if (claim.kind === "EMPTY") break;
      result.claimed += 1;
      if (claim.kind === "DEAD") {
        result.dead += 1;
        continue;
      }
      const event = claim.event;
      const handler = this.handlers[event.eventType];
      if (!handler) {
        await this.fail(event, new UnknownCieOutboxEventError(event.eventType), now, true);
        result.dead += 1;
        continue;
      }
      try {
        await this.withLeaseRenewal(event, handler);
        const acked = await this.acknowledge(event, new Date());
        if (acked) result.delivered += 1;
        else this.log("handler completed after claim lease was lost", { outboxId: event.id, eventId: event.eventId, dedupeKey: event.dedupeKey });
      } catch (error) {
        const permanent = error instanceof UnknownCieOutboxEventError || error instanceof PermanentCieOutboxError;
        const dead = await this.fail(event, error, new Date(), permanent);
        if (dead) result.dead += 1;
        else result.retried += 1;
      }
    }
    return result;
  }

  private async claimOne(now: Date): Promise<ClaimResult> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // GREATEST(caller now, DB now): available_at/locked_until são gravados
      // pelo relógio do PostgreSQL (microssegundos); o Date do JS trunca para
      // milissegundos e um poll imediato após o insert enxergaria a linha como
      // ainda indisponível. O relógio do banco é a fonte de verdade da fila;
      // um `now` futuro explícito (simulação/teste) continua valendo.
      const candidate = await client.query<OutboxRow>(`
        SELECT id, dedupe_key, event_id, player_id, event_type, payload, attempts, claim_token
        FROM cie_outbox
        WHERE (status = 'PENDING' AND available_at <= GREATEST($1::timestamptz, now()))
           OR (status = 'PROCESSING' AND locked_until <= GREATEST($1::timestamptz, now()))
        ORDER BY available_at, created_at, id
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      `, [now]);
      const row = candidate.rows[0];
      if (!row) {
        await client.query("COMMIT");
        return { kind: "EMPTY" };
      }
      const token = randomUUID();
      const claimed = await client.query<OutboxRow>(`
        UPDATE cie_outbox
        SET status = 'PROCESSING', claim_token = $2, locked_until = $3,
            attempts = attempts + 1, last_error = NULL
        WHERE id = $1
        RETURNING id, dedupe_key, event_id, player_id, event_type, payload, attempts, claim_token
      `, [row.id, token, new Date(now.getTime() + this.leaseMs)]);
      if (claimed.rowCount !== 1) throw new Error("CIE_OUTBOX_CLAIM_LOST");
      let event: CieOutboxEvent;
      try {
        event = mapOutboxRow(claimed.rows[0]);
      } catch (error) {
        const dead = await client.query(`
          UPDATE cie_outbox
          SET status = 'DEAD', delivered_at = NULL, claim_token = NULL,
              locked_until = NULL, last_error = $3
          WHERE id = $1 AND status = 'PROCESSING' AND claim_token = $2
        `, [row.id, token, errorMessage(error).slice(0, 512)]);
        if (dead.rowCount !== 1) throw new Error("CIE_OUTBOX_INVALID_PAYLOAD_DEAD_LETTER_FAILED");
        await client.query("COMMIT");
        return { kind: "DEAD" };
      }
      await client.query("COMMIT");
      return { kind: "EVENT", event };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async withLeaseRenewal(event: CieOutboxEvent, handler: CieOutboxHandler): Promise<void> {
    let renewalInFlight: Promise<boolean> | null = null;
    let leaseLost = false;
    const renewal = setInterval(() => {
      if (renewalInFlight) return;
      renewalInFlight = this.renewLease(event).then((renewed) => {
        if (!renewed) leaseLost = true;
        return renewed;
      }).catch((error) => {
        leaseLost = true;
        this.log("lease renewal failed", { outboxId: event.id, error: errorMessage(error) });
        return false;
      }).finally(() => { renewalInFlight = null; });
    }, Math.max(500, Math.floor(this.leaseMs / 3)));
    renewal.unref?.();
    try {
      await handler(event);
      await renewalInFlight;
      if (leaseLost) throw new Error("CIE_OUTBOX_LEASE_LOST");
    } finally {
      clearInterval(renewal);
    }
  }

  private async renewLease(event: CieOutboxEvent): Promise<boolean> {
    const result = await this.pool.query(`
      UPDATE cie_outbox
      SET locked_until = now() + ($3::integer * interval '1 millisecond')
      WHERE id = $1 AND status = 'PROCESSING' AND claim_token = $2
    `, [event.id, event.claimToken, this.leaseMs]);
    return result.rowCount === 1;
  }

  private async acknowledge(event: CieOutboxEvent, deliveredAt: Date): Promise<boolean> {
    const result = await this.pool.query(`
      UPDATE cie_outbox
      SET status = 'DELIVERED', delivered_at = $3,
          claim_token = NULL, locked_until = NULL, last_error = NULL
      WHERE id = $1 AND status = 'PROCESSING' AND claim_token = $2
    `, [event.id, event.claimToken, deliveredAt]);
    return result.rowCount === 1;
  }

  private async fail(event: CieOutboxEvent, error: unknown, now: Date, permanent: boolean): Promise<boolean> {
    const dead = permanent || event.attempts >= this.maxAttempts;
    const delayMs = Math.min(this.retryMaxMs, this.retryBaseMs * (2 ** Math.max(0, event.attempts - 1)));
    const result = await this.pool.query(`
      UPDATE cie_outbox
      SET status = $3, available_at = $4, delivered_at = NULL,
          claim_token = NULL, locked_until = NULL, last_error = $5
      WHERE id = $1 AND status = 'PROCESSING' AND claim_token = $2
    `, [event.id, event.claimToken, dead ? "DEAD" : "PENDING",
      dead ? now : new Date(now.getTime() + delayMs), errorMessage(error).slice(0, 512)]);
    if (result.rowCount !== 1) {
      this.log("failure recorded after claim lease was lost", { outboxId: event.id, dedupeKey: event.dedupeKey });
      return false;
    }
    if (dead) this.log("event moved to dead-letter state", { outboxId: event.id, eventId: event.eventId, eventType: event.eventType });
    return dead;
  }

  private log(message: string, detail: unknown): void {
    console.warn(`[CieOutboxWorker] ${message}`, detail);
  }
}

export function cieOpenedHandler(
  notify: (event: { eventId: string; campaignId: string; campaignDay: number; closesAt: string }) => Promise<void>,
): CieOutboxHandler {
  return async (event) => {
    if (event.eventType !== "CIE_OPENED" || event.playerId !== null) {
      throw new PermanentCieOutboxError("INVALID_CIE_OPENED_EVENT");
    }
    const campaignId = requiredString(event.payload.campaignId);
    const campaignDay = event.payload.campaignDay;
    const closesAt = requiredString(event.payload.closesAt);
    if (!Number.isInteger(campaignDay) || (campaignDay as number) < 1 || (campaignDay as number) > 6
      || !Number.isFinite(Date.parse(closesAt))) {
      throw new PermanentCieOutboxError("INVALID_CIE_OPENED_PAYLOAD");
    }
    await notify({ eventId: event.eventId, campaignId, campaignDay: campaignDay as number, closesAt });
  };
}

export function cieRosterLockedHandler(
  ensureCieRoom: (input: { eventId: string; playerId: string; campaignDay: number; role: "SURVIVOR" | "ELIMINATED"; idempotencyKey: string }) => Promise<unknown>,
): CieOutboxHandler {
  return async (event) => {
    if (event.eventType !== "CIE_ROSTER_LOCKED" || !event.playerId) {
      throw new PermanentCieOutboxError("INVALID_CIE_ROSTER_LOCKED_EVENT");
    }
    const campaignDay = event.payload.campaignDay;
    const role = event.payload.role;
    if (!Number.isInteger(campaignDay) || (campaignDay as number) < 1 || (campaignDay as number) > 6
      || (role !== "SURVIVOR" && role !== "ELIMINATED")) {
      throw new PermanentCieOutboxError("INVALID_CIE_ROSTER_LOCKED_PAYLOAD");
    }
    await ensureCieRoom({
      eventId: event.eventId,
      playerId: event.playerId,
      campaignDay: campaignDay as number,
      role,
      idempotencyKey: event.dedupeKey,
    });
  };
}

export function cieResultHandler(
  notify: (event: { eventId: string; playerId: string; payload: Record<string, unknown> }) => Promise<void>,
): CieOutboxHandler {
  return async (event) => {
    if (event.eventType !== "CIE_RESULT" || !event.playerId) {
      throw new PermanentCieOutboxError("INVALID_CIE_RESULT_EVENT");
    }
    const campaignDay = event.payload.campaignDay;
    const placement = event.payload.placement;
    const aliveAtEnd = event.payload.aliveAtEnd;
    const outcome = event.payload.outcome;
    if (!Number.isInteger(campaignDay) || (campaignDay as number) < 1 || (campaignDay as number) > 6
      || !Number.isInteger(placement) || (placement as number) < 1 || typeof aliveAtEnd !== "boolean"
      || !["RETURN_NEXT_DAY", "REMAINS_ELIMINATED", "SURVIVOR_REMAINS_ACTIVE", "SURVIVOR_ELIMINATED_IN_CIE"].includes(String(outcome))) {
      throw new PermanentCieOutboxError("INVALID_CIE_RESULT_PAYLOAD");
    }
    await notify({ eventId: event.eventId, playerId: event.playerId, payload: event.payload });
  };
}

function mapOutboxRow(row: OutboxRow | undefined): CieOutboxEvent {
  if (!row || typeof row.id !== "string" || typeof row.dedupe_key !== "string"
    || typeof row.event_id !== "string" || typeof row.event_type !== "string"
    || !Number.isSafeInteger(Number(row.attempts)) || Number(row.attempts) < 1
    || typeof row.claim_token !== "string" || !row.claim_token.trim()
    || (row.player_id !== null && typeof row.player_id !== "string")) {
    throw new PermanentCieOutboxError("INVALID_CIE_OUTBOX_ROW");
  }
  if (!row.payload || typeof row.payload !== "object" || Array.isArray(row.payload)) {
    throw new PermanentCieOutboxError("INVALID_CIE_OUTBOX_PAYLOAD");
  }
  return {
    id: row.id,
    dedupeKey: row.dedupe_key,
    eventId: row.event_id,
    playerId: row.player_id,
    eventType: row.event_type,
    payload: row.payload as Record<string, unknown>,
    attempts: Number(row.attempts),
    claimToken: row.claim_token,
  };
}

function requiredString(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new PermanentCieOutboxError("INVALID_CIE_OUTBOX_PAYLOAD");
  return value.trim();
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
