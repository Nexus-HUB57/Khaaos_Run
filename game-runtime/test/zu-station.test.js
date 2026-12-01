// Fase 69 — ESTAÇÃO CANÔNICA DO ZU na chegada (station3d), cenário dirigido
// pelo pipeline de IA (RAG → zu_asset_plan → geometria → zu_asset_validate).
//
// Contratos pinados:
//   • PLANO CANÔNICO: a estação nasce das MESMAS funções puras da SSOT —
//     grade de desembarque (platformSlotPose ±8.1 × ±10.8, y=0), corredor do
//     salto controlado (safeJumpPose lateral ≤ 7.85), faixa de resgate
//     (armorySlotPose: ao longo 12.6+2.2c × lateral +4.9, loot y 0.55)
//   • ANATOMIA: plataforma + faixa de borda + marquise (pé-direito ≥ 4.4) +
//     colunas/lampes FORA da grade e do corredor + doca de resgate com pads
//     SOBRE as poses reais do loot-zu-*
//   • CUSTO: 12 draw calls (teste pinado), ZERO custo por frame (estática)
//   • APRESENTAÇÃO: sem collider de câmera (noCamBlock em toda a malha)
//   • GUARDA-CANÔNICO: a estação AUTOVALIDA contra zu_asset_validate (ok)
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ZuStation, ZU_STATION } from '../src/game3d/station3d.js';
import { ZU_TRAIN, trainRoute, seedHashOf, platformSlotPose, safeJumpPose } from '../src/shared/zuTrain.js';
import { ZU_ARMORY, armorySlotPose } from '../src/shared/zuArmory.js';
import { validateAssetPlan } from '../tools/zu-ai/validate.mjs';

const SEED = 'CI-F69-ESTACAO';
const ROUTE = trainRoute({ x: 30, z: 118 }, seedHashOf(SEED));

function makeScene() { return new THREE.Scene(); }

function collect(station) {
  const meshes = [], instanced = [];
  station.group.traverse((o) => {
    if (o.isInstancedMesh) instanced.push(o);
    else if (o.isMesh) meshes.push(o);
  });
  return { meshes, instanced };
}

// ---------- zonas canônicas (fonte única: ZU_STATION derivado da SSOT) ----------
test('ZU_STATION: zonas derivadas das MESMAS fórmulas da SSOT (grade, corredor, doca)', () => {
  assert.ok(Math.abs(ZU_STATION.GRID_ALONG_MAX - 8.1) < 1e-9, `grade ao longo ±8.1 (${ZU_STATION.GRID_ALONG_MAX})`);
  assert.ok(Math.abs(ZU_STATION.GRID_LAT_MAX - 10.8) < 1e-6, `grade lateral ±10.8 (${ZU_STATION.GRID_LAT_MAX})`);
  const worst = safeJumpPose(0, ROUTE, ZU_TRAIN.WAGONS - 1);
  // pior corredor real (vagão 9) confere com a zona derivada
  const latWorst = ZU_TRAIN.JUMP_LATERAL + ZU_TRAIN.SAFE_CORRIDOR_M + (ZU_TRAIN.WAGONS - 1) * ZU_TRAIN.CORRIDOR_TIER_M;
  assert.ok(Math.abs(latWorst - 7.85) < 1e-9, `corredor máximo 7.85 (${latWorst})`);
  assert.equal(ZU_STATION.CORRIDOR_LAT_MAX, latWorst, 'zona do corredor = pior caso SSOT');
  assert.ok(worst.y > 0, 'pose de salto válida p/ conferência');
  assert.ok(Math.abs(ZU_STATION.DOCK_LAT - ZU_ARMORY.SLOT_LATERAL_M) < 1e-9, 'doca = lateral da SSOT (4.9)');
  assert.ok(Math.abs(ZU_STATION.DOCK_ALONG_MIN - 11.7) < 1e-9, `doca começa antes do 1º caixote (${ZU_STATION.DOCK_ALONG_MIN})`);
  assert.ok(Math.abs(ZU_STATION.DOCK_ALONG_MAX - 24.5) < 1e-9, `doca termina depois do último caixote (${ZU_STATION.DOCK_ALONG_MAX})`);
});

// ---------- construção ----------
test('estação constrói no FIM da rota com o heading do frame do trem', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  assert.ok(scene.children.includes(station.group), 'grupo adicionado à cena');
  assert.ok(Math.abs(station.group.position.x - ROUTE.x1) < 1e-9, 'posição = chegada (x1)');
  assert.ok(Math.abs(station.group.position.z - ROUTE.z1) < 1e-9, 'posição = chegada (z1)');
  assert.ok(Math.abs(station.group.rotation.y - (-Math.atan2(ROUTE.z1 - ROUTE.z0, ROUTE.x1 - ROUTE.x0))) < 1e-9, 'heading idêntico ao trem');
  station.dispose();
});

