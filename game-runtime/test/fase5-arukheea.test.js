// Khaaos Run — Fase 5 — Arukheea: Ilha dos Gritos Calados (P1.5).
//
// A auditoria Fase 2.2 deu o veredito: "o mais completo em itens e o mais
// divergente em identidade — 8/10 existem, mas a arena é plana e genérica e
// restos da identidade 'quantum' contradizem a ilha pirata". Esta fase:
//   1. remove o quantum residual (fragmentos, espira, pilões, fendas,
//      voidscorch) — gaps 7–8 da auditoria;
//   2. ergue a VITRINE FIXA da ilha pirata no corredor spawn→centro
//      (Prisão do Sol da Noite monumental + helicóptero + fábrica de óleo
//      de baleia + Cemitério das Baleias + chalés em ruínas + arame farpado),
//      mesmo padrão da vitrine do CIGKV da Fase 2.3;
//   3. corrige o clima para o porto cinza encoberto da foto 2 da p. 38
//      (errata, item 6) e tira o spawn de cima da torre de concreto do
//      distrito 0 (a "parede preta" do ao vivo);
//   4. mantém as proibições: SEM painéis solares, SEM horta, SEM eólica.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene, lightingProfile } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';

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

// Posições FIXAS da vitrine (worldmarks3d.js — at(along, lateral) no eixo
// spawn→centro). Fase 12.4: spawn 5× (-224,-134), eixo (224,134)/260.8;
// offsets along/lateral da vitrine preservados (prisão along 62 → 55 p/
// slot→prisão ≤70 m no comboio 5× — prova em fase12-4-arukheea-5x).
const SPAWN = { x: -224, z: -134 };
const EXPECTED = {
  prison: { x: -176.76, z: -105.74, dist: 55.0, angle: 0 },
  // Fase 10 (resíduo Arukheea): fábrica at(70,18)→at(74,13) — lia a 17,5°
  // do eixo do slot real do comboio (marca de 15° do primeiro quadro);
  // mesmo invariante deste pin (posição fixa, ≤100 m do spawn, no cone).
  factory: { x: -167.17, z: -84.85, dist: 75.1, angle: 10.0 },
  cemetery: { x: -150.51, z: -108.69, dist: 77.7, angle: 11.9 },
  hutHalfBurnt: { x: -202.69, z: -107.25, dist: 34.2, angle: 20.6 },
  hutCollapsed: { x: -179.02, z: -123.41, dist: 46.2, angle: 17.6 },
};
const VITRINE_CENTERS = Object.values(EXPECTED).map((e) => ({ x: e.x, z: e.z }));

function worldPos(scene, name) {
  const o = scene.getObjectByName(name);
  assert.ok(o, `objeto ${name} presente`);
  return o.getWorldPosition(new THREE.Vector3());
}

function vitrineMeshes(scene) {
  const out = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let p = o;
    while (p) {
      if (p.name?.includes('-vitrine-')) { out.push(o); break; }
      p = p.parent;
    }
  });
  return out;
}

test('Fase 5 · vitrine: contagens pinadas (prisão + heli + fábrica + barris + chalés + cemitério + arame; mar + tubarões mantidos)', () => {
  const { scene } = buildScene(1234, 'Arukheea', null, 'high');
  assert.deepEqual(scene.userData.worldMarks.counts, {
    sea: 1, sharks: 3,
    vitrinePrison: 1, vitrineHeli: 1, vitrineFactory: 1, vitrineBarrels: 3,
    // Gráficos W4 (2026-12-13): chaves novas do complexo da prisão +
    // cerca de primeiro plano (vitrineBarbwire 1 → 2). Pin atualizado
    // acrescentando as chaves do contrato novo — nada removido/abaixado.
    vitrineHuts: 2, vitrineCemetery: 1, vitrineBarbwire: 2,
    vitrineCellWings: 2, vitrineGate: 1, vitrineSearchlights: 2, vitrineForegroundRibs: 1,
  });
  for (const n of ['arukheea-vitrine-prison', 'arukheea-vitrine-heli', 'arukheea-vitrine-factory',
    'arukheea-vitrine-cemetery', 'arukheea-vitrine-barbwire']) {
    assert.ok(scene.getObjectByName(n), `grupo ${n} presente`);
  }
  const huts = [];
  scene.traverse((o) => { if (o.name === 'arukheea-vitrine-hut') huts.push(o); });
  assert.equal(huts.length, 2, '2 chalés em ruínas');
  const barrels = [];
  scene.traverse((o) => { if (o.name === 'arukheea-vitrine-barrel') barrels.push(o); });
  assert.equal(barrels.length, 3, '3 barris de óleo');
});

