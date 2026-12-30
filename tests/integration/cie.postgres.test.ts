import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL é obrigatório para a suíte PostgreSQL.");
const parsed = new URL(testDatabaseUrl);
const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
if (!["postgres:", "postgresql:"].includes(parsed.protocol)
  || !new Set(["localhost", "127.0.0.1", "::1"]).has(parsed.hostname)
  || !databaseName.endsWith("_test")
  || process.env.NODE_ENV === "production") {
  throw new Error("Proteção: teste CIE aceita apenas PostgreSQL local descartável com nome terminado em _test.");
}
process.env.DATABASE_URL = testDatabaseUrl;
const [{ ciePostgresRepository: repository }, { pool }] = await Promise.all([
  import("../../server/game/cieRepository.postgres.ts"),
  import("../../server/db.ts"),
]);

before(async () => {
  const result = await pool.query<{ database_name: string }>("SELECT current_database() AS database_name");
  assert.equal(result.rows[0]?.database_name, databaseName);
});

after(async () => { await pool.end(); });

test("PostgreSQL: CIE persiste agenda, compõe 90/até10 e aplica retorno uma única vez", async () => {
  const campaignId = `cie-test-${randomUUID()}`;
  const campaignStart = new Date(Date.now() - 36 * 60 * 60 * 1000);
  try {
    await repository.createCampaign({ campaignId, startsAt: campaignStart });
    await repository.createCampaign({ campaignId, startsAt: campaignStart }); // replay idempotente
    const eventResult = await pool.query<{ id: string; scheduled_trigger_at: Date }>(
      "SELECT id, scheduled_trigger_at FROM cie_events WHERE campaign_id = $1 AND campaign_day = 1",
      [campaignId],
    );
    assert.equal(eventResult.rows.length, 1);
    const eventId = eventResult.rows[0]!.id;
    const triggerAt = new Date(eventResult.rows[0]!.scheduled_trigger_at);
    const [closedIntakeId, pendingIntakeId] = [randomUUID(), randomUUID()];
    await pool.query(`
      INSERT INTO campaign_intakes
        (intake_id, campaign_id, campaign_day, opened_at, closes_at, status, next_check_at, closed_at)
      VALUES
        ($1, $3, 1, $4, $5, 'CLOSED', $6, $6),
        ($2, $3, 1, $4, $5, 'OPEN', $5, NULL)
    `, [closedIntakeId, pendingIntakeId, campaignId, campaignStart, new Date(campaignStart.getTime() + 180_000), new Date()]);
    await pool.query(`
      INSERT INTO campaign_rings (intake_id, campaign_id, campaign_day, status)
      VALUES ($1, $3, 1, 'CANCELLED'), ($2, $3, 1, 'PREPARING')
    `, [closedIntakeId, pendingIntakeId, campaignId]);

    const survivorIds = Array.from({ length: 90 }, (_, index) => `${campaignId}-survivor-${index}`);
    const eliminatedId = `${campaignId}-eliminated`;
    for (const playerId of [...survivorIds, eliminatedId]) {
      await repository.upsertCampaignPlayer({
        campaignId,
        playerId,
        state: playerId === eliminatedId ? "ELIMINATED" : "SURVIVOR",
        currentDay: playerId === eliminatedId ? 1 : 2,
      });
      await pool.query(`
        INSERT INTO campaign_players (campaign_id, player_id, status, current_day, attempts_used_today)
        VALUES ($1, $2, $3, $4, $5)
      `, [campaignId, playerId, playerId === eliminatedId ? "ELIMINATED" : "READY", playerId === eliminatedId ? 1 : 2, playerId === eliminatedId ? 1 : 0]);
      await repository.renewPresence({ campaignId, playerId, now: new Date(triggerAt.getTime() - 1_000), ttlMs: 120_000 });
    }
    assert.equal(await repository.renewActiveCampaignPresence({
      playerId: survivorIds[0]!,
      now: new Date(triggerAt.getTime() - 1_000),
      ttlMs: 120_000,
    }), 1);

    // Gate closed: the event waits, not opens, until the regular Ring coordinator confirms resolution.
    assert.deepEqual(await repository.processDueEvents(triggerAt), { opened: 0, locked: 0, expired: 0 });
    await repository.setRegularRingsResolved(campaignId, 1, true);
    let gateState = await pool.query<{ regular_rings_resolved: boolean }>(
      "SELECT regular_rings_resolved FROM cie_events WHERE id = $1", [eventId],
    );
    assert.equal(gateState.rows[0]?.regular_rings_resolved, false, "open intake and PREPARING Ring must hold the CIE gate");
    await pool.query("UPDATE campaign_intakes SET status = 'CANCELLED' WHERE intake_id = $1", [pendingIntakeId]);
    await repository.setRegularRingsResolved(campaignId, 1, true);
    gateState = await pool.query<{ regular_rings_resolved: boolean }>(
      "SELECT regular_rings_resolved FROM cie_events WHERE id = $1", [eventId],
    );
    assert.equal(gateState.rows[0]?.regular_rings_resolved, false, "a PREPARING Ring must hold the CIE gate after intake closure");
    await pool.query("UPDATE campaign_rings SET status = 'CANCELLED' WHERE intake_id = $1", [pendingIntakeId]);
    await repository.setRegularRingsResolved(campaignId, 1, true);
    gateState = await pool.query<{ regular_rings_resolved: boolean }>(
      "SELECT regular_rings_resolved FROM cie_events WHERE id = $1", [eventId],
    );
    assert.equal(gateState.rows[0]?.regular_rings_resolved, true);
    const openAt = new Date(triggerAt.getTime() + 30_000);
    const concurrentSchedulerPolls = await Promise.all([
      repository.processDueEvents(openAt),
      repository.processDueEvents(openAt),
    ]);
    assert.equal(concurrentSchedulerPolls.reduce((total, result) => total + result.opened, 0), 1);
    assert.equal(concurrentSchedulerPolls.reduce((total, result) => total + result.locked, 0), 0);
    assert.equal(concurrentSchedulerPolls.reduce((total, result) => total + result.expired, 0), 0);

    const registrationAt = new Date(openAt.getTime() + 10_000);
    for (const playerId of [...survivorIds, eliminatedId]) {
      await repository.renewPresence({ campaignId, playerId, now: registrationAt, ttlMs: 120_000 });
      const signup = await repository.registerForCie({ eventId, playerId, now: registrationAt });
      assert.equal(signup.alreadyRegistered, false);
      assert.equal(signup.role, playerId === eliminatedId ? "ELIMINATED" : "SURVIVOR");
    }
    const replaySignup = await repository.registerForCie({ eventId, playerId: survivorIds[0]!, now: registrationAt });
    assert.equal(replaySignup.alreadyRegistered, true);

    const closesAt = new Date(openAt.getTime() + 3 * 60_000);
    const lockPresenceAt = new Date(closesAt.getTime() - 5_000);
    for (const playerId of [...survivorIds, eliminatedId]) {
      await repository.renewPresence({ campaignId, playerId, now: lockPresenceAt, ttlMs: 30_000 });
    }
    assert.deepEqual(await repository.processDueEvents(closesAt), { opened: 0, locked: 1, expired: 0 });
    const selectedRows = await pool.query<{ role: string; total: string }>(
      "SELECT role, count(*)::text AS total FROM cie_participants WHERE event_id = $1 AND selected = true GROUP BY role",
      [eventId],
    );
    const rosterCounts = Object.fromEntries(selectedRows.rows.map((row) => [row.role, Number(row.total)]));
    assert.equal(rosterCounts.SURVIVOR, 90);
    assert.equal(rosterCounts.ELIMINATED, 1); // unused eliminated seats remain vacant

    assert.equal(await repository.beginEvent(eventId, `${campaignId}-room`), true);
    assert.equal(await repository.beginEvent(eventId, `${campaignId}-room`), true, "replay da mesma sala é idempotente");
    await assert.rejects(
      repository.beginEvent(eventId, `${campaignId}-other-room`),
      /CIE_EVENT_ROOM_IDEMPOTENCY_CONFLICT/,
    );
    const selected = await pool.query<{ player_id: string; role: string }>(
      "SELECT player_id, role FROM cie_participants WHERE event_id = $1 AND selected = true ORDER BY role, player_id",
      [eventId],
    );
    const results = selected.rows.map((row, index) => ({
      playerId: row.player_id,
      placement: row.role === "ELIMINATED" ? 1 : index + 2,
      aliveAtEnd: row.role === "SURVIVOR" && row.player_id !== survivorIds[0],
      returnSealAtFinish: false,
    }));
    const resolved = await repository.resolveEvent(eventId, results);
    assert.equal(resolved.replayed, false);
    assert.equal(resolved.outcomes.find((outcome) => outcome.playerId === eliminatedId)?.decision.outcome, "RETURN_NEXT_DAY");
    assert.equal(resolved.outcomes.find((outcome) => outcome.playerId === survivorIds[0])?.decision.outcome, "SURVIVOR_ELIMINATED_IN_CIE");
    const replayed = await repository.resolveEvent(eventId, results);
    assert.equal(replayed.replayed, true);
    assert.deepEqual(replayed.outcomes.map(({ playerId, decision }) => [playerId, decision.outcome]), resolved.outcomes.map(({ playerId, decision }) => [playerId, decision.outcome]));

    const player = await pool.query<{ state: string; current_day: number; return_used: boolean }>(
      "SELECT state, current_day, return_used FROM cie_campaign_players WHERE campaign_id = $1 AND player_id = $2",
      [campaignId, eliminatedId],
    );
    assert.deepEqual(player.rows[0], { state: "SURVIVOR", current_day: 2, return_used: true });
    const returnedRegular = await pool.query<{ status: string; current_day: number; attempts_used_today: number; return_used: boolean }>(
      "SELECT status, current_day, attempts_used_today, return_used FROM campaign_players WHERE campaign_id = $1 AND player_id = $2",
      [campaignId, eliminatedId],
    );
    assert.deepEqual(returnedRegular.rows[0], { status: "READY", current_day: 2, attempts_used_today: 0, return_used: true });
    const eliminatedRegular = await pool.query<{ status: string; current_day: number; attempts_used_today: number }>(
      "SELECT status, current_day, attempts_used_today FROM campaign_players WHERE campaign_id = $1 AND player_id = $2",
      [campaignId, survivorIds[0]],
    );
    assert.deepEqual(eliminatedRegular.rows[0], { status: "ELIMINATED", current_day: 1, attempts_used_today: 1 });
  } finally {
    await pool.query("DELETE FROM cie_campaigns WHERE campaign_id = $1", [campaignId]);
  }
});