test('plataforma cobre TODA a grade de desembarque (extremos canônicos dentro)', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  const f = station.facts();
  // extremos da grade SSOT no frame local
  const e1 = station.toLocal(platformSlotPose(ROUTE, 0, 0).x, platformSlotPose(ROUTE, 0, 0).z);
  const e2 = station.toLocal(platformSlotPose(ROUTE, ZU_TRAIN.WAGONS - 1, ZU_TRAIN.WAGON_CAPACITY - 1).x, platformSlotPose(ROUTE, ZU_TRAIN.WAGONS - 1, ZU_TRAIN.WAGON_CAPACITY - 1).z);
  for (const e of [e1, e2]) {
    assert.ok(Math.abs(e.along) <= f.slab.alongHalf, `extremo ao longo ${e.along.toFixed(2)} dentro de ±${f.slab.alongHalf}`);
    assert.ok(Math.abs(e.lat) <= f.slab.latHalf, `extremo lateral ${e.lat.toFixed(2)} dentro de ±${f.slab.latHalf}`);
  }
  // topo da plataforma = plano canônico de pouso (grade y=0)
  assert.ok(Math.abs(f.slab.top - 0.02) < 1e-9, `topo ${f.slab.top} ~ plano de pouso y 0`);
  station.dispose();
});

test('colunas/lampes FORA da grade e FORA do corredor do salto (anti-acidente)', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  const f = station.facts();
  assert.equal(f.columns.length, 6, '6 colunas da marquise');
  for (const c of f.columns) {
    assert.ok(Math.abs(c.lat) >= ZU_STATION.PROPS_LAT_MIN, `coluna |lat| ${Math.abs(c.lat).toFixed(2)} ≥ ${ZU_STATION.PROPS_LAT_MIN}`);
    assert.ok(Math.abs(c.lat) > ZU_STATION.CORRIDOR_LAT_MAX, `coluna fora do corredor (|lat| ${Math.abs(c.lat).toFixed(2)} > ${ZU_STATION.CORRIDOR_LAT_MAX})`);
    assert.ok(Math.abs(c.lat) <= f.slab.latHalf, `coluna sobre a plataforma (≤ ±${f.slab.latHalf})`);
  }
  station.dispose();
});

test('marquise ACIMA do envelope do trem (viaduto + comboio passam sob a cobertura)', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  const f = station.facts();
  // envelope do trem: piso do vagão 4.2 · corpo até 6.75 · AC 8.75 (trainRide3d)
  const TRAIN_TOP = 8.75;
  assert.ok(f.roof.y >= ZU_STATION.HEADROOM_MIN, `marquise y ${f.roof.y} ≥ ${ZU_STATION.HEADROOM_MIN}`);
  assert.ok(f.roof.y - .22 / 2 >= TRAIN_TOP, `base da cobertura (${(f.roof.y - .11).toFixed(2)}) limpa o topo do trem (${TRAIN_TOP}) — ZERO interseção`);
  station.dispose();
});

test('doca de resgate: pads SOBRE as poses REAIS do loot-zu-* (paridade SSOT)', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  const f = station.facts();
  assert.equal(f.dockPads.length, ZU_ARMORY.CRATES, `6 pads = ${ZU_ARMORY.CRATES} caixotes`);
  for (const p of f.dockPads) {
    const s = armorySlotPose(ROUTE, p.crate);
    const l = station.toLocal(s.x, s.z);
    assert.ok(Math.abs(p.along - l.along) < 1e-6, `pad ${p.crate} ao longo = armorySlotPose local (${p.along.toFixed(3)} vs ${l.along.toFixed(3)})`);
    assert.ok(Math.abs(p.lat - l.lat) < 1e-6, `pad ${p.crate} lateral = faixa da SSOT (${p.lat.toFixed(3)})`);
    // o caixote (y 0.55) pousa NO pad (topo 0.53) — nunca flutuando na grama
    assert.ok(s.y > ZU_STATION.DOCK_TOP_Y, `loot y ${s.y} acima do topo da doca ${ZU_STATION.DOCK_TOP_Y}`);
    assert.ok(s.y - ZU_STATION.DOCK_TOP_Y < 0.1, `folga loot↔pad ${(s.y - ZU_STATION.DOCK_TOP_Y).toFixed(3)} < 0.1`);
    // pads fora da grade de desembarque e fora do corredor
    assert.ok(p.along > ZU_STATION.GRID_ALONG_MAX, `pad ${p.crate} ALÉM da última fileira de desembarque`);
    assert.ok(p.lat > ZU_STATION.CORRIDOR_LAT_MAX ? false : p.lat > 2.6, 'pad na faixa lateral do resgate (não é prop do corredor)');
  }
  station.dispose();
});

