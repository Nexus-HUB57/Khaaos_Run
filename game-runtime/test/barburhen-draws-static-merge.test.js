// Khaaos Run — corte de draws do Barburhen (Fase 11: 2.931 draws Low na
// main f825ff6b, seed 555 — o mundo mais pesado dos cinco).
// Fusão de geometria estática por célula (staticMerge3d): mesma geometria,
// mesmos tris, mesmos materiais — menos submits. Este teste trava o
// contrato: draws caem de forma medida, tris NÃO caem (identidade não se
// apaga para caber), colisores intactos, porta/vidro/animado fora da fusão
// e classe de cull da casca preservada no mesh fundido.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { mergeStaticCells } from '../src/game3d/staticMerge3d.js';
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

// Baseline medido na main f825ff6b (antes da fusão), seed 555.
// Atualizado 2026-12-19 (fauna qualidade/presença, veredito Lucas):
// escultura/textura por espécie + piso de densidade .75 no Low —
// draws/tris novos medidos na mesma seed; tetos Fase 11 intactos.
// Atualizado 2026-12-20 (acesso Barburhen, pergunta do Lucas): bunkers e
// depósitos da estação viraram casca oca habitável (vão real no lugar de
// caixa sólida + porta pintada) e degraus de plataforma/coreto —
// baseline pré-fusão −5 draws/−210 tris medidos na mesma seed; pós-fusão
// Low 2392 draws (teto Fase 11: 2470, sem re-pin).
// Atualizado 2026-12-20 (acesso quatro mundos): mesmas guardas de
// placement/circulação valem p/ Barburhen — baseline remedido na mesma
// seed (pós-fusão Low 2380 draws, teto intacto).
// Atualizado 2026-12-21 (arsenal esculpido + arbusto redondo): tris
// remedidos seed 555, teto Fase 11 Low intacto (245610 < 258000).
// Atualizado 2026-12-21 (fauna reconstruida em tubo, veredito Lucas):
// tris sobem pela escultura dos animais, dentro dos tetos Fase 11 sem
// re-pin (Low 244730 < 258000; medium 281577 < 285000).
const BASELINE = {
  low: { draws: 2954, tris: 245610 },
  medium: { draws: 3048, tris: 282897 },
  high: { draws: 3109, tris: 317941 },
};

