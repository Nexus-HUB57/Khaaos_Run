// Khaaos Run — PARIDADE ONLINE DA FAUNA (2026-12-18): a fauna de gameplay
// (dedo-duro/predador/presa) era só offline; online cada cliente rodava
// cérebros visuais locais sem autoridade. Agora sim (sim3d) e sala
// (room3d) consomem a MESMA SSOT pura (faunaGameplay3d): spawn
// determinístico pela seed, cérebro por função reagindo ao humano mais
// próximo, denúncia roteada ao denunciado + rivais, predador que telegrafa
// e morde pelo funil da sala, caça por bala com carne no loot e snapshot
// serializável que o cliente interpola e amarra nos meshes existentes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KhaaosSim3D, getWorldLayout } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import {
  createFaunaState, stepFauna, faunaSnapshot, queueFaunaSoundStimulus,
  actorFaunaProfile, FAUNA_SIGNAL_HEAR_M,
} from '../src/game3d/faunaGameplay3d.js';
import { NetClient3D } from '../src/game3d/net3d.js';
import { disembarcarSala } from './helpers/zuProtocolo.js';
import { readFileSync } from 'node:fs';

const DT = 1 / 20;
const idle = (seq, over = {}) => ({
  seq, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, ads: false,
  sprint: false, jump: false, interact: false, reload: false,
  medkit: false, throw: false, gloo: false, crouch: false, slot: 0, ...over,
});

function startedRoom(scenarioId, { seed = 'FAUNA-ONLINE', humans = 2 } = {}) {
  const room = new MatchRoom3D({ id: 'fauna-test', seed, capacity: 16, botFill: 0, scenarioId });
  for (let i = 0; i < humans; i++) room.addPlayer(`p${i + 1}`, `JOGADOR-${i + 1}`);
  assert.ok(room.start('p1', 'belt'));
  disembarcarSala(room, 'p1'); // protocolo ZU cumprido: combate liberado
  room.snapshot('p1'); room.snapshot('p2'); // drena eventos do start
  return room;
}

test('fauna online: spawn idêntico sim↔sala nos 5 mundos (mesma seed)', () => {
  const expected = {
    // 2026-12-19 fauna no ring: contagens até o bind visual no Low +
    // chacal/cão de gameplay (antes 9/6/3/7/4, agrupados em 2 spots)
    CIGKV: 15, Barburhen: 20, Priadus: 9, Ckesalth: 12, Arukheea: 8, // 2026-12-21: = visual Low, todo terrestre atingivel
  };
  for (const [id, count] of Object.entries(expected)) {
    const sim = new KhaaosSim3D({ seed: 'PARIDADE-7', botCount: 0, scenarioId: id });
    const room = new MatchRoom3D({ id: 't', seed: 'PARIDADE-7', capacity: 16, botFill: 0, scenarioId: id });
    room.addPlayer('p1', 'UM');
    assert.deepEqual(room.snapshot('p1').gameAnimals, [], `${id}: lobby sem fauna`);
    room.start('p1', 'belt');
    const pick = (list) => list.map((a) => [a.id, a.species, a.x, a.z, a.life, a.r]);
    assert.equal(room.gameAnimals.length, count, `${id}: contagem de caça`);
    assert.deepEqual(pick(room.gameAnimals), pick(sim.gameAnimals),
      `${id}: mesmos animais (id/espécie/posição/vida) online e offline`);
    // snapshot da sala = snapshot da sim no nascimento (contrato único)
    assert.deepEqual(room.snapshot('p1').gameAnimals, sim.snapshot().gameAnimals,
      `${id}: snapshot de fauna idêntico sim↔sala`);
  }
});

test('fauna SSOT: determinística por seed (mesmos passos ⇒ mesma trajetória)', () => {
  const run = (seed) => {
    const world = getWorldLayout(seed, 'CIGKV');
    const state = createFaunaState({ seed, scenarioId: 'CIGKV', world });
    const target = {
      id: 'p1', x: state.animals[0].x + 6, z: state.animals[0].z,
      alive: true, moving: true,
    };
    const events = [];
    for (let i = 0; i < 600; i++) {
      if (i === 100) queueFaunaSoundStimulus(state, 'shot', { x: target.x, z: target.z, weapon: 'm4' });
      events.push(...stepFauna(state, 1 / 30, {
        scenarioId: 'CIGKV',
        ring: { x: 0, z: 0, radius: 380 - i * 0.2 },
        targets: [actorFaunaProfile(target)],
      }));
    }
    return { snap: faunaSnapshot(state), types: events.map((e) => e.type) };
  };
  const a = run('DET-1'), b = run('DET-1'), c = run('DET-2');
  assert.deepEqual(a, b, 'mesma seed + mesmos passos = trajetória idêntica');
  assert.notDeepEqual(a.snap, c.snap, 'seed diferente = fauna diferente');
  assert.ok(a.types.includes('faunaSignal'), 'dedo-duro denunciou no caminho');
  // snapshot é JSON puro e enxuto (banda: ≤12 animais arredondados)
  const bytes = JSON.stringify(a.snap).length;
  assert.ok(bytes < 3400, // 15 animais (antes 11) + wounded/maxLife p/ audio ancorado
     `snapshot de fauna enxuto: ${bytes} bytes`);
  assert.deepEqual(JSON.parse(JSON.stringify(a.snap)), a.snap);
});

