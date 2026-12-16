// Khaaos Run — guarda do deploy gcodegames (asset de entrada).
//
// Incidente 2026-12-15: a #543 (bootstrap leve) trocou o entry do
// index.html construído de game-pack-00-<hash>.js para
// game-bootstrap-<hash>.js, e o step de build do deploy — que fazia
// grep hardcoded por 'assets/game-pack-00-*.js' — falhou duro antes de
// publicar (site seguiu no BUILD anterior). Aprendizado: guarda de
// deploy acoplada a nome de chunk quebra a cada otimização de bundle;
// o contrato estável é o <script type="module"> do index.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const script = resolve(here, '../scripts/deploy-entry-asset.sh');
const workflow = readFileSync(
  resolve(here, '../../.github/workflows/deploy-gcodegames-static.yml'),
  'utf8',
);

function derive(html) {
  const dir = mkdtempSync(join(tmpdir(), 'kr-deploy-asset-'));
  const file = join(dir, 'index.html');
  writeFileSync(file, html);
  return execFileSync('bash', [script, file], { encoding: 'utf8' }).trim();
}

test('deploy: entry game-bootstrap (formato #543) deriva sem nome hardcoded', () => {
  const html = [
    '<script type="module" crossorigin src="/assets/modulepreload-polyfill-B5Qt9EMX.js"></script>',
    '<link rel="modulepreload" crossorigin href="/assets/game-pack-00-AbC123.js">',
    '<link rel="modulepreload" crossorigin href="/assets/three-runtime-XyZ789.js">',
    '<script type="module" crossorigin src="/assets/game-bootstrap-QwE456.js"></script>',
  ].join('\n');
  assert.equal(derive(html), 'assets/game-bootstrap-QwE456.js');
});

test('deploy: entry game-pack-00 (formato anterior) continua derivando', () => {
  const html = '<script type="module" crossorigin src="/assets/game-pack-00-AbC123.js"></script>';
  assert.equal(derive(html), 'assets/game-pack-00-AbC123.js');
});

test('deploy: sem entry module é falha dura, nunca asset vazio', () => {
  assert.throws(() => derive('<link rel="modulepreload" href="/assets/game-pack-00-AbC123.js">'));
});

test('deploy: dois entries module é falha dura (ambiguidade não publica)', () => {
  const html = [
    '<script type="module" src="/assets/game-bootstrap-Aaa111.js"></script>',
    '<script type="module" src="/assets/game-pack-00-Bbb222.js"></script>',
  ].join('\n');
  assert.throws(() => derive(html));
});

test('deploy: workflow usa a derivação genérica, sem grep por nome de chunk', () => {
  assert.match(workflow, /deploy-entry-asset\.sh dist\/index\.html/);
  assert.doesNotMatch(workflow, /grep -o 'assets\/game-pack-00-/);
});