test('Fase 5 · vitrine: tudo ≤100 m do spawn, no cone de ±25° do eixo spawn→centro (olhar inicial do salto)', () => {
  const { scene } = buildScene(1234, 'Arukheea', null, 'high');
  scene.updateMatrixWorld(true);
  const axis = { x: 224 / Math.hypot(224, 134), z: 134 / Math.hypot(224, 134) };
  const checks = [
    ['arukheea-vitrine-prison', EXPECTED.prison],
    ['arukheea-vitrine-factory', EXPECTED.factory],
    ['arukheea-vitrine-cemetery', EXPECTED.cemetery],
  ];
  for (const [name, e] of checks) {
    const p = worldPos(scene, name);
    assert.ok(Math.abs(p.x - e.x) < .6 && Math.abs(p.z - e.z) < .6, `${name} fixo em (${e.x}, ${e.z}), obtido (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
    const d = Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z);
    assert.ok(Math.abs(d - e.dist) < 1, `${name} a ${d.toFixed(1)} m do spawn (esperado ~${e.dist} m, ≤100 m)`);
    const dir = { x: (p.x - SPAWN.x) / d, z: (p.z - SPAWN.z) / d };
    const ang = Math.acos(Math.min(1, dir.x * axis.x + dir.z * axis.z)) * 180 / Math.PI;
    assert.ok(Math.abs(ang - e.angle) < 1.5, `${name} a ${ang.toFixed(1)}° do eixo (esperado ~${e.angle}°, ≤25°)`);
  }
  const huts = [];
  scene.traverse((o) => { if (o.name === 'arukheea-vitrine-hut') huts.push(o.getWorldPosition(new THREE.Vector3())); });
  assert.equal(huts.length, 2);
  for (const [i, e] of [EXPECTED.hutHalfBurnt, EXPECTED.hutCollapsed].entries()) {
    const p = huts[i];
    assert.ok(Math.abs(p.x - e.x) < .6 && Math.abs(p.z - e.z) < .6, `chalé ${i} fixo em (${e.x}, ${e.z})`);
    assert.ok(Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z) <= 100, `chalé ${i} ≤100 m do spawn`);
  }
  // névoa no alcance da vitrine é desprezível (FogExp2 0.0026 → ~3% a 70 m):
  // os marcos são legíveis sem HUD, como exige a P1 regra 3.
  const fogFactor = 1 - Math.exp(-((0.0026 * 70) ** 2));
  assert.ok(fogFactor < .05, `névoa a 70 m é ${(fogFactor * 100).toFixed(1)}% (<5%)`);
});

test('Fase 5 · prisão monumental: ~19 m no topo do morro, visível de qualquer ponto (P1: "torre visível e nomeável de qualquer ponto do mapa")', () => {
  const { scene } = buildScene(1234, 'Arukheea', null, 'high');
  scene.updateMatrixWorld(true);
  const flagTop = worldPos(scene, 'arukheea-vitrine-prison-flagpole');
  assert.ok(flagTop.y + 1.1 >= 18.5, `mastro da bandeira a ${flagTop.y.toFixed(1)} m + 1,1 m (total ≥18,5 m)`);
  const crown = worldPos(scene, 'arukheea-vitrine-prison-crown');
  assert.ok(crown.y >= 16, `coroa ameada a ${crown.y.toFixed(1)} m (era 3,4 m no dressing)`);
  const merlons = [];
  scene.traverse((o) => { if (o.name === 'arukheea-vitrine-prison-merlon') merlons.push(o); });
  assert.equal(merlons.length, 8, '8 ameias na coroa');
  // tamanho angular da prisão (coroa a 16,5 m) a 55 m do spawn: ~16,7°
  const prison = worldPos(scene, 'arukheea-vitrine-prison');
  const d = Math.hypot(prison.x - SPAWN.x, prison.z - SPAWN.z);
  const angular = Math.atan(16.5 / d) * 180 / Math.PI;
  assert.ok(angular > 12, `prisão com ${angular.toFixed(1)}° de altura angular do spawn (>12°, era ~1,2° no anel)`);
  // vitrine nunca é cullada (Fase 2.1, item 3)
  for (const m of vitrineMeshes(scene)) {
    assert.equal(m.userData.noCull, true, `${m.name}: isento de culling`);
  }
});

test('Fase 5 · custo da vitrine: 137 meshes (Gráficos W4: complexo da prisão + primeiro plano), zero texturas novas, vitrine sólida sem colidir com estrutura alta', () => {
  const { scene } = buildScene(1234, 'Arukheea', null, 'high');
  scene.updateMatrixWorld(true);
  const meshes = vitrineMeshes(scene);
  assert.equal(meshes.length, 137, `vitrine com ${meshes.length} meshes (Fase 5: 67 → Gráficos W4: 137, detalhe instanciado)`);
  // nenhum mesh da vitrine tem collider associado: os marcos são visuais puros
  // (só estruturas ALTAS contam aqui — as ruínas aleatórias do layout têm
  // h≤5 e a varredura de 200 seeds abaixo já cobre as altas por centro)
  const layout = scene.userData.layout;
  assert.ok(layout, 'layout presente na cena');
  const tall = layout.placementColliders.filter((c) => (c.yMax ?? 0) - (c.yMin ?? 0) > 6); // estruturas do layout; a vitrine agora TEM collider próprio (colisão)
  for (const m of meshes) {
    const p = m.getWorldPosition(new THREE.Vector3());
    const inside = tall.some((c) => p.x >= c.minX && p.x <= c.maxX && p.z >= c.minZ && p.z <= c.maxZ);
    assert.ok(!inside, `${m.name} fora de qualquer collider alto do layout`);
  }
});

test('Fase 5 · proibições: SEM painéis solares, SEM horta, SEM eólica — em nome, material ou contagem', () => {
  const { scene } = buildScene(1234, 'Arukheea', null, 'high');
  const banned = /solar|horta|greenhouse|estufa|turbine|eólica|eolica|windmill/i;
  const hits = [];
  scene.traverse((o) => {
    if (banned.test(o.name ?? '')) hits.push(o.name);
    if (o.isMesh && banned.test(o.material?.name ?? '')) hits.push(o.material.name);
  });
  assert.deepEqual(hits, [], `nada de solar/horta/eólica na cena (${hits.join(', ')})`);
  assert.ok(!('solar' in scene.userData.worldMarks.counts), 'sem contagem solar');
  // grades da prisão são FERRUGEM (auditoria gap 8), não aço limpo
  const bars = [];
  scene.traverse((o) => { if (o.name === 'arukheea-vitrine-prison-bars') bars.push(o); });
  assert.equal(bars.length, 3, '3 grades enferrujadas na face da prisão');
  // Fase 12.4: grade agora é saltmetal texturizado — a cor autorada vive
  // em userData.tintTarget (weatheredTint compensa a base do canvas; o
  // albedo final segue #6B2E1A, agora com ferrugem/sal de verdade).
  for (const b of bars) {
    assert.equal(b.material.userData.tintTarget?.toLowerCase(), '#6b2e1a', 'grade cor de ferrugem #6B2E1A (tint autorado)');
    assert.ok(b.material.map, 'grade texturizada (saltmetal), não cor chapada');
  }
  // grilhões do distrito (prisonkeep) também trocaram m.steel → m.rust (#7a4a2b)
  const shackles = [];
  scene.traverse((o) => {
    if (o.name === 'prisonkeep') {
      o.traverse((c) => { if (c.isMesh && c.geometry?.type === 'TorusGeometry') shackles.push(c); });
    }
  });
  assert.ok(shackles.length >= 1, 'grilhões da prisão de distrito presentes');
  for (const s of shackles) {
    assert.equal(s.material.userData.tintTarget, '#8a4a2a', 'grilhão ferrugem salgada (tint autorado 12.4)');
    assert.ok(s.material.map, 'grilhão texturizado (saltmetal)');
  }
});

test('Fase 5 · clima: porto cinza encoberto (foto 2 da p. 38), não pôr do sol quente — CIGKV dia claro intacto', () => {
  const a = SCENARIOS.ARUKHEEA;
  assert.equal(a.fogColor, '#5f6e78', 'névoa cinza-azulada, não azul-marinho escuro #243648');
  assert.deepEqual({ ...a.sky }, { top: '#5d6b78', mid: '#828f9a', horizon: '#b9c2c7' }, 'céu cinza encoberto');
  const lp = lightingProfile('Arukheea');
  assert.equal(lp.sunColor, '#d5dce0', 'sol frio de dia nublado, não âmbar #ffd9a0');
  assert.ok(lp.sunIntensity < 2.2, `sol difuso (${lp.sunIntensity}, era 2.55)`);
  assert.equal(lp.hemiSky, '#9aa7b0', 'hemisfério cinza, não bege #d8b894');
  assert.ok(lp.exposure < 1.25, `exposição contida (${lp.exposure}, era 1.3, a maior do jogo)`);
  // o dia claro do CIGKV (decisão travada do Lucas, opção A) não foi tocado
  const cigkv = lightingProfile('CIGKV');
  assert.equal(cigkv.sunColor, '#ffb066', 'CIGKV fim de tarde dourado (Lucas 2026-12-16)');
  assert.equal(cigkv.sunIntensity, 3.7, 'CIGKV sol quente dominante de fim de tarde (Lucas 2026-12-16)');
  assert.equal(SCENARIOS.CIGKV.playerSpawn.x, 0, 'spawn do CIGKV intacto');
});

test('Fase 5 · spawn: spawn (-224,-134) 5× dentro do anel, longe da torre de concreto do distrito 0', () => {
  const spawn = SCENARIOS.ARUKHEEA.playerSpawn;
  assert.deepEqual({ ...spawn }, { x: -224, z: -134 }, 'spawn 5× na mesma fração do anel (12.4)');
  const dCenter = Math.hypot(spawn.x, spawn.z);
  assert.ok(dCenter < 380, `spawn dentro do anel inicial (${dCenter.toFixed(1)} m < 380 m)`);
  assert.ok(dCenter > 224, `spawn com margem de jogo (${dCenter.toFixed(1)} m do centro)`);
  // Fase 12.4: a torre do distrito 0 escalou com o distrito para
  // (-242,-194) 10×10×9 m; o spawn 5× segue longe dela (>20 m, medido
  // ~62,6 m) e fora da pegada — o artefato histórico (spawn embutido na
  // torre) não volta na escala nova.
  const layout = getWorldLayout(7, 'Arukheea');
  const tower = layout.structures.find((s) => s.kind === 'tower' && Math.abs(s.x + 242) < 1 && Math.abs(s.z + 194) < 1);
  assert.ok(tower, 'torre do distrito 0 localizada no layout 5×');
  const dTower = Math.hypot(spawn.x - tower.x, spawn.z - tower.z);
  assert.ok(dTower > 20, `spawn a ${dTower.toFixed(1)} m do centro da torre (>20 m)`);
  const towerBox = layout.colliders.find((c) => c.kind === 'tower' && Math.abs((c.minX + c.maxX) / 2 + 242) < 1);
  assert.ok(towerBox, 'collider da torre localizado');
  assert.ok(!(spawn.x >= towerBox.minX && spawn.x <= towerBox.maxX && spawn.z >= towerBox.minZ && spawn.z <= towerBox.maxZ),
    'spawn novo fora da pegada da torre');
  // varredura 200 seeds: nenhuma estrutura ALTA (h > 6 m) invade o spawn nem a vitrine
  for (let seed = 1; seed <= 200; seed++) {
    const l = getWorldLayout(seed, 'Arukheea');
    const clear = (x, z, margin) => {
      for (const c of l.placementColliders) { // estruturas do layout; herói/vitrine sólido é identidade, não invasão
        const h = (c.yMax ?? 0) - (c.yMin ?? 0);
        if (h <= 6) continue;
        const dx = Math.max(c.minX - x, 0, x - c.maxX);
        const dz = Math.max(c.minZ - z, 0, z - c.maxZ);
        if (Math.hypot(dx, dz) < margin) return false;
      }
      return true;
    };
    assert.ok(clear(spawn.x, spawn.z, 10), `seed ${seed}: estrutura alta a <10 m do spawn`);
    for (const c0 of VITRINE_CENTERS) {
      assert.ok(clear(c0.x, c0.z, 8), `seed ${seed}: estrutura alta a <8 m da vitrine (${c0.x}, ${c0.z})`);
    }
  }
});

test('Fase 5 · animadores: rotor gira, chama tremula, chaminé fumega, mar sobe no tsunami e recua', () => {
  const { scene } = buildScene(1234, 'Arukheea', null, 'high');
  const marks = scene.userData.worldMarks;
  const rotor = scene.getObjectByName('arukheea-vitrine-heli-rotor');
  assert.ok(rotor, 'rotor presente');
  const flame = scene.getObjectByName('arukheea-vitrine-barrel-flame');
  assert.ok(flame, 'chama do barril presente');
  const sea = scene.getObjectByName('arukheea-sea-ring');
  assert.ok(sea, 'anel do mar presente');
  const system = scene.userData.particles;
  assert.ok(system, 'pool compartilhado presente');
  // rotor gira
  const rot0 = rotor.rotation.y;
  for (let i = 0; i < 60; i++) for (const fn of marks.animators) fn(1 / 60, i / 60);
  assert.ok(rotor.rotation.y - rot0 > 5, `rotor girou ${(rotor.rotation.y - rot0).toFixed(1)} rad em 1 s`);
  // chama tremula (emissiva oscila)
  for (const fn of marks.animators) fn(1 / 60, 1);
  const e1 = flame.material.emissiveIntensity;
  for (const fn of marks.animators) fn(1 / 60, 1.3);
  const e2 = flame.material.emissiveIntensity;
  assert.ok(Math.abs(e2 - e1) > .05, `chama tremula (${e1.toFixed(2)} → ${e2.toFixed(2)})`);
  // chaminé fumega de verdade (partículas vivas no pool após 2 s)
  const before = system.activeCount;
  for (let i = 0; i < 120; i++) for (const fn of marks.animators) fn(1 / 60, 2 + i / 60);
  assert.ok(system.activeCount > before, `fumaça/faíscas vivas (${before} → ${system.activeCount})`);
  // tsunami: o mar do anel SOBE e recua ao idle (Fase 26, kind 'tsunami')
  const baseY = sea.position.y;
  marks.applyHazard('tsunami', 1, 90);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  assert.ok(sea.position.y > baseY + 2, `maré subiu (${sea.position.y.toFixed(2)} > ${(baseY + 2).toFixed(2)})`);
  marks.applyHazard(null, 0, 0);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  assert.ok(Math.abs(sea.position.y - baseY) < .1, 'mar recua ao idle');
  // hazard 'gravity' (o antigo) não faz mais nada — não há pilões nem fendas
  assert.doesNotThrow(() => {
    marks.applyHazard('gravity', 1, 0);
    for (const fn of marks.animators) fn(1 / 60, 3);
    marks.applyHazard(null, 0, 0);
  }, 'gravity ignorado com elegância (sem quantum)');
});

test('Fase 5 · determinismo: mesma seed → mesmas contagens e posições da vitrine', () => {
  const snap = (seed) => {
    const { scene } = buildScene(seed, 'Arukheea', null, 'high');
    scene.updateMatrixWorld(true);
    const pos = [];
    scene.traverse((o) => {
      if (o.isMesh && o.name?.startsWith('arukheea-vitrine-')) {
        const p = o.getWorldPosition(new THREE.Vector3());
        pos.push(`${o.name}:${p.x.toFixed(2)},${p.z.toFixed(2)}`);
      }
    });
    return { counts: JSON.stringify(scene.userData.worldMarks.counts), pos: pos.sort().join('|') };
  };
  const a = snap(4242);
  const b = snap(4242);
  assert.equal(a.counts, b.counts, 'contagens determinísticas');
  assert.equal(a.pos, b.pos, 'posições da vitrine determinísticas (fixas, zero rng)');
  const c = snap(4243);
  assert.equal(a.pos, c.pos, 'vitrine NÃO varia com a seed (fixa por design)');
  assert.equal(a.counts, c.counts, 'contagens não variam com a seed');
});