test('fauna online: dedo-duro denuncia p/ o denunciado e p/ rival no raio', () => {
  const room = startedRoom('CIGKV');
  const rat = room.gameAnimals.find((a) => a.species === 'rat');
  const p1 = room.humans.get('p1'), p2 = room.humans.get('p2');
  p1.x = rat.x + 5; p1.z = rat.z; p1.y = 0;
  p2.x = rat.x + 40; p2.z = rat.z; p2.y = 0; // dentro do raio de audição
  for (let i = 0; i < 40; i++) room.tick(DT);
  const sig1 = room.snapshot('p1').events.filter((e) => e.type === 'faunaSignal');
  const sig2 = room.snapshot('p2').events.filter((e) => e.type === 'faunaSignal');
  assert.ok(sig1.length >= 1, 'denunciado recebe o aviso');
  assert.equal(sig1[0].denouncedSelf, true);
  assert.equal(sig1[0].targetId, 'p1');
  assert.ok(sig2.length >= 1, 'rival próximo recebe a denúncia (intel)');
  assert.equal(sig2[0].denouncedSelf, false);
  assert.equal(sig2[0].targetId, 'p1');
  assert.ok(Number.isFinite(sig2[0].targetX), 'intel carrega a posição denunciada');
  // o animal autoritativo se moveu e o snapshot reflete a sala
  const snapRat = room.snapshot('p1').gameAnimals.find((a) => a.id === rat.id);
  assert.ok(Math.abs(snapRat.x - rat.x) < 0.01 && Math.abs(snapRat.z - rat.z) < 0.01);
  // rival longe demais não ouve
  const room2 = startedRoom('CIGKV', { seed: 'FAUNA-LONGE' });
  const rat2 = room2.gameAnimals.find((a) => a.species === 'rat');
  const q1 = room2.humans.get('p1'), q2 = room2.humans.get('p2');
  q1.x = rat2.x + 5; q1.z = rat2.z; q1.y = 0;
  q2.x = rat2.x + FAUNA_SIGNAL_HEAR_M + 60; q2.z = rat2.z; q2.y = 0;
  for (let i = 0; i < 40; i++) room2.tick(DT);
  assert.equal(
    room2.snapshot('p2').events.filter((e) => e.type === 'faunaSignal').length, 0,
    'fora do raio de audição, sem denúncia');
});

test('fauna online: tiro autoritativo espanta a presa (estímulo sonoro)', () => {
  const room = startedRoom('Barburhen', { humans: 1 });
  const rat = room.gameAnimals.find((a) => a.species === 'rat');
  const p1 = room.humans.get('p1');
  p1.x = rat.x + 18; p1.z = rat.z; p1.y = 0;
  const panicBefore = rat.brain.panic;
  // atira para longe do rato (yaw oposto): o som, não a bala, espanta
  room.input('p1', idle(1, { fire: true, yaw: Math.PI / 2, pitch: 0.2 }));
  room.tick(DT);
  room.tick(DT);
  assert.ok(rat.brain.panic > panicBefore,
    `pânico pós-tiro online=${rat.brain.panic} (antes ${panicBefore})`);
});

test('fauna online: predador telegrafa e morde pelo funil da sala', () => {
  const room = startedRoom('Priadus', { seed: 'FAUNA-PRED', humans: 1 });
  const croc = room.gameAnimals.find((a) => a.species === 'croc');
  const p1 = room.humans.get('p1');
  p1.x = croc.x + 6; p1.z = croc.z; p1.y = 0;
  const life0 = p1.life;
  let telegraphs = 0, fears = 0;
  for (let i = 0; i < 20 * 15; i++) {
    room.tick(DT);
    const ev = room.snapshot('p1').events;
    telegraphs += ev.filter((e) => e.type === 'predatorTelegraph').length;
    fears += ev.filter((e) => e.type === 'predatorFear').length;
    // mantém o operativo ao alcance do bote (o jacaré persegue de verdade)
    p1.x = croc.x + 2; p1.z = croc.z; p1.y = 0;
  }
  assert.ok(telegraphs >= 1, 'telegrafia antes do bote (justiça)');
  assert.ok(fears >= 1, 'fear event p/ o alvo');
  assert.ok(p1.life < life0, `mordida autoritativa: vida ${life0} → ${p1.life}`);
});

