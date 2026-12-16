// Barburhen estruturas vivas + performance (veredito Lucas 2026-12-14,
// BUILD 9cfac2c no moto g(100)): "o som está bom, apenas os tiros estão
// muito baixos; a textura do solo melhorou muito, mas a textura das
// estruturas ainda amador e sem vida, muito artificial" + FPS 9–19 no
// Low 55% + fauna presente mas espécie não reconhecível + HUD "VAGÃO
// 1/10" junto de "EM SOLO".
//
// Causas demonstradas por sonda headless (spawn real, Low, cull aplicado):
//   - 1.914 draw calls visíveis (1.384 de cascas peça a peça) com só 53k
//     tris visíveis: cena draw-call bound, não tri-bound;
//   - parede = concreto genérico (manchas alfa .18) esticado pela fachada
//     inteira (UV 0..1, repeat fixo): a 55% sobra cor chapada;
//   - tiro próprio pico .5 × master .5 = .25/0,12 s lowpass→140 Hz,
//     enterrado sob a música KTD e fora do falante do celular.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { cullRadiusFor, cullEffectiveDist } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';
import { ghostWallMaterial, scaleBoxUVs, GHOST_WALL_TILE_M } from '../src/game3d/textures3d.js';
import { SHOT_PROFILES, shotVolumeFor } from '../src/game3d/audio3d.js';
import { shieldStatusText } from '../src/game3d/hud3d.js';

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

const SEED = 'CIGKV-3D-01';
const layout = getWorldLayout(SEED, 'Barburhen');
const spawn = layout.playerSpawn;

// Draw calls visíveis no spawn com a MESMA política do #cullPass do main3d
// (detalhe de shell sem escala de mundo — veredito 2026-12-14).
function visibleDrawCalls(scene) {
  scene.updateMatrixWorld(true);
  const shellScale = linearScaleFor('Barburhen');
  let vis = 0, tris = 0, total = 0, totalTris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    total++;
    const t = ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
    totalTris += t;
    let anc = o, baseVis = true;
    while (anc) { if (anc.visible === false) { baseVis = false; break; } anc = anc.parent; }
    if (!baseVis) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const bs = o.geometry.boundingSphere;
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    const e = o.matrixWorld.elements;
    const scale = Math.max(
      Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    let cullName = o.parent?.name || o.name || '';
    if (o.userData.shellDetail && !String(cullName).startsWith('shell:')) {
      let p = o.parent;
      while (p) { if (String(p.name || '').startsWith('shell:')) { cullName = p.name; break; } p = p.parent; }
    }
    const radius = o.userData.noCull ? null : cullRadiusFor({
      name: cullName, worldY: c.y,
      shellM: Math.round(320 * shellScale),
      shellDetail: !!o.userData.shellDetail, shellDetailM: 150,
    });
    const dist = cullEffectiveDist({
      camX: spawn.x, camY: 2, camZ: spawn.z, cx: c.x, cy: c.y, cz: c.z, r: bs.radius * scale,
    });
    if (radius == null || dist < radius) { vis++; tris += t; }
  });
  return { vis, tris: Math.round(tris), total, totalTris: Math.round(totalTris) };
}

test('performance: draw calls visíveis no spawn caem de 1.914 p/ < 900 sem remover tris', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const r = visibleDrawCalls(scene);
  assert.ok(r.vis < 900, `draw calls visíveis no spawn Low: ${r.vis} (antes 1.914)`);
  // Re-pin registrado (união #521+#522, 2026-12-14): teto 210.000 -> 258.000.
  // Justificativa: a colisão sólida do #522 é invariante por preset (avatar
  // não atravessa estrutura nem no Low — veredito Lucas), então o sólido
  // entra inteiro também no Low e a cena sobe de ~209k p/ ~252k tris; o
  // mesmo teto já estava pinado em barburhen-construcoes-envelhecidas.
  // Não é rebaixamento silencioso: piso >= 200.000 e draw calls < 900
  // seguem pinados, e a leveza final é julgada pelo reteste do Lucas no
  // moto g100 (FPS real), não por este número isolado.
  assert.ok(r.totalTris <= 258000, `tris totais Low ${r.totalTris} ≤ teto 258.000 pós-colisão sólida (identidade intacta)`);
  assert.ok(r.totalTris >= 200000, `tris totais ${r.totalTris}: nada foi apagado p/ ganhar FPS`);
});

