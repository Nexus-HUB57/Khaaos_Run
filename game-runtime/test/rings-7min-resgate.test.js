import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const safe = await import('../src/game3d/safeZone.js');
const extraction = await import('../src/game3d/extraction3d.js');

test('rings W1-W4: teto 7min, curva respira no início e aperta no fim', () => {
  assert.equal(safe.RING_TOTAL_SECONDS, 420);
  assert.deepEqual([...safe.RING_PHASE_SECONDS], [105, 95, 85, 75, 60]);
  for (const id of ['Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const sched = safe.scheduleFor(id);
    assert.deepEqual(sched.map((p) => p.seconds), [105, 95, 85, 75, 60], id);
    assert.deepEqual(sched.map((p) => p.startAt), [0, 105, 200, 285, 360], id);
    assert.equal(sched.at(-1).endAt, 420, id);
    assert.equal(safe.totalSecondsFor(id), 420, id);
  }
  // CIGKV é campo de instrução: cânone próprio de 3h/Pulso de 10min preservado.
  assert.equal(safe.totalSecondsFor('CIGKV'), 10_800);
});

test('ritmo acelera por sobreviventes sem passar do teto de 7min', () => {
  assert.equal(safe.ringPaceForAlive('Barburhen', 100), 1);
  assert.equal(safe.ringPaceForAlive('Barburhen', 36), 1);
  assert.equal(safe.ringPaceForAlive('Barburhen', 35), 1.12);
  assert.equal(safe.ringPaceForAlive('Barburhen', 25), 1.25);
  assert.equal(safe.ringPaceForAlive('Barburhen', 13), 1.4);
  assert.equal(safe.ringPaceForAlive('Barburhen', 8), 1.6);
  assert.equal(safe.ringPaceForAlive('Barburhen', 4), 1.85);
  assert.equal(safe.ringPaceForAlive('CIGKV', 13), 1, 'instrução não acelera');
  assert.equal(safe.advanceRingElapsed('Arukheea', 0, 10, 13), 14);
  assert.ok(420 / safe.ringPaceForAlive('Arukheea', 13) <= 300);
});

test('resgate: 2min em todos os mundos, alerta 30s e sirene 10s', () => {
  assert.equal(extraction.EXTRACTION.windowSeconds, 120);
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const state = extraction.createExtractionState({ id, ringFinal: { x: 1, z: 2, name: 'Final' } }, 'time');
    assert.equal(state.remaining, 120, id);
    assert.equal(state.total, 120, id);
  }
  assert.deepEqual(extraction.rescueCountdownWarningAt(30), {
    flash: true, siren: false, opacity: 0.25, periodSeconds: 3,
  });
  assert.equal(extraction.rescueCountdownWarningAt(30.01).flash, false);
  assert.equal(extraction.rescueCountdownWarningAt(10).siren, true);
  assert.equal(extraction.rescueCountdownWarningAt(0).flash, false);
  assert.equal(extraction.rescueCountdownWarningAt(0).siren, false);
});

test('HUD/audio: overlay vermelho acessível, barato e sirene dedicada', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');
  const audio = readFileSync(new URL('../src/game3d/audio3d.js', import.meta.url), 'utf8');
  assert.match(html, /id="rescueCountdownFlash"[^>]*aria-hidden="true"/);
  assert.match(css, /\.rescue-countdown-flash[\s\S]*pointer-events:\s*none/);
  assert.match(css, /@keyframes rescueCountdownFlash[\s\S]*opacity:\s*\.25/);
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*rescue-countdown-flash[\s\S]*animation:\s*none/);
  assert.match(hud, /rescueCountdownWarningAt/);
  assert.match(hud, /rescueSiren\?\.\(/);
  assert.match(audio, /rescueSiren\(on = true\)/);
});

test('cânone de vitória: primeiros mundos basta resgatar; Arukheea só melhores vencem', () => {
  const actors = [
    { id: 'a', name: 'A', alive: true, extractedOut: true, kills: 1, xp: 900, life: 90, armor: 10 },
    { id: 'b', name: 'B', alive: true, extractedOut: true, kills: 5, xp: 100, life: 20, armor: 0 },
    { id: 'c', name: 'C', alive: true, extractedOut: true, kills: 3, xp: 500, life: 80, armor: 0 },
    { id: 'd', name: 'D', alive: true, extractedOut: true, kills: 2, xp: 700, life: 70, armor: 0 },
    { id: 'e', name: 'E', alive: true, extractedOut: true, kills: 0, xp: 1000, life: 100, armor: 60 },
    { id: 'f', name: 'F', alive: true, extractedOut: false, kills: 99, xp: 9999, life: 100, armor: 60 },
  ];
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth']) {
    const out = extraction.extractionOutcomeFor(id, actors);
    assert.equal(out.mode, 'survive', id);
    assert.deepEqual(out.winnerIds, ['a', 'b', 'c', 'd', 'e'], id);
    assert.deepEqual(out.survivorIds, ['a', 'b', 'c', 'd', 'e'], id);
  }
  const aru = extraction.extractionOutcomeFor('Arukheea', actors);
  assert.equal(aru.mode, 'best_survivors');
  assert.deepEqual(aru.survivorIds, ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(aru.winnerIds, ['b', 'c', 'd', 'a'], 'top 4 por abates/XP/vida; E sobrevive sem vencer');
  assert.equal(extraction.createExtractionState({ id: 'Arukheea' }, 'time').outcomeMode, 'best_survivors');
  assert.equal(extraction.createExtractionState({ id: 'Priadus' }, 'time').outcomeMode, 'survive');
});
