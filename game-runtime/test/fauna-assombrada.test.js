// Khaaos Run — fauna assombrada (direção Lucas 2026-12-19: "jogadores
// assombrados com os animais"): o animal para, encara o jogador com
// olhos âmbar, congela o micro-movimento e só então denuncia/foge/
// ataca. Medo por presença e quietude — sem jump-scare, sem draw novo.
import test from 'node:test';
import assert from 'node:assert/strict';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, bezierCurveTo() {},
  closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText: () => ({ width: 10 }),
  createLinearGradient: () => grad, createRadialGradient: () => grad,
  createPattern: () => ({}), drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }) };
}
const { hauntedStareYaw, hauntedStillness } = await import('../src/game3d/fauna3d.js');
const { buildScene } = await import('../src/game3d/world3d.js');

test('olhar assombrado: cabeça gira p/ o jogador com clamp anatômico', () => {
  const brain = { x: 0, z: 0, yaw: 0 };
  // jogador à frente-direita: yaw positivo, dentro do clamp
  const y = hauntedStareYaw(brain, { playerX: 10, playerZ: 10 });
  assert.ok(y > .5 && y <= .65, `encara o jogador (${y.toFixed(2)} rad)`);
  // jogador atrás: clamp no limite, nunca gira a cabeça 180°
  assert.equal(hauntedStareYaw(brain, { playerX: 0, playerZ: -10 }), .65);
  // sem jogador no contexto: neutro
  assert.equal(hauntedStareYaw(brain, {}), 0);
});

test('quietude: alerta parado congela; fugindo não', () => {
  assert.equal(hauntedStillness({ state: 'idle', alert: 0, speed: 0 }), 0);
  assert.ok(hauntedStillness({ state: 'investigate', alert: .9, speed: 0 }) > .9);
  assert.ok(hauntedStillness({ state: 'stalk', alert: .8, speed: 1.4 }) > .8);
  assert.equal(hauntedStillness({ state: 'flee', alert: 1, speed: 3 }), 0);
});

test('integração: chacal alerta encara o jogador no Low (Barburhen)', () => {
  const { scene } = buildScene(555, 'Barburhen', null, 'low');
  const fauna = scene.userData.fauna;
  assert.ok(fauna?.brains?.length, 'fauna com cérebros');
  const idx = fauna.brains.findIndex((b) => b.species === 'jackal');
  assert.ok(idx >= 0, 'chacal presente');
  const brain = fauna.brains[idx];
  brain.state = 'investigate'; brain.alert = .95; brain.speed = 0;
  // jogador 12 m à frente-direita do chacal
  fauna.setContext({ playerX: brain.x + 8, playerZ: brain.z + 8 });
  for (const fn of fauna.animators) fn(1 / 30, 10);
  const jackals = fauna.group.children.filter((c) => c.userData?.species === 'jackal');
  const jIdx = fauna.brains.slice(0, idx + 1).filter((b) => b.species === 'jackal').length - 1;
  const body = jackals[jIdx];
  // corpo + cabeça voltados p/ o jogador: erro de mira pequeno
  const px = brain.x + 8, pz = brain.z + 8;
  const targetYaw = Math.atan2(px - body.position.x, pz - body.position.z);
  let err = targetYaw - body.rotation.y - (body.userData.head?.rotation.y ?? 0);
  while (err > Math.PI) err -= Math.PI * 2;
  while (err < -Math.PI) err += Math.PI * 2;
  assert.ok(Math.abs(err) < .35,
    `chacal encarando o jogador (erro ${err.toFixed(2)} rad, estado ${brain.state})`);
});
