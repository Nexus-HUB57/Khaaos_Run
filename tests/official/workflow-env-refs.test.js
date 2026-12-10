// Khaaos Run — Testes do guard de referências env em workflows (scripts/ci/validate-workflow-env.mjs).
// Contrato nascido do gate 2026-12-10: o workflow do servidor dedicato declarava UE5_VERSION
// mas referenciava UI5_VERSION — expressão vazia gerando branch de engine inválida, cache
// incorreto e diagnóstico enganoso. Este suíte fixa a semântica do guard: toda ${{ env.X }}
// resolve em workflow/job/step; typos da classe UI5_VERSION não passam; env de job/step
// não vaza de escopo; workflows em formato JSON (JSON é YAML válido) usam escopo estrutural.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { analyzeContent, runSelfTest, validateDir } from "../../scripts/ci/validate-workflow-env.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

test("guard: auto-teste embutido passa (fixtures de escopo, typo e JSON)", () => {
  const r = runSelfTest();
  assert.equal(r.ok, true, r.failures.join("; "));
  assert.ok(r.total >= 12, `esperados ≥12 fixtures, obtidos ${r.total}`);
});

test("guard: env de workflow declarado resolve em step", () => {
  const content = [
    "env:",
    '  UE5_VERSION: "5.8"',
    "jobs:",
    "  build:",
    "    steps:",
    "      - run: git clone -b ${{ env.UE5_VERSION }}-release repo",
  ].join("\n");
  const a = analyzeContent(content);
  assert.equal(a.unresolved.length, 0);
  assert.equal(a.resolved.length, 1);
  assert.equal(a.resolved[0].name, "UE5_VERSION");
});

test("guard: typo de variável declarada é reportado com linha e escopo", () => {
  const content = [
    "env:",
    '  UE5_VERSION: "5.8"',
    "jobs:",
    "  build:",
    "    steps:",
    "      - run: echo ${{ env.UI5_VERSION }}",
  ].join("\n");
  const a = analyzeContent(content);
  assert.equal(a.unresolved.length, 1);
  assert.equal(a.unresolved[0].name, "UI5_VERSION");
  assert.equal(a.unresolved[0].line, 6);
  assert.match(a.unresolved[0].scope, /job build/);
});

test("guard: env de job/step não vaza para outro job/step", () => {
  const jobLeak = analyzeContent(
    [
      "jobs:",
      "  a:",
      "    env:",
      "      FOO: bar",
      "    steps:",
      "      - run: echo ${{ env.FOO }}",
      "  b:",
      "    steps:",
      "      - run: echo ${{ env.FOO }}",
    ].join("\n"),
  );
  assert.equal(jobLeak.unresolved.length, 1);
  assert.equal(jobLeak.unresolved[0].name, "FOO");

  const stepLeak = analyzeContent(
    [
      "jobs:",
      "  a:",
      "    steps:",
      "      - name: s1",
      "        run: echo um",
      "        env:",
      "          STEP_VAR: x",
      "      - name: s2",
      "        run: echo ${{ env.STEP_VAR }}",
    ].join("\n"),
  );
  assert.equal(stepLeak.unresolved.length, 1);
  assert.equal(stepLeak.unresolved[0].name, "STEP_VAR");
});

test("guard: workflow em formato JSON tem escopo estrutural exato", () => {
  const content = JSON.stringify({
    env: { REGISTRY: "ghcr.io" },
    jobs: {
      a: { env: { IMAGE: "khaaos" }, steps: [{ run: "push ${{ env.REGISTRY }}/${{ env.IMAGE }}" }] },
      b: { steps: [{ run: "echo ${{ env.IMAGE }}" }] },
    },
  });
  const a = analyzeContent(content);
  assert.equal(a.unresolved.length, 1);
  assert.equal(a.unresolved[0].name, "IMAGE");
  assert.equal(a.jobCount, 2);
});

test("guard: diretório real de workflows do repo está íntegro", () => {
  const results = validateDir(path.join(root, ".github", "workflows"));
  const yml = results.filter((r) => !r.ignored);
  assert.ok(yml.length >= 40, `esperados ≥40 workflows .yml/.yaml, obtidos ${yml.length}`);
  const ignored = results.filter((r) => r.ignored);
  for (const r of ignored) {
    assert.match(r.reason, /\.yml\/\.yaml/, `arquivo ${r.file} ignorado por motivo inesperado`);
  }
  const bad = yml.filter((r) => r.unresolved.length > 0);
  assert.deepEqual(
    bad.map((b) => b.file),
    [],
    bad.map((b) => `${b.file}: ${JSON.stringify(b.unresolved)}`).join("; "),
  );
});
