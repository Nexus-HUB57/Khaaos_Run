import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../forge3d/index.html', import.meta.url), 'utf8');
const vite = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');

test('rota /forge3d entra no build multi-página', () => {
  assert.match(vite, /forge3d:\s*resolve\(__dirname,\s*'forge3d\/index\.html'\)/);
});

test('página sem CDN e sem segredo', () => {
  assert.doesNotMatch(html, /https:\/\/(cdn|unpkg|jsdelivr)/);
  assert.doesNotMatch(html, /(api[_-]?key|token|password)\s*[:=]\s*['"][^'"]+['"]/i);
});

test('layout IDE estilo Firebase Studio: topo, preview central, chat EVA à direita', () => {
  assert.match(html, /id="publishBtn">Publicar</);
  assert.match(html, /grid-template-columns:52px minmax\(0,1fr\) 380px/);
  assert.match(html, /aside class="chat"/);
  assert.match(html, /id="chatLog"/);
  assert.match(html, /id="chatIn"/);
  assert.match(html, /Descreva a arquitetura que quer criar/);
});

test('preview com barra de rota, refresh e dispositivos', () => {
  assert.match(html, /id="pvRoute" value="\/forge3d"/);
  assert.match(html, /id="pvRefresh"/);
  for (const d of ['retrato', 'paisagem', 'desktop']) {
    assert.match(html, new RegExp(`data-device="${d}"`));
  }
  assert.match(html, /id="previewCanvas"/);
});

test('editor de código e terminal inferior em abas', () => {
  assert.match(html, /id="codeEditor"/);
  assert.match(html, /data-tab="code"/);
  assert.match(html, /data-tab="terminal"/);
  assert.match(html, /data-tab="output"/);
  assert.match(html, /JSON\.parse\(\$\("codeEditor"\)\.value\)/);
});

