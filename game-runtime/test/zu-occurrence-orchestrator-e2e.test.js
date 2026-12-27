import test from 'node:test';
import assert from 'node:assert/strict';

import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { ZU_OCCURRENCE_PROTOCOL_V1 } from '../src/shared/zuOccurrenceOrchestrator.js';

const WORLDS = [
  ['CIGKV', 'train'],
  ['Barburhen', 'train'],
  ['Priadus', 'train'],
  ['Ckesalth', 'truck'],
  ['Arukheea', 'landing-craft'],
];
const pickPlan = (snapshot, online) => online
  ? snapshot.zuTrain?.zuOccurrencePlan
  : snapshot.train?.zuOccurrencePlan;

function planProjection(plan) {
  return {
    protocol: plan.protocol,
    id: plan.id,
    seed: plan.seed,
    nonce: plan.nonce,
    ringIndex: plan.ringIndex,
    world: plan.world,
    vehicle: plan.vehicle,
    state: plan.state,
    kind: plan.kind,
    legacyKind: plan.legacyKind,
    destination: plan.destination,
    warnAtMs: plan.warnAtMs,
    occurrenceAtMs: plan.occurrenceAtMs,
    destinationAtMs: plan.destinationAtMs,
    resolveAtMs: plan.resolveAtMs,
    event: plan.event,
  };
}

test('E2E Zu: simulação offline e sala online publicam o mesmo plano e evento por mundo/veículo', () => {
  for (const [world, vehicle] of WORLDS) {
    const seed = `ZU-E2E-SYNC-${world}`;
    const sim = new KhaaosSim3D({ seed, botCount: 0, scenarioId: world, airdrop: false });
    const room = new MatchRoom3D({ id: `zu-e2e-${world}`, seed, capacity: 2, botFill: 0, scenarioId: world, airdrop: false });
    assert.ok(room.addPlayer('human'), `${world}: sala aceita o jogador de teste`);

    sim.start('belt');
    assert.equal(room.start('human', 'belt'), true, `${world}: sala inicia`);

    const offline = pickPlan(sim.snapshot(), false);
    const online = pickPlan(room.snapshot('human'), true);
    assert.ok(offline, `${world}: sim publica plano no snapshot`);
    assert.ok(online, `${world}: sala publica plano no snapshot`);
    assert.deepEqual(planProjection(offline), planProjection(online), `${world}: plano offline/online divergente`);
    assert.equal(offline.protocol, ZU_OCCURRENCE_PROTOCOL_V1);
    assert.equal(offline.vehicle, vehicle);
    assert.equal(offline.destination.vehicle, vehicle);
    assert.deepEqual(sim.snapshot().train.zuEvent, room.snapshot('human').zuTrain.zuEvent, `${world}: zuEvent divergente`);

    if (vehicle === 'landing-craft') {
      assert.match(offline.event.text, /lancha|frota|borda/i, `${world}: encenação naval não publicada`);
      assert.doesNotMatch(offline.event.text, /caminhão|carroceria|vagão/i, `${world}: vocabulário aposentado vazou`);
    }
    if (vehicle === 'truck') {
      assert.match(offline.event.text, /comboio|carroceria|caminhão/i, `${world}: encenação de comboio não publicada`);
      assert.doesNotMatch(offline.event.text, /vagão|porta/i, `${world}: vocabulário ferroviário vazou no comboio`);
    }
  }
});

test('E2E Zu: o estado active é sincronizado após o mesmo relógio autoritativo', () => {
  const seed = 'ZU-E2E-ACTIVE-CIGKV';
  const sim = new KhaaosSim3D({ seed, botCount: 0, scenarioId: 'CIGKV', airdrop: false });
  const room = new MatchRoom3D({ id: 'zu-e2e-active', seed, capacity: 2, botFill: 0, scenarioId: 'CIGKV', airdrop: false });
  room.addPlayer('human');
  sim.start('belt');
  room.start('human', 'belt');

  const initial = pickPlan(sim.snapshot(), false);
  const elapsedMs = initial.occurrenceAtMs + 1;
  const frames = Math.ceil(elapsedMs / 1000 * 30);
  for (let i = 0; i < frames; i += 1) sim.step({}, 1 / 30);
  // MatchRoom3D usa Date.now como relógio de parede autoritativo; o teste
  // injeta o mesmo instante lógico sem dormir nem depender de latência.
  room.trainStartedAtEpoch = Date.now() - elapsedMs;
  room.tick(1 / 20);

  const offline = pickPlan(sim.snapshot(), false);
  const online = pickPlan(room.snapshot('human'), true);
  assert.equal(offline.state, 'active');
  assert.equal(online.state, 'active');
  assert.equal(offline.occurrenceAtMs, online.occurrenceAtMs);
  assert.equal(offline.event.kind, online.event.kind);
  assert.equal(offline.event.occurrenceKind, online.event.occurrenceKind);
});
