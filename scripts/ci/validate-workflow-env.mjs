// Khaaos Run — Guarda de referências env em workflows de CI (lição do gate 2026-12-10).
// A auditoria de desenvolvimento de 10/12/2026 encontrou no workflow do servidor
// dedicado a variável declarada como UE5_VERSION, mas referenciada como UI5_VERSION
// nos passos de validação, cache e clone — a expressão vazia geraria branch de
// engine inválida, cache incorreto e diagnóstico enganoso (corrigido em 9abfbe5c).
// Este guard impede a REGRESSÃO dessa classe de defeito: toda referência
// `${{ env.NOME }}` precisa resolver no escopo em que aparece
// (env de workflow → env do job → env do step), seguindo a semântica do GitHub Actions.
// Zero dependências — apenas builtins de node. Formatos cobertos: YAML por indentação
// e workflows escritos como JSON (JSON é YAML válido). Âncoras/aliases YAML não são
// suportados (nenhum dos 53 workflows analisados em 2026-12-11 os utiliza). Uso:
//   node scripts/ci/validate-workflow-env.mjs            # valida .github/workflows
//   node scripts/ci/validate-workflow-env.mjs --selftest # roda os fixtures embutidos
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ENV_REF = /\$\{\{\s*env\.([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

function indentOf(line) {
  const m = /^\s*/.exec(line);
  return m ? m[0].length : 0;
}

function isBlankOrComment(line) {
  const t = line.trim();
  return t === "" || t.startsWith("#");
}

// Blocos `env:` (chave → linha). Um bloco termina na primeira linha
// não vazia/comentário com indentação <= à do próprio `env:`.
export function parseEnvBlocks(lines) {
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(\s*)env:\s*(?:#.*)?$/.exec(lines[i]);
    if (!m) continue;
    const indent = m[1].length;
    const keys = [];
    let j = i + 1;
    for (; j < lines.length; j++) {
      if (isBlankOrComment(lines[j])) continue;
      if (indentOf(lines[j]) <= indent) break;
      const km = /^(\s*)([A-Za-z_][A-Za-z0-9_]*):/.exec(lines[j]);
      if (km && km[1].length > indent) keys.push({ name: km[2], line: j });
    }
    blocks.push({ line: i, indent, keys, end: j });
  }
  return blocks;
}

// Jobs: blocos de 2º nível sob o `jobs:` raiz (indentação 2), com span até o próximo job ou fim.
export function findJobs(lines) {
  const jobsStart = lines.findIndex((l) => /^jobs:\s*(?:#.*)?$/.test(l));
  if (jobsStart < 0) return [];
  const jobs = [];
  let current = null;
  for (let i = jobsStart + 1; i < lines.length; i++) {
    const l = lines[i];
    if (isBlankOrComment(l)) continue;
    const ind = indentOf(l);
    if (ind === 0) break;
    if (ind === 2 && !l.trim().startsWith("-")) {
      const jm = /^  ([A-Za-z0-9_.-]+):/.exec(l);
      if (jm) {
        if (current) current.end = i;
        current = { name: jm[1], line: i, indent: 2, end: lines.length };
        jobs.push(current);
      }
    }
  }
  return jobs;
}

// Steps: itens `- ` dentro do corpo do job. A lista de steps fica no MENOR indent
// observado (linhas `- ` mais fundas são dados de `with:`/bloco `|`, não steps).
function findSteps(lines, job) {
  const candidates = [];
  for (let i = job.line + 1; i < job.end; i++) {
    const l = lines[i];
    if (isBlankOrComment(l)) continue;
    const m = /^(\s*)-\s/.exec(l);
    if (m && m[1].length > job.indent) candidates.push({ line: i, indent: m[1].length });
  }
  if (candidates.length === 0) return [];
  const stepIndent = Math.min(...candidates.map((c) => c.indent));
  const atLevel = candidates.filter((c) => c.indent === stepIndent);
  const steps = [];
  for (let k = 0; k < atLevel.length; k++) {
    steps.push({ line: atLevel[k].line, indent: stepIndent, end: k + 1 < atLevel.length ? atLevel[k + 1].line : job.end });
  }
  return steps;
}

function scopeForLine(refLine, analysis) {
  const { workflowKeys, jobs, stepEnvBlocks, envKeyLines } = analysis;
  const inScope = new Set(workflowKeys);
  const job = [...jobs].reverse().find((j) => j.line <= refLine && refLine < j.end);
  let scopeLabel = "workflow";
  if (job) {
    for (const k of job.envKeys) inScope.add(k);
    scopeLabel = `job ${job.name}`;
    const step = [...job.steps].reverse().find((s) => s.line <= refLine && refLine < s.end);
    if (step) {
      for (const b of stepEnvBlocks) {
        if (b.job === job.name && b.line >= step.line && b.line < step.end) {
          for (const k of b.keyNames) inScope.add(k);
        }
      }
      scopeLabel = `step em job ${job.name}`;
    }
  }
  // A linha que DEFINE uma chave não pode resolver contra o próprio bloco.
  const owner = envKeyLines.get(refLine);
  if (owner) for (const k of owner.keyNames) inScope.delete(k);
  return { inScope, scopeLabel };
}

// Workflows em formato JSON (JSON é YAML válido — ex.: 01-ci-cpp.yml): varredura
// estrutural com escopos exatos (workflow → job → step), sem heurística de indentação.
function addKeysTo(set, envObj) {
  if (!envObj || typeof envObj !== "object" || Array.isArray(envObj)) return;
  for (const k of Object.keys(envObj)) if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) set.add(k);
}

function scanJsonValue(node, scope, out, where) {
  if (typeof node === "string") {
    for (const m of node.matchAll(ENV_REF)) {
      if (scope.has(m[1])) out.resolved.push({ line: null, name: m[1], scope: where });
      else out.unresolved.push({ line: null, name: m[1], scope: where });
    }
    return;
  }
  if (Array.isArray(node)) {
    for (const el of node) scanJsonValue(el, scope, out, where);
    return;
  }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "jobs" && v && typeof v === "object" && !Array.isArray(v)) {
        for (const [jobName, jobNode] of Object.entries(v)) {
          const jobScope = new Set(scope);
          addKeysTo(jobScope, jobNode && typeof jobNode === "object" ? jobNode.env : null);
          scanJsonValue(jobNode, jobScope, out, `job ${jobName}`);
        }
        continue;
      }
      if (k === "env" && v && typeof v === "object" && !Array.isArray(v)) {
        // Valores do próprio bloco env resolvem contra o escopo EXTERNO (a chave não se refere a si mesma).
        scanJsonValue(v, scope, out, where);
        continue;
      }
      if (k === "steps" && Array.isArray(v)) {
        for (const stepNode of v) {
          const stepScope = new Set(scope);
          addKeysTo(stepScope, stepNode && typeof stepNode === "object" ? stepNode.env : null);
          scanJsonValue(stepNode, stepScope, out, `${where} · step`);
        }
        continue;
      }
      scanJsonValue(v, scope, out, where);
    }
  }
}

function analyzeJsonContent(content, parsed) {
  const out = {
    lines: content.split("\n").length,
    workflowKeys: parsed.env && typeof parsed.env === "object" ? Object.keys(parsed.env) : [],
    jobCount: parsed.jobs && typeof parsed.jobs === "object" ? Object.keys(parsed.jobs).length : 0,
    resolved: [],
    unresolved: [],
  };
  const wfScope = new Set(out.workflowKeys);
  scanJsonValue(parsed, wfScope, out, "workflow");
  return out;
}

// Analisa o conteúdo de UM workflow. Retorna refs resolvidas/não resolvidas + erros de parsing.
export function analyzeContent(content) {
  let parsedJson = null;
  try {
    parsedJson = JSON.parse(content);
  } catch {
    // não é JSON — segue no parser YAML por linha
  }
  if (parsedJson && typeof parsedJson === "object" && !Array.isArray(parsedJson)) {
    return analyzeJsonContent(content, parsedJson);
  }
  const lines = content.split("\n");
  const blocks = parseEnvBlocks(lines);
  const jobs = findJobs(lines);
  for (const job of jobs) {
    job.steps = findSteps(lines, job);
    job.envKeys = blocks
      .filter((b) => b.line > job.line && b.line < job.end && b.indent === job.indent + 2)
      .flatMap((b) => b.keys.map((k) => k.name));
  }
  const workflowKeys = blocks.filter((b) => b.indent === 0).flatMap((b) => b.keys.map((k) => k.name));
  const stepEnvBlocks = [];
  const envKeyLines = new Map();
  for (const b of blocks) {
    const job = jobs.find((j) => j.line <= b.line && b.line < j.end);
    const isJobLevel = job && b.indent === job.indent + 2;
    const isWorkflowLevel = b.indent === 0;
    if (!isWorkflowLevel && !isJobLevel) {
      stepEnvBlocks.push({
        job: job ? job.name : null,
        line: b.line,
        indent: b.indent,
        keyNames: b.keys.map((k) => k.name),
      });
    }
    for (const k of b.keys) envKeyLines.set(k.line, { keyNames: b.keys.map((x) => x.name) });
  }
  const analysis = { workflowKeys, jobs, stepEnvBlocks, envKeyLines };
  const resolved = [];
  const unresolved = [];
  for (let i = 0; i < lines.length; i++) {
    if (isBlankOrComment(lines[i])) continue;
    for (const m of lines[i].matchAll(ENV_REF)) {
      const name = m[1];
      const { inScope, scopeLabel } = scopeForLine(i, analysis);
      if (inScope.has(name)) resolved.push({ line: i + 1, name, scope: scopeLabel });
      else unresolved.push({ line: i + 1, name, scope: scopeLabel });
    }
  }
  return { lines: lines.length, workflowKeys, jobCount: jobs.length, resolved, unresolved };
}

export function validateContent(content) {
  return analyzeContent(content);
}

// Valida um diretório de workflows (.yml/.yaml). Arquivos com outra extensão são ignorados com aviso.
export function validateDir(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isFile()) continue;
    if (!/\.(ya?ml)$/.test(entry.name)) {
      results.push({ file: entry.name, ignored: true, reason: "sem extensão .yml/.yaml" });
      continue;
    }
    const content = readFileSync(path.join(dir, entry.name), "utf8");
    const a = analyzeContent(content);
    results.push({ file: entry.name, ignored: false, ...a });
  }
  return results;
}

