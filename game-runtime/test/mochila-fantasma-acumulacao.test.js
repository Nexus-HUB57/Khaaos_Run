// Veredito Lucas 2026-12-23 00:25 -03 (print moto g100, DEITADO/RASTEJAR):
// nenhum corpo, mochila, mãos ou arma visíveis — "mochila fantasma".
// Causa demonstrada: nos estados special (prone/knocked/climb) o
// animateHumanoid zera os pesos do mixer e chama mixer.update(0); com peso
// total zero o PropertyMixer do three NÃO desfaz mutações externas entre
// frames. As poses especiais somavam delta de posição do quadril TODO frame
// (poseProne -.03, poseKnocked +.10, poseClimb -hipDrop) assumindo reset do
// mixer — o corpo GLB afundava 0,03 m/frame deitado (~1,8 m/s a 60 fps),
// levando mochila/gear/arma junto, até sumir sob o terreno. A #640 só
// reduziu o delta; nunca a acumulação. Os testes antigos usavam mixer fake
// que resetava a pose — ponto cego. Esta guarda usa o mixer REAL do three
// e roda o TEMPO que o bug precisa: 180 frames (3 s a 60 fps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData() { return { data: new Uint8ClampedArray(4).fill(128) }; },
  putImageData() {},
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { animateHumanoid, captureRest } = await import('../src/game3d/humanoid3d.js');

const HIP_Y = 0.95;

// Entry com mixer REAL: clip idle com track Hips.position (como os clips
// GLB reais), bones mínimos das poses especiais, rest capturado.
function realEntry() {
  const root = new THREE.Group();
  root.name = 'humanoid_test';
  const mk = (name, parent, x = 0, y = 0, z = 0) => {
    const n = new THREE.Object3D();
    n.name = name;
    n.position.set(x, y, z);
    parent.add(n);
    return n;
  };
  const hips = mk('Hips', root, 0, HIP_Y, 0);
  const spine1 = mk('spine1', hips, 0, 0.18, 0);
  const spine2 = mk('spine2', spine1, 0, 0.22, 0);
  const neck = mk('neck', spine2, 0, 0.18, 0);
  const head = mk('head', neck, 0, 0.12, 0);
  const bones = { hips, spine1, spine2, neck, head };
  for (const side of ['left', 'right']) {
    const s = side === 'left' ? 1 : -1;
    bones[`${side}shoulder`] = mk(`${side}shoulder`, spine2, s * 0.12, 0.14, 0);
    bones[`${side}arm`] = mk(`${side}arm`, bones[`${side}shoulder`], s * 0.19, -0.08, 0);
    bones[`${side}forearm`] = mk(`${side}forearm`, bones[`${side}arm`], s * 0.02, -0.28, 0);
    bones[`${side}hand`] = mk(`${side}hand`, bones[`${side}forearm`], 0, -0.24, 0);
    bones[`${side}upleg`] = mk(`${side}upleg`, hips, s * 0.11, -0.06, 0);
    bones[`${side}leg`] = mk(`${side}leg`, bones[`${side}upleg`], 0, -0.44, 0);
    bones[`${side}foot`] = mk(`${side}foot`, bones[`${side}leg`], 0, -0.44, 0);
  }
  // mochila soldada no spine2 (como syncHumanoidGear): afunda junto se o
  // quadril acumular — é o sintoma do print.
  const pack = mk('gear_pack', spine2, 0, 0.05, 0.22);
  pack.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.2)));
  const clip = new THREE.AnimationClip('idle', 1, [
    new THREE.VectorKeyframeTrack('Hips.position', [0, 1], [0, HIP_Y, 0, 0, HIP_Y, 0]),
  ]);
  const mixer = new THREE.AnimationMixer(root);
  const mkAction = () => {
    const a = mixer.clipAction(clip);
    a.enabled = true;
    a.setEffectiveWeight(0);
    a.play();
    a.paused = true;
    return a;
  };
  return {
    kind: 'humanoid', root, bones, mixer,
    actions: { idle: mkAction(), walk: mkAction(), run: mkAction() },
    rest: captureRest(bones),
    w: { idle: 1, walk: 0, run: 0 }, deadPose: false, host: null, weaponRig: null,
  };
}

