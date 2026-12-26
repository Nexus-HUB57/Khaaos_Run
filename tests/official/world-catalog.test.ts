import assert from "node:assert/strict";
import { test } from "node:test";
import {
  KHAAOS_WORLDS,
  WORLD_CANONICAL_IDS,
  WORLD_OPERATIONAL_IDS,
  WORLD_ORDER,
  WORLD_MATCH_DURATION_SECONDS,
  toCanonicalWorldId,
  toOperationalWorldId,
} from "../../shared/worlds.ts";
import { WORLD_CATALOG } from "../../server/game/worldTelemetry.ts";

test("catálogo canônico cobre os cinco Mundos em ordem e com ponte operacional", () => {
  assert.deepEqual(WORLD_ORDER, ["CIGKV", "Barburhen", "Priadus", "Ckesalth", "Arukheea"]);
  for (const [index, worldId] of WORLD_ORDER.entries()) {
    assert.equal(KHAAOS_WORLDS[worldId].order, index);
    const operationalId = toOperationalWorldId(worldId);
    assert.equal(toCanonicalWorldId(operationalId), worldId);
    assert.equal(WORLD_CANONICAL_IDS[operationalId], worldId);
    assert.equal(WORLD_OPERATIONAL_IDS[worldId], operationalId);
    assert.equal(WORLD_CATALOG[operationalId].name, KHAAOS_WORLDS[worldId].name);
  }
});

test("cada Mundo possui ameaça, POI e terminal ZEX para o Atlas e runtime", () => {
  for (const worldId of WORLD_ORDER) {
    const world = KHAAOS_WORLDS[worldId];
    assert.ok(world.hazard.name.length > 0);
    assert.ok(world.pois.length >= 3);
    assert.ok(world.zexNodes.length >= 3);
    assert.ok(world.safeZonePhases.length >= 3);
  }
});

test("CIGKV tem 50 vagas e 3 h; W1–W4 mantêm 100 operadores e ring de 7 minutos", () => {
  assert.equal(WORLD_MATCH_DURATION_SECONDS, 420);
  const cigkv = KHAAOS_WORLDS.CIGKV;
  assert.equal(cigkv.matchCapacity, 50);
  assert.equal(cigkv.targetDurationMinutes, 180);
  assert.match(cigkv.recommendedPlayers, /^50 Operadores por partida/);
  assert.equal(cigkv.safeZonePhases.reduce((total, phase) => total + phase.durationSeconds, 0), 10_800);
  for (const worldId of WORLD_ORDER.slice(1)) {
    const world = KHAAOS_WORLDS[worldId];
    assert.equal(world.matchCapacity, 100);
    assert.match(world.recommendedPlayers, /^100 Operadores/);
    assert.equal(world.targetDurationMinutes, 7);
    assert.equal(
      world.safeZonePhases.reduce((total, phase) => total + phase.durationSeconds, 0),
      WORLD_MATCH_DURATION_SECONDS,
      `${worldId}: fases do Ring devem somar 420 segundos`,
    );
  }
});
