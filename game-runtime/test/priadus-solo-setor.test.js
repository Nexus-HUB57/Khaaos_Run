// Khaaos Run — PRIADUS A2: CHÃO POR SETOR (padrão CIGKV A1, referência de
// qualidade). Os 5 setores de Priadus (Área Pantanosa / Bosque / Área de
// Caça / Templo Antigo / Terminal ZEX) ganham identidade de solo no shader
// do ÚNICO material do terreno — tint/roughness/gramática por distrito +
// lodo abissal no perímetro, transição larga com borda ondulada.
// Complementa a Onda 2 (#737: discos de cobertura + kit de silhueta) —
// esta frente é a camada SHADER do padrão A1 do CIGKV, que W2 não tinha.
// Meta dura pinada (mesma régua da A1 do CIGKV): 0 draws novos, 0 tris
// novos, 0 textura nova (mesmos tamanhos), 0 PointLight, bioma intacto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { groundMaterial } from '../src/game3d/textures3d.js';
import {
  PRIADUS_SECTOR_GROUND, PRIADUS_PERIMETER_GROUND, priadusSectorGroundAt,
} from '../src/game3d/materials3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { CULL, cullRadiusFor, cullEffectiveDist, cullDecide } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';
import { perfBudgetViolations } from '../src/game3d/perfBudget3d.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  globalCompositeOperation: 'source-over',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
  bezierCurveTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}
const SEED = 'PRIADUS-3D-01';

// réplica do frame real (mesmo método dos testes cigkv-*/priadus-*)
function frameMeasure(scene, cam, fresh = true) {
  if (fresh) scene.traverse((o) => {
    if (o.isMesh && o.userData._v0 !== undefined) o.visible = o.userData._v0;
  });
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const u = o.userData;
    if (u.noCull) return;
    if (u._v0 === undefined) u._v0 = o.visible;
    if (!u._v0) return;
    if (!o.geometry?.boundingSphere) o.geometry?.computeBoundingSphere?.();
    const bs = (u.cloudCull && o.boundingSphere) ? o.boundingSphere : o.geometry?.boundingSphere;
    if (!bs) return;
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    const e = o.matrixWorld.elements;
    const scale = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    let cullName = o.parent?.name || o.name || '';
    if (u.shellDetail && !String(cullName).startsWith('shell:')) {
      let p = o.parent;
      while (p) { if (String(p.name || '').startsWith('shell:')) { cullName = p.name; break; } p = p.parent; }
    }
    const radius = cullRadiusFor({
      name: cullName, worldY: c.y,
      shellM: Math.round(CULL.shellM * linearScaleFor('Priadus')),
      shellDetail: !!u.shellDetail, shellDetailM: CULL.shellDetailM,
      overrideM: u.cullRadiusM ?? null,
    });
    if (radius == null) { o.visible = true; return; }
    const dist = cullEffectiveDist({ camX: cam.x, camY: cam.y, camZ: cam.z, cx: c.x, cy: c.y, cz: c.z, r: bs.radius * scale });
    o.visible = cullDecide({ dist, radius, baseVisible: true, hidden: !o.visible });
  });
  scene.userData.grassLOD?.update(cam.x, cam.z);
  let draws = 0, visTris = 0, totalTris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.count === 0) return;
    const tris = ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
    totalTris += tris;
    let anc = o, vis = true;
    while (anc) { if (anc.visible === false) { vis = false; break; } anc = anc.parent; }
    if (!vis) return;
    draws++; visTris += tris;
  });
  return { draws, visTris: Math.round(visTris), totalTris: Math.round(totalTris) };
}

