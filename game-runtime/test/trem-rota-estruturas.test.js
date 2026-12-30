// F73 — ROTA DO TREM SEM CRUZAR ESTRUTURAS ALTAS (achado medido da PR #473).
//
// Achado: a rota reta de 150 m (trainRoute) atravessa a pegada de estruturas
// mais altas que o topo do comboio (~8.75 m, F69) em mundos com spawn denso —
// Barburhen (edifícios 9–16 m) e Arukheea (torres 9 m). O trem é SÓ
// apresentação (sem colisão), então o cruzamento é um clip VISUAL do corpo/AC
// dentro da estrutura. O plano (planTrainRoute) mantém a rota base BIT A BIT
// quando ela já é livre (CIGKV validado ao vivo — 0 cruzamentos) e, quando
// cruza, devolve o MENOR desvio determinístico (±6° até ±150°, P1/estação
// imóvel, distância 150 m preservada). Fonte única dos obstáculos:
// layout.baseColliders (sólidos originais PRÉ-ocamento da Fase 24).
//
// #472 (comboio de caminhões — Ckesalth/Arukheea): o comboio REUSA trainRoute,
// então o MESMO planejador serve para os caminhões (paridade nos ramos 'train'
// e 'convoy' da sim e da sala).
//
// Paridade: sim (sim3d), sala (room3d) e cliente (fallback online de main3d)
// chamam o MESMO planejador com o MESMO layout determinístico → mesma rota nos
// três lados. Os testes aqui são agnósticos de modo (usam o layout direto).
import test from 'node:test';
import assert from 'node:assert/strict';
import { KhaaosSim3D, getWorldLayout } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { buildWorldLayout } from '../src/game3d/layout3d.js';
import {
  TRAIN_TALL_YMAX_M, TRAIN_ROUTE_MARGIN_M, TRAIN_ROUTE_STEP_DEG, TRAIN_ROUTE_HALF_TRIES,
  trainRoute, planTrainRoute, tallFootprints, segmentHitsFootprint, routeHitsTall, safeJumpPose, seedHashOf,
} from '../src/shared/zuTrain.js';
import { landingRoute } from '../src/shared/zuLanding.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';

// Mesma matemática da SSOT usada como ORÁCULO independente (reimplementada
// aqui de propósito: se alguém mudou a SSOT sem mudar o contrato, o teste pesca).
function hitsOraculo(x0, z0, x1, z1, fp, m = TRAIN_ROUTE_MARGIN_M) {
  const minX = fp.minX - m, maxX = fp.maxX + m, minZ = fp.minZ - m, maxZ = fp.maxZ + m;
  const dx = x1 - x0, dz = z1 - z0; let t0 = 0, t1 = 1;
  if (dx === 0) { if (x0 < minX || x0 > maxX) return false; }
  else { let ta = (minX - x0) / dx, tb = (maxX - x0) / dx; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return false; }
  if (dz === 0) { if (z0 < minZ || z0 > maxZ) return false; }
  else { let ta = (minZ - z0) / dz, tb = (maxZ - z0) / dz; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return false; }
  return true;
}
const cruzamentos = (world, seed, m = TRAIN_ROUTE_MARGIN_M) => {
  const tall = world.baseColliders.filter((c) => c.yMax > TRAIN_TALL_YMAX_M);
  const r = trainRoute(world.playerSpawn, seedHashOf(seed));
  return tall.filter((f) => hitsOraculo(r.x0, r.z0, r.x1, r.z1, f, m)).length;
};

// ---------- 1. SSOT — primitivas puras ----------
test('SSOT F73: constantes do envelope — topo do trem (F69) + folga, margem e passos pinados', () => {
  assert.equal(TRAIN_TALL_YMAX_M, 8.9);       // topo do comboio 8.75 (AC, F69) + 0.15
  assert.equal(TRAIN_ROUTE_MARGIN_M, 3);      // meia-largura ~1.7 + guarda
  assert.equal(TRAIN_ROUTE_STEP_DEG, 6);
  assert.equal(TRAIN_ROUTE_HALF_TRIES, 25);   // ±150°
});

