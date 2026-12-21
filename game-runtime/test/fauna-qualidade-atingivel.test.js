// Veredito Lucas 2026-12-21: animais artificiais/sem forma, chuva acida
// com riscos pretos, terrestres nao atingiveis, audio nao ancorado.
// Este teste trava as 4 correcoes com medicao, nao adjetivo.
import test from 'node:test';
import assert from 'node:assert/strict';

const ctx2d = { fillStyle: '', strokeStyle: '', lineWidth: 1, fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {}, bezierCurveTo() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, fillText() {}, setTransform() {}, drawImage() {}, measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }), putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };

const THREE = await import('three');
const { buildScene } = await import('../src/game3d/world3d.js');
const { spawnGameAnimals, damageGameAnimal } = await import('../src/game3d/faunaGameplay3d.js');
const { faunaCallForAnimal } = await import('../src/game3d/ambience3d.js');
const fs = await import('node:fs');

function speciesBox(world, species) {
  const { scene } = buildScene(555, world, null, 'low');
  const fauna = scene.userData.fauna;
  const mesh = fauna.group.children.find((c) => c.userData?.species === species && c.userData?.showcase)
    ?? fauna.group.children.find((c) => c.userData?.species === species);
  assert.ok(mesh, `${world}/${species} existe`);
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3());
  return { mesh, fauna, w: size.x, h: size.y, l: size.z };
}

test('canideos em tamanho natural perceptivel (nao o bicho pequeno da foto)', () => {
  const jackal = speciesBox('Barburhen', 'jackal');
  assert.ok(jackal.h >= .62, `chacal altura ${jackal.h.toFixed(2)} >= .62`);
  assert.ok(jackal.l >= 1.0, `chacal comprimento ${jackal.l.toFixed(2)} >= 1.0`);
  const dog = speciesBox('Barburhen', 'dog');
  assert.ok(dog.h >= .8, `cao altura ${dog.h.toFixed(2)} >= .80`);
  assert.ok(dog.l >= 1.3, `cao comprimento ${dog.l.toFixed(2)} >= 1.3`);
  const croc = speciesBox('Priadus', 'croc');
  assert.ok(croc.l >= 2.3 && croc.w >= .8, `jacare ${croc.l.toFixed(2)}x${croc.w.toFixed(2)}`);
});

test('todo terrestre visual no Low e de gameplay (atingivel, vitrine inclusa)', () => {
  for (const world of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const { scene } = buildScene(555, world, null, 'low');
    const fauna = scene.userData.fauna;
    const state = { gameAnimals: spawnGameAnimals({ seed: 555, scenarioId: world }) };
    fauna.bindGameAnimals(state.gameAnimals);
    const HUNT = new Set(state.gameAnimals.map((a) => a.species));
    const huntable = fauna.group.children.filter((c) => HUNT.has(c.userData?.species) && !c.userData?.band);
    const bound = huntable.filter((c) => c.userData?.gameId != null);
    assert.equal(bound.length, huntable.length,
      `${world}: ${bound.length}/${huntable.length} terrestres amarrados`);
    const showcaseBound = huntable.filter((c) => c.userData?.showcase && c.userData?.gameId != null);
    assert.ok(showcaseBound.length >= 1, `${world}: vitrine atingivel`);
  }
});

test('ferido reage por instinto e pode ser afugentado', () => {
  const state = { gameAnimals: spawnGameAnimals({ seed: 555, scenarioId: "Barburhen" }), events: [], stimuli: [], stimulusSeq: 0 };
  const dog = state.gameAnimals.find((a) => a.species === 'dog');
  const owner = { x: dog.x + 10, z: dog.z };
  // ferimento leve: predador nao foge de imediato (mais perigoso)
  damageGameAnimal(state, dog, 5, owner);
  assert.ok(dog.wounded && dog.life > 0);
  assert.ok(dog.brain.panic < 1, 'predador levemente ferido nao entra em panico total');
  // ferimento grave: recua/afugenta
  damageGameAnimal(state, dog, dog.life - 5, owner);
  assert.equal(dog.brain.panic, 1, 'gravemente ferido foge (afugentavel)');
  const rat = state.gameAnimals.find((a) => a.species === 'rat');
  damageGameAnimal(state, rat, 3, owner);
  assert.equal(rat.brain.panic, 1, 'presa ferida foge na hora');
});

test('chuva acida sem risco preto: gota clara, curta, clamp e nevoa', () => {
  const hazards = fs.readFileSync(new URL('../src/game3d/hazards3d.js', import.meta.url), 'utf8');
  assert.ok(hazards.includes('acidMist'), 'nevoa corrosiva existe');
  assert.ok(!hazards.includes('endColor: [.24, .52, .2]'), 'sem extremo escuro antigo');
  assert.ok(hazards.includes('color: [.66, .96, .4]'), 'gota verde-acido luminosa');
  const particles = fs.readFileSync(new URL('../src/game3d/particles3d.js', import.meta.url), 'utf8');
  assert.ok(particles.includes('clamp(aSize'), 'ponto perto da camera com clamp');
});

test('audio ancorado: especie+estado escolhe chamada, idle cala', () => {
  assert.equal(faunaCallForAnimal({ species: 'jackal', state: 'stalk', alive: true }).call, 'jackalGrowl');
  assert.equal(faunaCallForAnimal({ species: 'dog', state: 'strike', alive: true }).call, 'dogBark');
  assert.equal(faunaCallForAnimal({ species: 'rat', state: 'signal', alert: .8, alive: true }).call, 'ratSqueak');
  assert.equal(faunaCallForAnimal({ species: 'vulture', state: 'descend', alive: true }).call, 'vultureScreech');
  assert.equal(faunaCallForAnimal({ species: 'jackal', state: 'idle', alert: 0, alive: true }), null);
  assert.equal(faunaCallForAnimal({ species: 'dog', state: 'strike', alive: false }), null);
});
