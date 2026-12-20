// Barburhen end to end (Lucas 2026-12-20): "cada detalhe característico
// presente, cidade fantasma assustadora e sombria, animais famintos e
// perigosos pelo caminho" + auditoria contra o cânone. Trava os gaps que
// a auditoria achou (relatório AUDITORIA_BARBURHEN_END_TO_END.md):
//   1. inventário canônico presente (8 spawns Industrial, 2 hospitais,
//      3 delegacias, 10 snipers, 5 tanques, 2 bunkers, 15 ZEX);
//   2. cão raivoso e chacal faminto CAÇAM e MORDEM com telegrafia
//      (antes: nunca mordiam — predator era só jacaré/tubarão);
//   3. tiro perto quebra a caçada (perigoso, não injusto);
//   4. sinalização canônica legível: HOSPITAL/DELEGACIA/SHOPPING
//      SAQUEADO/FARMÁCIA com nome do cânone + emblema oficial.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { createBrain, createFaunaContext, SPECIES_AI } from '../src/game3d/faunaAI3d.js';
import { CANONICAL_SIGN_LABELS, canonicalSignTexture } from '../src/game3d/textures3d.js';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
  bezierCurveTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

const layout = getWorldLayout(555, 'Barburhen');

test('inventário canônico de Barburhen presente no layout (seed 555)', () => {
  assert.equal(layout.spawnPoints.length, 8, '8 spawns');
  assert.ok(layout.spawnPoints.every((s) => s.sector === 'Industrial'),
    'spawns só no Industrial (cânone)');
  const byType = (t) => layout.structures.filter((s) => s.canonicalType === t);
  assert.equal(byType('hospital').length, 2, '2 hospitais');
  assert.equal(byType('police').length, 3, '3 delegacias');
  assert.equal(byType('sniper').length, 10, '10 postos de sniper');
  assert.equal(layout.terminals.length, 15, '15 terminais ZEX');
  assert.deepEqual(
    [...new Set(layout.terminals.map((t) => t.sector))].sort(),
    ['Estação', 'Industrial', 'Parque', 'Urbano'],
    'ZEX nos 4 setores canônicos');
});

function hunt(species, playerX, seconds = 14) {
  const brain = createBrain(species, { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 7 });
  const states = [];
  let contactAt = null;
  for (let i = 0; i < 30 * seconds; i++) {
    brain.step(1 / 30, i / 30, createFaunaContext({ player: { x: playerX, z: 0, noise: 1 } }));
    if (states[states.length - 1] !== brain.state) states.push(brain.state);
    if (brain.predatorContact && contactAt === null) contactAt = i / 30;
  }
  return { brain, states, contactAt };
}

test('cão raivoso caça e morde com telegrafia (faminto e perigoso)', () => {
  assert.equal(SPECIES_AI.dog.predator, true);
  assert.ok(SPECIES_AI.dog.biteDamage >= 5, 'mordida que o jogador sente');
  const { states, contactAt } = hunt('dog', 15);
  assert.deepEqual(states.slice(0, 2), ['stalk', 'strike'],
    `telegrafia antes do bote: ${states.join('→')}`);
  assert.ok(contactAt !== null && contactAt > 1,
    `contato só após observar+aproximar: ${contactAt}s`);
});

test('chacal faminto observa mais tempo e morde (hero de Barburhen)', () => {
  assert.equal(SPECIES_AI.jackal.predator, true);
  assert.ok(SPECIES_AI.jackal.telegraph > SPECIES_AI.dog.telegraph,
    'chacal observa antes do bote (assombração)');
  const { states, contactAt } = hunt('jackal', 14);
  assert.deepEqual(states.slice(0, 2), ['stalk', 'strike'],
    `telegrafia antes do bote: ${states.join('→')}`);
  assert.ok(contactAt !== null && contactAt > 1.5,
    `contato só após telegrafia longa: ${contactAt}s`);
});

test('tiro perto quebra a caçada do canídeo (perigoso, não injusto)', () => {
  const dog = createBrain('dog', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 7 });
  for (let i = 0; i < 30; i++) {
    dog.step(1 / 30, i / 30, createFaunaContext({ player: { x: 15, z: 0, noise: 1 } }));
  }
  assert.equal(dog.state, 'stalk', 'caçando antes do tiro');
  dog.step(1 / 30, 1.1, createFaunaContext({
    player: { x: 15, z: 0, noise: 1 },
    stimuli: [{ kind: 'shot', x: 8, z: 0, at: 1.1 }],
  }));
  assert.equal(dog.state, 'flee', `tiro perto espanta o cão: ${dog.state}`);
});

test('sinalização canônica legível com emblema oficial na cena Low', () => {
  for (const label of CANONICAL_SIGN_LABELS) {
    const tex = canonicalSignTexture(label);
    assert.equal(tex.userData.krOfficialEmblem, true, `${label}: emblema oficial`);
  }
  const { scene } = buildScene(555, 'Barburhen', null, 'low');
  const signs = {};
  scene.traverse((o) => {
    if (o.name?.startsWith('barburhen-sign-')) {
      const label = o.name.slice('barburhen-sign-'.length);
      signs[label] = (signs[label] ?? 0) + 1;
      assert.equal(o.userData.krLogoSign, true, `${label}: placa com emblema`);
      assert.equal(o.material?.map?.userData?.krOfficialEmblem, true,
        `${label}: textura carrega o emblema oficial`);
    }
  });
  assert.equal(signs.HOSPITAL, 2, '2 placas de hospital');
  assert.equal(signs.DELEGACIA, 3, '3 placas de delegacia');
  assert.equal(signs['SHOPPING SAQUEADO'], 1, 'shopping saqueado nomeado');
  assert.equal(signs['FARMÁCIA'], 1, 'farmácia nomeada');
});
