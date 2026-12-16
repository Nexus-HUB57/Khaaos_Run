// Khaaos Run — Fase 2.3 — CIGKV: fechar a vitrine (+ salto fora do anel,
// Pulso Khaaos, altímetro e câmera TPS do reteste da PR #447).
//
// Cada teste ancora um fato da reprodução empírica (sim real / buildScene):
// vitrine visível a ≤100 m do spawn; salto controlado nunca fora do anel;
// Pulso só após o desbloqueio de combate; altímetro mostra a descida;
// câmera nunca gruda na cabeça.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene, fogDensityFor } from '../src/game3d/world3d.js';
import { getWorldLayout, KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { ZU_TRAIN, trainRoute, trainDoorJumpPose, safeJumpPose, seedHashOf } from '../src/shared/zuTrain.js';
import { cameraBlockDistance } from '../src/game3d/cull3d.js';
import { createOperative, attachWeapon } from '../src/game3d/entities3d.js';

const DT = 1 / 30;
const step = (sim, seconds, input = {}) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step({ ...DEFAULT_INPUT, ...input }, DT);
};
// createOperative usa canvas 2D (texturas) — mesmo stub dos testes de marcos
const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}
const fogFactor = (d) => 1 - Math.exp(-((fogDensityFor('CIGKV') * d) ** 2)); // Fase 12 — densidade real do mundo (0,00116)
const SPAWN = SCENARIOS.CIGKV.playerSpawn; // (0, 335)

// câmera do olhar inicial: olho no spawn, yaw 0 (de frente para o centro, -Z)
function spawnFrustum() {
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);
  cam.position.set(SPAWN.x, 1.62, SPAWN.z);
  cam.lookAt(SPAWN.x, 1.62, SPAWN.z - 40);
  cam.updateMatrixWorld(true);
  const frustum = new THREE.Frustum();
  frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  return frustum;
}

// ══════════════════════════════════════════════════════════════════════════
// 1. VITRINE — os marcos existem PERTO do spawn e no frustum inicial
// ══════════════════════════════════════════════════════════════════════════

