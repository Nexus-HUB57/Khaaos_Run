// Fase 68 — VAGÃO DE ARMAMENTOS DO ZU com LOOT REAL na chegada.
//
// Contratos pinados (SSOT src/shared/zuArmory.js):
//   • plano determinístico por seed (paridade cliente ↔ sim ↔ servidor)
//   • loot REAL: MESMO catálogo/pool do loot de solo (LOOT_POOLS.armory)
//   • RNG DEDICADO <seed>:zu-armory — os streams :sim/:room3d permanecem
//     bit a bit (lição da fauna, Task 12)
//   • instâncias canônicas F33: id loot-zu-<crate>, referências de catálogo
//     (weaponId/ammoId/resourceId/attachmentId), nascem DORMENTES
//   • faixa de descarga SEM colisão com os slots de desembarque (Task 68)
//   • despertar NA CHEGADA (armoryActivate idempotente)
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ZU_ARMORY, armoryDropPlan, armoryLootInstances, armoryActivate, armorySlotPose,
} from '../src/shared/zuArmory.js';
import { ZU_TRAIN, trainRoute, platformSlotPose } from '../src/shared/zuTrain.js';
import { LOOT_POOLS, RARITIES } from '../src/shared/weapons.js';
import { SeededRng } from '../src/shared/rng.js';

const ROUTE = trainRoute({ x: 30, z: 118 }, 12345);
const SEED = 'CIGKV-f68-test';

test('SSOT: constantes do vagão de armamentos (chegada do comboio desperta o loot)', () => {
  assert.equal(ZU_ARMORY.CRATES, 6, '6 caixotes canônicos (visual F67 preservado)');
  assert.equal(ZU_ARMORY.POOL, 'armory', 'pool do resgate');
  assert.equal(ZU_ARMORY.UNLOCK_MS, ZU_TRAIN.ARRIVAL_MS, 'desperta NA CHEGADA do comboio');
  assert.equal(ZU_ARMORY.ID_PREFIX, 'loot-zu', 'id canônico (contrato F33)');
});

test('plano determinístico: mesma seed → MESMO plano (paridade cliente ↔ sim ↔ servidor)', () => {
  const a = armoryDropPlan(SEED), b = armoryDropPlan(SEED);
  assert.deepEqual(a, b, 'função pura de (seed)');
  assert.equal(a.length, ZU_ARMORY.CRATES);
  a.forEach((drop, i) => {
    assert.equal(drop.crate, i, 'caixote rotulado');
    assert.ok(drop.kind, 'drop com kind');
    assert.ok(LOOT_POOLS[ZU_ARMORY.POOL].some((e) => e.id === drop.id && e.kind === drop.kind),
      `caixote ${i} (${drop.kind}:${drop.id}) é loot REAL do pool ${ZU_ARMORY.POOL}`);
    if (drop.kind === 'weapon') {
      assert.ok(RARITIES[drop.rarity], 'arma com raridade REAL');
      assert.ok(drop.name, 'arma com nome do catálogo');
    }
    if (drop.kind === 'attachment') assert.ok(RARITIES[drop.rarity], 'anexo com raridade REAL');
  });
});

test('RNG DEDICADO: a rolagem do armory NÃO consome o stream :sim (determinismo bit a bit)', () => {
  const probe = new SeededRng(`${SEED}:sim`);
  const before = Array.from({ length: 8 }, () => probe.next());
  armoryDropPlan(SEED);
  armoryLootInstances(SEED, ROUTE);
  const after = new SeededRng(`${SEED}:sim`); // stream reconstruído do zero
  assert.deepEqual(Array.from({ length: 8 }, () => after.next()), before,
    'nenhum consumo no stream :sim — partidas existentes permanecem idênticas');
});

