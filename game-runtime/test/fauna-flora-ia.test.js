// Khaaos Run — Fauna/Flora IA (2026-12-17): dedo-duro que denuncia,
// reação a tiro/anel/hazard, predador com telegrafia justa, flora que
// esconde (prefixo Low) e bind caça↔visual por POSIÇÃO (não só contagem).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBrain, createFaunaContext, ringAgitation, playerPerceptionFactor,
  propagateGroupFlee, FAUNA_ROLES, SPECIES_AI,
} from '../src/game3d/faunaAI3d.js';
import { floraCoverSpots, floraCoverIndex, floraCoverAt } from '../src/game3d/naturePlan.js';
import { faunaPlacements, buildFauna } from '../src/game3d/fauna3d.js';
import { getWorldLayout, KhaaosSim3D } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { buildScene } from '../src/game3d/world3d.js';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  bezierCurveTo() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, setTransform() {}, drawImage() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const step = (brain, seconds, ctx) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) brain.step(1 / 30, i / 30, ctx);
};

test('papéis: quarteto dedo-duro canônico + predador/presa/carniceiro', () => {
  for (const sp of ['rat', 'mosquito', 'locust', 'seagull']) {
    assert.equal(FAUNA_ROLES[sp], 'dedo-duro', `${sp} é dedo-duro canônico`);
  }
  assert.equal(FAUNA_ROLES.croc, 'predator');
  assert.equal(FAUNA_ROLES.shark, 'predator');
  assert.equal(FAUNA_ROLES.dog, 'territorial');
  assert.equal(FAUNA_ROLES.vulture, 'scavenger');
  for (const [sp, p] of Object.entries(SPECIES_AI)) {
    assert.ok(p.role, `${sp} tem papel de jogo`);
  }
});

test('agitação normalizada pelo anel 5× (380), não pelo legado 170', () => {
  assert.equal(ringAgitation(380, 380), 0);
  assert.ok(Math.abs(ringAgitation(190, 380) - 0.5) < 1e-9);
  assert.ok(ringAgitation(94, 380) > 0.7);
  assert.equal(ringAgitation(500, 380), 0, 'fora do anel inicial não negativiza');
});

test('percepção: sprint expõe, deitado no mato esconde', () => {
  const sprint = playerPerceptionFactor({ player: { noise: 1.55, posture: 'stand' } });
  const hidden = playerPerceptionFactor({ player: { noise: 0.55, posture: 'prone', concealment: 0.85 } });
  assert.ok(sprint > 1.4);
  assert.ok(hidden < 0.2, `escondido=${hidden}`);
  // rato detecta quem sprinta de longe e ignora quem está deitado no mato
  const mk = () => createBrain('rat', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 3 });
  const loud = mk();
  step(loud, 0.5, createFaunaContext({ player: { x: 16, z: 0, noise: 1.55, posture: 'stand' } }));
  assert.equal(loud.state, 'flee');
  assert.ok(loud.signal, 'dedo-duro denuncia quem detecta');
  assert.equal(loud.signal.kind, 'dedo-duro');
  const quiet = mk();
  step(quiet, 0.5, createFaunaContext({ player: { x: 16, z: 0, noise: 0.55, posture: 'prone', concealment: 0.85 } }));
  assert.notEqual(quiet.state, 'flee');
  assert.equal(quiet.signal, null, 'sem detecção, sem denúncia');
});

test('tiro espanta e denuncia; silenciador alcança menos', () => {
  const loc = createBrain('locust', { x: 20, z: 0, homeX: 20, homeZ: 0, seed: 2 });
  loc.step(1 / 30, 1, createFaunaContext({
    player: { x: 300, z: 0 },
    stimuli: [{ kind: 'shot', x: 26, z: 0, at: 1 }],
  }));
  assert.ok(loc.panic > 0.5, `pânico=${loc.panic}`);
  assert.equal(loc.signal?.cause, 'shot');
  const ratFar = createBrain('rat', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 4 });
  ratFar.step(1 / 30, 1, createFaunaContext({
    player: { x: 300, z: 0 }, camX: 0, camZ: 0,
    stimuli: [{ kind: 'shot', x: 60, z: 0, at: 1, silenced: true }],
  }));
  assert.equal(ratFar.panic, 0, 'tiro silenciado a 60 m não espanta');
  const ratLoud = createBrain('rat', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 4 });
  ratLoud.step(1 / 30, 1, createFaunaContext({
    player: { x: 300, z: 0 }, camX: 0, camZ: 0,
    stimuli: [{ kind: 'shot', x: 60, z: 0, at: 1 }],
  }));
  assert.ok(ratLoud.panic > 0.3, 'tiro alto a 60 m espanta');
  assert.equal(ratLoud.state, 'flee');
  assert.ok(ratLoud.panicX === 60, 'foge DA origem do tiro');
});

