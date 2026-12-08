import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createArmMotionState, stepArmMotion, armMotionSnapshot, resetArmMotion } from '../src/game3d/arm-motion3d.js';

const target = (x, z = 0) => ({
  right: { shoulder: { x, y: 0, z }, elbow: { x: x * .5, y: 0, z: 0 } },
  left: { shoulder: { x: x * .9, y: 0, z: -z }, elbow: { x: x * .45, y: .1, z: 0 } },
});

test('braços convergem sem snap, com atraso independente entre direita e esquerda', () => {
  const s = createArmMotionState();
  stepArmMotion(s, target(0), 1 / 60);
  let previous = 0;
  let maxStep = 0;
  for (let i = 0; i < 30; i++) {
    stepArmMotion(s, target(1, .15), 1 / 60);
    const now = s.right.shoulder.x;
    maxStep = Math.max(maxStep, Math.abs(now - previous));
    previous = now;
  }
  assert.ok(s.right.shoulder.x > .98 && s.left.shoulder.x > .88);
  assert.ok(maxStep < .45, `salto excessivo: ${maxStep}`);
  assert.notEqual(s.right.shoulder.x, s.left.shoulder.x);
});

test('transição ADS/sprint em eixos mistos permanece limitada e converge', () => {
  const s = createArmMotionState();
  stepArmMotion(s, target(0), 1 / 60);
  for (let i = 0; i < 18; i++) stepArmMotion(s, target(-.8, -.4), 1 / 60);
  const mid = armMotionSnapshot(s);
  for (let i = 0; i < 90; i++) stepArmMotion(s, target(.7, .3), 1 / 60);
  const end = armMotionSnapshot(s);
  assert.ok(Math.abs(mid.right.shoulder.x) <= 3 && Math.abs(mid.right.shoulder.z) <= 3);
  assert.ok(Math.abs(end.right.shoulder.x - .7) < .01);
  assert.ok(Math.abs(end.right.shoulder.z - .3) < .01);
});

test('estado de cada avatar é isolado e reset não deixa drift', () => {
  const a = createArmMotionState();
  const b = createArmMotionState();
  stepArmMotion(a, target(1), 1 / 60);
  stepArmMotion(b, target(-1), 1 / 60);
  assert.notDeepEqual(armMotionSnapshot(a), armMotionSnapshot(b));
  resetArmMotion(a);
  for (let i = 0; i < 20; i++) stepArmMotion(a, target(0), 1 / 60);
  const neutral = createArmMotionState();
  for (let i = 0; i < 20; i++) stepArmMotion(neutral, target(0), 1 / 60);
  assert.deepEqual(armMotionSnapshot(a), armMotionSnapshot(neutral));
});
