// Khaaos Run — Fase 70 — FAUNA & FLORA dos MUNDOS no pipeline de IA
// (RAG + MCP + LLM-director + guarda-canônico). Fecha o laço do domínio
// dos 5 mundos:
//   - SSOT worldFaunaFlora (DOCX verbatim por mundo, setores, proibições);
//   - PARIDADE canon ↔ runtime: fauna (FAUNA_PLAN) e flora (districtDressing);
//   - RAG dos mundos (DOCX corpus indexado, busca por conteúdo);
//   - briefs por (mundo, kind) com cadeia VAST-AI real;
//   - GUARDA: rejeita espécie/builder inventado, violações do DOCX (quantum,
//     skyline W3, solar/horta na prisão), fauna sem cadeia de animação.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, DOCX_ANIMALS, REGIONAL_FAUNA, normalizeWorldId, worldFactSheet } from '../src/shared/worldFaunaFlora.js';
import { FAUNA_PLAN } from '../src/game3d/fauna3d.js';
import { districtDressing } from '../src/game3d/districts3d.js';
import { carnivorePlacements } from '../src/game3d/vegetation3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { defaultIndex, search, CANON_SOURCES } from '../tools/zu-ai/rag.mjs';
import { worldFacts, worldAssetBrief, validateWorldAsset, WORLD_BUDGET } from '../tools/zu-ai/worlds.mjs';
import { handleMessage } from '../tools/zu-ai/mcp-server.mjs';

const WORLD_IDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

test('F70 SSOT: 5 mundos com título DOCX canônico e aliases de id', () => {
  assert.deepEqual(Object.keys(WORLDS).sort(), [...WORLD_IDS].sort());
  assert.match(WORLDS.Barburhen.docxTitle, /Barburhen/);
  assert.match(WORLDS.Priadus.docxTitle, /Priadus|Floresta da Escurid/);
  assert.match(WORLDS.Ckesalth.docxTitle, /Ckesalth|Deserto/);
  assert.match(WORLDS.Arukheea.docxTitle, /Arukheea|Ilha dos Gritos/);
  assert.equal(normalizeWorldId('w2'), 'Priadus');
  assert.equal(normalizeWorldId('ckesalth'), 'Ckesalth');
  assert.equal(normalizeWorldId('nope'), null);
});

test('F70 SSOT: setores do DOCX com frações por mundo', () => {
  const w2 = worldFactSheet('Priadus');
  assert.equal(w2.sectors[0].name, 'Área Pantanosa');
  assert.equal(w2.sectors[0].fraction, '²⁄₈');
  const w3 = worldFactSheet('Ckesalth');
  assert.ok(w3.sectors.some((s) => /Refinaria/.test(s.name)));
  const w4 = worldFactSheet('Arukheea');
  assert.ok(w4.sectors.some((s) => /Prisão do Sol da Noite/.test(s.name)));
});

test('F70 PARIDADE fauna: DOCX "Animais do Jogo" (7) ⊆ FAUNA_PLAN dos mundos', () => {
  const allSpecies = new Set(WORLD_IDS.flatMap((w) => Object.keys(FAUNA_PLAN[w] ?? {})));
  for (const species of Object.keys(DOCX_ANIMALS)) {
    assert.ok(allSpecies.has(species), `espécie DOCX "${species}" (${DOCX_ANIMALS[species]}) ausente do FAUNA_PLAN`);
  }
  assert.ok('dog' in FAUNA_PLAN.Barburhen, 'cão raivoso DOCX W1');
  assert.ok('croc' in FAUNA_PLAN.Priadus, 'jacaré DOCX W2');
  assert.ok('vulture' in FAUNA_PLAN.Ckesalth, 'abutre DOCX W3');
  assert.ok('shark' in FAUNA_PLAN.Arukheea, 'tubarão DOCX W4');
});

test('F70 PARIDADE flora: flora canônica aparece no dressing ou em placements dedicados do runtime', () => {
  for (const w of WORLD_IDS) {
    const sc = resolveScenario(w);
    const layout = getWorldLayout(`F70-FLORA-${w}`, sc.id);
    const d = districtDressing(layout, sc, { density: 1 });
    const placed = new Set([...d.items.map((i) => i.type), ...d.patches.map((p) => p.type)]);
    // Flora carnívora procedural tem placement/build/ticker próprio em vegetation3d,
    // separado do districtDressing. Normaliza o id público snake/lowercase.
    const carnivores = carnivorePlacements(layout, sc.id, { density: 1 });
    for (const item of carnivores.items) {
      placed.add(item.kind === 'snapTrap' ? 'snaptrap' : item.kind);
    }
    for (const floraId of WORLDS[w].flora) {
      assert.ok(placed.has(floraId), `flora canônica "${floraId}" de ${w} NÃO aparece nos placements do runtime`);
    }
  }
});

