import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZU_OCCURRENCE_KINDS,
  ZU_OCCURRENCE_PROTOCOL_V1,
  createZuOccurrencePlan,
  eventForZuOccurrence,
  occurrenceWeights,
  restoreZuOccurrencePlan,
  serializeZuOccurrencePlan,
  stateAtZuOccurrence,
  transitionZuOccurrence,
} from '../src/shared/zuOccurrenceOrchestrator.js';

const input = { seed: 'ORCH-DET-01', nonce: 7, worldId: 'Ckesalth', vehicle: 'truck', arrivalAtMs: 16000 };

test('orquestrador: mesma seed + nonce produz plano idêntico', () => {
  assert.deepEqual(createZuOccurrencePlan(input), createZuOccurrencePlan(input));
});

test('orquestrador: seed ou nonce diferentes podem produzir planos diferentes', () => {
  const a = createZuOccurrencePlan(input);
  const b = createZuOccurrencePlan({ ...input, seed: 'ORCH-DET-02' });
  const c = createZuOccurrencePlan({ ...input, nonce: 8 });
  assert.ok(a.id !== b.id && a.id !== c.id);
  assert.ok(a.kind !== b.kind || a.occurrenceAtMs !== b.occurrenceAtMs || a.kind !== c.kind || a.occurrenceAtMs !== c.occurrenceAtMs);
});

test('orquestrador: catálogo fechado inclui acidente, explosão, incêndio, colisão e gás', () => {
  assert.deepEqual([...ZU_OCCURRENCE_KINDS].sort(), ['acidente', 'colisao', 'explosao', 'gas', 'incendio']);
  for (const kind of ZU_OCCURRENCE_KINDS) {
    let found = false;
    for (let i = 0; i < 300 && !found; i++) found = createZuOccurrencePlan({ ...input, nonce: i }).kind === kind;
    assert.ok(found, `tipo ${kind} deve ser alcançável`);
  }
});

test('orquestrador: pesos são positivos e variam por mundo/veículo', () => {
  const train = occurrenceWeights('CIGKV', 'train');
  const truck = occurrenceWeights('Ckesalth', 'truck');
  assert.ok(Object.values(train).every((weight) => weight > 0));
  assert.notDeepEqual(train, truck);
});

test('orquestrador: destino, protocolo e ocorrência são serializáveis', () => {
  const plan = createZuOccurrencePlan({ ...input, worldId: 'Arukheea' });
  assert.equal(plan.protocol, ZU_OCCURRENCE_PROTOCOL_V1);
  assert.deepEqual(plan.destination, { world: 'Arukheea', vehicle: 'truck', zone: 'ring-arrival' });
  assert.equal(eventForZuOccurrence(plan).occurrenceKind, plan.kind);
  assert.equal(JSON.parse(JSON.stringify(plan)).id, plan.id);
});

test('orquestrador: máquina planned → warned → active → resolved', () => {
  const plan = createZuOccurrencePlan(input);
  assert.equal(stateAtZuOccurrence(plan, plan.warnAtMs - 1), 'planned');
  assert.equal(stateAtZuOccurrence(plan, plan.warnAtMs), 'warned');
  assert.equal(stateAtZuOccurrence(plan, plan.occurrenceAtMs), 'active');
  assert.equal(stateAtZuOccurrence(plan, plan.resolveAtMs), 'resolved');
  assert.equal(transitionZuOccurrence(plan, plan.occurrenceAtMs).state, 'active');
  assert.equal(transitionZuOccurrence(plan, plan.occurrenceAtMs, { cancel: true }).state, 'cancelled');
});

test('orquestrador: snapshot/reconnect reconstrói o mesmo plano e falha fechado', () => {
  const plan = createZuOccurrencePlan(input);
  const restored = restoreZuOccurrencePlan(serializeZuOccurrencePlan(plan));
  assert.equal(restored.id, plan.id);
  assert.equal(restored.kind, plan.kind);
  assert.equal(restored.occurrenceAtMs, plan.occurrenceAtMs);
  assert.equal(restoreZuOccurrencePlan({ ...plan, protocol: 'unknown' }), null);
  assert.equal(restoreZuOccurrencePlan({ ...plan, kind: 'hack' }), null);
  assert.equal(eventForZuOccurrence(null), null);
});