test('anel/hazard: fauna foge para dentro do seguro', () => {
  const rat = createBrain('rat', { x: 300, z: 0, homeX: 300, homeZ: 0, seed: 9 });
  step(rat, 3, createFaunaContext({
    player: { x: 0, z: 0 }, ring: { x: 0, z: 0, radius: 200 },
  }));
  // 2026-12-19 fauna no ring: sem teleporte de clamp — viaja à velocidade
  // própria (antes o lar arrastava 2%/tick e x<220 em 3 s era arrasto)
  assert.ok(rat.x < 290, `rato fugindo p/ dentro: x=${rat.x}`);
  step(rat, 25, createFaunaContext({
    player: { x: 0, z: 0 }, ring: { x: 0, z: 0, radius: 200 },
  }));
  assert.ok(Math.hypot(rat.x, rat.z) <= 200, `rato escapou do anel: x=${rat.x}`);
});

test('predador telegrafa antes de morder (stalk → strike → contato)', () => {
  const croc = createBrain('croc', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 5 });
  const states = [];
  let contactAt = null;
  for (let i = 0; i < 30 * 12; i++) {
    croc.step(1 / 30, i / 30, createFaunaContext({ player: { x: 14, z: 0, noise: 1 } }));
    if (states[states.length - 1] !== croc.state) states.push(croc.state);
    if (croc.predatorContact && contactAt === null) contactAt = i / 30;
  }
  assert.deepEqual(states.slice(0, 2), ['stalk', 'strike']);
  assert.ok(contactAt > 2, `contato só após telegrafia+aproximação: ${contactAt}s`);
});

test('tubarão persegue dentro do anel marítimo 5×, sem congelar nem invadir', () => {
  const shark = createBrain('shark', {
    x: 520, z: 0, homeX: 0, homeZ: 0, seed: 2, ringMin: 458, ringMax: 599,
  });
  step(shark, 4, createFaunaContext({ player: { x: 500, z: 0, noise: 1 } }));
  const r = Math.hypot(shark.x, shark.z);
  assert.ok(r >= 458 && r <= 599, `raio no anel do mar: ${r}`);
  assert.ok(Math.hypot(shark.x - 520, shark.z) > 1, 'tubarão se moveu (não congelou)');
});

test('alarme cruza espécies: rato denuncia, gafanhoto espanta', () => {
  const rat = createBrain('rat', { x: 0, z: 0, homeX: 0, homeZ: 0, seed: 3 });
  rat.step(1 / 30, 1, createFaunaContext({
    player: { x: 300, z: 0 }, camX: 0, camZ: 0,
    stimuli: [{ kind: 'shot', x: 5, z: 0, at: 1 }],
  }));
  const loc = createBrain('locust', { x: 8, z: 0, homeX: 8, homeZ: 0, seed: 2 });
  propagateGroupFlee([rat, loc], 18);
  assert.ok(loc.groupAlert > 0.2, `groupAlert=${loc.groupAlert}`);
  assert.ok(loc.panic > 0, 'pânico propagado entre espécies');
});

test('flora funcional: cobertura do prefixo Low por postura/ruído', () => {
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const layout = getWorldLayout('555', id);
    const spots = floraCoverSpots(layout, resolveScenario(id));
    assert.ok(spots.length >= 20, `${id}: pontos de cobertura=${spots.length}`);
    const idx = floraCoverIndex(spots);
    const bush = spots.find((s) => s.kind !== 'canopy') ?? spots[0];
    const prone = floraCoverAt(idx, bush.x, bush.z, { posture: 'prone', noise: 0.4 });
    const sprint = floraCoverAt(idx, bush.x, bush.z, { posture: 'stand', noise: 1.6 });
    const firing = floraCoverAt(idx, bush.x, bush.z, { posture: 'prone', noise: 0.4, firing: true });
    assert.ok(prone > 0.6, `${id}: deitado no mato esconde (${prone})`);
    assert.ok(sprint < prone * 0.5, `${id}: sprint em pé anula o mato (${sprint})`);
    assert.ok(firing < prone * 0.4, `${id}: atirar denuncia (${firing})`);
    assert.equal(floraCoverAt(idx, bush.x + 400, bush.z + 400, { posture: 'prone' }), 0);
  }
});