// ---------- Auto-teste (fixtures embutidos) ----------
export function runSelfTest() {
  const cases = [
    {
      name: "env de workflow declarado resolve (padrão ue5-server-build corrigido)",
      content: [
        "env:",
        "  UE5_VERSION: \"5.8\"",
        "jobs:",
        "  build:",
        "    steps:",
        "      - name: Clone",
        "        run: git clone -b ${{ env.UE5_VERSION }}-release repo",
      ].join("\n"),
      expectUnresolved: 0,
    },
    {
      name: "typo de variável (UI5_VERSION vs UE5_VERSION) é detectado",
      content: [
        "env:",
        "  UE5_VERSION: \"5.8\"",
        "jobs:",
        "  build:",
        "    steps:",
        "      - name: Cache",
        "        uses: actions/cache@v4",
        "        with:",
        "          key: ue5-engine-${{ env.UI5_VERSION }}-linux-v1",
      ].join("\n"),
      expectUnresolved: 1,
      expectVar: "UI5_VERSION",
    },
    {
      name: "env do job resolve dentro do seu job",
      content: [
        "jobs:",
        "  a:",
        "    env:",
        "      FOO: bar",
        "    steps:",
        "      - run: echo ${{ env.FOO }}",
        "  b:",
        "    steps:",
        "      - run: echo ok",
      ].join("\n"),
      expectUnresolved: 0,
    },
    {
      name: "env do job NÃO vaza para outro job",
      content: [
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
      expectUnresolved: 1,
      expectVar: "FOO",
    },
    {
      name: "env do step resolve no run do mesmo step (inclusive env após run)",
      content: [
        "jobs:",
        "  a:",
        "    steps:",
        "      - name: run antes do env",
        "        run: echo ${{ env.STEP_VAR }}",
        "        env:",
        "          STEP_VAR: x",
      ].join("\n"),
      expectUnresolved: 0,
    },
    {
      name: "env do step NÃO é visível no step seguinte",
      content: [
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
      expectUnresolved: 1,
      expectVar: "STEP_VAR",
    },
    {
      name: "ref dentro de bloco `|` profundo (with.tags) continua no step",
      content: [
        "env:",
        "  IMAGE_NAME: khaaos",
        "jobs:",
        "  a:",
        "    steps:",
        "      - name: meta",
        "        uses: docker/metadata-action@v5",
        "        with:",
        "          images: ghcr.io/${{ env.IMAGE_NAME }}",
        "          tags: |",
        "            - type=sha,prefix=",
        "            - type=ref,event=branch",
      ].join("\n"),
      expectUnresolved: 0,
    },
    {
      name: "workflow em formato JSON: env do job resolve no próprio job",
      content: JSON.stringify({
        jobs: {
          ci: {
            env: { FOO: "bar" },
            steps: [{ name: "t", run: "echo ${{ env.FOO }}" }],
          },
        },
      }),
      expectUnresolved: 0,
    },
    {
      name: "workflow em formato JSON: env do job NÃO vaza para outro job",
      content: JSON.stringify({
        jobs: {
          a: { env: { FOO: "bar" }, steps: [{ run: "echo ${{ env.FOO }}" }] },
          b: { steps: [{ run: "echo ${{ env.FOO }}" }] },
        },
      }),
      expectUnresolved: 1,
      expectVar: "FOO",
    },
    {
      name: "workflow em formato JSON: env de workflow + env de step compostos",
      content: JSON.stringify({
        env: { REGISTRY: "ghcr.io" },
        jobs: {
          b: {
            steps: [
              { name: "t", run: "push ${{ env.REGISTRY }}/${{ env.IMAGE }}", env: { IMAGE: "khaaos" } },
            ],
          },
        },
      }),
      expectUnresolved: 0,
    },
    {
      name: "linha de comentário YAML com ref é ignorada",
      content: [
        "env:",
        "  A: 1",
        "jobs:",
        "  a:",
        "    steps:",
        "      - run: echo ok",
        "# documentação: ${{ env.NAO_EXISTE }} em comentário",
      ].join("\n"),
      expectUnresolved: 0,
    },
    {
      name: "chave definida não resolve contra o próprio bloco",
      content: [
        "env:",
        "  A: ${{ env.A }}-sufixo",
      ].join("\n"),
      expectUnresolved: 1,
      expectVar: "A",
    },
  ];
  const failures = [];
  for (const c of cases) {
    const a = validateContent(c.content);
    const got = a.unresolved.length;
    if (got !== c.expectUnresolved) {
      failures.push(`${c.name}: esperado ${c.expectUnresolved} não resolvida(s), obtido ${got} (${JSON.stringify(a.unresolved)})`);
      continue;
    }
    if (c.expectVar && !a.unresolved.some((u) => u.name === c.expectVar)) {
      failures.push(`${c.name}: variável esperada ${c.expectVar} não apareceu no relatório`);
    }
  }
  return { ok: failures.length === 0, failures, total: cases.length };
}

// ---------- CLI ----------
function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--selftest")) {
    const { ok, failures, total } = runSelfTest();
    console.log(`Auto-teste do guard de workflows: ${total} casos`);
    if (!ok) {
      for (const f of failures) console.error(`  ✗ ${f}`);
      console.error("✗ AUTOTESTE FALHOU");
      process.exit(1);
    }
    console.log("✓ AUTOTESTE: todos os fixtures passaram.");
    return;
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const dir = argv.find((a) => !a.startsWith("--")) || path.join(root, ".github", "workflows");
  const results = validateDir(dir);
  let totalRefs = 0;
  let totalUnresolved = 0;
  for (const r of results) {
    if (r.ignored) {
      console.log(`∼ ${r.file} — ignorado (${r.reason})`);
      continue;
    }
    totalRefs += r.resolved.length + r.unresolved.length;
    totalUnresolved += r.unresolved.length;
    if (r.unresolved.length === 0) {
      console.log(`✓ ${r.file} — ${r.resolved.length} ref(s) env resolvida(s), ${r.jobCount} job(s)`);
    } else {
      console.error(`✗ ${r.file} — ${r.unresolved.length} ref(s) NÃO resolvida(s):`);
      for (const u of r.unresolved) {
        console.error(`    linha ${u.line}: env.${u.name} (escopo: ${u.scope})`);
      }
    }
  }
  console.log(`\nResumo: ${results.filter((r) => !r.ignored).length} workflow(s), ${totalRefs} ref(s) env, ${totalUnresolved} não resolvida(s).`);
  if (totalUnresolved > 0) {
    console.error("✗ GUARDA DE WORKFLOWS: referências env não resolvidas — corrige a variável ou declara-a no escopo correto.");
    process.exit(1);
  }
  console.log("✓ GUARDA DE WORKFLOWS: todas as referências env resolvem nos seus escopos.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
