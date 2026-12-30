#!/usr/bin/env node
// ─── EAC Dedicated Server Smoke (Fase 0.3 — auditoria) ───────────────────────
//
// O smoke estrito exige inicialização do SDK E evidência explícita de
// atestação do cliente. "Active" legado ou SDK iniciado sozinho não é aceite.
// A linha "EAC Status: Running (stub …)" indica SDK ausente e NUNCA passa.
//   - padrão (estrito): exit 0 só com os dois marcadores de sucesso;
//   - --allow-missing-input: sem binário/log o smoke marca SKIPPED e exit 0
//     (CI de PR sem SDK — go-live usa o modo estrito);
//   - stub detectado: exit 4 sempre (estado contraditório é erro).
//
// Uso:
//   node scripts/build/eac_dedicated_smoke.mjs --selftest
//   node scripts/build/eac_dedicated_smoke.mjs --log <arquivo.log>
//   node scripts/build/eac_dedicated_smoke.mjs --binary <KhaaosRunServer> \
//        [--args "Mapa?listen -port=7788"] [--timeout-ms 180000]
//   ... --allow-missing-input (CI sem SDK/binário: SKIPPED em vez de erro)
//
// Env: EAC_SMOKE_LOG / EAC_SMOKE_BINARY / EAC_SMOKE_ARGS / EAC_SMOKE_TIMEOUT_MS
// Saída legível por CI: ATTESTED | NO_GO_UNATTESTED | STUB | ABSENT | SKIPPED.

import { spawn, spawnSync } from "node:child_process";
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import readline from "node:readline";

const LINE_SDK_INITIALIZED = "EAC SDK: Initialized";
const LINE_LEGACY_ACTIVE = "EAC Status: Active";
const LINE_CLIENT_ATTESTED = "EAC Client Attestation: Verified";
const LINE_STUB = "EAC Status: Running (stub";

function parseArgs(argv) {
  const options = {
    selftest: false,
    log: process.env.EAC_SMOKE_LOG || null,
    binary: process.env.EAC_SMOKE_BINARY || null,
    args: process.env.EAC_SMOKE_ARGS || "",
    timeoutMs: Number(process.env.EAC_SMOKE_TIMEOUT_MS || 180_000),
    allowMissingInput: false,
    reason: "",
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--selftest") options.selftest = true;
    else if (arg === "--log") options.log = argv[++i] ?? null;
    else if (arg === "--binary") options.binary = argv[++i] ?? null;
    else if (arg === "--args") options.args = argv[++i] ?? "";
    else if (arg === "--timeout-ms") options.timeoutMs = Number(argv[++i] ?? options.timeoutMs);
    else if (arg === "--allow-missing-input") options.allowMissingInput = true;
    else if (arg === "--reason") options.reason = argv[++i] ?? "";
    else {
      console.error(`Argumento desconhecido: ${arg}`);
      process.exit(2);
    }
  }
  if (!Number.isFinite(options.timeoutMs) || options.timeoutMs < 1_000) options.timeoutMs = 180_000;
  return options;
}

/** Varre o log. Active legado indica apenas inicialização, nunca atestação.
 *  Retorna "attested" | "unattested" | "stub" | "absent". */
export async function scanLogForEacStatus(logPath, { signal } = {}) {
  const stream = createReadStream(logPath, { encoding: "utf8" });
  const reader = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let sawSdkInitialized = false;
  let sawLegacyActive = false;
  let sawClientAttested = false;
  let sawStub = false;
  try {
    for await (const line of reader) {
      if (signal?.aborted) break;
      if (line.includes(LINE_SDK_INITIALIZED)) sawSdkInitialized = true;
      if (line.includes(LINE_LEGACY_ACTIVE)) sawLegacyActive = true;
      if (line.includes(LINE_CLIENT_ATTESTED)) sawClientAttested = true;
      if (line.includes(LINE_STUB)) sawStub = true;
    }
  } finally {
    reader.close();
    stream.close();
  }
  if (sawStub) return "stub";
  if (sawSdkInitialized && sawClientAttested) return "attested";
  if (sawSdkInitialized || sawLegacyActive || sawClientAttested) return "unattested";
  return "absent";
}

