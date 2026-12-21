// Veredito Lucas jogando 2026-12-21 15:43 -03 (screenshot moto g100,
// Barburhen, deitado/rastejar): "Rastejamento fantasma ... só fica a
// mochila .... e os quadrados verdes ainda permanecem ..."
//
// Causas medidas:
// 1. Fantasma — três somas: (a) braços do prone apontavam p/ baixo no
//    mundo (ombro 1.05 sobre tronco -1.18) e enterravam sob o terreno,
//    botas a -0,31 m; (b) SkinnedMesh do corpo GLB sem isenção de
//    frustum/distance cull (bounding sphere do bind pose não segue os
//    bones; corpo entrava async depois do propagateNoCull do grupo);
//    (c) câmera TPS deitado na altura do corpo (olho 0,6 m, olhar
//    horizontal) — corpo alinhado ao eixo lia como pilha e a mochila
//    tapava tronco/cabeça/braços.
// 2. Quadrados verdes — shader da parede do Ring de Barburhen: colunas
//    floor(uv.x*220) com step + bandas fract = retângulos verdes sólidos
//    empilhados no céu perto da borda da Safe Zone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  bezierCurveTo() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, fillText() {},
  setTransform() {}, drawImage() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4).fill(128) }; },
  putImageData() {}, createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { createOperative, animateOperative } = await import('../src/game3d/entities3d.js');
const { attachHumanoidToOperative } = await import('../src/game3d/humanoid3d.js');
const { createRingWall } = await import('../src/game3d/world3d.js');
const { tpsProneCamera } = await import('../src/game3d/cull3d.js');

function posed(posture) {
  const { group, parts } = createOperative({});
  for (let i = 0; i < 90; i++) {
    animateOperative(parts, {
      t: i / 60, speedNorm: posture === 'prone' ? .25 : 0,
      prone: posture === 'prone', crouch: posture === 'crouch', dt: 1 / 60,
    });
  }
  group.updateMatrixWorld(true);
  return { group, parts };
}
const minY = (group) => new THREE.Box3().setFromObject(group).min.y;

test('rastejar sem fantasma: corpo deitado não enterra braços nem botas', () => {
  const stand = posed('stand');
  const prone = posed('prone');
  const box = new THREE.Box3().setFromObject(prone.group);
  // nada enterrado como antes (-0,31 m, braços/mãos sob o solo): só a
  // sola da bota encosta, na mesma ordem do afundamento em pé
  assert.ok(box.min.y >= -.2 && box.min.y >= minY(stand.group) - .1,
    `prone minY ${box.min.y.toFixed(2)} vs stand ${minY(stand.group).toFixed(2)}`);
  // comprimento do corpo deitado lê na tela (cabeça à frente, pernas atrás)
  assert.ok(box.max.z - box.min.z > 1.7, `comprimento ${(box.max.z - box.min.z).toFixed(2)} m`);
  assert.ok(box.max.y < 1.0, `altura deitado ${box.max.y.toFixed(2)} m`);
  // cotovelos apoiados acima do solo e mãos à frente do tronco
  for (const side of ['armL', 'armR']) {
    const elbow = new THREE.Vector3();
    prone.parts[side].elbow.getWorldPosition(elbow);
    assert.ok(elbow.y > .08, `${side} cotovelo y=${elbow.y.toFixed(2)} (apoiado, não enterrado)`);
    assert.ok(elbow.z < -.15, `${side} cotovelo à frente z=${elbow.z.toFixed(2)}`);
  }
  const head = new THREE.Vector3();
  prone.parts.head.getWorldPosition(head);
  assert.ok(head.y > .45 && head.z < -.3, `cabeça erguida à frente (${head.y.toFixed(2)}, ${head.z.toFixed(2)})`);
  // agachado/em pé intactos
  assert.ok(new THREE.Box3().setFromObject(posed('crouch').group).max.y < 1.65, 'agachado segue baixo');
});

test('corpo GLB anexado: isento de cull e sem frustum culling do bind pose', () => {
  const op = createOperative({});
  const root = new THREE.Group();
  const skinned = new THREE.SkinnedMesh(new THREE.BoxGeometry(.4, 1.7, .3), new THREE.MeshBasicMaterial());
  root.add(skinned);
  const body = { root, bones: {}, weaponRig: null };
  attachHumanoidToOperative(op, body);
  assert.equal(skinned.userData.noCull, true, 'avatar nunca é prop p/ o passe de cull');
  assert.equal(skinned.frustumCulled, false, 'bounding sphere do bind não apaga o corpo deitado');
});

test('câmera TPS deitado sobe e recua; em pé/agachado e ADS intactos', () => {
  assert.deepEqual(tpsProneCamera({ prone: false, ads: false }), { dist: 4.4, lift: 0, lookLift: 0, shoulder: 1 });
  assert.deepEqual(tpsProneCamera({ prone: false, ads: true }), { dist: 2.2, lift: 0, lookLift: 0, shoulder: 1 });
  const prone = tpsProneCamera({ prone: true, ads: false });
  assert.ok(prone.lift >= .7 && prone.dist > 4.4, `deitado lift=${prone.lift} dist=${prone.dist}`);
  assert.ok(prone.lookLift > 0 && prone.lookLift < prone.lift, 'pitch visual parcial, mira não quebra');
  const ads = tpsProneCamera({ prone: true, ads: true });
  assert.ok(ads.lift > 0 && ads.lift < prone.lift && ads.dist < prone.dist, 'ADS deitado mais perto e baixo');
});

test('parede do Ring sem quadrados verdes: veios finos suaves em metros', () => {
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const wall = createRingWall(id);
    for (const mesh of wall.children) {
      const frag = mesh.material.fragmentShader;
      assert.ok(!frag.includes('floor(vUv.x * 220'), `${id}: sem colunas de 220`);
      assert.ok(!frag.includes('step(.45'), `${id}: sem step de coluna (aresta dura)`);
    }
  }
  const frag = createRingWall('Barburhen').children[0].material.fragmentShader;
  assert.ok(frag.includes('arc') && frag.includes('vein'), 'chuva ácida em veios por metro de arco');
  assert.ok(frag.includes('smoothstep(.0, .38, inCol)'), 'perfil do veio suave, sem retângulo');
});
