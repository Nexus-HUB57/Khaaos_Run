import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import { accessSync, constants } from 'node:fs';
import { resolve } from 'node:path';

const chromium = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find((p) => { try { accessSync(p, constants.X_OK); return true; } catch { return false; } });
test('Priadus micro-PBR carrega e rasteriza no Chromium real', { skip: !chromium && 'Chromium não instalado neste executor' }, async () => {
  let reportResolve;
  const report = new Promise((resolveReport) => { reportResolve = resolveReport; });
  const server = await createServer({
    configFile: resolve('vite.config.js'),
    server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false },
    plugins: [{ name: 'capture-pbr-browser-result', configureServer(vite) {
      vite.middlewares.use('/__pbr_result', async (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        let body = ''; for await (const chunk of req) body += chunk;
        reportResolve(JSON.parse(body)); res.statusCode = 204; res.end();
      });
    } }],
  });
  let browser;
  try {
    await server.listen();
    const url = `http://127.0.0.1:${server.httpServer.address().port}/test/priadus-pbr-browser.html`;
    browser = spawn(chromium, ['--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking', '--disable-extensions', url], { stdio: 'ignore' });
    const result = await Promise.race([report, new Promise((_, reject) => setTimeout(() => reject(new Error('Chromium não reportou resultado em 20s')), 20000))]);
    assert.equal(result.ok, true, result.error);
    assert.equal(result.generatedMaps, 10);
    assert.equal(result.assetMaps, 4);
  } finally { browser?.kill('SIGKILL'); await server.close(); }
});
