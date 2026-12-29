// Lucas 2026-12-28 (G100, "equipamentos laranjas" com VD nível 3): cor de
// defesa é canônica por nível — sóbria até o 4 (preta, azul marinho,
// camuflado verde, camuflado cinza) e vibrante só do 5 em diante como sinal
// de poder. A paleta do operativo (vestColor) não pinta mais a peça.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PACKBAG_DEFENSE_COLORS, PACKBAG_DEFENSE_COLOR_HEX, PACKBAG_MINE,
  packbagDefenseColor, packbagDefenseColorHex,
} from '../src/game3d/packbagRules3d.js';
import { buildGearMesh } from '../src/game3d/gear3d.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

function rgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
// Matiz (graus) e saturação HSL a partir dos canais RGB.
function hueSat({ r, g, b }) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const d = max - min;
  if (d === 0) return { hue: 0, sat: 0, value: max };
  let hue;
  if (max === r / 255) hue = 60 * (((g - b) / 255 / d) % 6);
  else if (max === g / 255) hue = 60 * ((b - r) / 255 / d + 2);
  else hue = 60 * ((r - g) / 255 / d + 4);
  if (hue < 0) hue += 360;
  const light = (max + min) / 2;
  const sat = d / (1 - Math.abs(2 * light - 1));
  return { hue, sat, value: max };
}
const isOrangeVibrant = ({ r, g, b }) => r >= 200 && g >= 70 && g <= 170 && b <= 80;

