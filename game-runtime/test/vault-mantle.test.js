// Vault + mantle (proposta do Lucas, 2026-12-14): salto sobre obstáculo
// baixo, escalada até a altura do avatar ou um pouco mais — árvores,
// carros e caminhões — com animação humanizada e sincronizada.
// Gramática determinística em stepActorMovement (sim = servidor = predição).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const {
  stepActorMovement, findClimb, botWantsClimb, supportAt, standableTop,
  VAULT_MAX, MANTLE_MAX, STEP_UP, getWorldLayout,
} = await import('../src/game3d/sim3d.js');
const { climbPose, climbLandPose } = await import('../src/game3d/gait.js');

const DT = 1 / 60;
const box = (minX, maxX, minZ, maxZ, yMax, kind = 'traffic:car', yMin = 0) =>
  ({ minX, maxX, minZ, maxZ, yMin, yMax, kind });
const world = (colliders) => ({ colliders, floors: [], size: 894 });
const actor = (x = 0, z = 0, yaw = 0) => ({
  x, y: 0, z, vy: 0, yaw, pitch: 0, speed: 5.2, weapon: 'g19', alive: true,
  onGround: true, stamina: 100,
});
// frente do ator é -Z (yaw 0): obstáculo em z negativo
const jumpInput = { dx: 0, dy: -1, yaw: 0, pitch: 0, jump: true };
const runClimb = (a, w, input = jumpInput, seconds = 2) => {
  const phases = [];
  for (let i = 0; i < seconds / DT; i++) {
    stepActorMovement(a, input, DT, w);
    if (a.climb) phases.push(a.climbPhase);
    if (!a.climb && i > 2) break;
  }
  return phases;
};

test('vault: mureta baixa (1,0 m) — salta por cima e pousa do outro lado', () => {
  const w = world([box(-3, 3, -1.3, -1.0, 1.0, 'props:barrierprop')]);
  const a = actor(0, 0);
  const plan = findClimb(w, a, 0, -1);
  assert.equal(plan.kind, 'vault');
  assert.equal(plan.over, true);
  runClimb(a, w);
  assert.equal(a.climb, null);
  assert.ok(a.z < -1.3, `pousou além da mureta (z=${a.z})`);
  assert.equal(a.y, 0);
  assert.equal(a.onGround, true);
  assert.ok(a.climbLandT > 0, 'absorção da aterrissagem armada');
});

test('vault em cima: capô/caixa profunda (1,1 m) — sobe e fica em cima', () => {
  const w = world([box(-1.5, 1.5, -3.4, -1.0, 1.1, 'props:crate')]);
  const a = actor(0, 0);
  const plan = findClimb(w, a, 0, -1);
  assert.equal(plan.kind, 'vault');
  assert.equal(plan.over, false);
  runClimb(a, w);
  assert.equal(a.y, 1.1);
  assert.equal(a.onGround, true);
  // continua sustentado andando sobre o topo (não cai através)
  for (let i = 0; i < 12; i++) stepActorMovement(a, { dx: 0, dy: -1, yaw: 0, pitch: 0 }, DT, w);
  assert.equal(a.y, 1.1);
});

test('mantle: teto do carro (1,28 m) com mãos no apoio', () => {
  const w = world([box(-1, 1, -4.2, -1.0, 1.28, 'traffic:car')]);
  const a = actor(0, 0);
  assert.equal(findClimb(w, a, 0, -1).kind, 'mantle');
  const phases = runClimb(a, w);
  assert.ok(phases.length > 20, 'escalada dura o tempo do corpo, não teleporta');
  assert.equal(a.y, 1.28);
  assert.equal(a.onGround, true);
});

test('mantle: van/caminhão (2,60 m) e container baixo (2,27 m) sobem', () => {
  for (const [top, kind] of [[2.6, 'traffic:van'], [2.27, 'dressing:container']]) {
    const w = world([box(-1.4, 1.4, -5, -1.0, top, kind)]);
    const a = actor(0, 0);
    const plan = findClimb(w, a, 0, -1);
    assert.equal(plan?.kind, 'mantle', kind);
    runClimb(a, w);
    assert.equal(a.y, top, kind);
  }
});

test('árvore: escala até a forquilha (2,35 m), não até a copa', () => {
  const w = world([box(-0.4, 0.4, -1.4, -0.6, 5.4, 'nature:tree')]);
  const a = actor(0, 0);
  const plan = findClimb(w, a, 0, -1);
  assert.equal(plan.kind, 'mantle');
  assert.equal(plan.top, 2.35);
  runClimb(a, w);
  assert.equal(a.y, 2.35);
  assert.equal(supportAt(w, a.x, a.z, a.y), 2.35);
});

