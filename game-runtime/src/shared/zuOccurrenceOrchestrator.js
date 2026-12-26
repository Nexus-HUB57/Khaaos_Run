// Khaaos Run — Orquestrador autoritativo de ocorrências Zu.
//
// Este módulo é deliberadamente puro: não chama modelo generativo, não usa
// Math.random e não depende de relógio ou renderização. A autoridade escolhe
// uma vez por seed + nonce; offline, servidor e replay reconstruem o mesmo
// plano. `legacyEvent` preserva o contrato visual/counterplay já existente.
import { SeededRng } from './rng.js';
import { drawZuEvent } from './zuInterior.js';
import { convoyEventOf } from './zuConvoy.js';
import { landingEventOf } from './zuLanding.js';

export const ZU_OCCURRENCE_PROTOCOL_V1 = 'ZU_OCCURRENCE_ORCHESTRATOR_V1';
export const ZU_OCCURRENCE_STATES = Object.freeze(['planned', 'warned', 'active', 'resolved', 'cancelled']);
export const ZU_OCCURRENCE_KINDS = Object.freeze(['acidente', 'explosao', 'incendio', 'colisao', 'gas']);

const BASE_WEIGHTS = Object.freeze({ acidente: 24, explosao: 18, incendio: 22, colisao: 20, gas: 16 });
const WORLD_BIASES = Object.freeze({
  CIGKV: { acidente: 1.15, explosao: 1.1, incendio: 1, colisao: 1.05, gas: .9 },
  Barburhen: { acidente: .95, explosao: .85, incendio: 1.1, colisao: 1.15, gas: 1.25 },
  Priadus: { acidente: .9, explosao: .8, incendio: 1.2, colisao: .95, gas: 1.35 },
  Ckesalth: { acidente: 1.1, explosao: .95, incendio: .9, colisao: 1.3, gas: .8 },
  Arukheea: { acidente: 1.05, explosao: 1.2, incendio: 1.05, colisao: 1.15, gas: .85 },
});
const VEHICLE_BIASES = Object.freeze({
  train: { acidente: 1, explosao: 1.1, incendio: 1.1, colisao: 1, gas: 1 },
  truck: { acidente: 1.15, explosao: .95, incendio: .95, colisao: 1.25, gas: .9 },
  'landing-craft': { acidente: 1.2, explosao: 1.05, incendio: .9, colisao: 1.2, gas: .85 },
});

const clampInt = (n, min, max) => Math.max(min, Math.min(max, Math.floor(Number(n) || 0)));

export function occurrenceWeights(worldId, vehicle = 'train') {
  const world = WORLD_BIASES[String(worldId)] ?? {};
  const vehicleBias = VEHICLE_BIASES[vehicle] ?? VEHICLE_BIASES.train;
  return Object.freeze(Object.fromEntries(ZU_OCCURRENCE_KINDS.map((kind) => [
    kind, BASE_WEIGHTS[kind] * (world[kind] ?? 1) * (vehicleBias[kind] ?? 1),
  ])));
}

function weightedPick(rng, weights) {
  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  if (!(total > 0)) throw new Error('ZU occurrence weights must have a positive total');
  let cursor = rng.next() * total;
  for (const kind of ZU_OCCURRENCE_KINDS) {
    cursor -= weights[kind];
    if (cursor < 0) return kind;
  }
  return ZU_OCCURRENCE_KINDS[ZU_OCCURRENCE_KINDS.length - 1];
}

function destinationFor(worldId, vehicle) {
  return Object.freeze({ world: String(worldId || 'CIGKV'), vehicle: vehicle === 'truck' || vehicle === 'landing-craft' ? vehicle : 'train', zone: 'ring-arrival' });
}