test('Fase 2.3 vitrine: anel, holowall, 3 casas pastéis, rua e poças a ≤100 m do spawn', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'high');
  scene.updateMatrixWorld(true);
  const marks = scene.userData.worldMarks;
  assert.deepEqual(
    { vitrineRing: marks.counts.vitrineRing, vitrineHolowall: marks.counts.vitrineHolowall, vitrineHouses: marks.counts.vitrineHouses, vitrineRoad: marks.counts.vitrineRoad, vitrineMudPatches: marks.counts.vitrineMudPatches, vitrinePuddles: marks.counts.vitrinePuddles },
    { vitrineRing: 1, vitrineHolowall: 1, vitrineHouses: 3, vitrineRoad: 1, vitrineMudPatches: 4, vitrinePuddles: 5 },
    'vitrine completa (mesmas contagens do anel, perto do spawn)',
  );
  const ring = scene.getObjectByName('cigkv-vitrine-ring');
  assert.ok(ring, 'anel da vitrine presente');
  assert.equal(ring.material.emissive?.getHexString?.(), '00e5ff', 'anel CIANO #00E5FF (P1)');
  assert.equal(ring.position.y, 10, 'anel em pé, centro a 10 m');
  assert.ok(Math.abs(ring.rotation.x) < 1e-6, 'anel sem rotação X (em pé, não deitado)');
  const holo = scene.getObjectByName('cigkv-vitrine-holowall');
  assert.ok(holo, 'holowall da vitrine presente');
  assert.equal(holo.material.emissive?.getHexString?.(), '00e5ff', 'holowall CIANO #00E5FF (P1)');
  assert.ok(holo.material.opacity >= 0.55, `holowall opaca (op=${holo.material.opacity})`);
  const houses = [];
  scene.traverse((o) => { if (o.name === 'cigkv-vitrine-officer-house') houses.push(o); });
  assert.equal(houses.length, 3, '3 casas da vitrine');
  // CIGKV REALISMO: casa é fundida por material; pastel vive no material
  // da parede (BufferGeometry), não num BoxGeometry cru.
  // B2 (#560): material.color virou MULTIPLICADOR compensado (tint/base);
  // a cor autorada — o pastel canônico, albedo final — vive em
  // userData.tintTarget. Mesmo conjunto exato pinado, sem afrouxar.
  const pastels = ['b85c4a', 'c9d4c5', 'd9c7a8'];
  const wallColors = new Set();
  for (const h of houses) {
    const colors = [];
    h.traverse((o) => {
      if (o.isMesh) colors.push(o.material.userData?.tintTarget?.replace('#', '').toLowerCase()
        ?? o.material.color.getHexString());
    });
    const pastel = colors.find((c) => pastels.includes(c));
    assert.ok(pastel, `casa da vitrine com parede pastel (${colors.join(',')})`);
    wallColors.add(pastel);
  }
  assert.deepEqual([...wallColors].sort(), ['b85c4a', 'c9d4c5', 'd9c7a8'], 'pastéis canônicos (areia, sálvia, vermelha)');
  // distância ao spawn + névoa: tudo ≤100 m, névoa <10% (no anel era ~290 m / 43%)
  for (const [name, obj] of [['anel', ring], ['holowall', holo], ...houses.map((h, i) => [`casa${i}`, h])]) {
    const d = Math.hypot(obj.position.x - SPAWN.x, obj.position.z - SPAWN.z);
    assert.ok(d <= 100, `${name} a ${d.toFixed(1)} m do spawn (≤100 m)`);
    assert.ok(fogFactor(d) < 0.1, `${name}: névoa ${(100 * fogFactor(d)).toFixed(1)}% (<10%)`);
  }
  const road = scene.getObjectByName('cigkv-vitrine-dirt-road');
  assert.ok(road, 'rua de terra da vitrine presente');
  const roadD = Math.hypot(road.position.x - SPAWN.x, road.position.z - SPAWN.z);
  assert.ok(roadD <= 100, `rua a ${roadD.toFixed(1)} m do spawn (≤100 m)`);
});

test('Fase 2.3 vitrine: marcos no frustum do olhar inicial (sem precisar girar a câmera)', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'high');
  scene.updateMatrixWorld(true);
  const frustum = spawnFrustum();
  const inFrustum = (obj) => {
    let hit = false;
    obj.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (frustum.intersectsObject(o)) hit = true;
    });
    return hit;
  };
  for (const name of ['cigkv-vitrine-ring', 'cigkv-vitrine-holowall', 'cigkv-vitrine-dirt-road']) {
    const obj = scene.getObjectByName(name);
    assert.ok(obj, `${name} presente`);
    assert.ok(inFrustum(obj), `${name} dentro do frustum a partir do spawn (yaw 0)`);
  }
  const houses = [];
  scene.traverse((o) => { if (o.name === 'cigkv-vitrine-officer-house') houses.push(o); });
  assert.equal(houses.length, 3);
  for (const [i, h] of houses.entries()) {
    assert.ok(inFrustum(h), `casa${i} da vitrine dentro do frustum a partir do spawn`);
  }
});

test('Fase 2.3 vitrine: marcos do anel PRESERVADOS (nada saiu do cenário)', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'high');
  const marks = scene.userData.worldMarks;
  assert.deepEqual(
    { armoryRing: marks.counts.armoryRing, holowall: marks.counts.holowall, officerHouses: marks.counts.officerHouses, dirtRoad: marks.counts.dirtRoad, mudPatches: marks.counts.mudPatches, puddles: marks.counts.puddles },
    { armoryRing: 1, holowall: 1, officerHouses: 3, dirtRoad: 1, mudPatches: 4, puddles: 5 },
    'contagens do anel intactas — a vitrine SOMA, não substitui',
  );
  // o anel distante continua fora da área jogável (r ≥ 190 m)
  for (const name of ['cigkv-armory-ring', 'cigkv-holowall']) {
    const obj = scene.getObjectByName(name);
    assert.ok(Math.hypot(obj.position.x, obj.position.z) >= 190, `${name} distante segue no anel (r ≥ 190 m)`);
  }
});

