// Khaaos Run — A1 CHÃO POR SETOR do CIGKV (auditoria de melhoria
// 2026-12-18, achado nº1: chão marrom de pegadas repetidas em todo o
// mundo, 40–60% do quadro, Parque lia deserto; brilho de areia molhada
// sob sol baixo). Correção: identidade por setor no shader do único
// material do terreno (tint + gramática + roughness por distrito e
// perímetro, transição larga com borda ondulada), canvas base regenerado
// no MESMO tamanho (menos pegada/ruído), piso de roughness (fim da areia
// molhada: roughnessMap multiplica no three e o piso .42 virava ~.48
// final), bump menor e praça com repeat corrigido (7→12, texel no gate).
// Meta dura pinada: 0 draws novos, 0 tris novos, 0 textura nova
// (mesmos tamanhos), 0 PointLight, luz dourada intacta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene, centralPlazaMaterial } from '../src/game3d/world3d.js';
import { groundMaterial, wornPlazaMaterial } from '../src/game3d/textures3d.js';
import {
  CIGKV_SECTOR_GROUND, CIGKV_PERIMETER_GROUND, cigkvSectorGroundAt,
} from '../src/game3d/materials3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { CULL, cullRadiusFor, cullEffectiveDist, cullDecide } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';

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
const SEED = 'CIGKV-3D-01';

// réplica do frame real (mesmo método dos testes cigkv-*)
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
      shellM: Math.round(CULL.shellM * linearScaleFor('CIGKV')),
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

test('A1: centros/raios do chão por setor batem com o layout 5×', () => {
  const layout = getWorldLayout(SEED, 'CIGKV');
  assert.equal(CIGKV_SECTOR_GROUND.length, 5);
  CIGKV_SECTOR_GROUND.forEach((s, i) => {
    const d = layout.districts[i];
    assert.equal(s.cx, d.cx, `${s.id}: cx = distrito ${i}`);
    assert.equal(s.cz, d.cz, `${s.id}: cz = distrito ${i}`);
    if (i < 4) assert.equal(s.r, d.r, `${s.id}: r = raio do distrito`);
  });
  assert.ok(CIGKV_PERIMETER_GROUND.tint[0] > 1, 'perímetro palha dourada (mais claro/quente)');
});

test('A1: cada setor tem identidade própria no centro (tint/rough distintos)', () => {
  const at = Object.fromEntries(CIGKV_SECTOR_GROUND.map((s) => [s.id, cigkvSectorGroundAt(s.cx, s.cz)]));
  for (const s of CIGKV_SECTOR_GROUND) {
    assert.equal(at[s.id].dominant, s.id, `${s.id} domina no próprio centro`);
    assert.ok(at[s.id].weights[s.id] > .9, `${s.id}: peso ${at[s.id].weights[s.id]} > .9 no centro`);
  }
  // Parque verde e escuro (mata, não deserto): G domina R/B e escurece
  assert.ok(at.parque.tint[1] > at.parque.tint[0] && at.parque.tint[1] > at.parque.tint[2],
    `parque verde ${at.parque.tint}`);
  assert.ok(at.parque.tint[0] < .85, 'parque escurece o marrom base');
  // Pátio claro e fosco (terra batida limpa, cânone sem vegetação)
  assert.ok(at.patio.tint[0] > 1.1 && at.patio.roughDelta > 0, 'pátio claro/fosco');
  // Urbano barro avermelhado e úmido (rough menor)
  assert.ok(at.urbano.tint[0] > at.urbano.tint[2] + .25 && at.urbano.roughDelta < 0,
    'urbano barro vermelho úmido');
  // Proving ocre-oliva gasto; Terminal concreto cinza (canais próximos)
  assert.ok(at.proving.tint[2] < at.proving.tint[0] - .15, 'proving ocre');
  assert.ok(Math.abs(at.terminal.tint[0] - at.terminal.tint[2]) < .12, 'terminal cinza');
  // nenhum par de setores lê igual olhando para baixo
  const ids = Object.keys(at);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const d = Math.hypot(...at[ids[i]].tint.map((c, k) => c - at[ids[j]].tint[k]));
    assert.ok(d > .12, `${ids[i]} × ${ids[j]}: distância de tint ${d.toFixed(2)} > .12`);
  }
});

test('A1: transição crível (sem degrau) e perímetro com identidade', () => {
  // caminhada Parque→centro: tint muda gradual, sem salto entre amostras
  let prev = cigkvSectorGroundAt(-224, 212).tint;
  for (let t = .0125; t <= 1; t += .0125) { // amostras a cada ~4 m (passo de caminhada)
    const cur = cigkvSectorGroundAt(-224 + 224 * t, 212 - 212 * t).tint;
    const jump = Math.hypot(...cur.map((c, k) => c - prev[k]));
    assert.ok(jump < .09, `transição suave t=${t.toFixed(2)} salto ${jump.toFixed(3)}`);
    prev = cur;
  }
  // meio do caminho entre Parque e Terminal: mistura, não carimbo
  const mid = cigkvSectorGroundAt(-112, 106);
  assert.ok(mid.weights.parque > .05 && mid.weights.parque < .95,
    `fronteira mistura (parque ${mid.weights.parque})`);
  // perímetro N/S/L/O: palha dourada domina junto à borda
  for (const [x, z] of [[0, -420], [0, 420], [420, 0], [-420, 0]]) {
    const p = cigkvSectorGroundAt(x, z);
    assert.equal(p.dominant, 'perimetro', `perímetro domina em (${x},${z})`);
    assert.ok(p.tint[0] > 1.05 && p.tint[0] > p.tint[2], 'perímetro quente/claro');
  }
  // determinismo
  assert.deepEqual(cigkvSectorGroundAt(-224, 212), cigkvSectorGroundAt(-224, 212));
});