test('SSOT F73: tallFootprints filtra yMax (armazém 9 entra, barracão 7.5 fica fora) e é puro', () => {
  const colliders = [
    { minX: 0, maxX: 10, minZ: 0, maxZ: 10, yMin: 0, yMax: 9, kind: 'warehouse' },
    { minX: 20, maxX: 30, minZ: 0, maxZ: 10, yMin: 0, yMax: 7.5, kind: 'barrack' },
    { minX: 40, maxX: 50, minZ: 0, maxZ: 10, yMin: 0, yMax: 8.9, kind: 'limítrofe' }, // yMax == limiar NÃO entra
    { minX: 60, maxX: 70, minZ: 0, maxZ: 10, yMin: 0, yMax: 16, kind: 'monolith' },
  ];
  const fps = tallFootprints(colliders);
  assert.equal(fps.length, 2); // 9 e 16
  assert.deepEqual(fps[0], { minX: 0, maxX: 10, minZ: 0, maxZ: 10, yMax: 9 });
  assert.deepEqual(tallFootprints(undefined), []);
  assert.deepEqual(tallFootprints(null), []);
  assert.deepEqual(tallFootprints([]), []);
  // pureza: a entrada não é mutada
  assert.equal(colliders.length, 4);
});

test('SSOT F73: segmento×AABB exato — atravessa, raspa dentro da margem, passa fora e casos degenerados', () => {
  const fp = { minX: 10, maxX: 20, minZ: 10, maxZ: 20, yMax: 12 };
  // atravessa o meio
  assert.equal(segmentHitsFootprint(0, 15, 30, 15, fp), true);
  // canto a canto (diagonal pelo interior)
  assert.equal(segmentHitsFootprint(0, 0, 30, 30, fp), true);
  // termina DENTRO da pegada
  assert.equal(segmentHitsFootprint(0, 15, 15, 15, fp), true);
  // para ANTES da pegada (não alcança)
  assert.equal(segmentHitsFootprint(0, 15, 6, 15, fp), false);
  // passa paralelo FORA da margem (24 − 20 = 4 > 3)
  assert.equal(segmentHitsFootprint(0, 24, 30, 24, fp), false);
  // passa paralelo DENTRO da margem (23 − 20 = 3 ≤ 3, borda inclusiva)
  assert.equal(segmentHitsFootprint(0, 23, 30, 23, fp), true);
  // ponto dentro da pegada
  assert.equal(segmentHitsFootprint(15, 15, 15, 15, fp), true);
});
test('SSOT F73: vertical a 4 m da borda com margem 3 NÃO toca (contrato do slab)', () => {
  const fp = { minX: 10, maxX: 20, minZ: 10, maxZ: 20, yMax: 12 };
  assert.equal(segmentHitsFootprint(15, 25, 15, 40, fp, 3), false); // 25 − 20 = 5 > 3
  assert.equal(segmentHitsFootprint(15, 23, 15, 40, fp, 3), true);  // 23 − 20 = 3 ≤ 3
});

test('SSOT F73: routeHitsTall — []/null são livres e a rota base da SSOT bate com o oráculo', () => {
  const world = getWorldLayout('F73-ORACULO', 'Barburhen');
  const r = trainRoute(world.playerSpawn, seedHashOf('F73-ORACULO'));
  const fps = tallFootprints(world.baseColliders);
  assert.equal(routeHitsTall(r, []), false);
  assert.equal(routeHitsTall(r, null), false);
  const esperado = fps.some((f) => hitsOraculo(r.x0, r.z0, r.x1, r.z1, f));
  assert.equal(routeHitsTall(r, fps), esperado);
});

// ---------- 2. Paridade bit a bit da rota base ----------
test('F73: sem obstáculos (ou base livre) o plano É a rota base — 64 seeds × 5 mundos, bit a bit', () => {
  for (const id of Object.keys(SCENARIOS)) {
    for (let i = 0; i < 64; i++) {
      const seed = `${id}:f73-paridade:${i}`;
      const world = getWorldLayout(seed, id);
      const base = trainRoute(world.playerSpawn, seedHashOf(seed));
      assert.deepEqual(planTrainRoute(world.playerSpawn, seedHashOf(seed), undefined), base, `${id} seed ${i} (undefined)`);
      assert.deepEqual(planTrainRoute(world.playerSpawn, seedHashOf(seed), []), base, `${id} seed ${i} (vazio)`);
      if (!routeHitsTall(base, tallFootprints(world.baseColliders))) {
        assert.deepEqual(planTrainRoute(world.playerSpawn, seedHashOf(seed), tallFootprints(world.baseColliders)), base, `${id} seed ${i} (livre)`);
      }
    }
  }
});

