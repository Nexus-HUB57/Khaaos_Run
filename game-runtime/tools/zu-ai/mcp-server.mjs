// Khaaos Run — Fase 68 — SERVIDOR MCP do pipeline de gráficos/cenários.
//
// Model Context Protocol (JSON-RPC 2.0 sobre stdio) que expõe o CONHECIMENTO
// canônico do jogo e o PIPELINE de ferramentas de IA generativa 3D para o
// agente de desenvolvimento (Claude/Copilotos/IDE):
//
//   zu_canon_search    — RAG sobre as fontes canônicas (SSOT ZU, loot, README)
//   zu_protocol_facts  — constantes canônicas do trem/armory (SSOT, zero drift)
//   zu_armory_preview  — plano REAL dos 6 caixotes do vagão de armamentos p/
//                        uma seed (paridade cliente ↔ sim ↔ servidor)
//   zu_asset_plan      — LLM-DIRECTOR determinístico: mapeia um pedido de
//                        gráfico/cenário na cadeia de ferramentas VAST-AI
//                        (manifest vast.manifest.json) com os comandos reais
//   zu_asset_validate — GUARDA-CANÔNICO (F69): valida um plano de geometria
//                        contra as ZONAS da SSOT (grade de desembarque, corredor
//                        do salto, doca de resgate, contagens e tempos)
//   zu_pipeline_status — quais ferramentas estão clonadas/disponíveis
//
// Protocolo: initialize / notifications/initialized / tools/list / tools/call
// / ping — respostas MCP {content:[{type:'text',text}]} (isError p/ falhas).
//
// Execução: node tools/zu-ai/mcp-server.mjs  (stdio limpo — nada de log aqui)
import { createInterface } from 'node:readline';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultIndex, search } from './rag.mjs';
import { validateAssetPlan } from './validate.mjs';
import { loadManifest } from './manifest.mjs';
import { worldFacts, worldAssetBrief, validateWorldAsset } from './worlds.mjs';
import { ZU_TRAIN, trainRoute, seedHashOf } from '../../src/shared/zuTrain.js';
import { ZU_ARMORY, armoryDropPlan, armoryLootInstances } from '../../src/shared/zuArmory.js';
import { ZU_RIDE_FX, departGoneMs } from '../../src/shared/zuRideFx.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..'); // raiz do game-runtime

// ---------- manifest das ferramentas VAST-AI (F70: extraído p/ manifest.mjs) ----------

function toolsDir() {
  const m = loadManifest();
  const cands = [
    ...(process.env[m.cloneDirEnv] ? [process.env[m.cloneDirEnv]] : []),
    ...m.cloneDirCandidates.map((c) => (path.isAbsolute(c) ? c : path.resolve(ROOT, '..', c))),
  ].filter(Boolean);
  for (const c of cands) if (existsSync(c)) return c;
  return null;
}