test('cerca podre (1,5 m fina): mantle por cima ou em cima, sem atravessar', () => {
  const w = world([box(-4, 4, -1.15, -0.9, 1.5, 'ghosttown:rottenFence')]);
  const a = actor(0, 0);
  assert.equal(findClimb(w, a, 0, -1).kind, 'mantle');
  runClimb(a, w);
  assert.ok(a.y >= 1.5 || a.z < -1.15);
});

test('recusa acima da altura: parede de prédio (4 m) não escala — salto normal', () => {
  const w = world([box(-5, 5, -2, -1.0, 4.0, 'building')]);
  const a = actor(0, 0);
  assert.equal(findClimb(w, a, 0, -1), null);
  stepActorMovement(a, jumpInput, DT, w);
  assert.equal(a.climb ?? null, null);
  assert.ok(a.vy > 0 || !a.onGround, 'salto comum acontece');
});

test('faixas: degrau ≤ STEP_UP não é vault; VAULT_MAX/MANTLE_MAX são os tetos', () => {
  const low = world([box(-2, 2, -2, -1.0, STEP_UP, 'props:sandbag')]);
  assert.equal(findClimb(low, actor(), 0, -1), null);
  const atVault = world([box(-2, 2, -4, -1.0, VAULT_MAX, 'props:crate')]);
  assert.equal(findClimb(atVault, actor(), 0, -1).kind, 'vault');
  const atMantle = world([box(-2, 2, -4, -1.0, MANTLE_MAX, 'traffic:van')]);
  assert.equal(findClimb(atMantle, actor(), 0, -1).kind, 'mantle');
  const above = world([box(-2, 2, -4, -1.0, MANTLE_MAX + 0.01, 'traffic:van')]);
  assert.equal(findClimb(above, actor(), 0, -1), null);
});

test('sem espaço no pouso (laje sobre o carro) recusa a escalada', () => {
  const w = world([
    box(-1, 1, -4.2, -1.0, 1.28, 'traffic:car'),
    box(-2, 2, -5, -0.5, 3.4, 'mezz', 2.15), // laje logo acima do teto
  ]);
  assert.equal(findClimb(w, actor(), 0, -1), null);
});

test('obstáculo atrás ou longe não dispara; parado usa a frente do ator', () => {
  const behind = world([box(-1, 1, 1.0, 4.2, 1.28, 'traffic:car')]);
  assert.equal(findClimb(behind, actor(), 0, -1), null);
  const far = world([box(-1, 1, -6, -3.5, 1.28, 'traffic:car')]);
  assert.equal(findClimb(far, actor(), 0, -1), null);
  // sem input de movimento, salto encostado escala pela frente (yaw)
  const w = world([box(-1, 1, -4.2, -1.0, 1.28, 'traffic:car')]);
  const a = actor(0, 0);
  stepActorMovement(a, { dx: 0, dy: 0, yaw: 0, pitch: 0, jump: true }, DT, w);
  assert.equal(a.climb?.kind, 'mantle');
});

test('trajetória com peso: fase monotônica, sem teleporte, y contínuo', () => {
  const w = world([box(-1.4, 1.4, -5, -1.0, 2.6, 'traffic:van')]);
  const a = actor(0, 0);
  let prev = { x: a.x, y: a.y, z: a.z }, maxStep = 0, lastPhase = -1;
  for (let i = 0; i < 180; i++) {
    stepActorMovement(a, jumpInput, DT, w);
    maxStep = Math.max(maxStep, Math.hypot(a.x - prev.x, a.y - prev.y, a.z - prev.z));
    if (a.climb) { assert.ok(a.climbPhase >= lastPhase); lastPhase = a.climbPhase; }
    prev = { x: a.x, y: a.y, z: a.z };
    if (!a.climb && i > 2) break;
  }
  assert.ok(maxStep < 0.35, `maior passo por tick ${maxStep.toFixed(3)} m (sem teleporte)`);
  assert.equal(a.y, 2.6);
});

test('determinismo: mesma entrada, mesmo plano e mesma trajetória', () => {
  const mk = () => world([box(-1, 1, -4.2, -1.0, 1.28, 'traffic:car')]);
  const a1 = actor(0.2, 0), a2 = actor(0.2, 0);
  assert.deepEqual(findClimb(mk(), a1, 0, -1).toX, findClimb(mk(), a2, 0, -1).toX);
  runClimb(a1, mk()); runClimb(a2, mk());
  assert.deepEqual([a1.x, a1.y, a1.z], [a2.x, a2.y, a2.z]);
});