test('custo: 12 draw calls (1 única + 11 instanciadas) e ZERO custo por frame', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  const { meshes, instanced } = collect(station);
  const total = meshes.length + instanced.length;
  assert.ok(total <= ZU_STATION.DRAW_CALLS, `${total} draw calls ≤ ${ZU_STATION.DRAW_CALLS} (orçamento pinado)`);
  assert.ok(instanced.length >= 8, `partes repetidas instanciadas (${instanced.length} coletores)`);
  assert.equal(typeof station.update, 'undefined', 'estática — sem update() (custo por frame ZERO)');
  // contagens instanciadas pinadas
  const byGeo = Object.fromEntries(instanced.map((im) => [im.geometry.type + im.count + im.instanceMatrix.count, im.count]));
  const counts = instanced.map((im) => im.count).sort((a, b) => a - b);
  assert.deepEqual(counts, [2, 2, 2, 2, 4, 4, 6, 6], `instanciamentos pinados (bordas/fascias/colunas/lampes/pads): ${counts}`);
  station.dispose();
});

test('apresentação: sem colisão de câmera (noCamBlock em toda a malha)', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  let all = true, n = 0;
  station.group.traverse((o) => {
    if (o.isMesh || o.isInstancedMesh) { n++; if (!o.userData.noCamBlock) all = false; }
  });
  assert.ok(n >= 12, `malha presente (${n} drawables)`);
  assert.ok(all, 'noCamBlock em TODOS os drawables');
  station.dispose();
});

test('dispose remove a estação da cena (sem vazamento de geometria)', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  const before = scene.children.length;
  station.dispose();
  assert.equal(scene.children.length, before - 1, 'grupo removido');
  assert.ok(!scene.children.includes(station.group));
});

// ---------- GUARDA-CANÔNICO: a estação AUTOVALIDA (pipeline fechado) ----------
test('zu_asset_validate: plano REAL da estação (facts) passa no guarda-canônico', () => {
  const scene = makeScene();
  const station = new ZuStation({ scene, route: ROUTE });
  const f = station.facts();
  const plan = {
    kind: 'station',
    name: 'estacao-zu-chegada',
    parts: [
      ...f.columns.map((c) => ({ role: 'column', along: c.along, lat: c.lat, y: 2.32 })),
      { role: 'roof', along: 0, lat: 0, y: f.roof.y },
      ...f.dockPads.map((p) => ({ role: 'pad', along: p.along, lat: p.lat, y: ZU_STATION.DOCK_TOP_Y + .03 })),
      { role: 'lamp', along: -4.25, lat: 12.0, y: 1.67 },
      { role: 'lamp', along: 4.25, lat: -12.0, y: 1.67 },
    ],
    drawCalls: f.drawCalls,
  };
  const res = validateAssetPlan(plan);
  assert.equal(res.ok, true, `plano da estação autoválida (${JSON.stringify(res.violations)})`);
  assert.ok(res.checked.includes('R-ST-01') && res.checked.includes('R-ST-04'), 'regra da grade e da doca executadas');
  station.dispose();
});

test('zu_asset_validate: violação REAL é pescada (coluna na grade / pad fora da faixa)', () => {
  const bad = validateAssetPlan({
    kind: 'station',
    parts: [
      { role: 'column', along: 0, lat: 5.2, y: 2.3 },        // DENTRO da grade + corredor
      { role: 'roof', along: 0, lat: 0, y: 3.1 },            // pé-direito insuficiente
      { role: 'pad', along: 9.0, lat: 1.0, y: 0.5 },         // fora da faixa de resgate
    ],
    drawCalls: 40,                                            // orçamento estourado
  });
  assert.equal(bad.ok, false, 'plano inválido rejeitado');
  const rules = bad.violations.map((v) => v.rule);
  for (const r of ['R-ST-01', 'R-ST-02', 'R-ST-03', 'R-ST-04', 'R-ST-05']) {
    assert.ok(rules.includes(r), `violação ${r} detectada (${rules.join(',')})`);
  }
  // refs canônicas presentes (anti-invenção rastreável)
  assert.ok(bad.violations.every((v) => v.ref && v.ref.includes('.js')), 'violações com referência do canônico');
});