test('fauna online: bala abate, carne entra no loot e snapshot marca morto', () => {
  const room = startedRoom('CIGKV', { seed: 'FAUNA-CACA', humans: 1 });
  const rat = room.gameAnimals.find((a) => a.species === 'rat');
  const p1 = room.humans.get('p1');
  p1.x = rat.x + 3; p1.z = rat.z; p1.y = 0;
  let seq = 0;
  for (let i = 0; i < 90 && rat.alive; i++) {
    const dx = rat.x - p1.x, dz = rat.z - p1.z;
    room.input('p1', idle(++seq, {
      fire: true, ads: true,
      yaw: Math.atan2(-dx, -dz),
      pitch: Math.atan2(-1.12, Math.hypot(dx, dz)),
    }));
    room.tick(DT);
  }
  assert.equal(rat.alive, false, 'rato abatido pela bala autoritativa');
  const meat = room.loot.find((i) => i.id === `meat-${rat.id}`);
  assert.ok(meat && meat.active && meat.kind === 'consumable' && meat.consumableId === 'food',
    'carne no loot da sala (coletável pelo caminho normal)');
  const ev = room.snapshot('p1').events;
  assert.ok(ev.some((e) => e.type === 'animalKill' && e.id === rat.id), 'animalKill p/ o caçador');
  const snapRat = room.snapshot('p1').gameAnimals.find((a) => a.id === rat.id);
  assert.equal(snapRat.alive, false, 'snapshot marca morto (mesh some em todos)');
});

test('fauna cliente: wiring view/HUD/sync consome a fauna autoritativa', () => {
  // online3d/main3d têm bootstrap DOM no import (não importáveis em Node) —
  // contrato de fonte, mesmo padrão de zu-convoy-startmatch.test.js. O
  // comportamento (snapshot/interpolação) é provado nos testes acima/abaixo.
  const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
  const online = read('src/game3d/online3d.js');
  assert.match(online, /this\.gameAnimals = \[\]; \/\/ Fauna de gameplay autoritativa/,
    'view nasce com gameAnimals (bind do main3d enxerga a lista)');
  assert.match(online, /if \(s\.gameAnimals\) this\.gameAnimals = s\.gameAnimals;/,
    'applySnapshot carrega a fauna da sala');
  assert.match(online, /case 'faunaSignal':.*denouncedSelf/s,
    'queueEvent traduz denunciado eu/rival');
  const main = read('src/game3d/main3d.js');
  assert.match(main, /denunciaram um operativo próximo/,
    'HUD distingue intel de rival do aviso próprio');
  assert.match(main, /fauna\.bindGameAnimals\?\.\(this\.sim\.gameAnimals\)/,
    'bind caça↔visual consome sim.gameAnimals (offline e view online)');
  const fauna3d = read('src/game3d/fauna3d.js');
  assert.match(fauna3d, /ga\.speed \?\? ga\.brain\?\.speed/,
    'sync usa speed do snapshot online (marcha do mesh autoritativo)');
  const chunks = JSON.parse(read('vite.game-chunks.json'));
  assert.equal(chunks['faunaGameplay3d.js'], 'game-pack-01',
    'módulo no pack de quem importa (sim/naturePlan/combat) — pack-02 criaria ciclo pack-01⇄pack-02');
});

test('fauna cliente: interpolação de rede suaviza a fauna entre snapshots', () => {
  const net = Object.create(NetClient3D.prototype);
  const animal = (x, yaw) => ({
    id: 'game-rat-0', species: 'rat', x, y: 0, z: 0, yaw, alive: true,
  });
  const now = performance.now();
  net.buffer = [
    { snapshot: { gameAnimals: [animal(0, 0)] }, receivedAt: now - 200 },
    { snapshot: { gameAnimals: [animal(10, Math.PI / 2)] }, receivedAt: now },
  ];
  const view = net.interpolate(100);
  const [rat] = view.gameAnimals;
  assert.ok(rat.x > 0 && rat.x < 10, `x interpolado entre snapshots: ${rat.x}`);
  assert.ok(rat.yaw > 0 && rat.yaw < Math.PI / 2, `yaw pelo arco curto: ${rat.yaw}`);
});