test('bots: mesma gramática — escala p/ destino além do carro, não p/ loot ao lado', () => {
  const w = world([box(-1, 1, -4.2, -1.0, 1.28, 'traffic:car')]);
  const b = actor(0, 0); b.ai = {};
  assert.equal(botWantsClimb(b, 0, -12, w), true);
  assert.equal(botWantsClimb(b, 3, -0.5, w), false);
  b.climb = { kind: 'mantle', t: 0, dur: 1 };
  assert.equal(botWantsClimb(b, 0, -12, w), false);
});

test('caído não escala; escalada cancela ao cair (knocked)', () => {
  const w = world([box(-1, 1, -4.2, -1.0, 1.28, 'traffic:car')]);
  const a = actor(0, 0); a.knocked = true;
  stepActorMovement(a, jumpInput, DT, w);
  assert.equal(a.climb ?? null, null);
  const b = actor(0, 0);
  stepActorMovement(b, jumpInput, DT, w);
  assert.ok(b.climb);
  b.knocked = true;
  stepActorMovement(b, jumpInput, DT, w);
  assert.equal(b.climb, null);
});

test('pouso de salto comum sobre o carro sustenta (topo pisável)', () => {
  const w = world([box(-1, 1, -4.2, -1.0, 1.28, 'traffic:car')]);
  const a = actor(0, -2.5); a.y = 2.2; a.onGround = false; a.vy = -3;
  for (let i = 0; i < 60 && !a.onGround; i++) stepActorMovement(a, { dx: 0, dy: 0, yaw: 0, pitch: 0 }, DT, w);
  assert.equal(a.y, 1.28);
  assert.equal(standableTop(box(0, 1, 0, 1, 2, 'window')), null);
  assert.equal(standableTop(box(0, 1, 0, 1, 2, 'terminal:zex')), null);
});

test('pose humanizada: impulso → apoio → passagem → absorção, sincronizada', () => {
  const load = climbPose('mantle', 0.15);
  const support = climbPose('mantle', 0.45);
  const pass = climbPose('mantle', 0.75);
  const land = climbPose('mantle', 0.93);
  assert.ok(load.load > 0.8 && load.hipDrop > 0.1, 'impulso carrega o quadril');
  assert.ok(support.armReachL > 0.9, 'mão esquerda plantada no apoio');
  assert.ok(support.armReachR < support.armReachL, 'direita guarda a arma');
  assert.ok(support.kneeR > 1.2 && support.hipFlexR > 1.1, 'pernas recolhidas');
  assert.ok(pass.pass > 0.5 && pass.hipFlexR > pass.hipFlexL, 'perna de ataque passa a borda');
  assert.ok(land.absorb > 0.5 && land.hipDrop > 0.08, 'aterrissagem absorve');
  // continuidade: sem salto de pose entre fases vizinhas (sem deslize/snap)
  let prev = climbPose('vault', 0);
  for (let p = 0.02; p <= 1.001; p += 0.02) {
    const cur = climbPose('vault', p);
    for (const k of ['hipDrop', 'torsoPitch', 'armReachL', 'kneeR', 'hipFlexR']) {
      assert.ok(Math.abs(cur[k] - prev[k]) < 0.35, `${k} contínuo em ${p.toFixed(2)}`);
    }
    prev = cur;
  }
  const lp = climbLandPose(0.15);
  assert.ok(lp.hipDrop > 0.05 && lp.knee > 0.3, 'absorção pós-escalada');
  assert.equal(climbLandPose(0).hipDrop < 0.05, true);
});

test('mundo real (Barburhen): carro do layout é escalável pela gramática', () => {
  const layout = getWorldLayout('CIGKV-3D-01', 'barburhen');
  const w = { colliders: layout.colliders, floors: layout.floors, size: layout.size };
  const car = layout.colliders.find((c) => c.kind === 'traffic:car');
  assert.ok(car, 'há carro no layout');
  // posiciona o ator encostado na face sul do carro, olhando p/ ele (-Z)
  const a = actor((car.minX + car.maxX) / 2, car.maxZ + 0.55);
  a.y = supportAt(w, a.x, a.z, 0);
  const plan = findClimb(w, a, 0, -1);
  assert.ok(plan, 'plano de escalada sobre o carro real');
  assert.equal(plan.top, car.yMax);
});
