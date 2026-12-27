import { readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
if (!testDatabaseUrl) {
  console.error("TEST_DATABASE_URL é obrigatório para a suíte PostgreSQL; aponte para um banco de teste descartável.");
  process.exit(1);
}

let parsed;
try {
  parsed = new URL(testDatabaseUrl);
} catch {
  console.error("TEST_DATABASE_URL não é uma URL válida.");
  process.exit(1);
}

if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
  console.error("TEST_DATABASE_URL precisa usar o protocolo postgres:// ou postgresql://.");
  process.exit(1);
}

if (!parsed.pathname.endsWith("_test")) {
  console.error("TEST_DATABASE_URL precisa apontar para um banco cujo nome termine em _test.");
  process.exit(1);
}

const integrationDir = join(process.cwd(), "tests", "integration");
const testFiles = readdirSync(integrationDir)
  .filter((file) => file.endsWith(".test.ts"))
  .sort()
  .map((file) => join("tests", "integration", file));

// Todos os arquivos apontam para a mesma base *_test. Executar seus hooks de
// migração em paralelo pode aplicar o mesmo DDL simultaneamente e falhar com
// constraints duplicadas; a ordem por arquivo preserva isolamento previsível.
const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-concurrency=1", ...testFiles], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
  env: {
    ...process.env,
    TEST_DATABASE_URL: testDatabaseUrl,
    DATABASE_URL: testDatabaseUrl,
  },
});

if (result.error) {
  console.error(`Não foi possível iniciar a suíte PostgreSQL: ${result.error.message}`);
  process.exit(1);
}

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if ((result.status ?? 1) !== 0) {
  // Diagnóstico temporário #696: expõe o trecho da falha como annotation,
  // pois o log do job não é acessível pela API do conector.
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  const lines = output.split("\n");
  const failIdx = lines.map((line, i) => (/^not ok|^\s*not ok/.test(line) ? i : -1)).filter((i) => i >= 0);
  const context = failIdx.slice(0, 2).flatMap((i) => lines.slice(Math.max(0, i - 3), i + 45));
  const excerpt = [...context, "---TAIL---", ...lines.slice(-12)].join("\n").slice(0, 3500);
  const encoded = excerpt.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  console.log(`::error title=postgres-suite-failure-696::${encoded}`);
}
process.exit(result.status ?? 1);
