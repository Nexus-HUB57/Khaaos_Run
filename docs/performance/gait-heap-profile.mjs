import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const puppeteerPkg = process.env.PUPPETEER_CORE_PATH;
if (!puppeteerPkg) throw new Error('Set PUPPETEER_CORE_PATH to an absolute puppeteer-core package.json');
const require = createRequire(pathToFileURL(puppeteerPkg));
const puppeteer = require('puppeteer-core');
const currentPath = process.env.GAIT_CURRENT;
const beforePath = process.env.GAIT_BEFORE;
if (!currentPath || !beforePath) throw new Error('Set GAIT_CURRENT and GAIT_BEFORE');
const actors = Number(process.env.ACTORS || 1000);
const frames = Number(process.env.FRAMES || 1200);
const repeats = Number(process.env.REPEATS || 3);
const configs = [
  { label: 'before', file: beforePath },
  { label: 'after', file: currentPath },
];
const html = `<!doctype html><meta charset="utf-8"><script type="module">
window.loadGait = async () => { window.gait = await import('/gait.js'); };
</script>`;
const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, {'content-type':'text/html'}); res.end(html); return;
  }
  if (req.url === '/gait.js') {
    const file = server.activeFile;
    res.writeHead(200, {'content-type':'text/javascript','cache-control':'no-store'});
    fs.createReadStream(file).pipe(res); return;
  }
  res.writeHead(404); res.end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const results = [];
try {
  for (const config of configs) {
    const trials = [];
    for (let trial = 0; trial < repeats; trial++) {
      server.activeFile = config.file;
      const browser = await puppeteer.launch({
        executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
        headless: true,
        args: ['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding'],
      });
      try {
        const page = await browser.newPage();
        await page.goto(`http://127.0.0.1:${port}/`, {waitUntil:'load'});
        await page.evaluate(() => window.loadGait());
        await page.evaluate(({actors}) => {
          const g = window.gait;
          const states = Array.from({length:actors}, () => g.newGait());
          const xs = new Float64Array(actors);
          const zs = new Float64Array(actors);
          window.runGaitBatch = (frames) => {
            let eventCount = 0;
            for (let f=0; f<frames; f++) {
              for (let i=0; i<actors; i++) {
                xs[i] += 0.08333333333333333;
                g.advanceGait(states[i], {x:xs[i], z:zs[i], dt:1/60});
                eventCount += states[i].events.length;
              }
            }
            return {eventCount, actors, frames};
          };
          window.runGaitBatch(60);
        }, {actors});
        const cdp = await page.createCDPSession();
        await cdp.send('HeapProfiler.enable');
        await cdp.send('HeapProfiler.collectGarbage');
        await cdp.send('HeapProfiler.startSampling', {samplingInterval:256, includeObjectsCollectedByMajorGC:true, includeObjectsCollectedByMinorGC:true});
        const started = Date.now();
        const result = await page.evaluate((frames) => window.runGaitBatch(frames), frames);
        const elapsedMs = Date.now() - started;
        const profile = await cdp.send('HeapProfiler.stopSampling');
        await cdp.send('HeapProfiler.disable');
        const tree = profile.profile.head;
        const totals = new Map();
        let sampledBytes = 0;
        let sampleCount = 0;
        for (const sample of profile.profile.samples || []) {
          sampledBytes += sample.size;
          sampleCount++;
          const node = findNode(tree, sample.nodeId);
          if (node) {
            const frame = node.callFrame;
            const key = `${frame.functionName || '(anonymous)'} @ ${frame.url || '[v8]'}`;
            totals.set(key, (totals.get(key)||0)+sample.size);
          }
        }
        trials.push({label:config.label,trial:trial+1,actors,frames,updates:actors*frames,eventCount:result.eventCount,elapsedMs,sampledBytes,sampleCount,top:[...totals].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([stack,sampledBytes])=>({stack,sampledBytes}))});
      } finally { await browser.close(); }
    }
    results.push(...trials);
  }
} finally { server.close(); }
console.log(JSON.stringify({generatedAt:new Date().toISOString(),chromium:process.env.CHROMIUM||'/usr/bin/chromium',samplingInterval:256,results},null,2));

function findNode(root, id) {
  const stack=[root];
  while(stack.length) { const n=stack.pop(); if(n.id===id) return n; for(const c of n.children||[]) stack.push(c); }
  return null;
}
