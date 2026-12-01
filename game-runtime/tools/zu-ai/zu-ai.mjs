#!/usr/bin/env node
// Khaaos Run — Fase 68 — CLI do pipeline de IA de gráficos/cenários.
//
//   node tools/zu-ai/zu-ai.mjs search "vagões chegam a cada 5 segundos"
//   node tools/zu-ai/zu-ai.mjs plan "interior do vagão com assentos individuais"
//   node tools/zu-ai/zu-ai.mjs plan "personagem operativo animado"
//   node tools/zu-ai/zu-ai.mjs armory <seed>
//   node tools/zu-ai/zu-ai.mjs facts
//   node tools/zu-ai/zu-ai.mjs status
import { handleMessage } from './mcp-server.mjs';

const [cmd, ...args] = process.argv.slice(2);
const call = (name, arguments_) => {
  const res = handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: arguments_ } });
  const out = res?.result?.content?.[0]?.text;
  if (!out) { console.error(JSON.stringify(res?.error ?? res)); process.exit(1); }
  return JSON.parse(out);
};

switch (cmd) {
  case 'search': {
    const query = args.join(' ');
    console.log(JSON.stringify(call('zu_canon_search', { query, k: 5 }), null, 2));
    break;
  }
  case 'plan': {
    console.log(JSON.stringify(call('zu_asset_plan', { request: args.join(' ') }), null, 2));
    break;
  }
  case 'armory': {
    console.log(JSON.stringify(call('zu_armory_preview', { seed: args[0] ?? 'CIGKV-DEFAULT' }), null, 2));
    break;
  }
  case 'facts': {
    console.log(JSON.stringify(call('zu_protocol_facts', {}), null, 2));
    break;
  }
  case 'status': {
    const s = call('zu_pipeline_status', {});
    console.log(`dir: ${s.dir ?? '(não clonado)'} · ${s.available}/${s.total} ferramentas presentes`);
    for (const t of s.tools) console.log(`  [${t.present ? 'x' : ' '}] ${t.id.padEnd(12)} ${t.stage.padEnd(13)} ${t.repo}`);
    break;
  }
  default:
    console.log('uso: zu-ai.mjs search <query> | plan <pedido> | armory <seed> | facts | status');
    process.exit(cmd ? 1 : 0);
}