test('Fase 2.3 vitrine: folga de estruturas altas em 50 seeds (nada esconde a vitrine)', () => {
  const points = [
    { x: -25, z: 261, r: 12 }, { x: -16, z: 269, r: 8 }, // hotfix: holowall fora do corredor de marcha (Fase 12: vitrine desliza com o spawn)
    { x: -39, z: 279, r: 6 }, { x: -25, z: 281, r: 6 }, { x: -11, z: 279, r: 6 },
    { x: -53, z: 291, r: 6 }, { x: -25, z: 291, r: 6 }, { x: 3, z: 291, r: 6 },
  ];
  for (let i = 1; i <= 50; i++) {
    const layout = getWorldLayout(`seed-${i}`, 'CIGKV');
    for (const v of points) {
      for (const s of layout.structures) {
        if (s.h <= 6) continue;
        const clearance = Math.hypot(s.x - v.x, s.z - v.z) - Math.max(s.w ?? 5, s.d ?? 5) / 2 - v.r;
        assert.ok(clearance >= 0, `seed-${i}: estrutura alta ${s.kind} (${s.h}m) invade a vitrine em (${v.x},${v.z})`);
      }
    }
  }
});

// ══════════════════════════════════════════════════════════════════════════
// 2. SALTO CONTROLADO — pouso sempre dentro da zona segura
// ══════════════════════════════════════════════════════════════════════════

test('Fase 2.3 salto: safeJumpPose nunca pousa fora do anel (200 seeds × vagões × janelas)', () => {
  const safeR = ZU_TRAIN.JUMP_SAFE_RADIUS_M;
  assert.equal(safeR, 155, 'raio seguro travado (anel 170 − margem 15)');
  for (let i = 0; i < 200; i++) {
    const seed = `seed-${i}`;
    const route = trainRoute({ ...SPAWN }, seedHashOf(seed));
    for (const elapsed of [8000, 9500, 12000, 15500]) {
      for (let w = 0; w < 10; w++) {
        const pose = safeJumpPose(elapsed, route, w);
        const d = Math.hypot(pose.x, pose.z);
        assert.ok(d <= safeR, `${seed} t=${elapsed} vagão ${w}: pouso a ${d.toFixed(1)} m do centro (> ${safeR} m)`);
        assert.equal(pose.y, ZU_TRAIN.JUMP_HEIGHT, 'altura do salto preservada');
      }
    }
  }
});

test('Fase 2.3 salto: clamp preserva o corredor seguro e o determinismo', () => {
  const route = trainRoute({ x: 30, z: 118 }, seedHashOf('ZU-T68'));
  for (let w = 0; w < 10; w++) {
    const pose = safeJumpPose(9500, route, w);
    const base = trainDoorJumpPose(9500, route);
    const dBase = Math.hypot(pose.x - base.x, pose.z - base.z);
    assert.ok(dBase >= ZU_TRAIN.SAFE_CORRIDOR_M - 1e-9, `vagão ${w}: corredor ≥ ${ZU_TRAIN.SAFE_CORRIDOR_M} m (d=${dBase.toFixed(3)})`);
    assert.deepEqual(safeJumpPose(9500, route, w), pose, 'determinismo puro');
  }
  const p0 = safeJumpPose(9500, route, 0), p9 = safeJumpPose(9500, route, 9);
  assert.ok(Math.hypot(p0.x - p9.x, p0.z - p9.z) > ZU_TRAIN.CORRIDOR_TIER_M * 8 - 1e-9, 'faixas de vagões distintos não colidem');
});

