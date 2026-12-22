import assert from "node:assert/strict";
import { test } from "node:test";
import { DISCONNECT_GRACE_MS, isAbandoned } from "../../server/game/abandonment.ts";

if (!process.env.DATABASE_URL?.trim()) process.env.DATABASE_URL = "postgres://test:test@127.0.0.1:5432/khaaos_test";
process.env.WS_TOKEN_SECRET ??= "official-wari-abandonment-test-key-32-bytes";

const { roomManager } = await import("../../server/game/roomManagerSingleton.ts");
const rooms: Map<string, any> = (roomManager as any).rooms;
const userToRoom: Map<string, string> = (roomManager as any).userToRoom;

function fakeSocket() {
  const messages: any[] = [];
  return {
    messages,
    socket: {
      readyState: 1,
      send(raw: string) { messages.push(JSON.parse(raw)); },
    },
  };
}

function makePlayer(userId: string, overrides: Record<string, unknown> = {}) {
  return {
    userId,
    displayName: userId,
    selectedOperativeId: "op-01",
    ws: null,
    posX: 50,
    posY: 50,
    targetPosX: 50,
    targetPosY: 50,
    health: 100,
    maxHealth: 100,
    status: "VIVO",
    kills: 0,
    isConnected: true,
    lastSeenAt: Date.now(),
    isReady: false,
    isHost: false,
    rating: 1000,
    joinedMatchAt: Date.now(),
    damageDealt: 0,
    carryCapacity: 50,
    carriedWeight: 0,
    ...overrides,
  };
}

function makeRoom(id: string, status: string, players: any[], overrides: Record<string, unknown> = {}) {
  const room: any = {
    id,
    worldId: "CIGKV",
    status,
    maxPlayers: 100,
    minPlayersToStart: 2,
    players: new Map(players.map((player) => [player.userId, player])),
    playerGrid: { remove() {}, insert() {}, update() {}, clear() {} },
    loot: [],
    lootGrid: { remove() {}, insert() {}, clear() {} },
    currentPhase: 1,
    phaseStartedAt: Date.now(),
    isShrinking: false,
    centerX: 50,
    centerY: 50,
    countdownSeconds: 10,
    countdownHandle: null,
    tickHandle: null,
    winnerId: null,
    hostId: players[0]?.userId ?? null,
    isPrivate: false,
    inviteCode: null,
    createdAt: Date.now(),
    campaign: undefined,
    ...overrides,
  };
  rooms.set(id, room);
  for (const player of players) userToRoom.set(player.userId, id);
  return room;
}

function cleanup(id: string, userIds: string[]) {
  rooms.delete(id);
  for (const userId of userIds) userToRoom.delete(userId);
}

test("War'I abandonment policy: grace window protects reconnect, expiry abandons", () => {
  const disconnectedAt = 1_000_000;
  const player = { isConnected: false, lastSeenAt: disconnectedAt };
  assert.equal(isAbandoned(player, disconnectedAt + DISCONNECT_GRACE_MS - 1), false);
  assert.equal(isAbandoned(player, disconnectedAt + DISCONNECT_GRACE_MS), true);
  // Conectado e parado nunca abandona: lastSeenAt velho não é desconexão.
  assert.equal(isAbandoned({ isConnected: true, lastSeenAt: 0 }, disconnectedAt + DISCONNECT_GRACE_MS * 10), false);
  assert.equal(isAbandoned({ isConnected: false, lastSeenAt: Number.NaN }, disconnectedAt), false);
});

test("War'I reaper frees the lobby slot and transfers host after the grace window", () => {
  const id = `wari-abandon-lobby-${Date.now()}`;
  const now = Date.now();
  const host = makePlayer(`${id}-host`, {
    isConnected: false,
    isHost: true,
    lastSeenAt: now - DISCONNECT_GRACE_MS - 1,
  });
  const guestClient = fakeSocket();
  const guest = makePlayer(`${id}-guest`, { ws: guestClient.socket });
  const room = makeRoom(id, "LOBBY", [host, guest]);
  try {
    const reaped = roomManager.reapDisconnectedPlayers(now);
    assert.equal(reaped, 1);
    assert.equal(room.players.has(host.userId), false);
    assert.equal(userToRoom.has(host.userId), false);
    assert.equal(room.hostId, guest.userId);
    assert.equal(guest.isHost, true);
  } finally {
    cleanup(id, [host.userId, guest.userId]);
  }
});

test("War'I reaper eliminates the abandoned operative in match and unblocks victory accounting", async () => {
  const id = `wari-abandon-match-${Date.now()}`;
  const now = Date.now();
  const abandoned = makePlayer(`${id}-gone`, {
    isConnected: false,
    lastSeenAt: now - DISCONNECT_GRACE_MS - 1,
  });
  const aliveA = makePlayer(`${id}-a`, { ws: fakeSocket().socket });
  const aliveB = makePlayer(`${id}-b`, { ws: fakeSocket().socket });
  const room = makeRoom(id, "IN_PROGRESS", [abandoned, aliveA, aliveB]);

  const originalStorage = (roomManager as any).storage;
  const eliminations: Array<[string, string]> = [];
  (roomManager as any).storage = {
    ...originalStorage,
    eliminatePlayer: async (userId: string, cause: string) => {
      eliminations.push([userId, cause]);
      return {};
    },
  };
  try {
    const reaped = roomManager.reapDisconnectedPlayers(now);
    assert.equal(reaped, 1);
    assert.equal(abandoned.status, "ELIMINADO");
    assert.equal(abandoned.health, 0);
    assert.deepEqual(eliminations, [[abandoned.userId, "ABANDONO"]]);
    const alive = [...room.players.values()].filter((player: any) => player.status === "VIVO");
    assert.equal(alive.length, 2);
    // Dentro da graça, ninguém mais é tocado.
    assert.equal(roomManager.reapDisconnectedPlayers(now), 0);
  } finally {
    (roomManager as any).storage = originalStorage;
    cleanup(id, [abandoned.userId, aliveA.userId, aliveB.userId]);
  }
});

test("War'I reaper never touches campaign rooms (irrevocable roster)", () => {
  const id = `wari-abandon-campaign-${Date.now()}`;
  const now = Date.now();
  const gone = makePlayer(`${id}-gone`, {
    isConnected: false,
    lastSeenAt: now - DISCONNECT_GRACE_MS - 1,
  });
  const room = makeRoom(id, "IN_PROGRESS", [gone], { campaign: { id: "campaign-1" } });
  try {
    assert.equal(roomManager.reapDisconnectedPlayers(now), 0);
    assert.equal(gone.status, "VIVO");
    assert.equal(room.players.has(gone.userId), true);
  } finally {
    cleanup(id, [gone.userId]);
  }
});