function runFrames(entry, frames, opts, fps = 60) {
  const dt = 1 / fps;
  let y60 = null;
  for (let i = 1; i <= frames; i++) {
    animateHumanoid(entry, { t: i * dt, phase: i * dt * 8.6, speedNorm: 0.4, dt, ...opts });
    if (i === 60) y60 = entry.bones.hips.position.y;
  }
  return { y60, yEnd: entry.bones.hips.position.y };
}

test('mochila fantasma: deitado 3 s (180 frames) o quadril NÃO acumula afundamento', () => {
  for (const fps of [60, 30]) {
    const e = realEntry();
    const { y60, yEnd } = runFrames(e, 180, { prone: true }, fps);
    assert.ok(Math.abs(yEnd - y60) < 0.01,
      `prone ${fps}fps: hips estável frame60→180 (${y60.toFixed(3)} → ${yEnd.toFixed(3)})`);
    assert.ok(yEnd > HIP_Y - 0.1, `prone ${fps}fps: quadril não submergiu (y=${yEnd.toFixed(3)})`);
    // corpo+mochila acima do solo após 3 s deitado (Box3 real da subárvore)
    e.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(e.root);
    assert.ok(box.max.y > 0.15, `prone ${fps}fps: topo corpo+mochila acima do solo (${box.max.y.toFixed(3)})`);
    assert.ok(box.min.y > -0.35, `prone ${fps}fps: corpo não enterrado (min.y=${box.min.y.toFixed(3)})`);
  }
});

test('mochila fantasma: knocked (DBNO) 3 s não levita por acumulação', () => {
  const e = realEntry();
  const { y60, yEnd } = runFrames(e, 180, { knocked: true });
  assert.ok(Math.abs(yEnd - y60) < 0.01, `knocked estável (${y60.toFixed(3)} → ${yEnd.toFixed(3)})`);
  assert.ok(yEnd < HIP_Y + 0.25, `knocked não levitou (y=${yEnd.toFixed(3)})`);
});

test('mochila fantasma: climb sustentado não acumula hipDrop', () => {
  const e = realEntry();
  const { y60, yEnd } = runFrames(e, 180, { climb: { kind: 'mantle', phase: 0.2 } });
  assert.ok(Math.abs(yEnd - y60) < 0.01, `climb estável (${y60.toFixed(3)} → ${yEnd.toFixed(3)})`);
  assert.ok(yEnd > HIP_Y - 0.35, `climb não afundou (y=${yEnd.toFixed(3)})`);
});

test('mochila fantasma: levantar depois de deitado restaura o quadril', () => {
  const e = realEntry();
  runFrames(e, 180, { prone: true });
  const { yEnd } = runFrames(e, 120, { prone: false, speedNorm: 0 });
  assert.ok(Math.abs(yEnd - HIP_Y) < 0.05, `em pé de novo hips≈${HIP_Y} (y=${yEnd.toFixed(3)})`);
});

test('mochila fantasma: 5 ciclos deitar/rastejar/levantar sem deriva (transição inclusa)', () => {
  for (const fps of [30, 60, 120]) {
    const e = realEntry();
    for (let cycle = 0; cycle < 5; cycle++) {
      runFrames(e, fps * 2, { prone: true, speedNorm: 0.5 }, fps);
      e.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(e.root);
      assert.ok(box.min.y >= -0.35, `ciclo ${cycle} ${fps}fps min.y=${box.min.y.toFixed(3)}`);
      assert.ok(box.max.y > 0.15, `ciclo ${cycle} ${fps}fps topo legível=${box.max.y.toFixed(3)}`);
      const { yEnd } = runFrames(e, fps, { prone: false, speedNorm: 0 }, fps);
      assert.ok(Math.abs(yEnd - HIP_Y) < 0.06, `ciclo ${cycle} ${fps}fps levantou hips=${yEnd.toFixed(3)}`);
    }
  }
});