test('F73: CIGKV — a rota validada ao vivo não cruza NADA alto (0/64 seeds): plano ≡ base bit a bit', () => {
  for (let i = 0; i < 64; i++) {
    const seed = `CIGKV:f73-live:${i}`;
    const world = getWorldLayout(seed, 'CIGKV');
    assert.equal(cruzamentos(world, seed), 0, `seed ${i} não pode cruzar no CIGKV`);
    const base = trainRoute(world.playerSpawn, seedHashOf(seed));
    assert.deepEqual(planTrainRoute(world.playerSpawn, seedHashOf(seed), tallFootprints(world.baseColliders)), base);
  }
});

// ---------- 3. O plano ELIMINA os cruzamentos medidos (#473) ----------
test('F73: Barburhen/Arukheea/Ckesalth/Priadus — rota planejada é LIVRE em 512 seeds por mundo (fallback documentado à parte)', () => {
  // Fallback HONESTO documentado: Barburhen denso deixa ~7% das seeds sem rota
  // livre em ±150° (o plano devolve a base — comportamento de hoje). Este teste
  // pina o TETO do fallback para o pior mundo e exige 0 nos demais.
  const tetoFallbackBarburhen = 45; // medido 35/512 com margem 3 m — teto com folga
  const contagem = {};
  for (const id of ['Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    for (let i = 0; i < 512; i++) {
      const seed = `${id}:f73-livre:${i}`;
      const world = getWorldLayout(seed, id);
      const fps = tallFootprints(world.baseColliders);
      const base = trainRoute(world.playerSpawn, seedHashOf(seed));
      const plano = planTrainRoute(world.playerSpawn, seedHashOf(seed), fps);
      if (!routeHitsTall(base, fps)) {
        assert.deepEqual(plano, base, `${id}/${i}: rota base livre DEVE ser devolvida bit a bit`);
        continue;
      }
      // base cruzava → o plano precisa ser LIVRE (ou fallback documentado)
      if (routeHitsTall(plano, fps)) {
        assert.deepEqual(plano, base, `${id}/${i}: único fallback permitido é a rota base`);
        contagem[id] = (contagem[id] ?? 0) + 1;
      }
    }
  }
  // Fase 12.1: na arena 5× o desembarque cai em área aberta e o fallback
  // medido foi a 0/512 (contagem.Barburhen undefined) — teto segue pinado.
  assert.ok((contagem.Barburhen ?? 0) <= tetoFallbackBarburhen,
    `fallback de Barburhen (${contagem.Barburhen ?? 0}/512) passou do teto pinado ${tetoFallbackBarburhen}`);
  for (const id of ['Priadus', 'Ckesalth', 'Arukheea']) {
    assert.equal(contagem[id], undefined, `${id} não pode ter fallback`);
  }
});

