// Khaaos Run — FAUNA NA TELA (veredito Lucas 2026-12-20 20:50:
// "Funcionou ... tudo muito bom! Fauna ausente").
//
// Causa medida: presença no anel (#622, ≥80% dentro) NÃO era presença
// na tela. O animal de gameplay nascia no anel de botSpawns
// (200–650 m do jogador, vários fora do anel inicial) e o bind
// caça↔visual amarrava TODOS os meshes não-vitrine nesses animais —
// o plano visual do corredor desembarque→centro era anulado pelo sync.
// Sobrava a vitrine pequena no 1º quadro; minutos 2–4 com ≤35 m = 0 s
// em 4 mundos e animal mais perto a 69–96 m (seed 555, rota
// spawn→centro a 5 m/s, cone retrato ±15,5°).
//
// Correção travada aqui: estações de encontro no spawn de gameplay
// (corredor + miolo + setores, SSOT sim↔sala) e migração mais cedo/
// perto (78% → 32–55% do raio). A prova é NA TELA: cone retrato,
// tamanho angular da malha/enxame ≥0,6°, linha de visada livre de
// collider alto, minuto a minuto nos 5 mundos.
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
const { faunaPlacements, FAUNA_REAL_SIZE } = await import('../src/game3d/fauna3d.js');
const { createBrain, createFaunaContext, ringAgitation } = await import('../src/game3d/faunaAI3d.js');
const { createFaunaState, stepFauna } = await import('../src/game3d/faunaGameplay3d.js');
const { scheduleFor, phaseStateAt, centerDrift, arenaRingStartFor } = await import('../src/game3d/safeZone.js');
const { SCENARIOS } = await import('../src/game3d/scenarios.js');
const { trainRoute, platformSlotPose, seedHashOf } = await import('../src/shared/zuTrain.js');
const { convoySlotPose } = await import('../src/shared/zuConvoy.js');

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];
// extensão da malha/enxame (não o corpo): escorpião com pinça/cauda,
// caranguejo com pinças, enxame como nuvem legível
const SCREEN_SIZE = { scorpion: .55, crab: .6, locust: 2.2, mosquito: 1.8, fly: 1.6 };

function segHitsBox(x0, z0, x1, z1, c) {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dz = z1 - z0;
  for (const [p, d, lo, hi] of [[x0, dx, c.minX, c.maxX], [z0, dz, c.minZ, c.maxZ]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; }
    else {
      let a = (lo - p) / d, b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) return false;
    }
  }
  return t1 > .02 && t0 < .98;
}

function screenMinutes(seed, w) {
  const layout = buildWorldLayout(seed, w);
  const scenario = Object.values(SCENARIOS).find((s) => s.id === w);
  const sched = scheduleFor(w);
  const { items } = faunaPlacements(layout, w, { density: .75 });
  const fauna = createFaunaState({ seed, scenarioId: w, world: layout });
  // bind como buildFauna: ordem do plano, exclui vitrine/banda
  const boundIdx = new Set();
  const bySp = {};
  items.forEach((it, i) => {
    if (it.showcase || it.band) return;
    (bySp[it.kind] ??= []).push(i);
  });
  for (const ga of fauna.animals) {
    const i = (bySp[ga.species] || []).shift();
    if (i != null) boundIdx.add(i);
  }
  const brains = items.map((it, i) => {
    if (it.band || it.kind === 'whaleSkeleton') return null;
    const b = createBrain(it.kind, {
      id: `v${i}`, x: it.x, z: it.z, homeX: it.x, homeZ: it.z,
      homeR: it.homeR ?? 20, seed: i * 7.3,
    });
    if (it.cross) { b.tx = it.cross.x; b.tz = it.cross.z; }
    return b;
  });
  const sp = layout.playerSpawn;
  const route = trainRoute(sp, seedHashOf(seed));
  const slot = (w === 'Ckesalth' || w === 'Arukheea')
    ? convoySlotPose(route, 0, 0, 0) : platformSlotPose(route, 0, 0, 0);
  let px = slot.x, pz = slot.z;
  const dt = 0.2, T = 360;
  const perMin = Array.from({ length: 6 }, () => ({ visSec: 0, distinct: new Set() }));
  for (let t = 0; t < T; t += dt) {
    const ph = phaseStateAt(sched, t);
    const drift = centerDrift(scenario, ph.index) ?? { x: 0, z: 0 };
    const ring = { x: drift.x, z: drift.z, radius: ph.radius };
    // rota do jogador: desembarque → centro a 5 m/s, depois orbita o miolo
    let tx, tz;
    if (Math.hypot(px, pz) > 45) { tx = 0; tz = 0; }
    else {
      const a = Math.atan2(pz, px) + dt * 5 / 45;
      tx = Math.cos(a) * 45; tz = Math.sin(a) * 45;
    }
    const dx = tx - px, dz = tz - pz, dl = Math.hypot(dx, dz) || 1;
    const step = Math.min(dl, 5 * dt);
    px += dx / dl * step; pz += dz / dl * step;
    const look = Math.atan2(dx, dz);
    const ctx = createFaunaContext({
      player: { x: px, z: pz, noise: 1, posture: 'stand' },
      camX: px, camZ: pz, ring,
      agitation: ringAgitation(ring.radius, arenaRingStartFor(w)),
      microBoids: false,
    });
    brains.forEach((b, i) => { if (b && !boundIdx.has(i)) b.step(dt, t, ctx); });
    stepFauna(fauna, dt, {
      scenarioId: w, ring,
      targets: [{ id: 'p', x: px, z: pz, noise: 1, posture: 'stand', concealment: 0 }],
    });
    const ents = [];
    for (const a of fauna.animals) if (a.alive) ents.push({ kind: a.species, x: a.x, z: a.z, id: a.id });
    items.forEach((it, i) => {
      if (boundIdx.has(i) || it.kind === 'whaleSkeleton' || it.kind === 'shark') return;
      if (it.band) { ents.push({ kind: it.kind, x: it.x, z: it.z, id: `band${i}`, band: true }); return; }
      const b = brains[i];
      if (b) ents.push({ kind: it.kind, x: b.x, z: b.z, id: `v${i}` });
    });
    const m = perMin[Math.floor(t / 60)];
    let vis = false;
    for (const e of ents) {
      const d = Math.hypot(e.x - px, e.z - pz);
      if (d >= 120) continue;
      let rel = Math.atan2(e.x - px, e.z - pz) - look;
      while (rel > Math.PI) rel -= 2 * Math.PI;
      while (rel < -Math.PI) rel += 2 * Math.PI;
      if (Math.abs(rel) >= 15.5 * Math.PI / 180) continue; // cone retrato
      const size = SCREEN_SIZE[e.kind] ?? FAUNA_REAL_SIZE[e.kind] ?? 0.5;
      if (size / Math.max(d, 1) * 57.3 < 0.6) continue;    // reconhecível
      if (!e.band && (layout.colliders ?? []).some((c) =>
        (c.yMax ?? 99) > 1.6 && segHitsBox(px, pz, e.x, e.z, c))) continue;
      vis = true;
      m.distinct.add(e.id);
    }
    if (vis) m.visSec += dt;
  }
  return { perMin, fauna, layout };
}

