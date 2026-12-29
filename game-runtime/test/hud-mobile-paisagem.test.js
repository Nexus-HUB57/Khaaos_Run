// Khaaos Run — HUD mobile paisagem/retrato/minimapa (veredito G100 2026-12-17).
//
// Evidência (fotos do Lucas): tela deitada poluída, sem visão de jogo e
// sem comandos completos; tela em pé com comandos ok mas visão reduzida;
// "rastreador fantasma" (minimapa = poeira de pontos).
//
// Causas demonstradas:
// 1. Não existia media query de paisagem: largura >700px caía nos
//    tamanhos de desktop (cluster 3×58–84px + painéis grandes) numa
//    altura de ~360px CSS — sobreposição e comandos cortados.
// 2. Retrato: painéis/botões opacos ocupando a metade inferior.
// 3. Minimapa desenhava o mundo inteiro (914 m) em 104 px.
//
// Contrato pinado: paisagem touch tem layout próprio compacto com os
// comandos dentro da altura (desde a Packbag: 7 essenciais na tela (CORRER voltou, veredito 3724d26), o
// resto no pop-up lateral — ver cigkv-vivo-packbag.test.js); retrato
// translúcido; minimapa é radar
// centrado no jogador com janela ≤480 m (mapa tático M segue completo).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { MINIMAP_VIEW_M, minimapViewM } from '../src/game3d/hud3d.js';

const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');
const hud = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');

const block = (query) => {
  const i = css.indexOf(query);
  assert.ok(i >= 0, `media query existe: ${query}`);
  let depth = 0;
  for (let j = css.indexOf('{', i); j < css.length; j++) {
    if (css[j] === '{') depth++;
    if (css[j] === '}' && --depth === 0) return css.slice(i, j + 1);
  }
  throw new Error(`bloco não fechado: ${query}`);
};
const declIn = (text, selector, prop) => {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = text.match(new RegExp(`${esc} \\{([^}]*)\\}`));
  assert.ok(m, `regra ${selector} no bloco`);
  const d = m[1].match(new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+);`));
  return d ? d[1].trim() : null;
};
const num = (v) => Number.parseFloat(v);

test('paisagem touch: layout próprio, cluster de comandos cabe em 360px', () => {
  const land = block('@media (pointer: coarse) and (orientation: landscape) and (max-height: 500px)');
  const cols = declIn(land, '.touch-actions', 'grid-template-columns');
  const colPx = num(cols.match(/repeat\(3, ([\d.]+)px\)/)[1]);
  const gap = num(declIn(land, '.touch-actions', 'gap'));
  const bottom = num(declIn(land, '.touch-actions', 'bottom'));
  assert.equal(num(declIn(land, '.tbtn', 'width')), colPx, 'botão = coluna do grid');
  // 7 essenciais em 3 colunas = 3 linhas (ATIRAR ancorado na 3ª coluna)
  const fire = num(declIn(land, '.tbtn.fire', 'height'));
  const big = num(declIn(land, '.tbtn.big', 'height'));
  const clusterH = colPx + big + fire + gap * 2;
  assert.ok(bottom + clusterH <= 360 - 44, `cluster (${bottom}+${clusterH}) abaixo da topbar em 360px`);
  // mapa redondo à direita c/ ícones ao entorno (Lucas 2026-12-21)
  assert.equal(declIn(land, '.map-corner', 'left'), 'auto');
  assert.ok(num(declIn(land, '.minimap-frame canvas', 'width')) <= 96, 'minimapa compacto');
  // duplicações somem: chips do painel da arma e faixas laterais
  assert.match(land, /\.weapon-panel \.throwables-row, \.weapon-panel \.ability-chip \{ display: none; \}/);
  assert.match(land, /\.feed-panel, \.mission-panel, \.now-playing, \.classic-link \{ display: none; \}/);
  assert.match(land, /\.seed-box, \.operator-chip \{ display: none; \}/);
  assert.match(land, /\.stat-strip \{ display: none; \}/);
});

test('retrato touch: painéis e botões translúcidos liberam a visão', () => {
  const port = block('@media (pointer: coarse) and (orientation: portrait)');
  assert.match(port, /\.vitals \{ background: rgba\(30,28,42,\.60\);/); // fundo preto mais claro/translúcido (Lucas 2026-12-28)
  assert.match(port, /\.weapon-panel \{ background: rgba\(16,12,26,\.5\d?\); \}/);
  assert.match(port, /\.tbtn \{ background: rgba\(11,8,20,\.3\d?\); \}/);
  // toque não encolhe abaixo do usável e mapa mínimo pinado segue 88
  assert.match(port, /\.minimap-frame canvas \{ width: 88px/);
});

test('minimapa: radar centrado no jogador, janela ≤480 m', () => {
  assert.equal(MINIMAP_VIEW_M, 480);
  assert.equal(minimapViewM(914), 480, 'mundo 5× não vira poeira');
  assert.equal(minimapViewM(420), 420, 'mundo menor que a janela aparece inteiro');
  assert.equal(minimapViewM(0), 480, 'sem mundo: janela padrão');
  assert.match(hud, /const viewM = minimapViewM\(worldM\);/);
  assert.match(hud, /ctx\.translate\(-p\.x \* scale, -p\.z \* scale\);/, 'mundo desliza sob o jogador centrado');
  assert.match(hud, /Math\.abs\(i\.x - p\.x\) > viewM \/ 2/, 'loot fora da janela não desenha');
});
