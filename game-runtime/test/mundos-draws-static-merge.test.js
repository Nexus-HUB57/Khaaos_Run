// Khaaos Run — otimização dos mundos (2026-12-19, main a714d1a5): a fusão
// de geometria estática por célula (staticMerge3d), nascida em Barburhen
// (#610), ganha os outros quatro mundos. Mesma geometria, mesmos tris,
// mesmos materiais — menos submits no celular fraco. Este teste trava o
// contrato por mundo/preset: draws caem de forma medida contra o baseline
// pré-fusão, tris NÃO caem (identidade não se apaga para caber), colisores
// intactos, porta/vidro fora da fusão e classe de cull preservada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { cullRadiusFor, CULL } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, bezierCurveTo() {},
  closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

// Baseline medido na main a714d1a5 (antes da fusão nestes mundos), seed 555.
// savedMin = corte medido com margem (a fusão real corta >= isto).
const BASELINE = {
  CIGKV: {
    low: { draws: 1798, tris: 171105, savedMin: 90 },
    medium: { draws: 1872, tris: 203915, savedMin: 90 },
    high: { draws: 1906, tris: 220427, savedMin: 90 },
  },
  Priadus: {
    low: { draws: 1659, tris: 247247, savedMin: 300 },
    medium: { draws: 1815, tris: 332650, savedMin: 320 },
    high: { draws: 1897, tris: 397013, savedMin: 330 },
  },
  Ckesalth: {
    low: { draws: 1626, tris: 115661, savedMin: 500 },
    medium: { draws: 1712, tris: 143055, savedMin: 520 },
    high: { draws: 1754, tris: 156047, savedMin: 530 },
  },
  Arukheea: {
    low: { draws: 1669, tris: 127565, savedMin: 430 },
    medium: { draws: 1815, tris: 170677, savedMin: 450 },
    high: { draws: 1873, tris: 196015, savedMin: 460 },
  },
};

for (const [world, tiers] of Object.entries(BASELINE)) {
  for (const [tier, base] of Object.entries(tiers)) {
    test(`${world} draws · ${tier} funde estático sem apagar identidade (seed 555)`, () => {
      const { scene, layout } = buildScene(555, world, null, tier);
      scene.updateMatrixWorld(true);
      const metrics = collect3dMetrics(scene);
      const stats = scene.userData.staticMerge;
      assert.ok(stats, 'fusão registrada em scene.userData.staticMerge');
      assert.ok(stats.saved >= base.savedMin,
        `${world}/${tier}: draws cortados ${stats.saved} ≥ ${base.savedMin}`);
      assert.equal(metrics.drawCalls, base.draws - stats.saved,
        `${world}/${tier}: draws ${metrics.drawCalls} = baseline ${base.draws} − cortados ${stats.saved}`);
      assert.equal(metrics.triangles, base.tris,
        `${world}/${tier}: tris ${metrics.triangles} = baseline (identidade intacta)`);
      assert.ok(layout.colliders.length >= 1000,
        `${world}: colisores ${layout.colliders.length} presentes`);
      // Porta anima e vidro estilhaça: nenhum dos dois foi absorvido.
      const doors = scene.userData.interiors.doors;
      assert.ok(doors.size >= 10, `${world}: folhas de porta registradas (${doors.size})`);
      for (const door of doors.values()) {
        let leafMeshes = 0;
        door.pivot.traverse((o) => { if (o.isMesh) leafMeshes++; });
        assert.ok(leafMeshes >= 1, `${world}: folha de porta segue na cena`);
      }
      for (const glass of scene.userData.interiors.glass.values()) {
        assert.ok(glass.parent, `${world}: vidro segue na cena (estilhaça por mesh)`);
      }
      // Classe de cull preservada no mesh fundido (casca não some no
      // horizonte, detalhe 150 m, prop 110 m) e esfera da célula presente.
      const shellM = Math.round(CULL.shellM * linearScaleFor(world));
      let merged = 0;
      scene.traverse((o) => {
        if (!o.isMesh || !o.userData?.staticMerged) return;
        merged++;
        const cullName = o.parent?.name || o.name || '';
        const radius = cullRadiusFor({
          name: cullName, worldY: o.position.y, shellM,
          shellDetail: !!o.userData.shellDetail, shellDetailM: CULL.shellDetailM,
        });
        const expected = o.userData.shellDetail ? CULL.shellDetailM
          : o.name.startsWith('shell:') ? shellM : CULL.propM;
        assert.equal(radius, expected, `${world}: raio de cull da classe preservado`);
        assert.ok(o.geometry.boundingSphere?.radius > 0, 'esfera de cull/frustum da célula');
      });
      assert.ok(merged >= 50, `${world}/${tier}: meshes fundidas ${merged} ≥ 50`);
    });
  }
}
