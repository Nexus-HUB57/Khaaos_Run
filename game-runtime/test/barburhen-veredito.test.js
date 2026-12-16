// Veredito do Lucas no moto g(100), BUILD d197a72 (2026-12-14):
// "A chuva cai em todo o território, porém deve cair apenas na área de
// risco (círculo fora da Safe Zone). O som da chuva ainda está um pouco
// irritante, um chiado constante e alto, precisa ser equalizado. As
// construções com aspectos regulares, lisos, sem detalhes envelhecidos.
// A fauna não presente. Flora regular ainda sem textura, mas aceitável."
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout, KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { acidRainExposureAt, acidRainDropOutside } from '../src/game3d/hazards3d.js';
import { ghostTownPlacements } from '../src/game3d/barburhenGhostTown3d.js';
import { faunaPlacements } from '../src/game3d/fauna3d.js';
import { AmbienceEngine, RAIN_EQ, WORLD_AMBIENCE } from '../src/game3d/ambience3d.js';
import { trainRoute, platformSlotPose, seedHashOf } from '../src/shared/zuTrain.js';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const SEED = 'CIGKV-3D-01';
const layout = getWorldLayout(SEED, 'Barburhen');
const spawn = layout.playerSpawn;
const RING = { x: 0, z: 0, radius: 380 };

test('chuva ácida: exposição zero dentro da Safe Zone, cheia na área de risco', () => {
  assert.equal(acidRainExposureAt(spawn.x, spawn.z, RING), 0, 'spawn (332 m) dentro do anel: sem chuva');
  assert.equal(acidRainExposureAt(0, 0, RING), 0, 'centro seguro');
  assert.equal(acidRainExposureAt(430, 0, RING), 1, 'fora do círculo: exposição cheia');
  const edge = acidRainExposureAt(365, 0, RING);
  assert.ok(edge > 0 && edge < 1, `borda legível em transição (${edge.toFixed(2)})`);
  assert.equal(acidRainDropOutside(300, 0, RING), false);
  assert.equal(acidRainDropOutside(400, 0, RING), true);
});

test('chuva ácida visual: nenhuma gota dentro do círculo; cortina na borda', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const hz = scene.userData.ambientHazards;
  scene.userData.ringState = { ...RING };
  // dentro da Safe Zone (spawn): emissor zerado
  scene.userData.playerFocus = { x: spawn.x, z: spawn.z };
  for (let i = 0; i < 120; i++) for (const fn of hz.animators) fn(1 / 60, i / 60);
  assert.equal(hz.rainExposure, 0, 'exposição 0 no spawn');
  let drops = scene.userData.particles.snapshot().filter((p) => p.shape === 1);
  assert.equal(drops.length, 0, 'sem gotas dentro da Safe Zone');
  // na borda, por dentro: cortina cai FORA do círculo
  scene.userData.playerFocus = { x: 362, z: 0 };
  for (let i = 0; i < 240; i++) for (const fn of hz.animators) fn(1 / 60, 2 + i / 60);
  drops = scene.userData.particles.snapshot().filter((p) => p.shape === 1);
  assert.ok(drops.length > 5, `cortina na borda (${drops.length} gotas)`);
  assert.ok(drops.every((p) => Math.hypot(p.x, p.z) > RING.radius),
    'toda gota fora do círculo, mesmo com jogador dentro perto da borda');
});

test('dano ácido: só quem está fora da Safe Zone', () => {
  const sim = new KhaaosSim3D({ seed: SEED, botCount: 0, airdrop: false, scenarioId: 'Barburhen' });
  sim.start('belt');
  sim.player.trainOnboard = false;
  const hp0 = sim.player.life;
  sim.player.x = spawn.x; sim.player.z = spawn.z;
  sim.acidTimer = 9.99;
  sim.step(DEFAULT_INPUT, 0.05);
  const hp1 = sim.player.life;
  assert.equal(hp1, hp0, 'dentro da Safe Zone: sem dano ácido');
  sim.player.x = 430; sim.player.z = 0;
  sim.acidTimer = 9.99;
  sim.step(DEFAULT_INPUT, 0.05);
  const hp2 = sim.player.life;
  assert.ok(hp2 < hp1, `na área de risco: dano ácido (${hp1} → ${hp2})`);
});

