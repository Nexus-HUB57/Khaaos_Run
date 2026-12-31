import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { classifyRuntimeError, showRuntimeLoadFallback, showWebGLFallback } from '../src/game3d/webglFallback.js';

const root = new URL('../', import.meta.url);

const read = (file) => readFile(new URL(file, root), 'utf8');

test('entrypoint 3D usa bootstrap leve e runtime assíncrono', async () => {
  const [html, bootstrap, main, viteConfig, gameChunks] = await Promise.all([
    read('index.html'),
    read('src/game3d/bootstrap.js'),
    read('src/game3d/main3d.js'),
    read('vite.config.js'),
    read('vite.game-chunks.json'),
  ]);

  assert.match(html, /src\/game3d\/bootstrap\.js/);
  assert.doesNotMatch(html, /src\/game3d\/main3d\.js/);
  assert.match(bootstrap, /import\(['"]\.\/main3d\.js['"]\)/);
  assert.match(bootstrap, /styles3d\.css/);
  assert.match(bootstrap, /__KhaaosRuntimeLoad/);
  assert.match(bootstrap, /state:\s*'scheduled'/);
  assert.match(bootstrap, /kr:runtime-import-start/);
  assert.match(bootstrap, /failed:webgl/);
  assert.doesNotMatch(main, /import ['"]\.\/styles3d\.css['"]/);
  assert.match(viteConfig, /function manualChunks\(id, \{ getModuleInfo \}\)/);
  // Three dividido por SCC/ordem topológica (vite-three-chunks.js); o chunk
  // único three-runtime-cycle não pode voltar — guarda completa em build-chunks.
  assert.match(viteConfig, /createThreeChunkPlan/);
  assert.doesNotMatch(viteConfig, /three-runtime-cycle/);
  assert.match(viteConfig, /three-examples-/);
  assert.match(viteConfig, /GAME_CHUNKS\[file\]/);
  const chunks = JSON.parse(gameChunks);
  assert.equal(chunks['bootstrap.js'], 'game-bootstrap');
  assert.equal(chunks['webglFallback.js'], 'game-bootstrap');
  assert.notEqual(chunks['bootstrap.js'], chunks['main3d.js']);
  assert.equal(chunks['styles3d.css'], 'game-bootstrap');
});

test('fallback WebGL simula contexto ausente e mantém uma tela 2D utilizável', () => {
  const drawCalls = [];
  const canvas = {
    dataset: {},
    getContext: (kind) => kind === '2d' ? {
      fillRect: (...args) => drawCalls.push(['fillRect', ...args]),
      strokeRect: (...args) => drawCalls.push(['strokeRect', ...args]),
      fillText: (...args) => drawCalls.push(['fillText', ...args]),
    } : null,
  };
  const overlays = [];
  const documentRef = {
    defaultView: { innerWidth: 1280, innerHeight: 720 },
    body: { dataset: {}, appendChild: (node) => overlays.push(node) },
    querySelector: (selector) => selector === '#arena3d' ? canvas : null,
    createElement: () => ({ dataset: {}, style: {}, setAttribute() {}, innerHTML: '', appendChild() {} }),
  };

  assert.equal(classifyRuntimeError(new Error('Error creating WebGL context.')), 'webgl');
  assert.equal(classifyRuntimeError(new TypeError('Failed to fetch dynamically imported module')), 'load');
  const result = showWebGLFallback({ documentRef, error: new Error('Error creating WebGL context.') });

  assert.equal(result.canvasDrawn, true);
  assert.equal(canvas.dataset.fallback, '2d');
  assert.equal(documentRef.body.dataset.runtimeFallback, 'webgl');
  assert.equal(overlays.length, 1);
  assert.equal(overlays[0].dataset.fallback, 'webgl');
  assert.ok(drawCalls.some(([name]) => name === 'fillText'));
});

test('falha de import continua exibindo fallback de carregamento separado do WebGL', () => {
  const overlays = [];
  const documentRef = {
    body: { appendChild: (node) => overlays.push(node) },
    createElement: () => ({ dataset: {}, style: {}, setAttribute() {}, textContent: '' }),
  };
  const overlay = showRuntimeLoadFallback({ documentRef });

  assert.equal(overlay.dataset.fallback, 'load');
  assert.match(overlay.textContent, /Falha ao carregar/);
  assert.equal(overlays.length, 1);
});