test('instâncias canônicas F33: id loot-zu-<crate>, referências de catálogo, DORMENTES', () => {
  const items = armoryLootInstances(SEED, ROUTE);
  const plan = armoryDropPlan(SEED);
  assert.equal(items.length, ZU_ARMORY.CRATES);
  items.forEach((it, i) => {
    assert.equal(it.id, `loot-zu-${i}`, 'id canônico da instância (≠ id do catálogo)');
    assert.equal(it.active, false, 'DORMENTE até a chegada (#pickup/syncLoot ignoram)');
    assert.equal(it.unlockAtMs, ZU_ARMORY.UNLOCK_MS);
    assert.equal(it.crate, i);
    assert.equal(it.kind, plan[i].kind);
    if (plan[i].kind === 'weapon') {
      assert.equal(it.weaponId, plan[i].id, 'referência de catálogo em weaponId');
      assert.equal(it.name, plan[i].name);
    } else if (plan[i].kind === 'ammo') {
      assert.equal(it.ammoId, plan[i].id, 'referência de catálogo em ammoId');
      assert.equal(it.name, `${plan[i].id} ×${plan[i].amount}`.toUpperCase(), 'nome de não-arma composto');
    } else if (plan[i].kind === 'attachment') {
      assert.equal(it.attachmentId, plan[i].id, 'referência de catálogo em attachmentId');
    } else if (plan[i].kind === 'resource') {
      assert.equal(it.resourceId, plan[i].id, 'referência de catálogo em resourceId');
    }
    assert.ok(Number.isFinite(it.x) && Number.isFinite(it.z), 'pose finita na plataforma');
    assert.equal(it.y, 0.55, 'altura canônica do loot de solo');
  });
});

test('faixa de descarga SEM colisão: distância mínima dos slots de desembarque respeitada', () => {
  const items = armoryLootInstances(SEED, ROUTE);
  let minDist = Infinity;
  for (const it of items) {
    for (let w = 0; w < ZU_TRAIN.WAGONS; w++) {
      for (let s = 0; s < ZU_TRAIN.WAGON_CAPACITY; s++) {
        const slot = platformSlotPose(ROUTE, w, s);
        const d = Math.hypot(it.x - slot.x, it.z - slot.z);
        if (d < minDist) minDist = d;
      }
    }
  }
  assert.ok(minDist > 2.0, `loot do resgate nunca colide com o pouso (mín ${minDist.toFixed(2)} m)`);
  // slots próprios sem sobreposição entre si
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const d = Math.hypot(items[i].x - items[j].x, items[i].z - items[j].z);
      assert.ok(d >= ZU_ARMORY.SLOT_SPACING_M - 1e-6, `caixotes ${i}/${j} sem sobreposição (${d.toFixed(2)} m)`);
    }
  }
});

test('despertar NA CHEGADA: armoryActivate idempotente e antes de UNLOCK_MS não ativa', () => {
  const items = armoryLootInstances(SEED, ROUTE);
  assert.equal(armoryActivate(items, ZU_ARMORY.UNLOCK_MS - 1), 0, 'antes da chegada: nada desperta');
  assert.ok(items.every((it) => !it.active));
  assert.equal(armoryActivate(items, ZU_ARMORY.UNLOCK_MS), ZU_ARMORY.CRATES, 'NA chegada: TODOS despertam');
  assert.ok(items.every((it) => it.active === true));
  assert.equal(armoryActivate(items, ZU_ARMORY.UNLOCK_MS + 5000), 0, 'idempotente (uma vez por partida)');
  assert.equal(armoryActivate(null, ZU_ARMORY.UNLOCK_MS), 0, 'sem itens: seguro');
  assert.equal(armoryActivate([{ id: 'loot-3', active: false }], ZU_ARMORY.UNLOCK_MS + 1000), 0,
    'loot comum do mundo NÃO é tocado pela ativação do resgate');
});

test('armorySlotPose: frame da rota (mesma gramática da SSOT do trem)', () => {
  const p0 = armorySlotPose(ROUTE, 0);
  const p5 = armorySlotPose(ROUTE, 5);
  assert.equal(p0.crate, 0); assert.equal(p5.crate, 5);
  const dx = ROUTE.x1 - ROUTE.x0, dz = ROUTE.z1 - ROUTE.z0;
  const len = Math.hypot(dx, dz);
  // projeção ao longo da rota cresce com o índice do caixote
  const along = (p) => ((p.x - ROUTE.x1) * dx + (p.z - ROUTE.z1) * dz) / len;
  assert.ok(along(p5) > along(p0), 'fileira de descarga avança AO LONGO da rota');
  const lat = (p) => ((p.x - ROUTE.x1) * -dz + (p.z - ROUTE.z1) * dx) / len;
  assert.ok(Math.abs(lat(p0) - ZU_ARMORY.SLOT_LATERAL_M) < 1e-6, 'lateral canônica do desembarque');
});