test('A2: cena low — orçamento intacto (0 draw/tri/textura novo)', () => {
  const { scene } = buildScene(SEED, 'Priadus', null, 'low');
  const terrain = scene.getObjectByName('terrain');
  assert.ok(terrain.material.userData.priadusSectorGround, 'terreno da cena com chão por setor');
  let pointLights = 0;
  scene.traverse((o) => { if (o.isPointLight) pointLights++; });
  assert.equal(pointLights, 0, 'zero PointLight');
  scene.updateMatrixWorld(true);
  const metrics = collect3dMetrics(scene);
  // Δ=0 na régua oficial: catraca da Fase 11 (texturas ≤ 24 MB medidos após
  // o G6 — ver perfBudget3d.js; pins bit-exatos medidos com e sem a frente
  // no MESMO main 2e1275e1 (+Onda 2 #737): 1321/258756 nos dois casos.
  // Baseline remedido na união com #741 (chama procedural flame3d substitui
  // cones emissivos em Priadus: -48 tris, draws iguais): 1321/258708 —
  // redução da frente #741, não do A2. G6 famílias envelhecidas (2027-01-01):
  // tris permanecem 258708 bit-exato (0 tri novo); draws 1321→1332 pela
  // rotação de variante por âncora das cascas (mecanismo canônico
  // Barburhen/CIGKV — vizinhas não repetem mancha/musgo), ≤ 1410 do teto.
  // O pin de bytes absolutos desliza entre runners pela ordem
  // de compartilhamento de material — a régua de texturas é o orçamento.
  assert.deepEqual(perfBudgetViolations('Priadus', 'low', metrics), []);
  assert.equal(metrics.drawCalls, 1332, `draws ${metrics.drawCalls} = baseline G6 (1321 + 11 de rotação por âncora)`);
  assert.equal(metrics.triangles, 258708, `tris ${metrics.triangles} = baseline (0 tri novo)`);
  // poses de setor/perímetro não pagam draw novo pelo chão (1 mesh)
  for (const [name, cam] of [['spawn', { x: -179, y: 2, z: 280 }],
    ['pantanosa', { x: -212, y: 2, z: -212 }], ['templo', { x: 224, y: 2, z: 212 }],
    ['perimetro-n', { x: 0, y: 2, z: -380 }]]) {
    const m = frameMeasure(scene, cam);
    assert.ok(m.draws <= (name === 'spawn' ? 500 : 520), `${name} draws ${m.draws} (sem delta do chão)`);
    assert.ok(m.totalTris <= 274000, `${name} tris ${m.totalTris} ≤ 274k (teto Onda 2)`);
  }
});

test('A2: centros/raios do chão por setor batem com o layout 5× do Priadus', () => {
  const layout = getWorldLayout(SEED, 'Priadus');
  const names = resolveScenario('Priadus').sectorNames;
  assert.equal(PRIADUS_SECTOR_GROUND.length, 5);
  PRIADUS_SECTOR_GROUND.forEach((s, i) => {
    assert.equal(s.label, names[i], `setor ${i} segue a ordem de sectorNames`);
    const d = layout.districts[i];
    assert.equal(s.cx, d.cx, `${s.id}: cx = distrito ${i}`);
    assert.equal(s.cz, d.cz, `${s.id}: cz = distrito ${i}`);
    if (i < 4) assert.equal(s.r, d.r, `${s.id}: r = raio do distrito`);
  });
  // lodo abissal mais escuro/azulado (cânone do terreno: anel de água)
  assert.ok(PRIADUS_PERIMETER_GROUND.tint[0] < .85, 'lodo escurece o musgo base');
  assert.ok(PRIADUS_PERIMETER_GROUND.tint[2] > PRIADUS_PERIMETER_GROUND.tint[0], 'lodo azulado');
});

test('A2: cada setor tem identidade própria no centro (tint/rough distintos)', () => {
  const at = Object.fromEntries(PRIADUS_SECTOR_GROUND.map((s) => [s.id, priadusSectorGroundAt(s.cx, s.cz)]));
  for (const s of PRIADUS_SECTOR_GROUND) {
    assert.equal(at[s.id].dominant, s.id, `${s.id} domina no próprio centro`);
    assert.ok(at[s.id].weights[s.id] > .9, `${s.id}: peso ${at[s.id].weights[s.id]} > .9 no centro`);
  }
  // Pantanosa escura, fria e molhada (rough negativo, nunca mais clara)
  assert.ok(at.pantanosa.tint[0] < .87 && at.pantanosa.tint[2] > at.pantanosa.tint[0], `pantanosa escura/fria ${at.pantanosa.tint}`);
  assert.ok(at.pantanosa.roughDelta < 0, 'pantanosa molhada (rough < 0)');
  // Bosque quente de litter (amarelo sobre musgo)
  assert.ok(at.bosque.tint[0] > 1.05 && at.bosque.tint[2] < at.bosque.tint[0] - .2, `bosque quente ${at.bosque.tint}`);
  // Templo musgoso (G domina R e B)
  assert.ok(at.templo.tint[1] > at.templo.tint[0] && at.templo.tint[1] > at.templo.tint[2], `templo musgoso ${at.templo.tint}`);
  assert.ok(at.templo.roughDelta > .05, 'musgo fosco (rough > 0)');
  // Caça clara pisoteada; Terminal azulado técnico
  assert.ok(at.caca.tint[0] > 1.02, 'caça clara (terra pisoteada)');
  assert.ok(at.terminal.tint[2] > at.terminal.tint[0] + .08, `terminal azulado ${at.terminal.tint}`);
  // nenhum par de setores lê igual olhando para baixo
  const ids = Object.keys(at);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const d = Math.hypot(...at[ids[i]].tint.map((c, k) => c - at[ids[j]].tint[k]));
    assert.ok(d > .12, `${ids[i]} × ${ids[j]}: distância de tint ${d.toFixed(2)} > .12`);
  }
  // piso de visibilidade da Fase 4a: nenhum tint abaixo de .78 (tela preta)
  for (const s of PRIADUS_SECTOR_GROUND) {
    assert.ok(Math.min(...s.tint) >= .80, `${s.id}: tint mínimo ${Math.min(...s.tint)} ≥ .80`);
  }
});

