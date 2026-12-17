// Khaaos Run — Frente A (2026-12-17): LOGO OFICIAL KR nas bandeiras do CIGKV.
//
// Logo escolhido (sem asset de imagem utilizável no repo — favicon é
// placeholder de blocos): a marca oficial em uso pelo jogo/site, o "KR"
// do brand-mark (index.html/classic.html + styles3d.css: gradiente
// #ff6b2c→#b83a12 sobre roxo-preto #160f2e), mesma identidade do logo
// "KR — Khaaos Run Battle Million" do cânone RTF. Desenho procedural em
// canvas (krLogoFlag3d), padrão zero-assets do repo.
//
// Orçamento low medido (seed CIGKV-3D-01, frame real do chunking E1,
// sequencial spawn→centro): draws spawn 371→371, centro 447→447 (teto
// 450), tris idênticos — troca de material em planos existentes, família
// nova = 0 draws/0 tris, 2 texturas compartilhadas, zero PointLight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { districtDressing } from '../src/game3d/districtsPlan.js';
import { KR_LOGO, krFlagMaterial, krBannerMaterial } from '../src/game3d/krLogoFlag3d.js';
import { CULL, cullRadiusFor, cullEffectiveDist, cullDecide } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
  textAlign: '', textBaseline: '',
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
const SEED = 'CIGKV-3D-01';

// réplica do frame real (main3d), mesmo método do teste de chunking E1
function frameMeasure(scene, cam) {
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

test('Frente A marca: KR oficial do brand-mark (cores pinadas)', () => {
  assert.equal(KR_LOGO.mark, 'KR');
  assert.equal(KR_LOGO.name, 'KHAAOS RUN');
  assert.equal(KR_LOGO.fireHi, '#ff6b2c'); // --volcanic styles3d.css
  assert.equal(KR_LOGO.fireLo, '#b83a12'); // gradiente do brand-mark
  assert.equal(KR_LOGO.field, '#160f2e'); // roxo-preto do brand-mark/cânone
  // material memoizado/compartilhado + flip de verso (logo não espelha)
  assert.equal(krFlagMaterial(), krFlagMaterial());
  assert.equal(krBannerMaterial(), krBannerMaterial());
  assert.notEqual(krFlagMaterial(), krBannerMaterial());
  assert.equal(krFlagMaterial().customProgramCacheKey(), 'kr-logo-flag-flip');
  assert.ok(krFlagMaterial().map && krFlagMaterial().emissiveMap === krFlagMaterial().map);
});

test('Frente A cena low: 15 bandeiras KR + estandarte da vitrine, 2 materiais', () => {
  const layout = getWorldLayout(SEED, 'CIGKV');
  const plan = districtDressing(layout, resolveScenario('CIGKV'), { density: 0.7 });
  assert.equal(plan.counts.flagmast, 15, 'kit CIGKV: 15 mastros (4 setores)');
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  let flags = 0, banners = 0, pointLights = 0;
  const mats = new Set();
  scene.traverse((o) => {
    if (o.isPointLight) pointLights++;
    if (!o.userData?.krLogoFlag) return;
    mats.add(o.material.uuid);
    if (o.name === 'cigkv-foreground-banner') { banners++; assert.ok(o.isInstancedMesh && o.count === 4); }
    else {
      flags++;
      assert.equal(o.name, 'cigkv-kr-flag');
      // leitura a distância: plano ≥1,5 m de largura (antes 1,15 m chapado)
      assert.ok(o.geometry.parameters.width >= 1.5);
      assert.ok(o.userData.flag === undefined); // sway registrado no pai (userData.flag do grupo)
    }
  });
  assert.equal(flags, 15, 'todas as bandeiras de distrito com logo KR');
  assert.equal(banners, 1, 'estandarte instanciado da vitrine com logo KR');
  assert.equal(mats.size, 2, 'só 2 materiais/texturas compartilhados');
  assert.equal(pointLights, 0, 'zero PointLight (nenhum novo)');
});

test('Frente A orçamento low: zero draws/tris novos (spawn/centro ≤450)', () => {
  const spawn = getWorldLayout(SEED, 'CIGKV').playerSpawn;
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  const atSpawn = frameMeasure(scene, { x: spawn.x, y: 2, z: spawn.z });
  assert.ok(atSpawn.draws <= 450, `draws spawn ${atSpawn.draws} ≤ 450`);
  const atCenter = frameMeasure(scene, { x: 0, y: 2, z: 0 });
  assert.ok(atCenter.draws <= 450, `draws centro ${atCenter.draws} ≤ 450`);
  assert.ok(atCenter.totalTris <= 182000, `tris totais ${atCenter.totalTris} ≤ 182k`);
  // medido antes=depois sobre a main e1fb4bd1: spawn 371, centro 447 —
  // a frente não gasta orçamento (sem pino exato: frentes paralelas B/C
  // podem mover o total ao mergear antes; o teto é o gate)
});