/** Roda o binário do servidor dedicado e observa stdout + log até atestação. */
async function runServerAndWatch(options) {
  const binary = resolve(options.binary);
  if (!existsSync(binary)) {
    console.error(`ERRO: binário do servidor não encontrado: ${binary}`);
    process.exit(3);
  }
  const extraArgs = options.args.split(" ").filter(Boolean);
  const args = [...extraArgs];
  if (!args.some((a) => a.includes("nullrhi"))) args.push("-nullrhi");
  if (!args.some((a) => a.includes("unattended"))) args.push("-unattended");
  if (!args.some((a) => a.includes("nosplash"))) args.push("-nosplash");
  if (!args.some((a) => a.includes("-log"))) args.push("-log");

  console.log(`[eac-smoke] iniciando ${binary} ${args.join(" ")}`);
  const controller = new AbortController();
  const child = spawn(binary, args, {
    cwd: join(binary, "..", ".."), // Binaries/Linux → raiz do projeto (Saved/Logs)
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  const killTree = (signal = "SIGTERM") => {
    try {
      if (child.pid) process.kill(-child.pid, signal);
    } catch {
      try {
        child.kill(signal);
      } catch {
        // já morreu
      }
    }
  };
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  const onAbort = () => killTree("SIGTERM");
  controller.signal.addEventListener("abort", onAbort, { once: true });

  const logDir = mkdtempSync(join(tmpdir(), "eac-smoke-"));
  const capturedLog = join(logDir, "stdout.log");
  writeFileSync(capturedLog, "");
  const stdoutWrite = (chunk) => writeFileSync(capturedLog, chunk, { flag: "a" });
  child.stdout.on("data", stdoutWrite);
  child.stderr.on("data", stdoutWrite);

  let status = "absent";
  try {
    const deadline = Date.now() + options.timeoutMs;
    while (Date.now() < deadline && !controller.signal.aborted) {
      status = await scanLogForEacStatus(capturedLog, { signal: controller.signal });
      if (status === "attested" || status === "stub") break;
      await new Promise((r) => setTimeout(r, 1_000));
      if (child.exitCode !== null && child.exitCode !== 0 && status !== "attested") {
        // morreu antes da atestação: última varredura e falha
        status = await scanLogForEacStatus(capturedLog);
        break;
      }
    }
  } finally {
    clearTimeout(timer);
    killTree("SIGTERM");
    await new Promise((r) => setTimeout(r, 2_000));
    killTree("SIGKILL");
    controller.signal.removeEventListener("abort", onAbort);
  }

  const eacLines = readFileSync(capturedLog, "utf8")
    .split("\n")
    .filter((line) => line.includes("EAC Status") || line.includes("EAC SDK") || line.includes("EAC Client Attestation"))
    .slice(-5);
  rmSync(logDir, { recursive: true, force: true });
  return { status, eacLines };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.selftest) {
    const selftestPath = fileURLToPath(new URL("./eac_dedicated_smoke_selftest.mjs", import.meta.url));
    const selftest = spawnSync(process.execPath, [selftestPath], { stdio: "inherit" });
    if (selftest.error) throw selftest.error;
    process.exit(selftest.status ?? 1);
  }

  if (!options.log && !options.binary) {
    if (options.allowMissingInput) {
      console.log("EAC_SMOKE=SKIPPED (sem --log/--binary nem EAC_SMOKE_LOG/EAC_SMOKE_BINARY)");
      if (options.reason) console.log(`[eac-smoke] motivo: ${options.reason}`);
      process.exit(0);
    }
    console.error("ERRO: informe --log <arquivo> ou --binary <servidor> (ou env EAC_SMOKE_*)");
    process.exit(3);
  }

  const result = options.log
    ? { status: await scanLogForEacStatus(options.log), eacLines: [] }
    : await runServerAndWatch(options);

  if (result.eacLines.length) {
    for (const line of result.eacLines) console.log(`[eac-smoke] ${line.trim()}`);
  }

  if (result.status === "attested") {
    console.log("EAC_SMOKE=ATTESTED");
    process.exit(0);
  }
  if (result.status === "stub") {
    console.error("EAC_SMOKE=STUB — SDK real do EAC AUSENTE: o servidor logou 'Running (stub)'.");
    console.error("Go-live: bash scripts/build/setup_eac_sdk.sh --require + KHAAOS_EAC_SDK_DIR e rode este smoke novamente.");
    process.exit(4);
  }
  if (result.status === "unattested") {
    console.error("EAC_SMOKE=NO_GO_UNATTESTED — o SDK foi inicializado ou a linha legada Active apareceu, mas não há evidência de atestação do cliente.");
    console.error("Go-live bloqueado: integrar as APIs oficiais de registro/validação e emitir o marcador somente após validação real.");
    process.exit(6);
  }
  console.error("EAC_SMOKE=ABSENT — nenhuma evidência de inicialização/atestação EAC apareceu no log.");
  process.exit(5);
}

// main() só roda quando este arquivo é o entrypoint (selftest importa a
// função pura sem disparar o smoke).
import { fileURLToPath, pathToFileURL } from "node:url";
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((error) => {
    console.error("[eac-smoke] falha inesperada:", error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