test('Fase 2.3 salto: doorJump da sim pousa dentro do anel (antes: 40% fora em 9 s)', () => {
  for (let i = 0; i < 50; i++) {
    const sim = new KhaaosSim3D({ seed: `seed-${i}`, botCount: 0 });
    sim.start('rush');
    step(sim, 9);
    assert.equal(sim.doorJump(), true, `seed-${i}: salto em 9 s`);
    const d = Math.hypot(sim.player.x, sim.player.z);
    assert.ok(d <= 365, `seed-${i}: pouso a ${d.toFixed(1)} m do centro (> 365 m, raio seguro do CIGKV 5×)`);
  }
});

// ══════════════════════════════════════════════════════════════════════════
// 3. PULSO KHAAOS — só corre com o combate liberado (como o relógio do Ring)
// ══════════════════════════════════════════════════════════════════════════

test('Fase 2.3 pulso: timer NÃO corre durante a viagem de trem (sim offline)', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 0 });
  sim.start('rush');
  step(sim, 25); // embarque + rota + portas (travado até 31 s)
  assert.equal(sim.quantumTimer, 0, 'timer parado durante a trava de combate');
  assert.equal(sim.quantumActive, false);
  step(sim, 100); // t=125 s: ainda muito antes do Pulso de 600 s
  assert.equal(sim.quantumActive, false, 'sem pulso antes dos 600 s de combate');
  assert.ok(sim.quantumTimer < SCENARIOS.CIGKV.survival.intervalSeconds);
  // Combate: o colete não protege de fome/sede (o soak antigo absorvia 60%
  // até disso) — idle por 600 s o jogador morre de sede antes do Pulso.
  // O fixture mantém a vitalidade cheia: o alvo do teste é o TIMER.
  while (sim.quantumTimer < SCENARIOS.CIGKV.survival.intervalSeconds - 1) {
    sim.player.hunger = 100; sim.player.thirst = 100; sim.player.life = 100;
    step(sim, Math.min(30, SCENARIOS.CIGKV.survival.intervalSeconds - 1 - sim.quantumTimer));
  }
  assert.equal(sim.quantumActive, false, 'o Pulso ainda não iniciou antes do limite');
  step(sim, 1.1);
  assert.equal(sim.quantumActive, true, 'Pulso dispara após 600 s de combate liberado');
});

test('Fase 2.3 pulso: timer NÃO corre durante a trava na sala autoritativa', () => {
  const room = new MatchRoom3D({ id: 'f23-pulso', seed: 'F23-PULSO', region: 'sa-east', capacity: 2, botFill: 1, scenarioId: 'CIGKV' });
  assert.ok(room.addPlayer('v0', 'OPERADOR-0'));
  assert.ok(room.start('v0', 'belt'));
  room.tick(1); // travado (desbloqueio em +31 s)
  assert.equal(room.quantumTimer, 0, 'timer parado durante a trava de combate');
  assert.equal(room.quantumActive, false);
  room.combatLockedUntil = Date.now() - 1000; // combate liberado
  for (let i = 0; i < SCENARIOS.CIGKV.survival.intervalSeconds - 1; i++) room.tick(1);
  assert.equal(room.quantumActive, false, 'Pulso não antecipa o intervalo de 600 s');
  room.tick(2);
  assert.equal(room.quantumActive, true, 'Pulso dispara após 600 s de combate liberado');
});

// ══════════════════════════════════════════════════════════════════════════
// 4. ALTÍMETRO — a descida É mostrada (não confirmado como bug de código)
// ══════════════════════════════════════════════════════════════════════════

test('Fase 2.3 altímetro: salto de porta mostra a descida 006→001 (não 000 fixo)', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 0 });
  sim.start('rush');
  step(sim, 9);
  assert.equal(sim.doorJump(), true);
  const shown = [];
  for (let i = 0; i < 60; i++) {
    const p = sim.player;
    const dropping = !!p.dropPhase && !p.onGround;
    if (dropping) shown.push(Math.max(0, Math.round(p.y)));
    sim.step({ ...DEFAULT_INPUT }, DT);
    if (!p.dropPhase) break;
  }
  assert.ok(shown.length >= 3, `queda registrada em ${shown.length} amostras`);
  assert.equal(shown[0], 6, `primeira leitura 006 (veio ${shown[0]})`);
  assert.ok(shown.includes(1), 'chega a 001 antes do pouso');
  assert.ok(shown.every((v, i) => i === 0 || v <= shown[i - 1]), 'descida monotônica (nunca congela em 000 no ar)');
});

