import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "redis";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";

const redisUrl = process.env.REDIS_URL?.trim();
const skipReason = redisUrl ? false : "REDIS_URL não configurado; integração Redis real é opt-in";

const WORKER_SCRIPT = `
import { createInterface } from "node:readline";
import { createClient } from "redis";
import { DistributedState } from "./server/game/DistributedState.ts";
import { RoomEventMesh } from "./server/game/RoomEventMesh.ts";

const role = process.env.WORKER_ROLE;
const roomId = process.env.ROOM_ID;
const nodeId = process.env.NODE_ID;
const redis = createClient({ url: process.env.REDIS_URL });
redis.on("error", (error) => process.stderr.write("redis-error:" + error.message + "\\n"));
await redis.connect();
const state = new DistributedState();
await state.connect();
const mesh = new RoomEventMesh({
  nodeId,
  enabled: true,
  prefix: process.env.REDIS_NAMESPACE,
  redisClientProvider: () => state.getRedisClient(),
});

const record = {
  id: roomId,
  worldId: "CIGKV",
  status: "LOBBY",
  playerCount: 1,
  maxPlayers: 4,
  isPrivate: false,
  inviteCode: null,
  hostId: "player-55",
  nodeId,
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

const send = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const commandLine = createInterface({ input: process.stdin });
commandLine.on("line", async (line) => {
  try {
    const command = JSON.parse(line);
    if (command.type === "discover") {
      const discovered = await mesh.refreshRemoteCache();
      send({ type: "result", command: command.type, discovered: discovered.map((entry) => ({ id: entry.id, nodeId: entry.nodeId })) });
    } else if (command.type === "probe-owner") {
      const ownerToken = await state.setRoomOwner(roomId);
      send({ type: "result", command: command.type, ownerAcquired: Boolean(ownerToken) });
    } else if (command.type === "failover") {
      const renewal = await mesh.renewLeasesAndFence(new Set([roomId]));
      const ownerToken = await state.setRoomOwner(roomId);
      await mesh.mirrorRoom(record);
      send({ type: "result", command: command.type, renewal, ownerAcquired: Boolean(ownerToken), redisBacked: Boolean(state.getRedisClient()) });
    } else if (command.type === "shutdown") {
      await mesh.close();
      await state.close();
      await redis.quit();
      send({ type: "stopped" });
      process.exit(0);
    }
  } catch (error) {
    send({ type: "error", message: error instanceof Error ? error.message : String(error) });
    process.exitCode = 1;
  }
});

if (role === "a") {
  const ownerToken = await state.setRoomOwner(roomId);
  if (!ownerToken) throw new Error("worker A não adquiriu ownership distribuído");
  const initial = await mesh.mirrorRoom(record);
  send({ type: "ready", role, redisBacked: Boolean(state.getRedisClient()), meshEnabled: mesh.enabled, initial, ownerAcquired: true });
} else {
  send({ type: "ready", role, redisBacked: Boolean(state.getRedisClient()), meshEnabled: mesh.enabled });
}
`;

type Message = Record<string, unknown>;

type Worker = {
  process: ChildProcessWithoutNullStreams;
  messages: Message[];
  waitFor: (predicate: (message: Message) => boolean, timeoutMs?: number) => Promise<Message>;
  command: (type: string) => void;
};

