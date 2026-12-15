import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

const read = (file) => readFile(new URL(file, root), 'utf8');

test('entrypoint 3D usa bootstrap leve e runtime assíncrono', async () => {
  const [html, bootstrap, main, viteConfig] = await Promise.all([
    read('index.html'),
    read('src/game3d/bootstrap.js'),
    read('src/game3d/main3d.js'),
    read('vite.config.js'),
  ]);

  assert.match(html, /src\/game3d\/bootstrap\.js/);
  assert.doesNotMatch(html, /src\/game3d\/main3d\.js/);
  assert.match(bootstrap, /import\(['"]\.\/main3d\.js['"]\)/);
  assert.match(bootstrap, /styles3d\.css/);
  assert.match(bootstrap, /__KhaaosRuntimeLoad/);
  assert.match(bootstrap, /async:start/);
  assert.match(bootstrap, /failed:webgl/);
  assert.doesNotMatch(main, /import ['"]\.\/styles3d\.css['"]/);
  assert.match(viteConfig, /manualChunks/);
  assert.match(viteConfig, /three: \['three'\]/);
});