for (const tier of ['low', 'medium', 'high']) {
  test(`Barburhen draws · ${tier} funde estático sem apagar identidade (seed 555)`, () => {
    const { scene, layout } = buildScene(555, 'Barburhen', null, tier);
    scene.updateMatrixWorld(true);
    const metrics = collect3dMetrics(scene);
    const stats = scene.userData.staticMerge;
    assert.ok(stats, 'fusão registrada em scene.userData.staticMerge');
    assert.ok(stats.saved >= 400, `${tier}: draws cortados ${stats.saved} ≥ 400`);
    assert.equal(metrics.drawCalls, BASELINE[tier].draws - stats.saved,
      `${tier}: draws ${metrics.drawCalls} = baseline ${BASELINE[tier].draws} − cortados ${stats.saved}`);
    // Tris idênticos ao baseline: fundir não remove geometria nenhuma.
    assert.equal(metrics.triangles, BASELINE[tier].tris,
      `${tier}: tris ${metrics.triangles} = baseline (identidade intacta)`);
    // Colisão sólida intacta (a fusão é só visual).
    assert.ok(layout.colliders.length >= 2000, `colisores ${layout.colliders.length} presentes`);
    // Porta anima e vidro estilhaça: nenhum dos dois foi absorvido.
    const doors = scene.userData.interiors.doors;
    assert.ok(doors.size >= 20, `folhas de porta registradas (${doors.size})`);
    for (const door of doors.values()) {
      let leafMeshes = 0;
      door.pivot.traverse((o) => { if (o.isMesh) leafMeshes++; });
      assert.ok(leafMeshes >= 1, 'folha de porta segue na cena');
    }
    assert.ok(scene.userData.interiors.glass.size >= 100,
      `vidros registrados (${scene.userData.interiors.glass.size})`);
    for (const glass of scene.userData.interiors.glass.values()) {
      assert.ok(glass.parent, 'vidro segue na cena (estilhaça por mesh)');
    }
    // Classe de cull preservada: casca fundida mantém nome shell: (raio
    // escalado do mundo), detalhe mantém shellDetail (150 m), prop 110 m.
    const shellM = Math.round(CULL.shellM * linearScaleFor('Barburhen'));
    let shellMerged = 0, detailMerged = 0, propMerged = 0;
    scene.traverse((o) => {
      if (!o.isMesh || !o.userData?.staticMerged) return;
      const cullName = o.parent?.name || o.name || '';
      const radius = cullRadiusFor({
        name: cullName, worldY: o.position.y, shellM,
        shellDetail: !!o.userData.shellDetail, shellDetailM: CULL.shellDetailM,
      });
      if (o.name.startsWith('shell:') && o.userData.shellDetail) {
        detailMerged++; assert.equal(radius, CULL.shellDetailM);
      } else if (o.name.startsWith('shell:')) {
        shellMerged++; assert.equal(radius, shellM, 'casca fundida não some no horizonte');
      } else {
        propMerged++; assert.equal(radius, CULL.propM);
      }
      assert.ok(o.geometry.boundingSphere?.radius > 0, 'esfera de cull/frustum da célula');
    });
    assert.ok(shellMerged >= 1 && detailMerged >= 1 && propMerged >= 1,
      `classes fundidas shell ${shellMerged} detalhe ${detailMerged} prop ${propMerged}`);
  });
}

test('Barburhen draws · fusão ganhou os outros mundos (2026-12-19)', () => {
  // O pin antigo ("Ckesalth sem fusão") expirou quando a otimização dos
  // mundos estendeu a fusão aos cinco, cada um medido — contrato completo
  // em mundos-draws-static-merge.test.js.
  const { scene } = buildScene(555, 'Ckesalth', null, 'low');
  // 2026-12-25 (Validate 9 testes): bones funde na origem, então a fusão
  // por célula corta menos (486 medido) e o total final cai (1090 draws).
  assert.ok(scene.userData.staticMerge?.saved >= 460,
    'Ckesalth funde estático com corte medido');
});

test('staticMerge3d · contrato unitário (nomeado/animado/transparente fora, tris iguais)', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'district-dressing';
  scene.add(root);
  const mat = new THREE.MeshStandardMaterial({ color: '#888888' });
  const box = (x, material = mat, name = '') => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    mesh.position.set(x, .5, 0);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  };
  box(0); box(2); box(4); // 3 estáticas mesma célula/material → 1 draw
  const named = box(6, mat, 'marco'); // nomeada: lookup, fora
  const animated = box(8);
  animated.userData.noMerge = true; // animada registrada pelo builder
  const glass = box(10, new THREE.MeshStandardMaterial({ transparent: true, opacity: .3 }));
  const far = box(400); // outra célula, sozinha: fica
  const before = collect3dMetrics(scene);
  const stats = mergeStaticCells(scene, { cellSize: 150, rootNames: ['district-dressing'] });
  const after = collect3dMetrics(scene);
  assert.equal(stats.saved, 2, '3 peças → 1 mesh fundida');
  assert.equal(after.drawCalls, before.drawCalls - 2);
  assert.equal(after.triangles, before.triangles, 'tris idênticos');
  for (const kept of [named, animated, glass, far]) {
    assert.ok(kept.parent, 'peça protegida segue na cena');
  }
  const merged = [];
  scene.traverse((o) => { if (o.isMesh && o.userData?.staticMerged) merged.push(o); });
  assert.equal(merged.length, 1);
  assert.equal(merged[0].userData.mergedCount, 3);
  assert.equal(merged[0].material, mat, 'mesmo material, sem clone');
});