test("PostgreSQL: CIE outbox claims concorrentes, retry/ack e dead-letter", async () => {
  const campaignId = `cie-outbox-test-${randomUUID()}`;
  try {
    await repository.createCampaign({ campaignId, startsAt: new Date(Date.now() - 36 * 60 * 60 * 1000) });
    const [event] = (await pool.query<{ id: string }>(
      "SELECT id FROM cie_events WHERE campaign_id = $1 AND campaign_day = 1", [campaignId],
    )).rows;
    assert.ok(event?.id);
    const { CieOutboxWorker } = await import("../../server/game/cieOutboxWorker.ts");
    const concurrentKey = `${campaignId}:concurrent`;
    await pool.query(`
      INSERT INTO cie_outbox (event_id, dedupe_key, player_id, event_type, payload)
      VALUES ($1, $2, $3, 'CIE_RESULT', $4::jsonb)
    `, [event.id, concurrentKey, `${campaignId}-player`, JSON.stringify({ campaignDay: 1, placement: 1, aliveAtEnd: true, outcome: "SURVIVOR_REMAINS_ACTIVE" })]);

    let concurrentCalls = 0;
    const concurrentHandler = async () => { concurrentCalls += 1; };
    const firstWorker = new CieOutboxWorker(pool, { CIE_RESULT: concurrentHandler }, { batchSize: 1 });
    const secondWorker = new CieOutboxWorker(pool, { CIE_RESULT: concurrentHandler }, { batchSize: 1 });
    const claims = await Promise.all([firstWorker.pollOnce(), secondWorker.pollOnce()]);
    assert.equal(claims.reduce((total, result) => total + result.claimed, 0), 1);
    assert.equal(claims.reduce((total, result) => total + result.delivered, 0), 1);
    assert.equal(concurrentCalls, 1);
    let persisted = await pool.query<{ status: string; attempts: number; claim_token: string | null }>(
      "SELECT status, attempts, claim_token FROM cie_outbox WHERE dedupe_key = $1", [concurrentKey],
    );
    assert.deepEqual(persisted.rows[0], { status: "DELIVERED", attempts: 1, claim_token: null });

    const retryKey = `${campaignId}:retry`;
    await pool.query(`
      INSERT INTO cie_outbox (event_id, dedupe_key, player_id, event_type, payload)
      VALUES ($1, $2, $3, 'CIE_RESULT', $4::jsonb)
    `, [event.id, retryKey, `${campaignId}-player`, JSON.stringify({ campaignDay: 1, placement: 2, aliveAtEnd: false, outcome: "SURVIVOR_ELIMINATED_IN_CIE" })]);
    let handlerCalls = 0;
    const retryWorker = new CieOutboxWorker(pool, { CIE_RESULT: async () => {
      handlerCalls += 1;
      if (handlerCalls === 1) throw new Error("temporary downstream outage");
    } }, { batchSize: 1, retryBaseMs: 0, retryMaxMs: 0, maxAttempts: 3 });
    const retry = await retryWorker.pollOnce();
    assert.equal(retry.retried, 1);
    persisted = await pool.query<{ status: string; attempts: number; claim_token: string | null }>(
      "SELECT status, attempts, claim_token FROM cie_outbox WHERE dedupe_key = $1", [retryKey],
    );
    assert.deepEqual(persisted.rows[0], { status: "PENDING", attempts: 1, claim_token: null });
    const ack = await retryWorker.pollOnce(new Date(Date.now() + 1_000));
    assert.equal(ack.delivered, 1);
    assert.equal(handlerCalls, 2);

    const deadKey = `${campaignId}:dead`;
    await pool.query(`
      INSERT INTO cie_outbox (event_id, dedupe_key, event_type, payload)
      VALUES ($1, $2, 'CIE_UNKNOWN_TEST', '{}'::jsonb)
    `, [event.id, deadKey]);
    const dead = await new CieOutboxWorker(pool, {}, { batchSize: 1 }).pollOnce();
    assert.equal(dead.dead, 1);
    const deadRow = await pool.query<{ status: string; last_error: string | null; claim_token: string | null }>(
      "SELECT status, last_error, claim_token FROM cie_outbox WHERE dedupe_key = $1", [deadKey],
    );
    assert.equal(deadRow.rows[0]?.status, "DEAD");
    assert.match(deadRow.rows[0]?.last_error ?? "", /No CIE outbox handler/);
    assert.equal(deadRow.rows[0]?.claim_token, null);
  } finally {
    await pool.query("DELETE FROM cie_campaigns WHERE campaign_id = $1", [campaignId]);
  }
});
