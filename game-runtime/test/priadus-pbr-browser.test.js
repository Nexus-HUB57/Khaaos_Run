import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { accessSync, constants, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const chromium = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find((p) => { try { accessSync(p, constants.X_OK); return true; } catch { return false; } });
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Servidor estático de rotas exatas, sem Vite dev no caminho cronometrado:
// no CI o node_modules é fresco e a primeira requisição ao Vite disparava a
// otimização de dependências (esbuild sobre o three) com o Chromium esperando
// dentro do teto de 20 s — timeout cego na PR #711 (Validate, attempt 1:
// "Chromium não reportou resultado em 20s", único fail em 2502 testes).
// Aqui o browser carrega só arquivos reais: a página, materials3d.js, o build
// real do three (via import map) e os 4 PNGs de Priadus.
// O teto subiu para 90 s na PR #717: mesmo com o servidor estático, o teste
// voltou a estourar os 20 s como único fail (2498 pass / 1 fail em 2512) no
// "Verify app before image delivery", onde o verify:all roda 13 checks em
// paralelo e o node --test roda os arquivos em paralelo — cold start do
// Chromium + rasterização disputando CPU com builds e coverage. Local, sem
// contenção, o reporte leva ~3–11 s (primeira execução fria no topo da
// faixa). O orçamento maior não afrouxa asserção nenhuma (10 mapas gerados,
// 4 mapas de asset, ok=true): página quebrada reporta erro nomeado em
// segundos; o teto só separa "hang real" de "runner saturado".
const REPORT_BUDGET_MS = 90_000;
const ROUTES = new Map([
  ['/test/priadus-pbr-browser.html', ['test/priadus-pbr-browser.html', 'text/html; charset=utf-8']],
  ['/src/game3d/materials3d.js', ['src/game3d/materials3d.js', 'text/javascript; charset=utf-8']],
  ['/node_modules/three/build/three.module.js', ['node_modules/three/build/three.module.js', 'text/javascript; charset=utf-8']],
  ...['pitcher-leaf-normal.png', 'pitcher-leaf-roughness.png', 'crocodile-scales-normal.png', 'crocodile-scales-roughness.png']
    .map((name) => [`/assets/textures/priadus/${name}`, [`public/assets/textures/priadus/${name}`, 'image/png']]),
]);

test('Priadus micro-PBR carrega e rasteriza no Chromium real', { skip: !chromium && 'Chromium não instalado neste executor' }, async () => {
  let reportResolve;
  const report = new Promise((resolveReport) => { reportResolve = resolveReport; });
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    if (path === '/__pbr_result') {
      if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
      let body = ''; for await (const chunk of req) body += chunk;
      reportResolve(JSON.parse(body)); res.statusCode = 204; return res.end();
    }
    const route = ROUTES.get(path);
    if (!route) { res.statusCode = 404; return res.end(); }
    try {
      const data = readFileSync(join(root, route[0]));
      res.writeHead(200, { 'content-type': route[1], 'cache-control': 'no-store' });
      res.end(data);
    } catch { res.statusCode = 404; res.end(); }
  });
  const profile = mkdtempSync(join(tmpdir(), 'kr-pbr-chromium-'));
  let browser;
  let stderr = '';
  let timer;
  try {
    await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
    const url = `http://127.0.0.1:${server.address().port}/test/priadus-pbr-browser.html`;
    browser = spawn(chromium, [
      '--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      '--disable-background-networking', '--disable-extensions', '--no-first-run',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      `--user-data-dir=${profile}`, url,
    ], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
    browser.stderr.on('data', (chunk) => { stderr = (stderr + chunk).slice(-4000); });
    const browserExit = new Promise((_, reject) => {
      browser.once('error', (err) => reject(new Error(`Chromium não iniciou: ${err.message}`)));
      browser.once('exit', (code, signal) => reject(new Error(
        `Chromium saiu antes de reportar resultado (code=${code} signal=${signal})${stderr ? `\nstderr:\n${stderr}` : ''}`)));
    });
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Chromium não reportou resultado em ${REPORT_BUDGET_MS / 1000}s${stderr ? `\nstderr:\n${stderr}` : ''}`)), REPORT_BUDGET_MS);
    });
    const result = await Promise.race([report, browserExit, timeout]);
    assert.equal(result.ok, true, result.error);
    assert.equal(result.generatedMaps, 10);
    assert.equal(result.assetMaps, 4);
  } finally {
    // Sem clearTimeout o processo do arquivo segurava o orçamento após o PASS,
    // prolongando a janela de contenção da suíte paralela.
    clearTimeout(timer);
    if (browser && browser.exitCode === null && browser.signalCode === null) {
      // Aguardar a saída de verdade antes de apagar o profile: kill sem await
      // deixava filhos do Chromium escrevendo em Default/ e o rmSync estourava
      // ENOTEMPTY no teardown (main 36eb340, Validate: 1 fail em 2662, erro em
      // priadus-pbr-browser.test.js:89, depois das asserções). maxRetries cobre
      // a janela residual de flush do sistema de arquivos. Nenhuma asserção muda.
      const exited = new Promise((resolveExit) => browser.once('exit', resolveExit));
      // SIGKILL só no processo principal deixa filhos (renderer/GPU/utility)
      // órfãos escrevendo no profile: foi o ENOTEMPTY que repetiu na própria
      // PR #771 (Game Runtime Tests, 1 fail em 2662, linha 98) mesmo com
      // await+retry. detached:true põe o Chromium num grupo próprio; matar o
      // grupo (-pid) encerra a árvore inteira antes do rmSync.
      try { process.kill(-browser.pid, 'SIGKILL'); } catch { browser.kill('SIGKILL'); }
      await Promise.race([exited, new Promise((resolveWait) => setTimeout(resolveWait, 10_000))]);
    }
    await new Promise((resolveClose) => server.close(resolveClose));
    rmSync(profile, { recursive: true, force: true, maxRetries: 25, retryDelay: 200 });
  }
});
