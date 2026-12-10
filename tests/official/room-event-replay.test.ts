import assert from "node:assert/strict";
import { test } from "node:test";
import { RoomEventReplay } from "../../server/game/RoomEventReplay.ts";

test("replay returns events after a cursor while they remain in the bounded window", () => {
  const replay = new RoomEventReplay<string>(3);
  replay.append("join");
  replay.append("move");
  replay.append("pickup");

  assert.deepEqual(replay.replayAfter(1)?.map((entry) => entry.event), ["move", "pickup"]);
  assert.equal(replay.oldestSequence, 1);
  assert.equal(replay.latestSequence, 3);
});

test("replay requests older than the window require a snapshot", () => {
  const replay = new RoomEventReplay<number>(2);
  replay.append(1);
  replay.append(2);
  replay.append(3);

  assert.equal(replay.oldestSequence, 2);
  assert.equal(replay.replayAfter(0), null);
  assert.deepEqual(replay.replayAfter(1)?.map((entry) => entry.event), [2, 3]);
});

test("acknowledgement is monotonic and cannot acknowledge future events", () => {
  const replay = new RoomEventReplay<string>(4);
  replay.append("one");
  replay.append("two");

  assert.equal(replay.acknowledge(1), 1);
  assert.equal(replay.acknowledge(0), 1);
  assert.equal(replay.acknowledge(99), 2);
  assert.equal(replay.acknowledge(-1), 2);
  assert.equal(replay.acknowledged, 2);
});

test("invalid capacity is rejected", () => {
  assert.throws(() => new RoomEventReplay(0), /positive integer/);
  assert.throws(() => new RoomEventReplay(1.5), /positive integer/);
});