// ---------- LLM-DIRECTOR (determinístico; plug de LLM externo no TODO) ----------
// Mapeia pedido de gráfico/cenário → cadeia de ferramentas VAST-AI + passo de
// RAG canônico. Regras de domínio do jogo (trem/personagem/cenário/loot).
function planAsset(request) {
  const m = loadManifest();
  const byId = Object.fromEntries(m.tools.map((t) => [t.id, t]));
  const q = String(request ?? '').toLowerCase();
  const has = (...ws) => ws.some((w) => q.includes(w));
  const steps = [];
  const push = (id, why) => { if (byId[id] && !steps.some((s) => s.tool === id)) steps.push({ order: steps.length + 1, tool: id, stage: byId[id].stage, command: byId[id].command, why }); };

  // 0. SEMPRE: consultar o canônico antes de modelar (anti-invenção)
  const ragQuery = `protocolo canônico ${q.slice(0, 80)}`;
  steps.push({
    order: 1, tool: 'rag:zu_canon_search', stage: 'canon',
    command: `tools/zu-ai/zu-ai.mjs search "${ragQuery}"`,
    why: 'Ler o que o DOCUMENTO CANÔNICO já define para este pedido (SSOT zuTrain/zuArmory/README) antes de gerar geometria.',
  });

  if (has('personagem', 'operativo', 'character', 'avatar', 'anim', 'correr', 'salto')) {
    push('triposr', 'Protótipo rápido do corpo a partir da concept art.');
    push('holopart', 'Decompor em partes (torso/membros) para o rig.');
    push('unirig', 'Esqueleto + skin weights automáticos.');
    push('skintokens', 'Skinning de qualidade + transferência p/ variantes.');
    push('anigen', 'Clips de animação (locomoção/salto controlado do protocolo ZU).');
  } else if (has('cenário', 'cenario', 'cenar', 'mundo', 'world', 'terreno', 'fundo', 'skyline', 'ring')) {
    push('triposplat', 'Backdrop de Gaussians do cenário (leve, visão a distância).');
    push('triposf', 'Reconstrução de malha das estruturas próximas.');
  } else if (has('trem', 'vagão', 'vagao', 'locomotiva', 'comboio', 'train', 'assento', 'poltrona', 'interior')) {
    push('triposg', 'Mesh de alta fidelidade do veículo/parte do trem.');
    push('holopart', 'Separar calota/portas/bogies p/ LOD e personalização.');
    push('detailgen3d', 'Relevo anatômico (janelas, fechos ciano, soldas) sobre o low-poly.');
  } else if (has('loot', 'arma', 'weapon', 'caixote', 'crate', 'gear')) {
    push('triposr', 'Protótipo do prop de loot.');
    push('detailgen3d', 'Refino do detalhe (fecho ciano canônico do resgate ZU).');
  } else {
    push('triposr', 'Protótipo rápido do asset a partir de imagem.');
    push('detailgen3d', 'Refino de detalhe antes do import.');
  }

  const plan = {
    request: String(request ?? ''),
    steps,
    contracts: {
      protocolo: 'src/shared/zuTrain.js (trem) · src/shared/zuArmory.js (armamentos)',
      budget: 'InstancedMesh p/ partes repetidas; malha total do comboio ≤ 135 draw calls (teste pinado)',
      paridade: 'Visual segue a MESMA função pura da autoridade (seed) — nunca inventar pose/conteúdo no cliente',
    },
    notes: [
      'Inferência dos modelos VAST-AI roda em runner com GPU (ver zu_pipeline_status); este plano ORQUESTRA os comandos reais.',
      'Todo asset novo entra pelo guarda-canônico: testes node --test pinam anatomia/contrato antes do merge.',
    ],
  };
  return plan;
}

// ---------- status do pipeline ----------
function pipelineStatus() {
  const m = loadManifest();
  const dir = toolsDir();
  const tools = m.tools.map((t) => {
    let present = false;
    let files = [];
    if (dir && existsSync(path.join(dir, t.repo.split('/')[1]))) {
      const repoDir = path.join(dir, t.repo.split('/')[1]);
      present = true;
      try { files = readdirSync(repoDir).slice(0, 8); } catch { /* best-effort */ }
    }
    return { id: t.id, repo: t.repo, stage: t.stage, present, entrypoint: t.entrypoint, files };
  });
  return {
    dir, manifest: m.version, total: tools.length,
    available: tools.filter((t) => t.present).length,
    tools,
    gpuRuntime: m.runtime.gpu,
  };
}

