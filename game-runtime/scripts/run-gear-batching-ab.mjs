#!/usr/bin/env node
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME = path.resolve(HERE, '..');
const REPO = path.resolve(RUNTIME, '..');
const REPORTS = path.join(REPO, 'docs', 'reports');
const PORT = Number(process.env.KR_BENCH_PORT || 5187);
const DEBUG_PORT = Number(process.env.KR_CHROME_DEBUG_PORT || 0);
const URL = `http://127.0.0.1:${PORT}/gear-batching-benchmark.html?samples=${process.env.KR_BENCH_SAMPLES || 12}`;
const CHROME = process.env.CHROMIUM_PATH || execFileSync('sh', ['-lc', 'command -v chromium || command -v chromium-browser || command -v google-chrome'], { encoding: 'utf8' }).trim();

function say(message) { process.stdout.write(`[gear-batch] ${message}\n`); }
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function freePort() {
  if (DEBUG_PORT) return DEBUG_PORT;
  const server = createServer();
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitFor(url, { timeoutMs = 30000, method = 'GET' } = {}) {
  const started = Date.now();
  let lastError;
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url, { method });
      if (response.ok) return response;
      lastError = new Error(`${method} ${url}: HTTP ${response.status}`);
    } catch (error) { lastError = error; }
    await sleep(250);
  }
  throw lastError ?? new Error(`Timeout aguardando ${url}`);
}

function cdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  const pending = new Map();
  const consoleLines = [];
  let nextId = 0;
  const ready = new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
    if (message.method === 'Runtime.consoleAPICalled') {
      const text = (message.params.args ?? []).map((arg) => arg.value ?? arg.description ?? '').join(' ');
      if (text) {
        consoleLines.push(text);
        if (text.includes('GEAR_AB_STAGE')) say(text);
      }
    }
    if (message.method === 'Runtime.exceptionThrown') {
      const text = message.params.exceptionDetails?.exception?.description ?? message.params.exceptionDetails?.text;
      if (text) { consoleLines.push(`EXCEPTION: ${text}`); say(`browser exception: ${text.slice(0, 600)}`); }
    }
  });
  function send(method, params = {}) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression, { awaitPromise = false, timeoutMs = 900000 } = {}) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout avaliando JS após ${timeoutMs}ms`)), timeoutMs);
      send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true })
        .then(resolve, reject)
        .finally(() => clearTimeout(timer));
    });
  }
  return { ws, ready, send, evaluate, consoleLines };
}

async function captureCanvas(client, canvasId, outputPath) {
  await client.send('DOM.enable');
  const { root } = await client.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#${canvasId}` });
  if (!nodeId) throw new Error(`Canvas ausente: ${canvasId}`);
  const { model } = await client.send('DOM.getBoxModel', { nodeId });
  const xs = model.content.filter((_, i) => i % 2 === 0);
  const ys = model.content.filter((_, i) => i % 2 === 1);
  const clip = {
    x: Math.min(...xs), y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys), scale: 1,
  };
  const screenshot = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: true, clip });
  await writeFile(outputPath, Buffer.from(screenshot.data, 'base64'));
}

async function main() {
  if (typeof WebSocket === 'undefined') throw new Error('Node 22+ com WebSocket global é necessário para o CDP.');
  const chromeDebugPort = await freePort();
  const profile = await mkdtemp(path.join(tmpdir(), 'kr-gear-bench-'));
  const devServer = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: RUNTIME, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32',
  });
  let serverOutput = '';
  devServer.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
  devServer.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });
  let chrome;
  let client;
  try {
    say(`aguardando Vite em ${URL}`);
    await waitFor(URL);
    chrome = spawn(CHROME, [
      '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--enable-webgl',
      '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
      `--remote-debugging-port=${chromeDebugPort}`, `--user-data-dir=${profile}`, 'about:blank',
    ], { stdio: 'ignore', detached: process.platform !== 'win32' });
    await waitFor(`http://127.0.0.1:${chromeDebugPort}/json/version`);
    const targetResponse = await fetch(`http://127.0.0.1:${chromeDebugPort}/json/new?about:blank`, { method: 'PUT' });
    const target = await targetResponse.json();
    client = cdpClient(target.webSocketDebuggerUrl);
    await client.ready;
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1600, height: 1100, deviceScaleFactor: 1, mobile: false,
    });
    say('abrindo cenário no Chromium WebGL; a coleta pode levar alguns minutos');
    await client.send('Page.navigate', { url: URL });
    const resultExpression = `new Promise((resolve, reject) => { const start = Date.now(); const poll = () => { if (window.__gearBatchBenchmarkResults) return resolve(window.__gearBatchBenchmarkResults); if (window.__gearBatchBenchmarkError) return reject(new Error(window.__gearBatchBenchmarkError)); if (Date.now() - start > 840000) return reject(new Error('Benchmark passou de 14 minutos')); setTimeout(poll, 200); }; poll(); })`;
    const evaluation = await client.evaluate(resultExpression, { awaitPromise: true, timeoutMs: 870000 });
    if (evaluation.exceptionDetails) throw new Error(evaluation.exceptionDetails.exception?.description ?? evaluation.exceptionDetails.text);
    const report = evaluation.result?.value;
    if (!report?.comparison) throw new Error('O browser concluiu sem emitir o JSON de benchmark.');

    await mkdir(REPORTS, { recursive: true });
    const stamp = '2026-12-02';
    const jsonPath = path.join(REPORTS, `GEAR_BATCHING_AB_${stamp}.json`);
    const baselinePng = path.join(REPORTS, `GEAR_BATCHING_AB_${stamp}_baseline.png`);
    const optimizedPng = path.join(REPORTS, `GEAR_BATCHING_AB_${stamp}_optimized.png`);
    const errors = client.consoleLines.filter((line) => /EXCEPTION:|\bERROR\b/i.test(line));
    report.runner = {
      chromiumBinary: CHROME,
      chromiumVersion: (await (await fetch(`http://127.0.0.1:${chromeDebugPort}/json/version`)).json()).Browser,
      webglConsoleErrors: errors,
    };
    await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
    await client.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))', { awaitPromise: true });
    await captureCanvas(client, 'canvas-baseline', baselinePng);
    await captureCanvas(client, 'canvas-optimized', optimizedPng);
    say(`JSON: ${jsonPath}`);
    say(`capturas: ${baselinePng} | ${optimizedPng}`);
    say(`draw calls cor ${report.baseline.render.colorPassDrawCalls} -> ${report.optimized.render.colorPassDrawCalls}; sombra ${report.baseline.render.shadowPassDrawCalls} -> ${report.optimized.render.shadowPassDrawCalls}`);
    say(`CPU p50/p95 ${report.baseline.sampling.cpuSubmitFrameMs.median}/${report.baseline.sampling.cpuSubmitFrameMs.p95} ms -> ${report.optimized.sampling.cpuSubmitFrameMs.median}/${report.optimized.sampling.cpuSubmitFrameMs.p95} ms`);
    say(`renderer WebGL: ${report.baseline.renderer.device}`);
  } catch (error) {
    say(`falha: ${error?.stack ?? error}`);
    if (serverOutput) say(`Vite: ${serverOutput.slice(-1800)}`);
    process.exitCode = 1;
  } finally {
    try { client?.ws.close(); } catch {}
    for (const child of [chrome, devServer]) {
      try {
        if (process.platform !== 'win32' && child?.pid) process.kill(-child.pid, 'SIGTERM');
        else child?.kill('SIGTERM');
      } catch {}
    }
    await sleep(300);
    await rm(profile, { recursive: true, force: true });
  }
}

main();
