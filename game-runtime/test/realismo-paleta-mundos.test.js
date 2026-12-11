// Realismo PhD — P0.2 itens 5/8: paleta assinatura do dressing natural.
// Regressão coberta: pedra/tronco/toco usavam as MESMAS cores nos cinco
// mundos ("qualquer pedra serve para qualquer mundo"), então o chão não
// identificava o mundo sem depender da atmosfera. Contrato travado aqui:
// cada mundo tem paleta própria derivada da P1, os centroides de pedra e
// vegetação são distinguíveis entre todos os pares de mundos, a pedra
// contrasta com o groundTint oficial e os placements só usam tints do
// próprio mundo — sem custo novo (tints de instância, determinismo intacto).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_DRESSING_PALETTES, dressingPaletteFor, naturalDressingPlacements,
} from '../src/game3d/detail3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];
const TYPES = ['stone', 'fallenLog', 'stump', 'fern'];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const centroid = (hexes) => [0, 1, 2].map(
  (c) => hexes.reduce((sum, hex) => sum + rgb(hex)[c], 0) / hexes.length);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('paleta assinatura: 5 mundos congelados, 4 materiais, 3 variantes cada', () => {
  assert.deepEqual(Object.keys(WORLD_DRESSING_PALETTES), WORLDS);
  assert.equal(Object.isFrozen(WORLD_DRESSING_PALETTES), true);
  for (const id of WORLDS) {
    const palette = WORLD_DRESSING_PALETTES[id];
    assert.equal(Object.isFrozen(palette), true, `${id}: paleta congelada`);
    for (const type of TYPES) {
      assert.equal(palette[type].length, 3, `${id}/${type}: 3 variantes anti-cópia`);
      assert.equal(new Set(palette[type]).size, 3, `${id}/${type}: variantes distintas`);
      for (const hex of palette[type]) assert.match(hex, /^#[0-9a-f]{6}$/);
    }
    assert.equal(dressingPaletteFor(id), palette, `${id}: resolve pelo mapa`);
  }
  assert.equal(dressingPaletteFor('Mundo-Futuro-99'), WORLD_DRESSING_PALETTES.CIGKV,
    'mundo desconhecido cai no CIGKV sem explodir');
});

test('cânone P1: âncoras de cor de cada mundo estão na paleta', () => {
  assert.ok(WORLD_DRESSING_PALETTES.CIGKV.fallenLog.includes('#6b4a2f'),
    'CIGKV: madeira de oficial #6B4A2F');
  assert.ok(WORLD_DRESSING_PALETTES.Barburhen.fern.includes('#3e7a34'),
    'Barburhen: musgo vivo #3E7A34');
  assert.ok(WORLD_DRESSING_PALETTES.Priadus.fallenLog.includes('#4a3220'),
    'Priadus: mangue retorcido #4A3220');
  assert.ok(WORLD_DRESSING_PALETTES.Arukheea.stone.includes('#5a5a58'),
    'Arukheea: pedra da prisão #5A5A58');
  // Ckesalth: a pedra é mesa estratificada clara, nunca basalto escuro.
  const [r, g, b] = centroid(WORLD_DRESSING_PALETTES.Ckesalth.stone);
  assert.ok(r > g && g > b && r > 180, `Ckesalth: pedra cor de areia (${r},${g},${b})`);
});

test('distinção: centroide de pedra e de vegetação separa todos os pares', () => {
  for (const type of ['stone', 'fern']) {
    for (let i = 0; i < WORLDS.length; i++) {
      for (let j = i + 1; j < WORLDS.length; j++) {
        const a = centroid(WORLD_DRESSING_PALETTES[WORLDS[i]][type]);
        const b = centroid(WORLD_DRESSING_PALETTES[WORLDS[j]][type]);
        assert.ok(distance(a, b) >= 24,
          `${type} ${WORLDS[i]}×${WORLDS[j]}: distância ${distance(a, b).toFixed(1)} < 24`);
      }
    }
  }
});

test('contraste: pedra legível contra o groundTint oficial do mundo', () => {
  for (const id of WORLDS) {
    const stone = centroid(WORLD_DRESSING_PALETTES[id].stone);
    const ground = rgb(resolveScenario(id).groundTint);
    assert.ok(distance(stone, ground) >= 28,
      `${id}: pedra×chão ${distance(stone, ground).toFixed(1)} < 28 (some no chão)`);
  }
});

test('placements: só tints do próprio mundo, determinismo preservado', () => {
  for (const id of WORLDS) {
    const layout = getWorldLayout(`paleta-${id}`, id);
    const spots = naturalDressingPlacements(layout, { seed: 'paleta-assinatura' });
    assert.ok(spots.length >= 35, `${id}: dressing visível (${spots.length})`);
    assert.deepEqual(spots, naturalDressingPlacements(layout, { seed: 'paleta-assinatura' }),
      `${id}: mesma seed, mesmo dressing`);
    for (const spot of spots) {
      assert.ok(WORLD_DRESSING_PALETTES[id][spot.type].includes(spot.tint),
        `${id}/${spot.type}: tint ${spot.tint} fora da paleta do mundo`);
    }
    // Variação anti-cópia de verdade: mais de um tint por família presente.
    for (const type of TYPES) {
      const used = new Set(spots.filter((s) => s.type === type).map((s) => s.tint));
      assert.ok(used.size >= 2, `${id}/${type}: só ${used.size} tint(s) em cena`);
    }
  }
});
