// Fase 68 — PIPELINE DE FERRAMENTAS DE IA (RAG + MCP + LLM-director) para o
// desenvolvimento dos gráficos e cenários. Contratos pinados:
//   • RAG: índice TF-IDF sem dependências sobre as fontes canônicas; busca
//     devolve trechos das SSOTs corretas (zuTrain/zuArmory/README)
//   • Manifest VAST-AI: 9 ferramentas com stage/entrypoint/comando REAL
//   • MCP: handshake initialize, tools/list, tools/call (protocolo JSON-RPC
//     2.0 sobre stdio) — servidor de processo real (child_process)
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectSources, buildIndex, search, tokenize, CANON_SOURCES } from '../tools/zu-ai/rag.mjs';
import { handleMessage } from '../tools/zu-ai/mcp-server.mjs';
import { validateAssetPlan, STATION_RULES } from '../tools/zu-ai/validate.mjs';
import manifest from '../tools/zu-ai/vast.manifest.json' with { type: 'json' };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------- RAG ----------
test('RAG: fontes canônicas presentes e índice construído', () => {
  const docs = collectSources(ROOT);
  assert.ok(docs.length >= 5, `≥5 fontes lidas (${docs.map((d) => d.id).join(', ')})`);
  const ids = new Set(docs.map((d) => d.id));
  for (const required of ['ssot-zu-train', 'ssot-zu-armory', 'catalogo-loot']) {
    assert.ok(ids.has(required), `fonte canônica ${required} indexada`);
  }
  const index = buildIndex(docs);
  assert.ok(index.entries.length >= 10, `índice com ≥10 chunks (${index.entries.length})`);
  assert.ok(index.idf.size > 100, 'vocabulário real indexado');
});

test('RAG: pergunta canônica do protocolo dos vagões acerta a SSOT zuTrain', () => {
  const index = buildIndex(collectSources(ROOT));
  const hits = search(index, 'vagões chegam a cada 5 segundos na estação', 3);
  assert.ok(hits.length >= 1, 'pelo menos 1 hit');
  assert.equal(hits[0].id, 'ssot-zu-train', `fonte certa em 1º (${hits[0].id})`);
  assert.ok(/WAGON_GAP_MS|vag[ãa]o|vag[õo]es|ZU_TRAIN|plataforma/i.test(hits[0].snippet), 'trecho com o conteúdo canônico');
});

test('RAG: pergunta sobre loot do vagão de armamentos acerta a SSOT zuArmory', () => {
  const index = buildIndex(collectSources(ROOT));
  const hits = search(index, 'vagão de armamentos loot real na chegada caixotes', 5);
  assert.ok(hits.some((h) => h.id === 'ssot-zu-armory'), 'SSOT zuArmory entre os hits');
});

test('RAG: tokenização com deaccento (não→nao, vagão→vagao)', () => {
  assert.deepEqual(tokenize('Vagões chegam à estação'), ['vagoes', 'chegam', 'estacao']);
});

// ---------- Manifest VAST-AI ----------
test('Manifest VAST-AI: 9 ferramentas, estágios válidos e comando real por ferramenta', () => {
  assert.equal(manifest.tools.length, 9, '9 repos VAST-AI-Research registrados');
  const ids = manifest.tools.map((t) => t.id);
  assert.deepEqual([...new Set(ids)].sort(), [
    'anigen', 'detailgen3d', 'holopart', 'skintokens', 'triposf', 'triposg', 'triposplat', 'triposr', 'unirig',
  ].sort());
  for (const t of manifest.tools) {
    assert.ok(manifest.stages.includes(t.stage), `${t.id} com stage válido (${t.stage})`);
    assert.ok(t.command && t.entrypoint, `${t.id} com entrypoint/comando REAL`);
    assert.ok(t.url.startsWith('https://github.com/VAST-AI-Research/'), `${t.id} do org canônico`);
    assert.ok(t.useInKhaaos, `${t.id} com papel no jogo`);
  }
  assert.ok(manifest.pipeline.personagem.includes('rigging'), 'pipeline de personagem passa por rig');
  assert.ok(manifest.pipeline.cenario.includes('gaussians'), 'pipeline de cenário usa Gaussians');
});