export function createZuOccurrencePlan({ seed, nonce = 0, worldId = 'CIGKV', vehicle = 'train', ringIndex = 0, arrivalAtMs = 16000 } = {}) {
  const normalizedSeed = String(seed ?? 'CIGKV-DEFAULT');
  const normalizedNonce = clampInt(nonce, 0, 0x7fffffff);
  const normalizedRing = clampInt(ringIndex, 0, 0x7fffffff);
  const normalizedVehicle = vehicle === 'truck' || vehicle === 'landing-craft' ? vehicle : 'train';
  const weights = occurrenceWeights(worldId, normalizedVehicle);
  const rng = new SeededRng(`${normalizedSeed}:zu-orchestrator:${normalizedNonce}:${normalizedRing}:${worldId}:${normalizedVehicle}`);
  const kind = weightedPick(rng, weights);
  const legacy = normalizedVehicle === 'truck'
    ? convoyEventOf(normalizedSeed, normalizedRing)
    : normalizedVehicle === 'landing-craft'
      ? landingEventOf(normalizedSeed, normalizedRing)
      : drawZuEvent(normalizedSeed, normalizedRing);
  const legacyKind = legacy.kind;
  // O evento legado continua sendo bit a bit o mesmo; a ocorrência nova é a
  // camada de política/telemetria e não pode invalidar replays já gravados.
  const atMs = legacy.atMs;
  const warnAtMs = legacy.warnAtMs;
  const destinationAtMs = Math.max(atMs, Number(arrivalAtMs) || 16000);
  const event = Object.freeze({ ...legacy, occurrenceKind: kind, nonce: normalizedNonce });
  return Object.freeze({
    protocol: ZU_OCCURRENCE_PROTOCOL_V1,
    id: `${normalizedSeed}:${normalizedNonce}:${normalizedRing}`,
    seed: normalizedSeed,
    nonce: normalizedNonce,
    ringIndex: normalizedRing,
    world: String(worldId || 'CIGKV'),
    vehicle: normalizedVehicle,
    state: 'planned',
    kind,
    legacyKind,
    destination: destinationFor(worldId, normalizedVehicle),
    plannedAtMs: 0,
    warnAtMs,
    occurrenceAtMs: atMs,
    destinationAtMs,
    resolveAtMs: destinationAtMs + event.visualMs,
    weights,
    event,
  });
}

export function stateAtZuOccurrence(plan, elapsedMs) {
  if (!plan || plan.protocol !== ZU_OCCURRENCE_PROTOCOL_V1 || !Number.isFinite(Number(elapsedMs))) return 'cancelled';
  const t = Number(elapsedMs);
  if (t < plan.warnAtMs) return 'planned';
  if (t < plan.occurrenceAtMs) return 'warned';
  if (t < plan.resolveAtMs) return 'active';
  return 'resolved';
}

export function transitionZuOccurrence(plan, elapsedMs, { cancel = false } = {}) {
  if (!plan || plan.protocol !== ZU_OCCURRENCE_PROTOCOL_V1) return null;
  const state = cancel ? 'cancelled' : stateAtZuOccurrence(plan, elapsedMs);
  return Object.freeze({ ...plan, state });
}

export function serializeZuOccurrencePlan(plan) {
  if (!plan || plan.protocol !== ZU_OCCURRENCE_PROTOCOL_V1) throw new Error('invalid Zu occurrence plan');
  return JSON.parse(JSON.stringify(plan));
}

export function restoreZuOccurrencePlan(payload) {
  if (!payload || payload.protocol !== ZU_OCCURRENCE_PROTOCOL_V1 || !ZU_OCCURRENCE_KINDS.includes(payload.kind)) return null;
  const plan = createZuOccurrencePlan({ ...payload, worldId: payload.world, arrivalAtMs: payload.destinationAtMs });
  if (plan.id !== payload.id || plan.kind !== payload.kind || plan.occurrenceAtMs !== payload.occurrenceAtMs) return null;
  if (!ZU_OCCURRENCE_STATES.includes(payload.state)) return null;
  return Object.freeze({ ...plan, state: payload.state });
}

export function eventForZuOccurrence(plan) {
  if (!plan || plan.protocol !== ZU_OCCURRENCE_PROTOCOL_V1) return null;
  return plan.event;
}