test('EVA JARVIS gera arquitetura genuína determinística com recibo', () => {
  assert.match(html, /function evaArchitecture\(prompt\)/);
  assert.match(html, /forge3d-blueprint\/1/);
  assert.match(html, /gates:\["receita → GLB determinístico"/);
  assert.match(html, /receipt\.output_sha256/);
  assert.match(html, /modelo LLM e forja GLB no servidor/);
  assert.match(html, /single-writer/);
});

test('navegabilidade completa estilo studio', () => {
  for (const view of ['ide', 'dev', 'connectors', 'forgenet', 'adan', 'panels']) {
    assert.match(html, new RegExp(`data-view="${view}"`));
    assert.match(html, new RegExp(`id="view-${view}"`));
  }
});

test('conectores reais e gated nomeados, sem simulação', () => {
  assert.match(html, /api\.github\.com\/repos\/Nexus-HUB57/);
  assert.match(html, /raw\.githubusercontent\.com\/Nexus-HUB57\/KR_In-Gamers-3D/);
  assert.match(html, /\/healthz/);
  assert.match(html, /0 nós externos/);
  assert.match(html, /gated/);
  assert.match(html, /STALE/);
});

test('terminal é allowlist, nunca shell; publicar é gated', () => {
  assert.match(html, /comando fora da allowlist/);
  assert.doesNotMatch(html, /\beval\s*\(/);
  assert.doesNotMatch(html, /child_process|execSync|spawn\(/);
  assert.match(html, /Publicar — gated/);
  assert.match(html, /merge de Lucas/);
});

test('Adan N fallback determinístico com recibo e EVA intacta', () => {
  assert.match(html, /fallback-deterministico/);
  assert.match(html, /officialNvidiaIntegration:false/);
  assert.match(html, /não é alocação oficial; EVA single-writer/);
  assert.match(html, /crypto\.subtle\.digest\("SHA-256"/);
});

test('responsivo G100 retrato e paisagem', () => {
  assert.match(html, /@media\(max-width:900px\)/);
  assert.match(html, /orientation:landscape/);
  assert.match(html, /nav\.mobilebar/);
  for (const t of ['preview', 'eva', 'codigo', 'terminal', 'mais']) {
    assert.match(html, new RegExp(`data-mtab="${t}"`));
  }
  assert.match(html, /touch-action:none/);
});

/* EVA funcional: executa o núcleo puro extraído da página (não regex) */
const coreSrc = html.split('/* EVA-CORE-START')[1].split('/* EVA-CORE-END */')[0].split('*/').slice(1).join('*/');
const core = new Function(coreSrc + ';return {parseEvaIntent, evaArchitecture, terminalParse, buildOBJ};')();

test('EVA não transforma saudação em blueprint genérico (veredito Lucas 2026-12-30)', () => {
  assert.equal(core.parseEvaIntent('Olá Eva').kind, 'greeting');
  assert.equal(core.parseEvaIntent('bom dia').kind, 'greeting');
  assert.equal(core.parseEvaIntent('ajuda').kind, 'help');
  assert.equal(core.parseEvaIntent('quem é você').kind, 'identity');
  assert.equal(core.parseEvaIntent('status da ForgeNet').kind, 'status');
  assert.equal(core.parseEvaIntent('exporta o OBJ').kind, 'export');
  assert.equal(core.parseEvaIntent('ativa a voz da EVA').kind, 'voice');
  assert.equal(core.parseEvaIntent('abre o terminal').target, 'terminal');
});

test('prompts distintos geram arquiteturas distintas e executáveis', () => {
  const tanque = core.parseEvaIntent('tanque militar para o CIGKV').architecture;
  const arvore = core.parseEvaIntent('árvore grande em Barburhen').architecture;
  const casa = core.parseEvaIntent('casa azul em Priadus').architecture;
  const ponte = core.parseEvaIntent('ponte de madeira').architecture;
  assert.equal(tanque.blueprint.name, 'SM_Tanque_CIGKV');
  assert.equal(arvore.blueprint.name, 'SM_Arvore_BARBURHEN');
  assert.equal(arvore.scale, 1.5);
  assert.equal(casa.blueprint.color, '#2563eb');
  assert.equal(ponte.asset, 'ponte');
  const names = new Set([tanque, arvore, casa, ponte].map(a => a.blueprint.name));
  assert.equal(names.size, 4);
  assert.notDeepEqual(tanque.parts, arvore.parts);
  assert.match(tanque.blueprint.execution, /executados no navegador/);
});

test('EVA opera o preview por comando', () => {
  const i = core.parseEvaIntent('muda a cor para azul e LOD 1');
  assert.equal(i.kind, 'preview');
  assert.equal(i.lod, 1);
  assert.equal(i.colorName, 'azul');
  assert.equal(core.parseEvaIntent('mostra em retrato e girar').device, 'retrato');
});

test('terminal parseia comandos reais e OBJ sai com vértices/faces', () => {
  assert.deepEqual(core.terminalParse('eva tanque para o CIGKV'), { cmd: 'eva', args: 'tanque para o CIGKV', line: 'eva tanque para o CIGKV' });
  assert.equal(core.terminalParse('  HELP ').cmd, 'help');
  const obj = core.buildOBJ('SM_Teste', [{ x: 0, y: 0.5, z: 0, w: 1, h: 1, d: 1 }]);
  assert.equal((obj.match(/^v /gm) || []).length, 8);
  assert.equal((obj.match(/^f /gm) || []).length, 6);
});

test('terminal funcional: chips, timeout, comandos locais e erro nomeado', () => {
  for (const c of ['help', 'status', 'prs', 'assets', 'blueprint', 'validate', 'ls']) {
    assert.match(html, new RegExp(`data-cmd="${c}"`));
  }
  assert.match(html, /AbortController/);
  assert.match(html, /timeout de/);
  assert.match(html, /erro real: /);
  assert.match(html, /cmd==="eva"/);
  assert.match(html, /cmd==="export"/);
  assert.match(html, /comandos locais executam na hora|Locais \(na hora\)/);
});

test('voz EVA real do navegador com erro honesto', () => {
  assert.match(html, /id="voiceMic"/);
  assert.match(html, /id="voiceToggle"/);
  assert.match(html, /SpeechRecognition/);
  assert.match(html, /speechSynthesis/);
  assert.match(html, /rec\.lang="pt-BR"/);
  assert.match(html, /permissão de microfone negada/);
  assert.match(html, /não suportado neste navegador/);
});