test('F73: desvio MÍNIMO — o plano é o candidato de menor |k| livre e P1/estação ficam imóveis', () => {
  // procura uma seed de Barburhen cuja base cruza e cujo desvio é pequeno (k ≤ 5)
  let achou = false;
  for (let i = 0; i < 64 && !achou; i++) {
    const seed = `Barburhen:f73-minimo:${i}`;
    const world = getWorldLayout(seed, 'Barburhen');
    const fps = tallFootprints(world.baseColliders);
    const base = trainRoute(world.playerSpawn, seedHashOf(seed));
    if (!routeHitsTall(base, fps)) continue;
    const { x, z } = world.playerSpawn;
    const baseAngle = (seedHashOf(seed) % 360) * (Math.PI / 180);
    const plano = planTrainRoute(world.playerSpawn, seedHashOf(seed), fps);
    // P1 imóvel em TODOS os candidatos (estação do mundo não se move)
    assert.equal(plano.x1, x);
    assert.equal(plano.z1, z);
    assert.equal(Math.hypot(plano.x0 - x, plano.z0 - z), 150); // distância 150 m preservada
    // menor |k| livre: nenhum candidato com |k| menor é livre
    const kPlano = (() => {
      const angPlano = Math.atan2(plano.z0 - z, plano.x0 - x);
      let diff = angPlano - baseAngle;
      while (diff > Math.PI) diff -= 2 * Math.PI;   // wrap — atan2 ∈ [−π, π]
      while (diff < -Math.PI) diff += 2 * Math.PI;
      return Math.round(Math.abs(diff) / (TRAIN_ROUTE_STEP_DEG * Math.PI / 180));
    })();
    for (let k = 1; k < kPlano; k++) {
      for (const s of [1, -1]) {
        const a = baseAngle + s * k * TRAIN_ROUTE_STEP_DEG * (Math.PI / 180);
        const cand = { x0: x + Math.cos(a) * 150, z0: z + Math.sin(a) * 150, x1: x, z1: z };
        assert.equal(routeHitsTall(cand, fps), true, `k=${k} deveria cruzar (o plano escolheu k=${kPlano})`);
      }
    }
    achou = true;
  }
  assert.equal(achou, true, 'Barburhen precisa de ao menos 1 seed com cruzamento nesta faixa (densidade medida)');
});

test('F73: fallback determinístico — com TODOS os ângulos bloqueados o plano devolve a rota base', () => {
  // pegada que bloqueia o círculo inteiro: anel em volta do spawn a 100 m do P1
  const spawn = { x: 0, z: 0 };
  const anel = [];
  for (let a = 0; a < 360; a += 5) {
    const rad = a * Math.PI / 180;
    const px = Math.cos(rad) * 100, pz = Math.sin(rad) * 100;
    anel.push({ minX: px - 12, maxX: px + 12, minZ: pz - 12, maxZ: pz + 12, yMax: 16 });
  }
  const base = trainRoute(spawn, seedHashOf('qualquer-seed'));
  const plano = planTrainRoute(spawn, seedHashOf('qualquer-seed'), anel);
  assert.deepEqual(plano, base); // sem invenção: volta a rota de hoje
  assert.equal(routeHitsTall(plano, anel), true); // e ela cruza (documentado)
});

// ---------- 4. Paridade sim ↔ sala ↔ cliente (fonte única dos obstáculos) ----------
test('F73: sim e sala com a MESMA seed produzem a MESMA trainRoutePts (modo trem, CIGKV)', () => {
  const seed = 'F73-PARIDADE-SIM-ROOM';
  const sim = new KhaaosSim3D({ seed, botCount: 4, scenarioId: 'CIGKV' });
  sim.start('belt'); // dispara o zuIngress train (rota planejada)
  assert.notEqual(sim.trainRoutePts, null);
  const room = new MatchRoom3D({ id: 'f73-paridade', seed, capacity: 6, botFill: 4 });
  room.addPlayer('human');
  room.start('human', 'belt');
  assert.notEqual(room.trainRoutePts, null);
  assert.deepEqual(
    { x0: sim.trainRoutePts.x0, z0: sim.trainRoutePts.z0, x1: sim.trainRoutePts.x1, z1: sim.trainRoutePts.z1 },
    { x0: room.trainRoutePts.x0, z0: room.trainRoutePts.z0, x1: room.trainRoutePts.x1, z1: room.trainRoutePts.z1 },
  );
  // e é EXATAMENTE o que o planejador produz a partir do layout compartilhado
  const esperado = planTrainRoute(sim.world.playerSpawn, seedHashOf(seed), tallFootprints(sim.world.baseColliders));
  assert.deepEqual(
    { x0: sim.trainRoutePts.x0, z0: sim.trainRoutePts.z0, x1: sim.trainRoutePts.x1, z1: sim.trainRoutePts.z1 },
    { x0: esperado.x0, z0: esperado.z0, x1: esperado.x1, z1: esperado.z1 },
  );
});