test('cores de defesa: hex por nível espelha os nomes canônicos', () => {
  assert.equal(PACKBAG_DEFENSE_COLOR_HEX.length, PACKBAG_DEFENSE_COLORS.length);
  assert.equal(PACKBAG_DEFENSE_COLOR_HEX[0], null);
  for (let level = 1; level <= 10; level += 1) {
    assert.match(packbagDefenseColorHex(level), /^#[0-9a-f]{6}$/, `nível ${level}`);
    assert.equal(packbagDefenseColorHex(level), PACKBAG_DEFENSE_COLOR_HEX[level]);
    assert.ok(packbagDefenseColor(level), `nome nível ${level}`);
  }
  // Fora da faixa satura nas pontas, igual a packbagDefenseColor.
  assert.equal(packbagDefenseColorHex(0), packbagDefenseColorHex(1));
  assert.equal(packbagDefenseColorHex(-3), packbagDefenseColorHex(1));
  assert.equal(packbagDefenseColorHex(99), packbagDefenseColorHex(10));
  assert.equal(packbagDefenseColorHex(3.9), packbagDefenseColorHex(3));
});

test('cores de defesa: níveis 1-4 sóbrios e escuros, nada de laranja', () => {
  for (let level = 1; level <= 4; level += 1) {
    const hex = packbagDefenseColorHex(level);
    const channels = rgb(hex);
    const { hue, sat, value } = hueSat(channels);
    assert.ok(value <= 0.34, `nível ${level} ${hex} escuro (value=${value.toFixed(2)})`);
    assert.ok(sat <= 0.55, `nível ${level} ${hex} sem saturação vibrante (sat=${sat.toFixed(2)})`);
    assert.ok(!isOrangeVibrant(channels), `nível ${level} ${hex} não é laranja vibrante`);
    assert.ok(!(hue >= 15 && hue <= 45 && sat > 0.35),
      `nível ${level} ${hex} fora do matiz laranja (hue=${hue.toFixed(0)})`);
  }
  // Identidade de cada tom sóbrio: preto, marinho (azul domina), verde
  // camuflado (verde domina), cinza (canais quase iguais).
  const [preta, marinho, verde, cinza] = [1, 2, 3, 4].map((l) => rgb(packbagDefenseColorHex(l)));
  assert.ok(Math.max(preta.r, preta.g, preta.b) <= 0x25, 'nível 1 preta');
  assert.ok(marinho.b > marinho.g && marinho.g > marinho.r, 'nível 2 azul marinho');
  assert.ok(verde.g > verde.r && verde.g > verde.b, 'nível 3 camuflado verde');
  assert.ok(Math.max(cinza.r, cinza.g, cinza.b) - Math.min(cinza.r, cinza.g, cinza.b) <= 8,
    'nível 4 camuflado cinza');
});

test('cores de defesa: vibrante só do nível 5 em diante', () => {
  for (let level = 5; level <= 10; level += 1) {
    const hex = packbagDefenseColorHex(level);
    const { hue, sat } = hueSat(rgb(hex));
    assert.ok(sat >= 0.6, `nível ${level} ${hex} vibrante (sat=${sat.toFixed(2)})`);
    assert.ok(hue <= 45 || hue >= 345, `nível ${level} ${hex} vermelho/laranja (hue=${hue.toFixed(0)})`);
  }
  assert.ok(isOrangeVibrant(rgb(packbagDefenseColorHex(8))), 'nível 8 laranja vibrante');
});

test('mina da Packbag: constantes canônicas exportadas', () => {
  assert.deepEqual(PACKBAG_MINE, { armSeconds: 0.8, triggerRadius: 2.2, maxArmed: 3, forward: 1.2 });
  assert.ok(Object.isFrozen(PACKBAG_MINE));
});

// Inspeciona os materiais do mesh retornado (THREE headless, como promete o
// cabeçalho de gear3d.js): papel do material vem do batch ou do próprio
// material memoizado.
function gearMaterials(group) {
  const out = [];
  group.traverse((node) => {
    if (!node.isMesh || !node.material?.color) return;
    out.push({
      role: node.userData?.gearBatchRole ?? node.material.userData?.gearBatchRole ?? null,
      hex: `#${node.material.color.getHexString()}`,
    });
  });
  return out;
}

test('gear nível 3 não veste a cor laranja do operativo', () => {
  const orange = '#ff7a00';
  for (const kind of ['vest', 'helmet', 'pack']) {
    const mats = gearMaterials(buildGearMesh(kind, 3, { vestColor: orange }));
    assert.ok(mats.length > 0, `${kind} tem meshes`);
    const piece = mats.filter((m) => m.role === 'plate' || m.role === 'fabric');
    assert.ok(piece.length > 0, `${kind} tem placa/tecido`);
    for (const m of piece) {
      assert.equal(m.hex, packbagDefenseColorHex(3),
        `${kind} ${m.role} camuflado verde do nível 3, não a paleta do operativo`);
    }
    for (const m of mats) {
      assert.notEqual(m.hex, orange, `${kind} ${m.role} sem laranja do operativo`);
      // O accent emissivo pequeno (LED/faixa) pode ficar; a peça, não.
      if (m.role !== 'glow') {
        assert.ok(!isOrangeVibrant(rgb(m.hex)), `${kind} ${m.role} ${m.hex} sem laranja vibrante`);
      }
    }
  }
});

test('gear segue o hex do nível em toda a faixa sóbria (e vibrante no 5+)', () => {
  for (const [kind, maxLevel] of [['vest', 4], ['helmet', 3], ['pack', 3]]) {
    for (let level = 1; level <= maxLevel; level += 1) {
      const piece = gearMaterials(buildGearMesh(kind, level, { vestColor: '#e86a17' }))
        .filter((m) => m.role === 'plate' || m.role === 'fabric');
      assert.ok(piece.length > 0, `${kind} nível ${level} tem placa/tecido`);
      for (const m of piece) {
        assert.equal(m.hex, packbagDefenseColorHex(level), `${kind} nível ${level} ${m.role}`);
      }
    }
  }
  // Silhueta satura no limite do gear, mas a cor do nível 5 já é o sinal
  // vibrante de poder.
  const plate5 = gearMaterials(buildGearMesh('vest', 5, { vestColor: '#16283f' }))
    .filter((m) => m.role === 'plate');
  assert.ok(plate5.length > 0);
  for (const m of plate5) assert.equal(m.hex, packbagDefenseColorHex(5));
});

test('guarda de fonte: placa do gear nasce do nível, não de vestColor', () => {
  const gear = read('../src/game3d/gear3d.js');
  assert.match(gear, /packbagDefenseColorHex\(level\)/);
  assert.doesNotMatch(gear, /gear\.plate\.\$\{vestColor\}/);
  assert.doesNotMatch(gear, /M\(vestColor/);
});
