// Lucas 2026-12-28: "o painel de jogo deve ter as referencias ...
// vitalidade, defesa, sede e fome". Causa do defeito no G100: no toque,
// sede/fome so apareciam quando baixas (.hunger:not(.low) display:none)
// e os rotulos eram siglas (VL/VD/FM/SD). Agora as quatro referencias
// ficam sempre visiveis, por extenso, nessa ordem, e a defesa le o
// montante somado das pecas (atual/maximo) na escala do montante.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const index = read('../index.html');
const styles = read('../src/game3d/styles3d.css');
const hud = read('../src/game3d/hud3d.js');

test('painel: vitalidade, defesa, sede e fome por extenso, nessa ordem', () => {
  const rows = [...index.matchAll(/class="vitality-row ([a-z]+)"[^>]*><span[^>]*>([^<]+)<\/span>/g)]
    .map((m) => [m[1], m[2]]);
  assert.deepEqual(rows, [
    ['vitality', 'Vitalidade'],
    ['defense', 'Defesa'],
    ['thirst', 'Sede'],
    ['hunger', 'Fome'],
  ]);
  for (const id of ['lifeBar', 'lifeValue', 'armorBar', 'armorValue', 'thirstBar', 'thirstValue', 'hungerBar', 'hungerValue']) {
    assert.match(index, new RegExp(`id="${id}"`), id);
  }
});

test('painel: sede/fome nunca somem no toque (sem display:none condicional)', () => {
  assert.doesNotMatch(styles, /\.vitality-row\.(hunger|thirst):not\(\.low\)\s*\{\s*display:\s*none/);
  assert.match(styles, /\.vitality-row\.thirst \.bar i/);
  assert.match(styles, /\.vitality-row\.hunger \.bar i/);
  assert.match(styles, /\.vitality-row\.low span/);
  assert.match(styles, /\.vitality-row\.critical span/);
});

test('painel: defesa mostra montante atual/maximo na escala do montante', () => {
  assert.match(hud, /p\.defenseMax/);
  assert.match(hud, /armorTotal \/ armorScale/);
  assert.match(hud, /vestEl\.textContent = 'Defesa'/);
  assert.doesNotMatch(hud, /VD·L/);
  // Sede e fome seguem ligadas ao estado real do jogador.
  assert.match(hud, /p\.thirst/);
  assert.match(hud, /p\.hunger/);
});

test('painel: fundo preto mais claro, sede/fome lado a lado, espacos menores (Lucas 17:17/19:45)', () => {
  // Sede e fome dentro do par lado a lado, nessa ordem.
  assert.match(index, /class="vitals-pair">[\s\S]*vitality-row thirst[\s\S]*vitality-row hunger[\s\S]*<\/div>\s*<\/div>/);
  assert.match(styles, /\.vitals-pair \{ display: flex; gap: 6px; \}/);
  assert.match(styles, /\.vitals-pair \.vitality-row \{ flex: 1; min-width: 0; gap: 4px; \}/);
  // Fundo preto mais claro/translucido (Lucas 19:45 vendo a prova opaca):
  // base .62, overrides touch .60, compacto .58; o opaco .86/.88/.90 nao volta.
  assert.match(styles, /background: rgba\(30,28,42,\.62\)/);
  assert.match(styles, /\.vitals \{ background: rgba\(30,28,42,\.60\);/);
  assert.match(styles, /background: rgba\(30,28,42,\.58\); border-color: rgba\(122,90,158,\.22\)/);
  assert.doesNotMatch(styles, /rgba\(6,5,12,\.(86|88|90)\)/);
  // Aspa perdida nao volta: regra da barra de defesa valida.
  assert.doesNotMatch(styles, /"\.vitality-row\.defense/);
  assert.match(styles, /^\.vitality-row\.defense \.bar i/m);
});