// ---------- MCP (in-process) ----------
test('MCP: initialize + tools/list + tools/call (JSON-RPC 2.0)', () => {
  const init = handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.protocolVersion, '2024-11-05');
  assert.equal(init.result.serverInfo.name, 'zu-ai-mcp');
  assert.ok(init.result.capabilities.tools, 'capabilities.tools anunciado');

  const list = handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  const names = list.result.tools.map((t) => t.name);
  // F70 — domínio dos MUNDOS adicionou 4 tools (world_*); as zu_* permanecem.
  assert.deepEqual(names.filter((n) => n.startsWith('zu_')), ['zu_canon_search', 'zu_protocol_facts', 'zu_armory_preview', 'zu_asset_plan', 'zu_asset_validate', 'zu_pipeline_status']);
  assert.deepEqual(names.filter((n) => n.startsWith('world_')), ['world_canon_search', 'world_facts', 'world_asset_brief', 'world_asset_validate']);
  assert.equal(names.length, 10);

  const call = handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'zu_protocol_facts', arguments: {} } });
  assert.equal(call.result.isError, false);
  const facts = JSON.parse(call.result.content[0].text);
  assert.equal(facts.ZU_TRAIN.WAGONS, 10, 'SSOT intacta: 10 vagões');
  assert.equal(facts.ZU_TRAIN.WAGON_CAPACITY, 10, '10 operativos por vagão');
  assert.equal(facts.ZU_ARMORY.CRATES, 6, '6 caixotes do armory');

  const bad = handleMessage({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'nao_existe', arguments: {} } });
  assert.equal(bad.error.code, -32602, 'tool desconhecida → erro de protocolo');

  const unknown = handleMessage({ jsonrpc: '2.0', id: 5, method: 'x/nao/existe', params: {} });
  assert.equal(unknown.error.code, -32601, 'método não suportado');

  const note = handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(note, null, 'notification não gera resposta');
});

test('MCP: zu_ride_fx_facts devolve o contrato de REALISMO da viagem (F70, SSOT zuRideFx)', () => {
  const call = handleMessage({ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'zu_ride_fx_facts', arguments: {} } });
  assert.equal(call.result.isError, false);
  const data = JSON.parse(call.result.content[0].text);
  assert.equal(data.ZU_RIDE_FX.RAIL_JOINT_M, 24, 'junta canônica a cada 24 m');
  assert.equal(data.ZU_RIDE_FX.WHEEL_SPIN_SIGN, -1, 'sinal canônico do rolamento');
  assert.equal(data.derived.routeLen, 150, 'rota canônica por padrão');
  assert.equal(data.derived.peakSpeed_mps, 18.75, 'pico analítico 2·150/16 s');
  assert.equal(data.derived.wheelSpinAtArrival_rad, 375, 'spin final = len/raio');
  assert.ok(data.files.includes('src/shared/zuRideFx.js'), 'fonte única registrada');
  // rota customizada respeita a fórmula
  const call2 = handleMessage({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'zu_ride_fx_facts', arguments: { routeLen: 300 } } });
  const data2 = JSON.parse(call2.result.content[0].text);
  assert.equal(data2.derived.peakSpeed_mps, 37.5, 'pico escala com a rota');
});

test('MCP: zu_armory_preview devolve o plano REAL (paridade com a SSOT)', () => {
  const call = handleMessage({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'zu_armory_preview', arguments: { seed: 'CI-PARIDADE' } } });
  const data = JSON.parse(call.result.content[0].text);
  assert.equal(data.crates.length, 6);
  data.crates.forEach((c, i) => assert.equal(c.crate, i));
  assert.equal(data.platformSlots.length, 6);
  assert.ok(data.platformSlots.every((p) => p.id.startsWith('loot-zu-')), 'ids canônicos loot-zu-*');
});

test('MCP: zu_asset_plan encadeia ferramentas VAST-AI por domínio', () => {
  const plan = (req) => {
    const r = handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'zu_asset_plan', arguments: { request: req } } });
    return JSON.parse(r.result.content[0].text);
  };
  const personagem = plan('personagem operativo animado com salto');
  assert.ok(personagem.steps.some((s) => s.tool === 'unirig'), 'personagem → rig (UniRig)');
  assert.ok(personagem.steps.some((s) => s.tool === 'anigen'), 'personagem → animação (AniGen)');
  const trem = plan('novo vagão de passageiros com interior');
  assert.ok(trem.steps.some((s) => ['triposg', 'holopart', 'detailgen3d'].includes(s.tool)), 'trem → alta fidelidade/parte/detalhe');
  const cenario = plan('cenário do Ring com skyline');
  assert.ok(cenario.steps.some((s) => s.tool === 'triposplat'), 'cenário → Gaussians');
  for (const p of [personagem, trem, cenario]) {
    assert.equal(p.steps[0].tool, 'rag:zu_canon_search', 'sempre começa pelo canônico (anti-invenção)');
    assert.ok(p.contracts.paridade.includes('função pura'), 'contrato de paridade lembrado');
  }
});

