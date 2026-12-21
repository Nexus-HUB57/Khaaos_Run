// Khaaos Run — Passo 3 (auditoria de mundos): HAZARDS AMBIENTES VISÍVEIS.
// Pina o que a auditoria cobrou: chuva ácida visível em Barburhen, bancos
// de névoa de esporos com volume em Priadus, fumaça tóxica (coluna + véu)
// em Ckesalth e maré subindo em Arukheea — todos com a gramática F33,
// determinísticos por seed e ESCALADOS POR PRESET (low < medium < high;
// nada de densidade flat). Nenhum teste existente foi tocado: este arquivo
// só adiciona pins do passo 3.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4).fill(128) }; },
  putImageData() {},
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { buildScene } = await import('../src/game3d/world3d.js');
const { hazardPlanFor, ambientTideY, TIDE_PERIOD_S, TIDE_RISE_M } =
  await import('../src/game3d/hazards3d.js');

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

// Mesma ordem do tick do main3d: marcos → hazards → dressing (o tick do
// pool vive nos animators do dressing — spawns integram no mesmo frame).
function tickAll(scene, seconds) {
  const marks = scene.userData.worldMarks?.animators ?? [];
  const hz = scene.userData.ambientHazards?.animators ?? [];
  const dress = scene.userData.districtDressing?.animators ?? [];
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) {
    const t = i / 60;
    for (const fn of marks) fn(1 / 60, t);
    for (const fn of hz) fn(1 / 60, t);
    for (const fn of dress) fn(1 / 60, t);
  }
}

test('plano por mundo × preset: taxas e contagens escalam, nunca flat', () => {
  // Barburhen cidade fantasma: gotas locais + respingo, taxas por tier
  const rain = ['low', 'medium', 'high'].map((t) => hazardPlanFor('Barburhen', t, 7));
  assert.deepEqual(rain.map((p) => p.emitters.map((e) => e.kind)), [
    ['rain', 'rainSplash', 'acidMist'], ['rain', 'rainSplash', 'acidMist'], ['rain', 'rainSplash', 'acidMist'], // nevoa corrosiva 2026-12-21
  ], 'chuva em gotas + respingo em todo tier');
  assert.ok(rain.every((p) => p.emitters.every((e) => e.local)), 'volume local ao jogador');
  assert.deepEqual(rain.map((p) => p.emitters[0].rate), [90, 150, 220], 'gotas por preset');
  assert.deepEqual(rain.map((p) => p.emitters[1].rate), [36, 60, 90], 'respingos por preset');
  // Priadus: MAIS bancos E mais taxa por banco no high (contagem reduzida no low)
  const banks = ['low', 'medium', 'high'].map((t) => hazardPlanFor('Priadus', t, 7));
  assert.deepEqual(banks.map((p) => p.emitters.length), [3, 5, 6], 'bancos por preset');
  assert.deepEqual(banks.map((p) => p.emitters[0].rate), [6, 8, 10], 'taxa por banco por preset');
  // Ckesalth: véu + coluna, ambos escalam
  const smoke = ['low', 'medium', 'high'].map((t) => hazardPlanFor('Ckesalth', t, 7));
  assert.deepEqual(smoke.map((p) => p.emitters.map((e) => e.kind)), [
    ['smokeVeil', 'smokeColumn'], ['smokeVeil', 'smokeColumn'], ['smokeVeil', 'smokeColumn'],
  ], 'véu + coluna em todo tier');
  assert.deepEqual(smoke.map((p) => p.emitters[0].rate), [12, 22, 34], 'véu por preset');
  assert.deepEqual(smoke.map((p) => p.emitters[1].rate), [6, 10, 16], 'coluna por preset');
  // Arukheea: 6 emissores de espuma, taxa por emitter escala
  const foam = ['low', 'medium', 'high'].map((t) => hazardPlanFor('Arukheea', t, 7));
  assert.deepEqual(foam.map((p) => p.emitters.length), [6, 6, 6], 'espuma = 6 emissores');
  assert.deepEqual(foam.map((p) => p.emitters[0].rate), [3, 5, 8], 'espuma por preset');
  // CIGKV: sem hazard ambiente (o Pulso já é evento) — por decisão explícita
  assert.deepEqual(hazardPlanFor('CIGKV', 'high', 7).emitters, [], 'CIGKV sem plano');
  // Mundo desconhecido / tier desconhecido: vazio / fallback high
  assert.deepEqual(hazardPlanFor('Mundo-Futuro-99', 'high', 7).emitters, [], 'desconhecido vazio');
  assert.equal(hazardPlanFor('Barburhen', 'ultra', 7).tier, 'high', 'tier desconhecido → high');
  assert.equal(hazardPlanFor('Barburhen', 'ultra', 7).emitters[0].rate, 220, 'fallback high');
});

