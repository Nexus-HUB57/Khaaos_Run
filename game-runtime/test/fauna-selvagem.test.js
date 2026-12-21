// Khaaos Run — FAUNA SELVAGEM/DESTEMIDA (Lucas 2026-12-20 20:59
// "quando vi eles fugiam rs ... devem ser selvagens e instintivos";
// 21:00 "animais orquestrados por IA com Skills animais ... selvagens
// ... destemidos"). Nem presa que só foge, nem boneco parado:
// dedo-duro encara e denuncia antes de sumir, predador cerca e só
// quebra a caçada sob tiro muito perto, presa encurralada reage e
// quem fugiu volta e espreita.
import test from 'node:test';
import assert from 'node:assert/strict';

const { createBrain, createFaunaContext, SPECIES_AI, FAUNA_SKILLS } =
  await import('../src/game3d/faunaAI3d.js');
const { createFaunaState, stepFauna } = await import('../src/game3d/faunaGameplay3d.js');
const { buildWorldLayout } = await import('../src/game3d/layout3d.js');

const step = (brain, seconds, ctx) => {
  for (let t = 0; t < seconds; t += 1 / 30) brain.step(1 / 30, t, ctx);
};

test('skills animais: toda espécie tem repertório próprio', () => {
  for (const species of Object.keys(SPECIES_AI)) {
    assert.ok(FAUNA_SKILLS[species]?.length >= 2,
      `${species} sem skills documentadas`);
  }
  assert.ok(FAUNA_SKILLS.jackal.includes('cercar'));
  assert.ok(FAUNA_SKILLS.rat.includes('encarar-e-denunciar'));
  assert.ok(FAUNA_SKILLS.scorpion.includes('ferrao-encurralado'));
});

test('dedo-duro destemido: rato encara e denuncia a 10 m, só some sob pressão', () => {
  const rat = createBrain('rat', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 3 });
  step(rat, 1, createFaunaContext({ player: { x: 10, z: 0, noise: 1, posture: 'stand' } }));
  assert.notEqual(rat.state, 'flee', `rato fugiu ao avistar: ${rat.state}`);
  assert.equal(rat.state, 'investigate', 'encara/espreita em vez de fugir');
  assert.ok(rat.signal, 'denunciou o jogador encarando');
  // pressão real: jogador colado sprintando p/ cima → some
  const pressed = createBrain('rat', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 3 });
  step(pressed, 0.5, createFaunaContext({ player: { x: 4, z: 0, noise: 1.55, posture: 'stand' } }));
  assert.equal(pressed.state, 'flee', 'sob pressão real o dedo-duro some');
});

test('presa destemida: caranguejo/escorpião encaram, encurralados reagem', () => {
  const crab = createBrain('crab', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 5 });
  step(crab, 1, createFaunaContext({ player: { x: 8, z: 0, noise: 1, posture: 'stand' } }));
  assert.notEqual(crab.state, 'flee', `caranguejo fugiu ao avistar: ${crab.state}`);
  const scorpion = createBrain('scorpion', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 5 });
  step(scorpion, 1, createFaunaContext({ player: { x: 6, z: 0, noise: 1, posture: 'stand' } }));
  assert.notEqual(scorpion.state, 'flee', `escorpião fugiu ao avistar: ${scorpion.state}`);
  // encurralado: contato defensivo vira dano pela SSOT de gameplay
  const world = buildWorldLayout('555', 'Ckesalth');
  const fauna = createFaunaState({ seed: '555', scenarioId: 'Ckesalth', world });
  const sc = fauna.animals.find((a) => a.species === 'scorpion');
  let damage = null;
  for (let t = 0; t < 3 && !damage; t += 1 / 30) {
    const events = stepFauna(fauna, 1 / 30, {
      scenarioId: 'Ckesalth',
      ring: { x: 0, z: 0, radius: 380 },
      targets: [{ id: 'p', x: sc.x + 1.2, z: sc.z, noise: 1, posture: 'stand', concealment: 0 }],
    });
    damage = events.find((e) => e.type === 'predatorDamage' && e.species === 'scorpion');
  }
  assert.ok(damage && damage.damage > 0, 'escorpião encurralado ferroa');
});

test('predador destemido: chacal cerca de longe, cão segura sob tiro distante', () => {
  // chacal avista a 24 m (huntRadius novo) e entra em stalk cercando:
  // o ângulo em volta do jogador muda (órbita), não é reta de boneco
  const jackal = createBrain('jackal', { x: 24, z: 0, homeX: 24, homeZ: 0, seed: 2 });
  const a0 = Math.atan2(jackal.z, jackal.x);
  step(jackal, 3, createFaunaContext({ player: { x: 0, z: 0, noise: 1, posture: 'stand' } }));
  assert.equal(jackal.state, 'stalk', `chacal não caçou de longe: ${jackal.state}`);
  const a1 = Math.atan2(jackal.z, jackal.x);
  assert.ok(Math.abs(a1 - a0) > 0.15,
    `chacal não cercou (Δângulo ${(a1 - a0).toFixed(2)})`);
  assert.ok(Math.hypot(jackal.x, jackal.z) < 24, 'fechou distância cercando');
  // cão territorial: tiro a 25 m não espanta — segura e encara
  const dog = createBrain('dog', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 7 });
  step(dog, 1, createFaunaContext({ player: { x: 20, z: 0, noise: 1, posture: 'stand' } }));
  dog.step(1 / 30, 1.1, createFaunaContext({
    player: { x: 20, z: 0, noise: 1, posture: 'stand' },
    stimuli: [{ kind: 'shot', x: 25, z: 0, at: 1.1 }],
  }));
  assert.notEqual(dog.state, 'flee', `cão fugiu de tiro distante: ${dog.state}`);
});

test('quem fugiu volta e espreita (instinto, não some do mapa)', () => {
  const rat = createBrain('rat', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 11 });
  // pressão: jogador colado → foge
  step(rat, 0.5, createFaunaContext({ player: { x: 3, z: 0, noise: 1.55, posture: 'stand' } }));
  assert.equal(rat.state, 'flee');
  // jogador recua e fica quieto: rato volta a espreitar em vez de sumir
  let peeked = false;
  for (let t = 0; t < 8; t += 1 / 30) {
    rat.step(1 / 30, t, createFaunaContext({
      player: { x: rat.x + 18, z: rat.z, noise: 0.55, posture: 'stand' },
    }));
    if (rat.state === 'investigate') peeked = true;
  }
  assert.ok(peeked, 'rato voltou e espreitou depois da fuga');
});