test('MCP: zu_pipeline_status reporta as ferramentas (presentes ou não) sem quebrar', () => {
  const r = handleMessage({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'zu_pipeline_status', arguments: {} } });
  assert.equal(r.result.isError, false);
  const status = JSON.parse(r.result.content[0].text);
  assert.equal(status.total, 9);
  assert.equal(status.tools.length, 9);
});

// ---------- F69 — GUARDA-CANÔNICO (zu_asset_validate) ----------
test('RAG: fonte canônica da estação indexada (F69 — estacao-3d)', () => {
  assert.ok(CANON_SOURCES.some((s) => s.id === 'estacao-3d'), 'estacao-3d entre as fontes');
  const index = buildIndex(collectSources(ROOT));
  const hits = search(index, 'estação da chegada marquise doca de resgate plataforma', 5);
  assert.ok(hits.some((h) => h.id === 'estacao-3d'), 'RAG acha a anatomia da estação');
});

test('F69: zu_asset_validate (MCP) valida plano canônico e rejeita violação', () => {
  const ok = handleMessage({ jsonrpc: '2.0', id: 30, method: 'tools/call', params: { name: 'zu_asset_validate', arguments: { plan: { kind: 'counts', counts: { wagons: 10, seatsPerWagon: 10, crates: 6 }, timings: { arrivalMs: 16000, wagonGapMs: 5000, graceS: 15 } } } } });
  assert.equal(ok.result.isError, false);
  const okData = JSON.parse(ok.result.content[0].text);
  assert.equal(okData.ok, true, 'protocolo 10×10 canônico passa');
  assert.ok(okData.checked.includes('R-CT-01'));

  const drift = handleMessage({ jsonrpc: '2.0', id: 31, method: 'tools/call', params: { name: 'zu_asset_validate', arguments: { plan: { kind: 'counts', counts: { wagons: 8, seatsPerWagon: 12 }, timings: { graceS: 10 } } } } });
  const driftData = JSON.parse(drift.result.content[0].text);
  assert.equal(driftData.ok, false, 'drift do protocolo rejeitado');
  const rules = driftData.violations.map((v) => v.rule);
  assert.ok(rules.includes('R-CT-01') && rules.includes('R-CT-02'), 'contagens e tempos conferidos');
});

test('F69: zonas do validador = zonas da estação (fonte única, zero drift)', () => {
  assert.ok(Math.abs(STATION_RULES.GRID_LAT - 10.8) < 1e-6, 'grade lateral da SSOT (±10.8)');
  assert.ok(Math.abs(STATION_RULES.CORRIDOR_LAT - 7.85) < 1e-6, 'corredor do salto = pior caso');
  assert.ok(Math.abs(STATION_RULES.DOCK_ALONG_FIRST - 12.6) < 1e-6, '1º caixote da doca');
  assert.equal(STATION_RULES.DOCK_ALONG_STEP, 2.2, 'passo dos caixotes');
  assert.equal(STATION_RULES.MAX_DRAW_CALLS, 12, 'orçamento de draw calls');
});

// ---------- MCP (processo real via stdio) ----------
test('MCP: handshake de processo real (stdio limpo, linhas JSON-RPC)', async () => {
  const serverPath = path.resolve(ROOT, 'tools/zu-ai/mcp-server.mjs');
  const child = spawn(process.execPath, [serverPath], { stdio: ['pipe', 'pipe', 'pipe'] });
  const lines = [];
  let buf = '';
  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('MCP timeout')), 15000);
    child.stdout.on('data', (d) => {
      buf += d.toString();
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim(); buf = buf.slice(idx + 1);
        if (!line) continue;
        lines.push(JSON.parse(line));
        if (lines.length >= 2) { clearTimeout(timer); resolve(); }
      }
    });
    child.on('exit', (code) => { clearTimeout(timer); if (lines.length < 2) reject(new Error(`MCP saiu cedo: ${code}`)); });
  });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
  await done;
  assert.equal(lines[0].result.serverInfo.name, 'zu-ai-mcp');
  assert.ok(lines[1].result.tools.length >= 5, 'tools anunciadas no processo real');
  child.kill();
});