test('som da chuva equalizado e gated pela Safe Zone', () => {
  assert.ok(WORLD_AMBIENCE.Barburhen.layers.rain.base <= .13, 'base da chuva abaixo da música');
  assert.ok(RAIN_EQ.patterGain <= .16 && RAIN_EQ.sizzleGain <= .05, 'agudos domados (sem chiado)');
  const eng = new AmbienceEngine();
  eng.setWorld('Barburhen', { weather: 'rain' });
  eng.setRainExposure(0);
  assert.equal(eng.getSnapshot().layerGains.rain, 0, 'dentro da Safe Zone: chuva muda');
  eng.setRainExposure(1);
  assert.ok(eng.getSnapshot().layerGains.rain > 0, 'na área de risco: chuva audível equalizada');
});

test('construções envelhecidas legíveis: frontal deslocada + painel de degradação', () => {
  const { items } = ghostTownPlacements(layout, { density: .7 });
  const overlays = items.filter((p) => p.structureIndex != null);
  const front = overlays.filter((p) => p.face === 'front');
  assert.ok(front.length >= 20, `envelhecimento na fachada encarada (${front.length})`);
  assert.ok(front.every((p) => Math.abs(p.u) >= 2.3), 'nunca sobre porta/placa');
  const decay = items.filter((p) => p.kind === 'wallDecay');
  assert.ok(decay.length >= 50, `painéis de degradação no Low (${decay.length})`);
  assert.ok(overlays.every((p) => p.scale >= 1.1), 'overlays em escala legível no celular');
  const nearSpawn = overlays.filter((p) => Math.hypot(p.x - spawn.x, p.z - spawn.z) <= 160);
  assert.ok(nearSpawn.length >= 25, `estruturas do pouso envelhecidas (${nearSpawn.length})`);
});

test('fauna presente: vitrine dentro do cone de visão e a distância de reconhecimento', () => {
  // Critério corrigido pós-#519 (Lucas: "fauna ainda ausente"): a origem é
  // o SLOT REAL de desembarque, não o playerSpawn canônico (~13 m dali) —
  // medido do slot, a vitrine do #519 caía 19–85° fora do eixo (3/11 no
  // retrato). Cone retrato: meio-FOV horizontal ~15,5° (FOVy 62, 9:16+).
  const slot = platformSlotPose(trainRoute(spawn, seedHashOf(SEED)), 0, 0, 0);
  const plan = faunaPlacements(layout, 'Barburhen', { density: .7 });
  const len = Math.hypot(slot.x, slot.z);
  const ux = -slot.x / len, uz = -slot.z / len;
  for (const kind of ['rat', 'fly', 'mosquito', 'locust', 'jackal', 'dog', 'seagull', 'vulture']) {
    const item = plan.items.find((p) => p.kind === kind && p.showcase);
    assert.ok(item, `${kind} com vitrine`);
    const along = (item.x - slot.x) * ux + (item.z - slot.z) * uz;
    const lateral = Math.abs((item.x - slot.x) * -uz + (item.z - slot.z) * ux);
    assert.ok(along > 0, `${kind} à frente do slot`);
    assert.ok(Math.atan2(lateral, along) * 180 / Math.PI <= 12,
      `${kind} no cone retrato do slot (${(Math.atan2(lateral, along) * 180 / Math.PI).toFixed(1)}°)`);
  }
  const rat = plan.items.find((p) => p.kind === 'rat' && p.showcase);
  assert.ok(Math.hypot(rat.x - slot.x, rat.z - slot.z) <= 14, 'rato perto o bastante p/ reconhecer');
  const dog = plan.items.find((p) => p.kind === 'dog' && p.showcase);
  assert.ok(Math.hypot(dog.x - slot.x, dog.z - slot.z) <= 45, 'cão a distância de reconhecimento');
  // sombra de contato + escala de vitrine na cena
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  let shadows = 0;
  scene.userData.fauna.group.traverse((o) => { if (o.name === 'fauna-contact-shadow') shadows++; });
  assert.ok(shadows >= 5, `sombras de contato da vitrine (${shadows})`);
});