test('bind caça↔visual fecha no Low nos 5 mundos (contagem bindável)', () => {
  const need = { CIGKV: { rat: 6, locust: 3 }, Barburhen: { rat: 6 },
    Priadus: { croc: 3 }, Ckesalth: { scorpion: 4, locust: 3 }, Arukheea: { crab: 4 } };
  for (const [id, species] of Object.entries(need)) {
    const layout = getWorldLayout('555', id);
    const plan = faunaPlacements(layout, id, { density: 0.7 });
    for (const [sp, n] of Object.entries(species)) {
      const bindable = plan.items.filter((i) => i.kind === sp && !i.showcase && !i.band).length;
      assert.ok(bindable >= n, `${id}/${sp}: bindável Low=${bindable} < caça=${n}`);
    }
  }
});

test('bind por posição: mesh amarrado fica na pose da sim após o animator', () => {
  const { scene } = buildScene('FF-BIND', 'Barburhen', null, 'low');
  const fauna = scene.userData.fauna;
  assert.ok(fauna, 'fauna construída');
  const ga = { id: 'game-rat-0', species: 'rat', x: 40, z: -25, yaw: 1.2, alive: true,
    alert: 0.8, state: 'flee', brain: { speed: 3, alert: 0.8, state: 'flee' } };
  fauna.bindGameAnimals([ga]);
  fauna.syncFromSim([ga]);
  const mesh = fauna.meshById.get('game-rat-0');
  assert.ok(mesh, 'mesh bindado');
  assert.equal(mesh.userData.simDriven, true);
  for (const fn of fauna.animators) fn(1 / 30, 1);
  assert.ok(Math.abs(mesh.position.x - 40) < 1e-6, `x=${mesh.position.x} (animator não sobrescreve a sim)`);
  assert.ok(Math.abs(mesh.position.z + 25) < 1e-6, `z=${mesh.position.z}`);
});

test('sim: dedo-duro emite faunaSignal e tiro vira estímulo', () => {
  const sim = new KhaaosSim3D({ seed: 'FF-1', botCount: 0, scenarioId: 'CIGKV' });
  sim.start();
  sim.trainT = null;
  sim.combatLockedUntil = 0;
  const rat = sim.gameAnimals.find((a) => a.species === 'rat');
  sim.player.x = rat.x + 5;
  sim.player.z = rat.z;
  sim.player.trainOnboard = false;
  // invariante (destemido, Lucas 2026-12-20): denunciou E reagiu —
  // jogador parado/quieto a 5 m: o rato encara/espreita (investigate)
  // em vez de fugir ao avistar; fuga sob pressão é travada em
  // fauna-selvagem.test.js. O que não pode é não reagir.
  let reacted = false;
  for (let i = 0; i < 60; i++) {
    sim.step({}, 1 / 30);
    if (rat.state === 'flee' || rat.state === 'investigate') reacted = true;
  }
  const events = sim.consumeEvents();
  assert.ok(events.some((e) => e.type === 'faunaSignal' && e.species === 'rat'),
    'rato denunciou o jogador na sim');
  assert.ok(reacted, 'rato reagiu ao jogador próximo (encarou ou fugiu)');
  // tiro perto de outro rato espanta via estímulo (emit intercepta shot)
  const rat2 = sim.gameAnimals.filter((a) => a.species === 'rat')[1];
  const before = rat2.brain.panic;
  sim.emit('shot', { owner: 'player', weapon: 'm4', x: rat2.x + 8, z: rat2.z, silenced: false });
  sim.step({}, 1 / 30);
  assert.ok(rat2.brain.panic > before, `pânico pós-tiro=${rat2.brain.panic}`);
});
