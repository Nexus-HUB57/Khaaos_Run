import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";

function runReplayWorker(workerId: string): Promise<{ workerId: string; latest: number; replay: string[] }> {
  const script = `
    import { RoomEventReplay } from './server/game/RoomEventReplay.ts';
    const replay = new RoomEventReplay(2);
    replay.append('${workerId}:one');
    replay.append('${workerId}:two');
    replay.append('${workerId}:three');
    process.stdout.write(JSON.stringify({
      workerId: '${workerId}',
      latest: replay.latestSequence,
      replay: replay.replayAfter(1)?.map((entry) => entry.event) ?? null,
    }));
  `;

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", "--input-type=module", "-e", script], {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code !== 0) {
        reject(new Error(`replay worker ${workerId} exited ${code}: ${stderr}`));
        return;
      }
      resolve(JSON.parse(stdout) as { workerId: string; latest: number; replay: string[] });
    });
  });
}

test("multi-process local smoke: each room replay keeps bounded sequence semantics", async () => {
  const [first, second] = await Promise.all([
    runReplayWorker("worker-a"),
    runReplayWorker("worker-b"),
  ]);

  assert.deepEqual(first, {
    workerId: "worker-a",
    latest: 3,
    replay: ["worker-a:two", "worker-a:three"],
  });
  assert.deepEqual(second, {
    workerId: "worker-b",
    latest: 3,
    replay: ["worker-b:two", "worker-b:three"],
  });
});
