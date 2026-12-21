// Khaaos Run — mapa redondo: jogador no centro + perímetros legíveis
// (veredito G100 2026-12-21, Lucas: "o mapa não centraliza ... ele
// precisa mostrar melhor os perímetros").
//
// Causa demonstrada: o jogador já era o centro matemático do radar,
// mas a seta tinha ~4–5 px na tela do celular (canvas interno 196 px
// exibido a 72/88 px) e os perímetros eram traços <1 px visível, sem
// perímetro do mundo, sem sombreamento fora da zona segura e sem
// indicação de direção/distância quando a borda saía da janela.
// Contrato: marcador central compensado pelo tamanho real na tela,
// perímetros (mundo/zona atual/alvo/resgate) com traço visível,
// fora-da-zona sombreado e chip de borda com direção + distância.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  minimapUnit,
  minimapCircleIndicator,
  minimapSquareIndicator,
} from '../src/game3d/hud3d.js';

const hud = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');

test('unidade do mapa compensa o tamanho real na tela (72/88/196 px)', () => {
  assert.ok(Math.abs(minimapUnit(196, 72) - 196 / 72) < 1e-9, 'paisagem G100');
  assert.ok(Math.abs(minimapUnit(196, 88) - 196 / 88) < 1e-9, 'retrato G100');
  assert.equal(minimapUnit(196, 196), 1, 'desktop 1:1');
  assert.equal(minimapUnit(196, 0), 1, 'sem medida: sem compensação');
});

test('indicador circular: borda visível na janela não pede chip', () => {
  // jogador a 300 m do centro, raio 380: borda a 80 m, janela 480 (raio 240)
  const ind = minimapCircleIndicator({ x: 300, z: 0 }, { x: 0, z: 0 }, 380, 480);
  assert.equal(ind.visible, true);
  assert.equal(ind.inside, true);
  assert.equal(Math.round(ind.distanceM), 80);
});

test('indicador circular: dentro e longe da borda aponta para fora com distância', () => {
  const ind = minimapCircleIndicator({ x: 0, z: 0 }, { x: 0, z: 0 }, 380, 480);
  assert.equal(ind.visible, false, 'borda fora da janela');
  assert.equal(ind.inside, true);
  assert.equal(Math.round(ind.distanceM), 380);
  assert.ok(Math.hypot(ind.dirX, ind.dirZ) > 0.99, 'direção unitária');
});

test('indicador circular: fora da zona aponta para o centro com distância', () => {
  const ind = minimapCircleIndicator({ x: 500, z: 0 }, { x: 0, z: 0 }, 100, 480);
  assert.equal(ind.visible, false);
  assert.equal(ind.inside, false);
  assert.equal(Math.round(ind.distanceM), 400);
  assert.ok(ind.dirX < -0.99 && Math.abs(ind.dirZ) < 0.01, 'rumo ao centro (oeste)');
});

test('indicador quadrado: perímetro do mundo com direção e distância', () => {
  const half = 447; // arena 5× (894 m)
  const center = minimapSquareIndicator({ x: 0, z: 335 }, half, 480);
  assert.equal(center.visible, true, 'spawn perto da borda sul: perímetro na janela');
  assert.equal(Math.round(center.distanceM), 112);
  const mid = minimapSquareIndicator({ x: 0, z: 0 }, half, 480);
  assert.equal(mid.visible, false);
  assert.equal(Math.round(mid.distanceM), 447);
  assert.ok(Math.hypot(mid.dirX, mid.dirZ) > 0.99);
});

test('desenho: jogador fixo no centro, perímetros e chips de borda', () => {
  assert.match(hud, /minimapUnit\(size, this\.minimap\.clientWidth\)/, 'compensação pelo tamanho na tela');
  assert.match(hud, /evenodd/, 'fora da zona segura sombreado');
  assert.match(hud, /strokeRect\(-half \* scale/, 'perímetro quadrado do mundo desenhado');
  assert.match(hud, /#drawPerimeterChip\(/, 'chip de direção/distância na borda');
  assert.match(hud, /'ZONA'/, 'chip da zona segura');
  assert.match(hud, /'MUNDO'/, 'chip do perímetro do mundo');
  // jogador desenhado no centro do canvas (0,0 após translate), não em
  // coordenadas do mundo — centralização visível por construção
  assert.match(hud, /jogador FIXO no centro/);
});

test('mapa segue redondo sem moldura quadrada, centro do anel à direita', () => {
  assert.match(css, /\.minimap-frame canvas \{ display: block; border-radius: 50%; \}/);
  // tela circular (Lucas 2026-12-21 19:44): no toque o mapa sai do
  // topo e vira o centro do arranjo circular do lado direito
  assert.match(css, /\.touch-actions, \.map-corner \{[^}]*width: var\(--ring-size\)/s,
    'mapa e anel na mesma caixa à direita');
  assert.match(css, /\.minimap-frame \{[^}]*left: 50%; top: 50%; transform: translate\(-50%, -50%\)/s,
    'mapa centrado no anel');
});
