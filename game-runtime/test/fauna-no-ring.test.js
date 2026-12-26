// Khaaos Run — FAUNA NO RING (veredito Lucas 2026-12-19 22:15:
// "melhorou bastante mas quase não vi animais no ring").
//
// Causa medida (seed 555, Low): fauna de gameplay era 3–9 animais/mundo
// agrupados em 2 spots; migração só reagia já FORA do anel, LOD far não
// fugia e o clamp de homeR prendia no território — no meio da partida
// Barburhen tinha 3/27 visuais dentro do ring, Priadus 0/13, Arukheea
// 2/8, e ~0 animais a ≤35 m do jogador nas fases 2–4.
//
// Correção travada aqui: migração antecipada (85% do raio → alvo a
// 45–70% no mesmo setor, viagem à velocidade própria incl. LOD far, sem
// teleporte de clamp), gameplay até o limite do bind visual no Low com
// chacal/cão jogando e spawn espalhado pelos botSpawns.
import test from 'node:test';
import assert from 'node:assert/strict';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  bezierCurveTo() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, setTransform() {}, drawImage() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { buildWorldLayout } = await import('../src/game3d/layout3d.js');
const { faunaPlacements } = await import('../src/game3d/fauna3d.js');
const { createBrain, createFaunaContext, ringAgitation } = await import('../src/game3d/faunaAI3d.js');
const { createFaunaState, stepFauna } = await import('../src/game3d/faunaGameplay3d.js');
const { scheduleFor, phaseStateAt, centerDrift, arenaRingStartFor } = await import('../src/game3d/safeZone.js');
const { SCENARIOS } = await import('../src/game3d/scenarios.js');

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

test('fauna no ring: presença mínima dentro do anel por fase/mundo (Low)', () => {
  for (const w of WORLDS) {
    const layout = buildWorldLayout('555', w);
    const scenario = Object.values(SCENARIOS).find((s) => s.id === w);
    const sched = scheduleFor(w);
    const total = Math.min(sched.at(-1).endAt, 600);
    const { items } = faunaPlacements(layout, w, { density: .75 });
    const brains = items
      .filter((i) => !i.band && i.kind !== 'whaleSkeleton' && i.kind !== 'shark')
      .map((i, idx) => createBrain(i.kind, {
        id: `v${idx}`, x: i.x, z: i.z, homeX: i.x, homeZ: i.z,
        homeR: i.homeR ?? 20, seed: idx * 7.3,
      }));
    const fauna = createFaunaState({ seed: '555', scenarioId: w, world: layout });
    const fin = scenario?.ringFinal ?? { x: 0, z: 0 };
    const sp = layout.playerSpawn;
    const dt = 1 / 20;
    const checks = new Map(); // fase -> {visual, gameplay} no meio da fase
    for (let t = 0; t <= total; t += dt) {
      const ph = phaseStateAt(sched, t * (sched.at(-1).endAt / total));
      const drift = centerDrift(scenario, ph.index) ?? { x: 0, z: 0 };
      const ring = { x: drift.x, z: drift.z, radius: ph.radius };
      const k = Math.min(1, t / total);
      const px = sp.x + (fin.x - sp.x) * k, pz = sp.z + (fin.z - sp.z) * k;
      const ctx = createFaunaContext({
        player: { x: px, z: pz, noise: 1, posture: 'stand' },
        camX: px, camZ: pz, ring,
        agitation: ringAgitation(ring.radius, arenaRingStartFor(w)),
        microBoids: false,
      });
      for (const b of brains) b.step(dt, t, ctx);
      stepFauna(fauna, dt, {
        scenarioId: w, ring,
        targets: [{ id: 'p', x: px, z: pz, noise: 1, posture: 'stand', concealment: 0 }],
      });
      // meio de cada fase (60 s após a transição): migração já assentou
      const elapsed = t * (sched.at(-1).endAt / total);
      if (ph.index >= 2 && elapsed >= sched[ph.index].startAt + sched[ph.index].seconds / 2 && !checks.has(ph.index)) {
        checks.set(ph.index, {
          visual: brains.filter((b) => Math.hypot(b.x - ring.x, b.z - ring.z) <= ring.radius).length,
          visualTotal: brains.length,
          gameplay: fauna.animals.filter((a) => a.alive
            && Math.hypot(a.x - ring.x, a.z - ring.z) <= ring.radius).length,
          gameplayTotal: fauna.animals.length,
        });
      }
    }
    for (const [phase, c] of checks) {
      assert.ok(c.visual >= Math.ceil(c.visualTotal * 0.8),
        `${w} fase ${phase}: visual dentro do ring ${c.visual}/${c.visualTotal} < 80%`);
      assert.ok(c.gameplay >= Math.ceil(c.gameplayTotal * 0.8),
        `${w} fase ${phase}: gameplay dentro do ring ${c.gameplay}/${c.gameplayTotal} < 80%`);
    }
    assert.ok(checks.size >= 3, `${w}: fases medidas ${checks.size}`);
  }
});

test('migração: animal fora do ring viaja p/ dentro sem teleporte (LOD far)', () => {
  const brain = createBrain('rat', {
    x: 179, z: 280, homeX: 179, homeZ: 280, homeR: 16, seed: 1,
  });
  const ring = { x: -224, z: 212, radius: 151 };
  let prev = { x: brain.x, z: brain.z };
  let maxStep = 0;
  for (let t = 0; t < 180; t += 0.05) {
    const ctx = createFaunaContext({
      player: { x: -184, z: 219 }, camX: -184, camZ: 219, ring, agitation: .6,
    });
    brain.step(0.05, t, ctx);
    maxStep = Math.max(maxStep, Math.hypot(brain.x - prev.x, brain.z - prev.z));
    prev = { x: brain.x, z: brain.z };
  }
  assert.ok(Math.hypot(brain.x - ring.x, brain.z - ring.z) <= ring.radius,
    'rato terminou dentro do ring');
  assert.ok(maxStep < 1, `sem teleporte: maior passo ${maxStep.toFixed(2)} m/tick`);
});

test('gameplay: contagens até o bind visual no Low e spawn espalhado', () => {
  const expected = { CIGKV: 15, Barburhen: 20, Priadus: 9, Ckesalth: 12, Arukheea: 8 }; // 2026-12-21: = visual Low
  for (const w of WORLDS) {
    const layout = buildWorldLayout('555', w);
    const fauna = createFaunaState({ seed: '555', scenarioId: w, world: layout });
    assert.equal(fauna.animals.length, expected[w], `${w}: animais de gameplay`);
    // espalhado: nenhum par a <8 m (antes agrupava em 2 spots)
    for (let i = 0; i < fauna.animals.length; i++) {
      for (let j = i + 1; j < fauna.animals.length; j++) {
        const a = fauna.animals[i], b = fauna.animals[j];
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 8,
          `${w}: ${a.id} e ${b.id} agrupados`);
      }
    }
    // bind: gameplay por espécie ≤ visuais bindáveis (Low .75 − vitrine)
    const { items } = faunaPlacements(layout, w, { density: .75 });
    const bySpecies = {};
    for (const a of fauna.animals) bySpecies[a.species] = (bySpecies[a.species] ?? 0) + 1;
    for (const [species, n] of Object.entries(bySpecies)) {
      const bindable = items.filter((i) => i.kind === species && !i.band).length; // vitrine atingivel desde 2026-12-21
      assert.ok(n <= bindable, `${w} ${species}: gameplay ${n} > bindável ${bindable}`);
    }
  }
});