test('Fase 2.3 altímetro: airdrop legado mostra 140→000 em ~8 s', () => {
  const sim = new KhaaosSim3D({ seed: 'F21-LAND-AIR', botCount: 0, airdrop: true });
  sim.start('rush');
  const p = sim.player;
  assert.equal(p.dropPhase, 'sky');
  assert.equal(Math.round(p.y), 140, 'inserção a 140 m');
  const shown = [Math.round(p.y)];
  for (let s = 1; s <= 9; s++) {
    step(sim, 1);
    if (p.dropPhase) shown.push(Math.round(p.y));
    else break;
  }
  assert.ok(shown.length >= 5, `descida registrada (${shown.join('→')})`);
  assert.ok(shown[1] < shown[0], 'altitude cai no 1º segundo');
  assert.ok(Math.min(...shown) <= 5, 'chega perto do chão antes do pouso');
});

// ══════════════════════════════════════════════════════════════════════════
// 5. CÂMERA TPS — nunca gruda na cabeça; arma não bloqueia
// ══════════════════════════════════════════════════════════════════════════

test('Fase 2.3 câmera: cameraBlockDistance ignora o campo próximo e tem piso 1,2 m', () => {
  const box = (d) => ({ object: { geometry: { type: 'BoxGeometry' } }, distance: d });
  const cyl = (d) => ({ object: { geometry: { type: 'CylinderGeometry' } }, distance: d });
  const plane = (d) => ({ object: { geometry: { type: 'PlaneGeometry' } }, distance: d });
  assert.equal(cameraBlockDistance({ hits: [], len: 4.4 }), 4.4, 'sem hits → alvo');
  assert.equal(cameraBlockDistance({ hits: [box(0.5)], len: 4.4 }), 4.4, 'poste a 0,5 m é ignorado (antes: câmera a 0,5 m)');
  assert.equal(cameraBlockDistance({ hits: [box(0.9)], len: 4.4 }), 4.4, 'hit a 0,9 m é ignorado (campo próximo)');
  assert.equal(cameraBlockDistance({ hits: [box(2)], len: 4.4 }), 1.7, 'parede a 2 m → câmera a 1,7 m');
  assert.equal(cameraBlockDistance({ hits: [box(1.0)], len: 4.4 }), 1.2, 'hit a 1,0 m → piso de 1,2 m (antes: 0,7 m)');
  assert.equal(cameraBlockDistance({ hits: [box(0.5), cyl(2.5)], len: 4.4 }), 2.2, 'hit colado é ignorado, o próximo atrás bloqueia');
  assert.equal(cameraBlockDistance({ hits: [plane(1.5)], len: 4.4 }), 4.4, 'plano não bloqueia (só Box/Cylinder)');
  assert.equal(cameraBlockDistance({ hits: [box(5)], len: 4.4 }), 4.4, 'hit além do alvo não bloqueia');
});

test('Fase 2.3 câmera: arma anexada ao operativo tem noCamBlock (corpo já tinha)', () => {
  for (const weapon of ['ar47', 'm4', 'mp5']) {
    const op = createOperative({ variant: 'T62_GRIP' });
    const rig = attachWeapon(op.parts, op.group, weapon);
    const flagged = [];
    let total = 0;
    rig.group.traverse((o) => {
      if (!o.isMesh) return;
      total++;
      if (o.userData.noCamBlock) flagged.push(o);
    });
    assert.ok(total > 0, `${weapon}: arma tem meshes`);
    assert.equal(flagged.length, total, `${weapon}: ${flagged.length}/${total} meshes da arma com noCamBlock`);
  }
});
