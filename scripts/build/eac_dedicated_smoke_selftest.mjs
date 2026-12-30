// ─── Selftest do EAC Dedicated Smoke (guard de CI — roda sem UE/binário) ─────
//
// Valida, sem runner UE:
//  1. Active legado ou SDK iniciado sem atestação nunca passa; stub também não;
//     apenas SDK iniciado + marcador separado de atestação resulta em attested;
//  2. O contrato de exit codes: sem input → exit 3 (estrito) e exit 0 com
//     marcador SKIPPED (--allow-missing-input).
//
// Uso: node scripts/build/eac_dedicated_smoke_selftest.mjs   (exit 0 = ok)

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const smokeUrl = new URL("./eac_dedicated_smoke.mjs", import.meta.url);
const { scanLogForEacStatus } = await import(smokeUrl.href);

async function main() {
  const dir = mkdtempSync(join(tmpdir(), "eac-selftest-"));
  const cases = [
    { name: "active-legado-sem-atestacao", body: "LogInit: begun\n[2026.10.27-12.00.00:000] EAC Status: Active (SDK real, server=CIGKV)\nLogEnd\n", expect: "unattested" },
    { name: "sdk-iniciado-sem-atestacao", body: "EAC SDK: Initialized (client attestation NOT VERIFIED)\n", expect: "unattested" },
    { name: "atestacao-explicita", body: "EAC SDK: Initialized\nEAC Client Attestation: Verified (source=official-validation)\n", expect: "attested" },
    { name: "stub-e-active-legado", body: "EAC Status: Running (stub — SDK binários ausentes)\n[2026.10.27] EAC Status: Active (SDK real)\n", expect: "stub" },
    { name: "stub-sem-active", body: "LogInit\nEAC Status: Running (stub — SDK binários ausentes)\nLogWorld: Begin Play\n", expect: "stub" },
    { name: "sem-linha", body: "LogInit\nLogWorld: Begin Play\nLogEnd\n", expect: "absent" },
    { name: "linha-parecida-nao-engana", body: "EAC Status: activeling something\n", expect: "absent" },
  ];
  try {
    for (const testCase of cases) {
      const path = join(dir, `${testCase.name}.log`);
      writeFileSync(path, testCase.body);
      const status = await scanLogForEacStatus(path);
      assert.equal(status, testCase.expect, `caso ${testCase.name}: esperado ${testCase.expect}, obtido ${status}`);
      console.log(`[eac-selftest] ok: ${testCase.name} → ${status}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // Contrato de exit codes (spawn do próprio smoke, sem input)
  const strict = spawnSync(process.execPath, [smokeUrl.pathname], { encoding: "utf8" });
  assert.equal(strict.status, 3, `sem input em modo estrito deve ser exit 3, foi ${strict.status}`);
  assert.match(strict.stderr, /--log|--binary/);

  const lenient = spawnSync(
    process.execPath,
    [smokeUrl.pathname, "--allow-missing-input", "--reason", "selftest"],
    { encoding: "utf8" },
  );
  assert.equal(lenient.status, 0, `sem input com --allow-missing-input deve ser exit 0, foi ${lenient.status}`);
  assert.match(lenient.stdout, /EAC_SMOKE=SKIPPED/);

  // Contratos do stub (exit 4) e Active legado sem atestação (exit 6).
  const stubDir = mkdtempSync(join(tmpdir(), "eac-selftest-stub-"));
  const stubLog = join(stubDir, "stub.log");
  const legacyLog = join(stubDir, "legacy-active.log");
  const attestedLog = join(stubDir, "attested.log");
  writeFileSync(stubLog, "EAC Status: Running (stub — SDK binários ausentes)\n");
  writeFileSync(legacyLog, "EAC Status: Active (SDK real)\n");
  writeFileSync(attestedLog, "EAC SDK: Initialized\nEAC Client Attestation: Verified (source=official-validation)\n");
  try {
    const stubRun = spawnSync(
      process.execPath,
      [smokeUrl.pathname, "--log", stubLog],
      { encoding: "utf8" },
    );
    assert.equal(stubRun.status, 4, `stub deve ser exit 4, foi ${stubRun.status}`);
    assert.match(stubRun.stdout + stubRun.stderr, /EAC_SMOKE=STUB/);
    const legacyRun = spawnSync(
      process.execPath,
      [smokeUrl.pathname, "--log", legacyLog],
      { encoding: "utf8" },
    );
    assert.equal(legacyRun.status, 6, `Active legado sem atestação deve ser exit 6, foi ${legacyRun.status}`);
    assert.match(legacyRun.stdout + legacyRun.stderr, /EAC_SMOKE=NO_GO_UNATTESTED/);
    const attestedRun = spawnSync(
      process.execPath,
      [smokeUrl.pathname, "--log", attestedLog],
      { encoding: "utf8" },
    );
    assert.equal(attestedRun.status, 0, `atestação explícita deve ser exit 0, foi ${attestedRun.status}`);
    assert.match(attestedRun.stdout, /EAC_SMOKE=ATTESTED/);
    console.log("[eac-selftest] ok: contratos de exit code (3/0/4/6)");
  } finally {
    rmSync(stubDir, { recursive: true, force: true });
  }

  console.log("EAC_SELFTEST_OK");
}

main().catch((error) => {
  console.error("[eac-selftest] FALHOU:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