test('plano é determinístico por seed; seeds diferentes mudam os bancos', () => {
  const a = hazardPlanFor('Priadus', 'high', 7);
  const b = hazardPlanFor('Priadus', 'high', 7);
  assert.deepEqual(a, b, 'mesma seed → mesmo plano');
  const c = hazardPlanFor('Priadus', 'high', 8);
  // os 2 primeiros bancos são âncoras fixas (lago + matadouro); os demais variam
  assert.deepEqual(
    a.emitters.slice(0, 2).map((e) => e.origin),
    c.emitters.slice(0, 2).map((e) => e.origin),
    'âncoras canônicas fixas',
  );
  const moved = a.emitters.slice(2).some((e, i) =>
    e.origin.x !== c.emitters.slice(2)[i].origin.x || e.origin.z !== c.emitters.slice(2)[i].origin.z);
  assert.ok(moved, 'bancos por seed variam com a seed');
});

test('maré ambiente: 0 em t=0, pico +2,4 m, periódica de 150 s', () => {
  assert.equal(ambientTideY(0), 0, 't=0 vale 0 (base dos testes da Fase 5)');
  assert.equal(TIDE_PERIOD_S, 150, 'período pinado');
  assert.equal(TIDE_RISE_M, 2.4, 'amplitude pinada');
  assert.ok(Math.abs(ambientTideY(60) - 2.4) < 1e-9, 'pico aos 60 s');
  assert.ok(Math.abs(ambientTideY(75) - 2.4) < 1e-9, 'segura o pico até 75 s');
  assert.ok(ambientTideY(30) > 0 && ambientTideY(30) < 2.4, 'subida gradual aos 30 s');
  assert.equal(ambientTideY(150), 0, 'ciclo fecha aos 150 s');
  assert.equal(ambientTideY(210), ambientTideY(60), 'periódica (210 = 60 + 150)');
  assert.ok(ambientTideY(-30) >= 0 && ambientTideY(-30) <= 2.4, 't negativo não quebra');
});

test('buildScene registra ambientHazards por mundo (counts = plano)', () => {
  for (const id of WORLDS) {
    for (const tier of ['low', 'medium', 'high']) {
      const { scene } = buildScene(7, id, null, tier);
      const hz = scene.userData.ambientHazards;
      assert.ok(hz, `${id}/${tier}: registro presente`);
      assert.equal(hz.id, id, `${id}/${tier}: id`);
      assert.equal(hz.plan.tier, tier, `${id}/${tier}: tier do plano`);
      const plan = hazardPlanFor(id, tier, 7);
      assert.equal(hz.counts.emitters ?? 0, plan.emitters.length, `${id}/${tier}: counts = plano`);
      assert.equal(hz.animators.length, plan.emitters.length, `${id}/${tier}: 1 animator por emitter`);
      assert.equal(hz.emitters.length, plan.emitters.length, `${id}/${tier}: emitters`);
    }
  }
  const cigkv = buildScene(7, 'CIGKV', null, 'high').scene.userData.ambientHazards;
  assert.deepEqual(cigkv.counts, {}, 'CIGKV: counts vazio');
});