test('F73: comboio/desembarque — sim e sala em Ckesalth (convoy) e Arukheea (landing) produzem a MESMA rota planejada', () => {
  for (const scenarioId of ['Ckesalth', 'Arukheea']) {
    const seed = `F73-PARIDADE-CONVOY-${scenarioId}`;
    const sim = new KhaaosSim3D({ seed, botCount: 4, scenarioId });
    assert.equal(sim.zuIngress.mode, scenarioId === 'Arukheea' ? 'landing' : 'convoy');
    sim.start('belt'); // dispara o zuIngress convoy (rota planejada)
    assert.notEqual(sim.trainRoutePts, null);
    const room = new MatchRoom3D({ id: `f73-paridade-${scenarioId}`, seed, capacity: 6, botFill: 4, scenarioId });
    room.addPlayer('human');
    room.start('human', 'belt');
    assert.notEqual(room.trainRoutePts, null);
    assert.deepEqual(
      { x0: sim.trainRoutePts.x0, z0: sim.trainRoutePts.z0, x1: sim.trainRoutePts.x1, z1: sim.trainRoutePts.z1 },
      { x0: room.trainRoutePts.x0, z0: room.trainRoutePts.z0, x1: room.trainRoutePts.x1, z1: room.trainRoutePts.z1 },
    );
    // e é EXATAMENTE o que o planejador produz a partir do layout compartilhado.
    // Arukheea (2026-12-27): desembarque naval não usa ângulo de seed — a
    // frota nasce no mar (radial para fora do centro) e encalha no spawn;
    // rota por seed podia nascer dentro da ilha e esconder os barcos.
    const esperado = scenarioId === 'Arukheea'
      ? landingRoute(sim.world.playerSpawn)
      : planTrainRoute(sim.world.playerSpawn, seedHashOf(seed), tallFootprints(sim.world.baseColliders));
    assert.deepEqual(
      { x0: sim.trainRoutePts.x0, z0: sim.trainRoutePts.z0, x1: sim.trainRoutePts.x1, z1: sim.trainRoutePts.z1 },
      { x0: esperado.x0, z0: esperado.z0, x1: esperado.x1, z1: esperado.z1 },
    );
    if (scenarioId === 'Arukheea') {
      assert.ok(Math.hypot(esperado.x0, esperado.z0) > Math.hypot(esperado.x1, esperado.z1),
        'frota nasce no mar, fora do raio do spawn');
      assert.equal(routeHitsTall(esperado, tallFootprints(sim.world.baseColliders)), false,
        'rota naval não cruza estrutura alta');
    }
  }
});

test('F73: builder cru (cliente online sem sim.world) dá o MESMO plano do getWorldLayout (baseColliders ≡ colliders sólidos)', () => {
  for (const id of ['CIGKV', 'Barburhen', 'Arukheea']) {
    for (let i = 0; i < 16; i++) {
      const seed = `${id}:f73-cliente:${i}`;
      const memo = getWorldLayout(seed, id);
      const cru = buildWorldLayout(seed, id);
      const doMemo = planTrainRoute(memo.playerSpawn, seedHashOf(seed), tallFootprints(memo.baseColliders));
      const doCru = planTrainRoute(cru.playerSpawn, seedHashOf(seed), tallFootprints(cru.baseColliders ?? cru.colliders));
      assert.deepEqual(doCru, doMemo, `${id}/${i}: fallback do cliente ≡ planejamento do servidor`);
    }
  }
});

// ---------- 5. Integrado: salto controlado continua dentro do anel com a rota planejada ----------
test('F73: safeJumpPose com a rota planejada pousa DENTRO da zona segura do mundo (5 seeds × 4 mundos × vagões extremos)', () => {
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Arukheea']) {
    for (let i = 0; i < 5; i++) {
      const seed = `${id}:f73-salto:${i}`;
      const world = getWorldLayout(seed, id);
      const plano = planTrainRoute(world.playerSpawn, seedHashOf(seed), tallFootprints(world.baseColliders));
      const safeR = (id === 'CIGKV' ? 380 : 170) - 15;
      for (const wagon of [0, 9]) {
        for (const ms of [8000, 12000, 15999]) {
          const pose = safeJumpPose(ms, plano, wagon, safeR);
          assert.ok(Math.hypot(pose.x, pose.z) <= safeR + 1e-6,
            `${id}/${i} vagão ${wagon} ms ${ms}: pouso fora do anel`);
        }
      }
    }
  }
});