function startWorker(role: "a" | "b", namespace: string, roomId: string): Worker {
  const child = spawn(process.execPath, ["--import", "tsx", "--input-type=module", "-e", WORKER_SCRIPT], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      REDIS_URL: redisUrl!,
      REDIS_NAMESPACE: namespace,
      NODE_ENV: "test",
      NODE_ID: `issue55-worker-${role}`,
      WORKER_ROLE: role,
      ROOM_ID: roomId,
    },
    stdio: ["pipe", "pipe", "pipe"],
  });
  const messages: Message[] = [];
  let buffer = "";
  child.stdout.on("data", (chunk) => {
    buffer += String(chunk);
    for (;;) {
      const newline = buffer.indexOf("\n");
      if (newline < 0) break;
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      try { messages.push(JSON.parse(line) as Message); } catch { /* diagnóstico fica no stderr */ }
    }
  });

  return {
    process: child,
    messages,
    command: (type) => child.stdin.write(JSON.stringify({ type }) + "\n"),
    waitFor: async (predicate, timeoutMs = 10_000) => {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const found = messages.find(predicate);
        if (found) return found;
        if (child.exitCode !== null) {
          const stderr = String(child.stderr.read() ?? "");
          throw new Error(`worker ${role} encerrou com ${child.exitCode}: ${stderr}`);
        }
        if (Date.now() >= deadline) {
          const stderr = String(child.stderr.read() ?? "");
          throw new Error(`timeout worker ${role}; stderr=${stderr}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    },
  };
}

async function waitForRedis(client: ReturnType<typeof createClient>): Promise<void> {
  const deadline = Date.now() + 5_000;
  for (;;) {
    try {
      if ((await client.ping()) === "PONG") return;
    } catch {
      // Redis pode estar inicializando; tenta até o limite.
    }
    if (Date.now() >= deadline) throw new Error("Redis não respondeu ao PING");
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function waitForKeyMissing(client: ReturnType<typeof createClient>, key: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if ((await client.exists(key)) === 0) return;
    if (Date.now() >= deadline) throw new Error(`chave não expirou: ${key}`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

async function waitForExit(child: ChildProcessWithoutNullStreams): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await once(child, "exit").catch(() => undefined);
}

test("Redis real: dois workers fazem failover de sala com epoch e ownership monotônicos", { skip: skipReason }, async () => {
  const namespace = `khaaos:issue55:redis:${process.pid}:${randomUUID()}`;
  const roomId = "room-issue55-failover";
  const client = createClient({ url: redisUrl });
  await client.connect();
  const workers: Worker[] = [];
  try {
    await waitForRedis(client);
    const workerA = startWorker("a", namespace, roomId);
    const workerB = startWorker("b", namespace, roomId);
    workers.push(workerA, workerB);

    const readyA = await workerA.waitFor((message) => message.type === "ready");
    const readyB = await workerB.waitFor((message) => message.type === "ready");
    assert.equal(readyA.redisBacked, true, "worker A precisa usar cliente Redis real");
    assert.equal(readyB.redisBacked, true, "worker B precisa usar cliente Redis real");
    assert.equal(readyA.meshEnabled, true);
    assert.equal(readyB.meshEnabled, true);
    assert.equal(readyA.ownerAcquired, true);

    const leaseKey = `${namespace}:room:${roomId}:alive`;
    const fenceKey = `${namespace}:room:${roomId}:fence`;
    const ownerKey = `${namespace}:room:${roomId}:owner`;
    const indexKey = `${namespace}:rooms:index`;
    assert.equal(await client.hGet(indexKey, roomId) !== null, true, "registro da sala deve estar no Redis");
    assert.equal(await client.get(leaseKey), "issue55-worker-a|1");
    assert.equal(await client.get(fenceKey), "1");
    assert.equal((await client.get(ownerKey))?.startsWith("issue55-worker-a:"), true);

    workerB.command("discover");
    const discovered = await workerB.waitFor((message) => message.type === "result" && message.command === "discover");
    assert.deepEqual(discovered.discovered, [{ id: roomId, nodeId: "issue55-worker-a" }]);
    workerB.command("probe-owner");
    const ownerProbe = await workerB.waitFor((message) => message.type === "result" && message.command === "probe-owner");
    assert.equal(ownerProbe.ownerAcquired, false, "worker B não pode obter ownership enquanto A está vivo");

    workerA.process.kill("SIGKILL");
    await waitForExit(workerA.process);
    await waitForKeyMissing(client, leaseKey, 35_000);
    await waitForKeyMissing(client, ownerKey, 35_000);

    workerB.command("failover");
    const failover = await workerB.waitFor((message) => message.type === "result" && message.command === "failover", 10_000);
    assert.deepEqual(failover.renewal, { fenced: [] });
    assert.equal(failover.ownerAcquired, true);
    assert.equal(failover.redisBacked, true);
    assert.equal(await client.get(leaseKey), "issue55-worker-b|2");
    assert.equal(await client.get(fenceKey), "2");
    assert.equal((await client.get(ownerKey))?.startsWith("issue55-worker-b:"), true);
    const recovered = JSON.parse((await client.hGet(indexKey, roomId))!);
    assert.equal(recovered.nodeId, "issue55-worker-b", "worker B deve reconciliar e reespelhar a sala no Redis");
  } finally {
    for (const worker of workers) {
      if (worker.process.exitCode === null) {
        try { worker.command("shutdown"); } catch { worker.process.kill("SIGKILL"); }
      }
    }
    await Promise.all(workers.map(async (worker) => {
      await waitForExit(worker.process);
    }));
    await client.del(`${namespace}:rooms:index`, `${namespace}:room:${roomId}:alive`, `${namespace}:room:${roomId}:fence`, `${namespace}:room:${roomId}:owner`);
    await client.quit();
  }
});