test('Barburhen: chuva ácida em gotas locais com respingo (cidade fantasma)', () => {
  const { scene, layout } = buildScene(7, 'Barburhen', null, 'high');
  // chuva só na área de risco: foco fora da Safe Zone, perto do spawn
  scene.userData.ringState = { x: 0, z: 0, radius: 300 };
  scene.userData.playerFocus = { ...layout.playerSpawn };
  tickAll(scene, 3);
  const snap = scene.userData.particles.snapshot();
  const drops = snap.filter((p) => p.shape === 1);
  const splashes = snap.filter((p) => p.shape === 2);
  assert.ok(drops.length > 80, `gotas caindo (${drops.length})`);
  assert.ok(splashes.length > 10, `respingos no chão (${splashes.length})`);
  const spawn = layout.playerSpawn;
  for (const p of drops) {
    assert.ok(p.vy < -14, 'gota em queda');
    assert.ok(Math.hypot(p.x - spawn.x, p.z - spawn.z) <= 60, 'gota no volume local do spawn');
    assert.ok(p.y >= -15 && p.y <= 30, 'gota no envelope local');
  }
  for (const p of splashes) assert.ok(p.y < 1, 'respingo rente ao chão');
  const fresh = buildScene(7, 'Barburhen', null, 'high').scene;
  fresh.userData.ringState = { x: 0, z: 0, radius: 300 };
  tickAll(fresh, 1);
  assert.ok(fresh.userData.particles.snapshot().some((p) => p.shape === 1), 'chove no 1º segundo');
});

test('Priadus: bancos de névoa com volume perto do chão', () => {
  const { scene } = buildScene(7, 'Priadus', null, 'high');
  tickAll(scene, 5);
  const snap = scene.userData.particles.snapshot();
  const banks = snap.filter((p) => p.size > 3 && p.y < 8);
  assert.ok(banks.length > 40, `puffs volumosos perto do chão (${banks.length})`);
  // um banco vive sobre o lago herói (-125√5,-125√5) — a névoa nasce do pântano
  const atLake = snap.filter((p) => Math.hypot(p.x + 125 * Math.sqrt(5), p.z + 125 * Math.sqrt(5)) < 20 && p.y < 6);
  assert.ok(atLake.length > 5, `névoa sobre o lago herói (${atLake.length})`);
});

test('Ckesalth: coluna densa na refinaria + véu na arena', () => {
  const { scene } = buildScene(7, 'Ckesalth', null, 'high');
  tickAll(scene, 5);
  const snap = scene.userData.particles.snapshot();
  // coluna na boca da chama da refinaria herói 5× (-262.9, 13.5, 247.5) — Fase 12.3
  const column = snap.filter((p) =>
    Math.hypot(p.x + 262.9, p.z - 247.5) < 15 && p.y > 10);
  assert.ok(column.length > 5, `fumaça densa na chaminé da refinaria (${column.length})`);
  // véu: fumaça subindo espalhada pela arena
  const veil = snap.filter((p) => p.y >= 1 && p.y <= 20 && Math.hypot(p.x, p.z) < 369); // Fase 12.3: véu na arena 5×
  assert.ok(veil.length > 30, `véu de fumaça na arena (${veil.length})`);
});