// ---------- definição das tools MCP ----------
const TOOLS = [
  {
    name: 'zu_canon_search',
    description: 'RAG sobre as fontes canônicas do Khaaos Run (SSOT do protocolo ZU, catálogo de loot, README do runtime). Responde "o que o canônico diz" com trechos e fontes.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Pergunta em linguagem natural' }, k: { type: 'number', description: 'Top-k (default 5)' } }, required: ['query'] },
    run: ({ query, k }) => {
      const index = defaultIndex();
      const hits = search(index, query, k ?? 5);
      return { query, sources: index.sources, hits };
    },
  },
  {
    name: 'zu_protocol_facts',
    description: 'Constantes canônicas do protocolo ZU (trem 10×10, chegada escalonada, grace de 15 s, vagão de armamentos) — a SSOT que gráficos/cenários DEVEM seguir.',
    inputSchema: { type: 'object', properties: {} },
    run: () => ({
      ZU_TRAIN, ZU_ARMORY,
      files: ['src/shared/zuTrain.js', 'src/shared/zuArmory.js'],
    }),
  },
  {
    name: 'zu_ride_fx_facts',
    description: 'F70/F71 — Contrato de REALISMO da viagem e da PARTIDA do comboio (SSOT zuRideFx.js): velocidade analítica da pose, rolamento das rodas (spin = distância/raio), juntas/clack dos trilhos, respiração dos passageiros 10×10, faísca do pantógrafo, farol, ESTEIRA da via (travessas/pilares) e PARTIDA real (dwell → rampa quadrática → VMAX → gone). FX PURAS de (elapsedMs, rota) — gráficos/som NUNCA improvisam fora destes valores.',
    inputSchema: { type: 'object', properties: { routeLen: { type: 'number', description: 'Comprimento da rota em m (default 150 — rota canônica trainRoute)' } } },
    run: ({ routeLen }) => {
      const len = Number.isFinite(Number(routeLen)) && Number(routeLen) > 0 ? Number(routeLen) : 150;
      const peak = (2 * len) / (ZU_TRAIN.ARRIVAL_MS / 1000);
      return {
        ZU_RIDE_FX,
        derived: {
          routeLen: len,
          peakSpeed_mps: peak,
          wheelSpinAtArrival_rad: len / ZU_RIDE_FX.WHEEL_R_DEFAULT,
          railJointPeriodAtPeak_s: ZU_RIDE_FX.RAIL_JOINT_M / peak,
          breathPeriod_ms: 1000 / ZU_RIDE_FX.BREATH_HZ,
          pantoFlashRate_ms: ZU_RIDE_FX.PANTO_WINDOW_MS,
          // F71 — partida real + esteira da via
          departDwell_ms: ZU_RIDE_FX.DEPART_DWELL_MS,
          departAccel_ms: ZU_RIDE_FX.DEPART_ACCEL_MS,
          departCruise_mps: peak,
          departGone_s: Math.round(departGoneMs(len)) / 1000,
          trackSleeperPitch_m: ZU_RIDE_FX.SLEEPER_PITCH_M,
          trackPierPitch_m: ZU_RIDE_FX.PIER_PITCH_M,
        },
        files: ['src/shared/zuRideFx.js', 'src/game3d/trainRide3d.js'],
      };
    },
  },
  {
    name: 'zu_armory_preview',
    description: 'Plano REAL dos 6 caixotes do vagão de armamentos para uma seed (mesma função pura da autoridade): kind/raridade/nome de cada loot que desperta na chegada.',
    inputSchema: { type: 'object', properties: { seed: { type: 'string', description: 'Seed da partida' } }, required: ['seed'] },
    run: ({ seed }) => {
      const route = trainRoute({ x: 0, z: 0 }, seedHashOf(seed));
      return {
        seed: String(seed),
        crates: armoryDropPlan(seed),
        platformSlots: armoryLootInstances(seed, route).map(({ id, x, z, y, kind, name, rarity, active }) => ({ id, x, z, y, kind, name, rarity, active })),
      };
    },
  },
  {
    name: 'zu_asset_plan',
    description: 'LLM-DIRECTOR: mapeia um pedido de gráfico/cenário na cadeia de ferramentas VAST-AI (comandos reais do manifest) + passo de consulta canônica. Determinístico, offline.',
    inputSchema: { type: 'object', properties: { request: { type: 'string', description: 'Ex.: "novo vagão de passageiros com interior" | "personagem operativo animado" | "cenário do Ring"' } }, required: ['request'] },
    run: ({ request }) => planAsset(request),
  },
  {
    name: 'zu_asset_validate',
    description: 'GUARDA-CANÔNICO (F69): valida um plano de gráfico/cenário contra as ZONAS da SSOT — grade de desembarque (platformSlotPose), corredor do salto controlado (safeJumpPose), doca de resgate (armorySlotPose), pé-direito, contagens 10×10 e tempos do protocolo. Retorna violações com a regra e a referência do canônico.',
    inputSchema: {
      type: 'object',
      properties: {
        plan: {
          type: 'object',
          description: "Plano a validar. kind 'station': { kind, parts:[{role: column|lamp|roof|pad|prop, along, lat, y}], drawCalls }; kind 'counts': { kind, counts:{wagons,seatsPerWagon,crates}, timings:{arrivalMs,wagonGapMs,graceS} }",
        },
      },
      required: ['plan'],
    },
    run: ({ plan }) => validateAssetPlan(plan),
  },
  {
    name: 'zu_pipeline_status',
    description: 'Quais ferramentas VAST-AI-Research estão clonadas/disponíveis no ambiente e qual o estágio de cada uma no pipeline.',
    inputSchema: { type: 'object', properties: {} },
    run: () => pipelineStatus(),
  },
  // ---------- F70 — domínio dos MUNDOS (fauna & flora & cenário) ----------
  {
    name: 'world_canon_search',
    description: 'RAG sobre o domínio dos MUNDOS (DOCX de referência por mundo, SSOT worlds.ts/worldFaunaFlora, fauna3d FAUNA_PLAN, districts3d KITS). Responde "o que o canônico diz sobre flora/fauna/cenário de um mundo" com trechos verbatim.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Ex.: "palmeiras derrubadas nos três setores de areia"' }, k: { type: 'number' } }, required: ['query'] },
    run: ({ query, k }) => {
      const index = defaultIndex();
      const hits = search(index, query, k ?? 5);
      return { query, sources: index.sources, hits };
    },
  },
  {
    name: 'world_facts',
    description: 'Folha canônica de um mundo (CIGKV · Barburhen/W1 · Priadus/W2 · Ckesalth/W3 · Arukheea/W4): título DOCX, setores com frações, fauna DOCX+runtime (FAUNA_PLAN), flora canônica (KITS), proibições (anti-invenção) e citação verbatim.',
    inputSchema: { type: 'object', properties: { world: { type: 'string', description: 'CIGKV | W1/Barburhen | W2/Priadus | W3/Ckesalth | W4/Arukheea' } }, required: ['world'] },
    run: ({ world }) => worldFacts(world),
  },
  {
    name: 'world_asset_brief',
    description: 'LLM-DIRECTOR dos mundos: dado (mundo, kind ∈ flora|fauna|cenario) devolve o brief de realismo — referências DOCX verbatim, cadeia VAST-AI real (comandos do manifest), checklist de realismo nível PhD e integração no runtime (FAUNA_PLAN/KITS/worldMarks).',
    inputSchema: {
      type: 'object',
      properties: { world: { type: 'string' }, kind: { type: 'string', description: 'flora | fauna | cenario' }, request: { type: 'string', description: 'Pedido livre (opcional)' } },
      required: ['world', 'kind'],
    },
    run: ({ world, kind, request }) => worldAssetBrief({ world, kind, request }),
  },
  {
    name: 'world_asset_validate',
    description: 'GUARDA-CANÔNICO dos mundos (F70): valida um plano de fauna/flora/cenário — espécie ∈ FAUNA_PLAN/DOCX (R-F-01), fauna exige cadeia de animação (R-F-02), flora builder canônico ou DOCX verbatim (R-FL-01/02), skyline W3 sem montanhas/mar (R-SC-01), zero quantum e prisão sem solar/horta em W4 (R-SC-03/07), citação DOCX (R-DX-01), orçamento draw calls (R-BD-01).',
    inputSchema: {
      type: 'object',
      properties: {
        plan: {
          type: 'object',
          description: "Ex.: { world:'W3', kind:'fauna', items:[{species:'vulture'}], steps:['triposg','unirig','skintokens','anigen'] } · { world:'W4', kind:'flora', items:[{builder:'burnthut'}], steps:['triposg','detailgen3d'] } · { world:'W3', kind:'cenario', skyline:{mountains:true} }",
        },
      },
      required: ['plan'],
    },
    run: ({ plan }) => validateWorldAsset(plan),
  },
];

