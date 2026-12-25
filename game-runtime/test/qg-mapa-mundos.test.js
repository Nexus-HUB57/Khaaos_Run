// Lucas 2026-12-24 19:56 -03: "conserte o Mapa dos Mundos que está
// estático e não mostra os Mapas quando solicitado... mapas ilustrados
// e com visuais rico em detalhes... principais características e
// pontos demarcados". Screenshot 19:52: só lista de texto, botões
// estáticos. Guarda: tocar num mundo mostra o mapa ilustrado dele.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QG_WORLDS, WORLD_MAPS, worldMapSvg, worldMapPois } from '../src/game3d/platformEntry3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(resolve(here, p), 'utf8');
const html = read('../index.html');
const js = read('../src/game3d/platformEntry3d.js');
const css = read('../src/game3d/styles3d.css');
const panel = html.slice(html.indexOf('data-qg-panel="mapa"'), html.indexOf('data-qg-panel="rank"'));

test('mapa dos mundos: painel tem mapa ilustrado, legenda e status visível', () => {
  for (const marker of ['id="worldMapFigure"', 'id="worldMapArt"', 'id="worldMapTitle"',
    'id="worldMapDesc"', 'id="worldMapPois"', 'id="worldMapStatus"',
    'Toque num mundo para abrir o mapa ilustrado dele']) {
    assert.ok(panel.includes(marker), marker);
  }
  for (const world of QG_WORLDS) assert.ok(panel.includes(`data-qg-world="${world}"`), world);
  // toque renderiza o mapa e rola até ele; abrir o painel também
  assert.match(js, /renderWorldMap\(world\)/);
  assert.match(js, /target === 'mapa'\) renderWorldMap/);
  assert.match(js, /worldMapFigure'\)\?\.scrollIntoView/);
  assert.match(js, /aria-pressed/);
  for (const sel of ['.qg-world-map', '.qg-world-map-art svg', '.qg-map-poi-chip', '.qg-world-btn.active']) {
    assert.ok(css.includes(sel), sel);
  }
});

test('mapa dos mundos: cinco cartas ilustradas distintas, POIs demarcados, leves', () => {
  const svgs = QG_WORLDS.map((w) => worldMapSvg(w));
  assert.equal(new Set(svgs).size, 5, 'cada mundo tem seu mapa');
  for (const world of QG_WORLDS) {
    const svg = worldMapSvg(world);
    const map = WORLD_MAPS[world];
    assert.ok(svg.startsWith('<svg'), world);
    assert.ok(svg.includes(map.title), `${world} título na carta`);
    assert.ok(svg.length > 15000, `${world} rico em detalhe (${svg.length})`);
    assert.ok(svg.length < 48000, `${world} leve no G100 (${svg.length})`);
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(svg), `${world} sem asset externo`);
    assert.ok(svg.includes('assets/brand/kr-emblem-official.jpg'), `${world} emblema oficial, sem KR desenhado`);
    const pois = worldMapPois(world);
    assert.ok(pois.length >= 6, `${world} pontos demarcados`);
    for (const poi of pois) assert.ok(svg.includes(poi.label), `${world} POI ${poi.label}`);
    assert.equal((svg.match(/qg-map-poi/g) || []).length, pois.length, `${world} pinos numerados`);
  }
  // identidade de cada mundo na carta
  assert.ok(worldMapSvg('Arukheea').includes('Cemitério de Baleias'));
  assert.ok(worldMapSvg('Priadus').includes('Templo-Pirâmide'));
  assert.ok(worldMapSvg('Ckesalth').includes('Resort Abandonado'));
  assert.ok(worldMapSvg('Barburhen').includes('Cidade Fantasma'));
  assert.ok(worldMapSvg('CIGKV').includes('Trincheira Sul'));
});