test('F70 RAG: fontes do domínio dos mundos indexadas (DOCX corpus + SSOTs)', () => {
  const ids = CANON_SOURCES.map((s) => s.id);
  for (const id of ['ssot-mundos', 'ssot-fauna-flora', 'fauna-3d', 'districts-3d', 'docx-mundos']) {
    assert.ok(ids.includes(id), `fonte ${id} ausente do RAG`);
  }
  const index = defaultIndex();
  assert.ok(index.sources.some((s) => s.id === 'docx-mundos'), 'DOCX corpus não coletado');
});

test('F70 RAG: pergunta sobre flora/fauna de mundo acerta o DOCX/cânon', () => {
  const index = defaultIndex();
  const topSnippets = (hits, n = 3) => hits.slice(0, n).map((h) => h.snippet).join(' \n ');
  const w3 = search(index, 'palmeiras derrubadas nos três setores de areia abutres', 5);
  assert.ok(w3.length, 'sem hits para W3');
  assert.ok(/palmeira|derrubad|areia|abutre/i.test(topSnippets(w3)), `sem conteúdo canônico W3 no top-3: ${topSnippets(w3).slice(0, 80)}`);
  const w2 = search(index, 'flora carnívora jacarés pântano neblina alucinógena', 5);
  assert.ok(w2.length, 'sem hits para W2');
  assert.ok(/carn|jacar|p[âa]ntan|neblina/i.test(topSnippets(w2)), `sem conteúdo canônico W2 no top-3: ${topSnippets(w2).slice(0, 80)}`);
});

test('F70 facts: W4 traz proibições (quantum/solar/horta) e citação verbatim', () => {
  const f = worldFacts('W4');
  assert.equal(f.canonical, 'Arukheea');
  assert.ok(f.forbidden.some((r) => r.id === 'R-SC-03'));
  assert.ok(f.forbidden.some((r) => r.id === 'R-SC-07'));
  assert.match(f.docxQuote, /quantum|ilha pirata/i);
  assert.ok(f.faunaRuntime.some((x) => x.id === 'shark'));
  assert.ok(f.docxAnimalsInWorld.includes('Tubarão'));
});

test('F70 brief: fauna W3 encadeia rig/skin/animação com refs DOCX', () => {
  const b = worldAssetBrief({ world: 'W3', kind: 'fauna', request: 'abutre realista' });
  const tools = b.vastChain.map((s) => s.tool);
  for (const t of ['triposg', 'holopart', 'unirig', 'skintokens', 'anigen']) assert.ok(tools.includes(t), `cadeia fauna sem ${t}`);
  assert.ok(b.canonRefs.some((r) => /abutre/i.test(r.quote ?? '')), 'sem citação DOCX do abutre');
  assert.ok(b.realismChecklist.length >= 4);
});

test('F70 brief: flora W2 cita a flora carnívora do DOCX verbatim', () => {
  const b = worldAssetBrief({ world: 'Priadus', kind: 'flora' });
  const quotes = b.canonRefs.map((r) => r.quote ?? '').join(' ');
  assert.match(quotes, /FLORA CARNÍVORA/i);
  const tools = b.vastChain.map((s) => s.tool);
  assert.ok(tools.includes('detailgen3d'), 'cadeia flora sem detailing');
});

test('F70 brief: kind inválido e mundo inválido retornam erro com aceitos', () => {
  assert.ok(worldAssetBrief({ world: 'Zed', kind: 'flora' }).error);
  assert.deepEqual(worldAssetBrief({ world: 'W1', kind: 'nave' }).accepted, ['flora', 'fauna', 'cenario']);
});

test('F70 guarda: ACEITA fauna canônica com cadeia completa', () => {
  const res = validateWorldAsset({ world: 'W3', kind: 'fauna', items: [{ species: 'vulture' }], steps: [{ tool: 'triposg' }, { tool: 'unirig' }, { tool: 'skintokens' }, { tool: 'anigen' }] });
  assert.equal(res.ok, true, JSON.stringify(res.violations));
});