test('A1: material do terreno com setor+macro, sem brilho de areia molhada', () => {
  const ground = groundMaterial(56, null, 'CIGKV');
  assert.ok(ground.userData.sectorGround, 'chão por setor ativo');
  assert.deepEqual(ground.userData.sectorGround.sectors,
    ['patio', 'proving', 'parque', 'urbano', 'terminal']);
  assert.ok(ground.userData.macroBreakup, 'quebra macro B2/P1.2 preservada');
  const shader = {
    vertexShader: '#include <common>\n#include <worldpos_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>',
  };
  ground.onBeforeCompile(shader);
  for (const token of ['krW_parque', 'krW_patio', 'krW_terminal', 'krSectorRough', 'krCrack']) {
    assert.match(shader.fragmentShader, new RegExp(token), `GLSL contém ${token}`);
  }
  // fim da areia molhada: piso do roughnessMap alto (multiplica no three)
  assert.ok(ground.roughness >= .9, `roughness base ${ground.roughness}`);
  assert.ok(ground.bumpScale <= .2, `bump ${ground.bumpScale} ≤ .2 (pegada some)`);
  assert.equal(ground.map.image.width, 512, 'canvas base mesmo tamanho (0 MB novo)');
  assert.equal(ground.roughnessMap.image.width, 128, 'roughness mesmo tamanho');
  // outros mundos intactos: sem chão por setor fora do CIGKV
  assert.equal(groundMaterial(56, null, 'Barburhen').userData.sectorGround, undefined);
});

test('A1: praça com UV corrigido e quebra macro (sem ladrilho gigante)', () => {
  const plaza = centralPlazaMaterial('CIGKV');
  const texel = 256 * plaza.map.repeat.x / 68;
  assert.ok(texel >= 25 && texel <= 50, `praça texel/m ${texel.toFixed(1)} ∈ [25,50]`);
  assert.ok(plaza.map.repeat.x >= 12, `repeat ${plaza.map.repeat.x} ≥ 12 (tile ≤5,7 m)`);
  assert.ok(plaza.userData.macroBreakup, 'praça com quebra macro anti-repetição');
  assert.equal(wornPlazaMaterial(12).userData.lanes, false, 'praça sem faixas');
});

test('A1: cena low — orçamento intacto (0 draw/tri/textura novo)', () => {
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  const terrain = scene.getObjectByName('terrain');
  assert.ok(terrain.material.userData.sectorGround, 'terreno da cena com chão por setor');
  const textures = new Map();
  let pointLights = 0;
  scene.traverse((o) => {
    if (o.isPointLight) pointLights++;
    if (!o.isMesh || !o.material) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m) continue;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'emissiveMap']) { // método oficial B2 (sem alphaMap)
        const t = m[k];
        if (t && !textures.has(t.uuid)) {
          textures.set(t.uuid, (t.image?.width || 0) * (t.image?.height || 0) * 4 * 4 / 3);
        }
      }
    }
  });
  const texMB = [...textures.values()].reduce((a, b) => a + b, 0) / 1048576;
  assert.equal(pointLights, 0, 'zero PointLight');
  assert.ok(texMB <= 48, `texturas ${texMB.toFixed(2)} MB ≤ 48 (Δ=0: mesmos tamanhos)`);
  const spawn = getWorldLayout(SEED, 'CIGKV').playerSpawn;
  const atSpawn = frameMeasure(scene, { x: spawn.x, y: 2, z: spawn.z });
  const atCenterSeq = frameMeasure(scene, { x: 0, y: 2, z: 0 }, false);
  assert.ok(atSpawn.draws <= 450, `spawn draws ${atSpawn.draws} ≤ 450`);
  assert.ok(atCenterSeq.draws <= 450, `centro sequencial draws ${atCenterSeq.draws} ≤ 450 (margem 2 na main)`);
  assert.ok(atCenterSeq.totalTris <= 182000, `tris ${atCenterSeq.totalTris} ≤ 182k`);
  // poses de setor/perímetro não pagam draw novo pelo chão (1 mesh)
  for (const [name, cam] of [['parque', { x: -224, y: 2, z: 212 }],
    ['patio', { x: -212, y: 2, z: -212 }], ['perimetro-n', { x: 0, y: 2, z: -380 }]]) {
    const m = frameMeasure(scene, cam);
    assert.ok(m.draws <= 520, `${name} draws ${m.draws} (sem delta do chão)`);
  }
});