test('fauna na tela: encontro visível em todo minuto, nos 5 mundos (Low, retrato)', () => {
  for (const seed of ['555', 'CIGKV-3D-01']) {
    for (const w of WORLDS) {
      const { perMin } = screenMinutes(seed, w);
      perMin.forEach((m, i) => {
        assert.ok(m.visSec >= 3,
          `${seed} ${w} min${i + 1}: só ${m.visSec.toFixed(0)}s de fauna reconhecível na tela`);
        assert.ok(m.distinct.size >= 1, `${seed} ${w} min${i + 1}: nenhum animal distinto na tela`);
      });
      assert.ok(perMin[0].visSec >= 15 && perMin[0].distinct.size >= 3,
        `${seed} ${w} min1: encontro inicial fraco (${perMin[0].visSec.toFixed(0)}s, ${perMin[0].distinct.size} distintos)`);
    }
  }
});

test('spawn de gameplay: estações de encontro, não anel de botSpawns', () => {
  for (const w of WORLDS) {
    const layout = buildWorldLayout('555', w);
    const fauna = createFaunaState({ seed: '555', scenarioId: w, world: layout });
    const sp = layout.playerSpawn;
    const dists = fauna.animals.map((a) => Math.hypot(a.x - sp.x, a.z - sp.z));
    assert.ok(Math.min(...dists) <= 60, `${w}: animal mais perto a ${Math.min(...dists).toFixed(0)} m do desembarque`);
    const near = dists.filter((d) => d <= 215).length;
    assert.ok(near >= Math.ceil(dists.length * 0.4),
      `${w}: só ${near}/${dists.length} animais a ≤215 m do desembarque`);
    // predador também encontra o jogador (não nasce só em setor distante)
    const predators = fauna.animals.filter((a) => ['jackal', 'dog', 'croc'].includes(a.species));
    if (predators.length) {
      const pd = Math.min(...predators.map((a) => Math.hypot(a.x - sp.x, a.z - sp.z)));
      assert.ok(pd <= 180, `${w}: predador mais perto a ${pd.toFixed(0)} m`);
    }
    // nenhum animal dentro de collider nem na praça central
    for (const a of fauna.animals) {
      assert.ok(Math.hypot(a.x, a.z) >= 50, `${w}: ${a.id} na praça central`);
      assert.ok(!(layout.colliders ?? []).some((c) =>
        a.x > c.minX - 1 && a.x < c.maxX + 1 && a.z > c.minZ - 1 && a.z < c.maxZ + 1),
      `${w}: ${a.id} dentro de collider`);
    }
  }
});