test('Arukheea: maré sobe visível + espuma na linha d\'água', () => {
  const { scene } = buildScene(7, 'Arukheea', null, 'high');
  const marks = scene.userData.worldMarks;
  const sea = scene.getObjectByName('arukheea-sea-ring');
  assert.ok(sea, 'anel do mar presente');
  const baseY = sea.position.y;
  for (const fn of marks.animators) fn(1 / 60, 60);
  assert.ok(sea.position.y > baseY + 2, `maré subiu sem evento (${sea.position.y.toFixed(2)})`);
  for (const fn of marks.animators) fn(1 / 60, 150);
  assert.ok(Math.abs(sea.position.y - baseY) < .1, 'maré recua ao fim do ciclo');
  // tsunami do evento soma POR CIMA da maré ambiente
  for (const fn of marks.animators) fn(1 / 60, 60);
  marks.applyHazard('tsunami', 1, 90);
  for (const fn of marks.animators) fn(1 / 60, 60);
  assert.ok(sea.position.y > 5, `tempestade sobre a maré alta (${sea.position.y.toFixed(2)})`);
  marks.applyHazard(null, 0, 0);
  // espuma na linha d'água (anel 185–205 m) acompanha a maré
  tickAll(scene, 3);
  const snap = scene.userData.particles.snapshot();
  const foam = snap.filter((p) => {
    const r = Math.hypot(p.x, p.z);
    return r >= 185 && r <= 205 && p.y > 0;
  });
  assert.ok(foam.length > 5, `espuma na linha d'água (${foam.length})`);
});

test('orçamento do pool: < 1000 vivos por mundo/tier após 5 s; low < high', () => {
  const live = {};
  for (const id of WORLDS) {
    for (const tier of ['low', 'medium', 'high']) {
      const { scene } = buildScene(7, id, null, tier);
      tickAll(scene, 5);
      const n = scene.userData.particles.activeCount;
      live[`${id}/${tier}`] = n;
      assert.ok(n < 1000, `${id}/${tier}: ${n} vivos < 1000 (capacidade 2048)`);
    }
  }
  for (const id of ['Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    assert.ok(live[`${id}/low`] <= live[`${id}/high`], `${id}: low (${live[`${id}/low`]}) ≤ high (${live[`${id}/high`]}) — emissor sólido invariante (colisão)`);
  }
});

test('determinismo: mesma seed → mesmo snapshot de partículas', () => {
  const snapOf = (seed) => {
    const { scene } = buildScene(seed, 'Barburhen', null, 'high');
    // chuva ácida só na área de risco: jogador fora da Safe Zone
    scene.userData.ringState = { x: 0, z: 0, radius: 380 };
    scene.userData.playerFocus = { x: 430, z: 0 };
    tickAll(scene, 3);
    return scene.userData.particles.snapshot().map((p) => ({
      x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3),
      vx: +p.vx.toFixed(3), vy: +p.vy.toFixed(3), vz: +p.vz.toFixed(3),
      age: +p.age.toFixed(3), life: +p.life.toFixed(3),
    }));
  };
  const a = snapOf(7);
  const b = snapOf(7);
  assert.ok(a.length > 100, `snapshot com partículas (${a.length})`);
  assert.deepEqual(a, b, 'mesma seed → mesmo snapshot');
  assert.notDeepEqual(a, snapOf(8), 'seed diferente → snapshot diferente');
});

test('ticker idempotente com hazards: 1 integração por frame', () => {
  const { scene } = buildScene(7, 'Ckesalth', null, 'high');
  const system = scene.userData.particles;
  assert.ok(system, 'pool presente');
  assert.ok(scene.userData.particlesTicker, 'ticker registrado');
  // partícula de vida 1,5 s plantada num ponto distintivo (0,50,0), sem
  // velocidade nem gravidade: com 1 tick/frame, após 1 s (60 frames) segue
  // viva (idade 1,0) no mesmo lugar; com 2 ticks/frame morreria (idade 2,0).
  system.spawn({ x: 0, y: 50, z: 0, life: 1.5, size: 1, alpha: 1 });
  tickAll(scene, 1);
  const planted = system.snapshot().filter((p) =>
    Math.abs(p.x) < 0.01 && Math.abs(p.y - 50) < 0.01 && Math.abs(p.z) < 0.01 && p.life === 1.5);
  assert.equal(planted.length, 1, 'partícula plantada sobreviveu a 1 s (1 tick/frame)');
  assert.ok(planted[0].age < 1.2, `idade integrada 1× (${planted[0].age.toFixed(2)} s)`);
});