test('F70 guarda: ACEITA flora canônica com cadeia de detalhe', () => {
  const res = validateWorldAsset({ world: 'Priadus', kind: 'flora', items: [{ builder: 'carnplant' }], steps: ['triposg', 'detailgen3d'] });
  assert.equal(res.ok, true, JSON.stringify(res.violations));
});

test('F70 guarda: REJEITA espécie inventada (R-F-01)', () => {
  const res = validateWorldAsset({ world: 'W1', kind: 'fauna', items: [{ species: 'dragao' }], steps: ['unirig', 'skintokens', 'anigen'] });
  assert.equal(res.ok, false);
  assert.ok(res.violations.some((v) => v.rule === 'R-F-01' && /dragao/.test(v.msg)));
});

test('F70 guarda: REJEITA fauna sem cadeia de animação (R-F-02)', () => {
  const res = validateWorldAsset({ world: 'W2', kind: 'fauna', items: [{ species: 'croc' }], steps: ['triposg'] });
  assert.equal(res.ok, false);
  assert.ok(res.violations.some((v) => v.rule === 'R-F-02' && /anigen|unirig/.test(v.msg)));
});

test('F70 guarda: REJEITA builder inventado sem DOCX (R-FL-01)', () => {
  const res = validateWorldAsset({ world: 'W4', kind: 'flora', items: [{ builder: 'quantumpillar' }], steps: ['triposg', 'detailgen3d'] });
  assert.equal(res.ok, false);
  assert.ok(res.violations.some((v) => v.rule === 'R-FL-01'));
});

test('F70 guarda: REJEITA skyline com montanhas/mar em W3 (R-SC-01)', () => {
  const res = validateWorldAsset({ world: 'Ckesalth', kind: 'cenario', skyline: { mountains: true, sea: true } });
  assert.equal(res.ok, false);
  assert.ok(res.violations.some((v) => v.rule === 'R-SC-01' && /montanhas/i.test(v.msg)));
});

test('F70 guarda: REJEITA quantum em W4 (R-SC-03) e solar/horta na prisão (R-SC-07)', () => {
  const q = validateWorldAsset({ world: 'W4', kind: 'cenario', constructs: ['quantum_shards'] });
  assert.ok(q.violations.some((v) => v.rule === 'R-SC-03'));
  const s = validateWorldAsset({ world: 'W4', kind: 'cenario', constructs: ['solar panel', 'horta'] });
  assert.ok(s.violations.some((v) => v.rule === 'R-SC-07' && /solares|horta/i.test(v.msg)));
});

test('F70 guarda: REJEITA mundo inválido, kind inválido e orçamento estourado', () => {
  assert.ok(validateWorldAsset({ world: 'X9', kind: 'flora' }).violations.some((v) => v.rule === 'R-W-01'));
  assert.ok(validateWorldAsset({ world: 'W1', kind: 'nave' }).violations.some((v) => v.rule === 'R-W-02'));
  assert.ok(validateWorldAsset({ world: 'W1', kind: 'cenario', drawCalls: WORLD_BUDGET.DRAWS_PER_DISTRICT + 1 }).violations.some((v) => v.rule === 'R-BD-01'));
  assert.ok(validateWorldAsset({ world: 'W1', kind: 'flora', docxRef: 'curto' }).violations.some((v) => v.rule === 'R-DX-01'));
});

test('F70 MCP: 11 tools — 7 existentes + 4 novas do domínio dos mundos', () => {
  const res = handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
  const names = res.result.tools.map((t) => t.name);
  assert.deepEqual(names.filter((n) => n.startsWith('world_')), ['world_canon_search', 'world_facts', 'world_asset_brief', 'world_asset_validate']);
  assert.equal(names.length, 11);
});

test('F70 MCP: world_facts + world_asset_brief + world_asset_validate via tools/call', () => {
  const call = (name, args) => handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } }).result;
  const facts = JSON.parse(call('world_facts', { world: 'W2' }).content[0].text);
  assert.equal(facts.canonical, 'Priadus');
  const brief = JSON.parse(call('world_asset_brief', { world: 'Arukheea', kind: 'cenario' }).content[0].text);
  assert.ok(brief.vastChain.length >= 3);
  const rej = JSON.parse(call('world_asset_validate', { plan: { world: 'W4', kind: 'flora', items: [{ builder: 'quantumpillar' }], steps: ['triposg', 'detailgen3d'] } }).content[0].text);
  assert.equal(rej.ok, false);
});