test('estruturas: parede fantasma tem mapa+normal e UV em metros reais', () => {
  const mat = ghostWallMaterial('#8d8578');
  assert.ok(mat.map, 'mapa de cor presente');
  assert.ok(mat.normalMap, 'normal map presente (relevo sob a luz)');
  assert.equal(mat.map.repeat.x, 1, 'escala vem do UV, não do repeat');
  const geo = scaleBoxUVs(new THREE.BoxGeometry(24, 12, 6), 24, 12, 6);
  const uv = geo.attributes.uv;
  // face pz (índices 16..19): u cobre 24 m / tile, v cobre 12 m / tile
  const us = [16, 17, 18, 19].map((i) => uv.getX(i));
  const vs = [16, 17, 18, 19].map((i) => uv.getY(i));
  assert.equal(Math.max(...us) - Math.min(...us), 24 / GHOST_WALL_TILE_M, 'u em metros');
  assert.equal(Math.max(...vs) - Math.min(...vs), 12 / GHOST_WALL_TILE_M, 'v em metros');
  // na cena: estruturas de Barburhen usam o material fantasma
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  let ghostMeshes = 0;
  scene.traverse((o) => { if (o.isMesh && o.material?.userData?.ghostWall) ghostMeshes++; });
  assert.ok(ghostMeshes >= 10, `meshes com parede fantasma na cena (${ghostMeshes})`);
});

test('tiros audíveis e compatíveis: pico próprio acima da música, hierarquia por calibre', () => {
  // música KTD: volume .7 × master .5 = .35 contínuo; tiro próprio precisa
  // passar disso com folga no pico (antes .5 × .5 = .25, enterrado).
  const musicPeak = 0.7 * 0.5;
  for (const [weapon, p] of Object.entries(SHOT_PROFILES)) {
    assert.ok(p.peak * 0.5 > musicPeak, `${weapon} pico próprio ${p.peak * 0.5} > música ${musicPeak}`);
    assert.ok(p.freq >= 1100, `${weapon} corpo audível no falante (freq ${p.freq})`);
  }
  assert.ok(SHOT_PROFILES.barrett.peak >= SHOT_PROFILES.m4.peak, 'barrett ≥ fuzil');
  assert.ok(SHOT_PROFILES.m4.peak > SHOT_PROFILES.g19.peak, 'fuzil > pistola');
  assert.ok(SHOT_PROFILES.g19.peak > SHOT_PROFILES.sucata.peak, 'pistola > sucata');
  // tiro de bot a 30 m continua audível; além do alcance, silêncio real
  assert.ok(shotVolumeFor('m4', 30) > 0.5, 'bot a 30 m audível');
  assert.equal(shotVolumeFor('g19', 500), 0, 'fora do alcance = 0');
});

test('HUD: escudo em solo sem vocabulário de veículo', () => {
  assert.equal(
    shieldStatusText({ shieldS: 12, wagonOf: 0, outside: false, wagons: 10 }),
    'ESCUDO ZU 12s // DENTRO DA ZONA SEGURA');
  assert.equal(
    shieldStatusText({ shieldS: 12, wagonOf: 2, outside: true, wagons: 5, vehicleWord: 'CAMINHÃO', shieldWord: 'ESCUDO COMBOIO' }),
    'ESCUDO COMBOIO 12s // ADENTRE A ZONA SEGURA');
});

test('fauna vitrine: tamanho natural, reconhecimento por proximidade', () => {
  // Veredito Lucas 2026-12-14 ("moscas gigantes, animais quadriculados —
  // parecendo Roblox"): a escala de reconhecimento ≥1,4 desta frente foi
  // REPROVADA no G100. Pin invertido com justificativa: vitrine em escala
  // natural (≤1,05), presença por proximidade no corredor.
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const showcase = [];
  scene.traverse((o) => { if (o.userData?.showcase && o.userData?.species) showcase.push(o); });
  assert.ok(showcase.length >= 4, `vitrine presente (${showcase.length})`);
  for (const body of showcase) {
    const s = body.scale.x;
    assert.ok(s <= 1.05, `${body.userData.species} vitrine escala natural ${s.toFixed(2)} ≤ 1,05`);
  }
});