test('A2: transição crível (sem degrau) e lodo abissal com identidade', () => {
  // caminhada Pantanosa→Terminal: tint muda gradual, sem salto entre amostras
  let prev = priadusSectorGroundAt(-212, -212).tint;
  for (let t = .0125; t <= 1; t += .0125) { // amostras a cada ~4 m (passo de caminhada)
    const cur = priadusSectorGroundAt(-212 + 212 * t, -212 + 212 * t).tint;
    const jump = Math.hypot(...cur.map((c, k) => c - prev[k]));
    assert.ok(jump < .09, `transição suave t=${t.toFixed(2)} salto ${jump.toFixed(3)}`);
    prev = cur;
  }
  // meio do caminho entre Pantanosa e Terminal: mistura, não carimbo
  const mid = priadusSectorGroundAt(-106, -106);
  assert.ok(mid.weights.pantanosa > .05 && mid.weights.pantanosa < .95,
    `fronteira mistura (pantanosa ${mid.weights.pantanosa})`);
  // perímetro N/S/L/O: lodo abissal domina junto à borda
  for (const [x, z] of [[0, -420], [0, 420], [420, 0], [-420, 0]]) {
    const p = priadusSectorGroundAt(x, z);
    assert.equal(p.dominant, 'lodo', `lodo domina em (${x},${z})`);
    assert.ok(p.tint[0] < .9 && p.roughDelta < 0, `lodo escuro/molhado em (${x},${z})`);
  }
  // determinismo
  assert.deepEqual(priadusSectorGroundAt(-212, -212), priadusSectorGroundAt(-212, -212));
});

test('A2: material do terreno com setor+macro, outros mundos intactos', () => {
  const ground = groundMaterial(64, null, 'Priadus');
  assert.ok(ground.userData.priadusSectorGround, 'chão por setor ativo no Priadus');
  assert.deepEqual(ground.userData.priadusSectorGround.sectors,
    ['pantanosa', 'bosque', 'caca', 'templo', 'terminal']);
  assert.ok(ground.userData.macroBreakup, 'quebra macro B2/P1.2 preservada');
  assert.equal(ground.userData.groundProfile, 'swamp-drowned-jungle');
  const shader = {
    vertexShader: '#include <common>\n#include <worldpos_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>',
  };
  ground.onBeforeCompile(shader);
  for (const token of ['krW_pantanosa', 'krW_bosque', 'krW_caca', 'krW_templo', 'krW_terminal',
    'krSectorRough', 'krMoss', 'krWetPant']) {
    assert.match(shader.fragmentShader, new RegExp(token), `GLSL contém ${token}`);
  }
  // pântano: piso de roughness histórico (.34) intacto; o molhado é do shader
  assert.ok(ground.roughness >= .8, `roughness base ${ground.roughness} (chão seco fosco)`);
  assert.equal(ground.map.image.width, 512, 'canvas base mesmo tamanho (0 MB novo)');
  assert.equal(ground.roughnessMap.image.width, 128, 'roughness mesmo tamanho');
  // outros mundos intactos: chão por setor só onde a frente entregou
  assert.equal(groundMaterial(64, null, 'Barburhen').userData.priadusSectorGround, undefined);
  assert.equal(groundMaterial(64, null, 'Ckesalth').userData.priadusSectorGround, undefined);
  const cigkv = groundMaterial(56, null, 'CIGKV');
  assert.ok(cigkv.userData.sectorGround && !cigkv.userData.priadusSectorGround, 'A1 CIGKV intacta e sem A2');
});
