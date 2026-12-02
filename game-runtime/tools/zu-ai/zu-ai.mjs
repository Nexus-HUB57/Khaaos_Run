#!/usr/bin/env node
// Khaaos Run — Fase 68 — CLI do pipeline de IA de gráficos/cenários.
//
//   node tools/zu-ai/zu-ai.mjs search "vagões chegam a cada 5 segundos"
//   node tools/zu-ai/zu-ai.mjs plan "interior do vagão com assentos individuais"
//   node tools/zu-ai/zu-ai.mjs plan "personagem operativo animado"
//   node tools/zu-ai/zu-ai.mjs armory <seed>
//   node tools/zu-ai/zu-ai.mjs facts
//   node tools/zu-ai/zu-ai.mjs ridefx [routeLen]   (F70 — realismo da viagem)
//   node tools/zu-ai/zu-ai.mjs status
//   node tools/zu-ai/zu-ai.mjs validate '{"kind":"counts","counts":{"wagons":10}}'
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
  case 'ridefx': {
    // F70 — contrato de realismo da viagem (FX puros da SSOT zuRideFx)
    const len = Number(args[0]);
    console.log(JSON.stringify(call('zu_ride_fx_facts', Number.isFinite(len) && len > 0 ? { routeLen: len } : {}), null, 2));
    break;
  }
  case 'validate': {
    // F69 — guarda-canônico: plano JSON via argv, --file ou stdin.
    let raw = args.join(' ').trim();
    const fileFlag = raw.match(/^--file\s+(\S+)\s*$/);
    try {
      if (fileFlag) raw = (await import('node:fs')).readFileSync(fileFlag[1], 'utf8');
      else if (!raw) raw = await new Promise((res, rej) => {
        let buf = '';
        process.stdin.setEncoding('utf8');
        process.stdin.on('data', (d) => { buf += d; });
        process.stdin.on('end', () => res(buf));
        process.stdin.on('error', rej);
      });
      const plan = JSON.parse(raw);
      console.log(JSON.stringify(call('zu_asset_validate', { plan }), null, 2));
    } catch (e) {
      console.error(`plano inválido: ${e?.message ?? e}`);
      process.exit(1);
    }
    break;
  }
  case 'status': {
    const s = call('zu_pipeline_status', {});
    console.log(`dir: ${s.dir ?? '(não clonado)'} · ${s.available}/${s.total} ferramentas presentes`);
    for (const t of s.tools) console.log(`  [${t.present ? 'x' : ' '}] ${t.id.padEnd(12)} ${t.stage.padEnd(13)} ${t.repo}`);
    break;
  }
  // ---------- F70 — domínio dos MUNDOS (fauna & flora & cenário) ----------
  case 'worlds': {
    const list = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];
    const arg = (args[0] ?? '').trim();
    if (!arg) {
      for (const w of list) console.log(`${w.padEnd(10)} (W${list.indexOf(w) || '1'} — use 'world <id>' p/ folha canônica)`);
      break;
    }
    console.log(JSON.stringify(call('world_facts', { world: arg }), null, 2));
    break;
  }
  case 'world': {
    console.log(JSON.stringify(call('world_facts', { world: args[0] ?? '' }), null, 2));
    break;
  }
  case 'brief': {
    const [world, kind, ...rest] = args;
    console.log(JSON.stringify(call('world_asset_brief', { world, kind, request: rest.join(' ') }), null, 2));
    break;
  }
  case 'world-validate': {
    // F70 — guarda-canônico dos mundos: plano JSON via argv, --file ou stdin.
    let raw = args.join(' ').trim();
    const fileFlag = raw.match(/^--file\s+(\S+)\s*$/);
    try {
      if (fileFlag) raw = (await import('node:fs')).readFileSync(fileFlag[1], 'utf8');
      else if (!raw) raw = await new Promise((res, rej) => {
        let buf = '';
        process.stdin.setEncoding('utf8');
        process.stdin.on('data', (d) => { buf += d; });
        process.stdin.on('end', () => res(buf));
        process.stdin.on('error', rej);
      });
      const plan = JSON.parse(raw);
      console.log(JSON.stringify(call('world_asset_validate', { plan }), null, 2));
    } catch (e) {
      console.error(`plano inválido: ${e?.message ?? e}`);
      process.exit(1);
    }
    break;
  }
  default:
    console.log('uso: zu-ai.mjs search <query> | plan <pedido> | armory <seed> | facts | validate <plan.json> | status\n     zu-ai.mjs worlds | world <mundo> | brief <mundo> <flora|fauna|cenario> [pedido] | world-validate <plan.json>');
    process.exit(cmd ? 1 : 0);
}