// ---------- JSON-RPC 2.0 / MCP ----------
const SERVER_INFO = { name: 'zu-ai-mcp', version: '1.1.0' };
const PROTOCOL_VERSION = '2024-11-05';

export function handleMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') return null;
  if (typeof msg.id === 'undefined') return null; // notification → sem resposta
  const { id, method, params } = msg;
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  const err = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
  try {
    switch (method) {
      case 'initialize':
        return ok({ protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO });
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
      case 'tools/call': {
        const tool = TOOLS.find((t) => t.name === params?.name);
        if (!tool) return err(-32602, `Tool desconhecida: ${params?.name}`);
        const data = tool.run(params?.arguments ?? {});
        return ok({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], isError: false });
      }
      default:
        return err(-32601, `Método não suportado: ${method}`);
    }
  } catch (e) {
    // Falha de tool vira RESULTADO com isError (convenção MCP — não derruba o servidor)
    return ok({ content: [{ type: 'text', text: String(e?.message ?? e) }], isError: true });
  }
}

export function main() {
  const rl = createInterface({ input: process.stdin });
  const write = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return; } // linha inválida: silêncio (stdio limpo)
    const res = handleMessage(msg);
    if (res) write(res);
  });
  rl.on('close', () => process.exit(0));
}

// CLI direto: `node mcp-server.mjs --selftest` imprime um handshake de prova.
if (process.argv[2] === '--selftest') {
  const r1 = handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  const r2 = handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  console.log(JSON.stringify({ r1, tools: r2.result?.tools?.length ?? 0 }));
  process.exit(0);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
