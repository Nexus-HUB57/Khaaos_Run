// Khaaos Run — Reteste 10-12, achado 3: CABEÇAS DOURADAS COM TIGELAS PRETAS (Lucas: "As cabeças
// douradas sumiram e deram lugar a cabeças douradas com tigelas pretas como capacetes")
// Diagnóstico (evidência de código — a #483 confirmada no navegador, reprovada no celular):
//   1. VISEIRA NA NUCA EM METADE DOS PASSAGEIROS. A viseira é direcional (frente −z,
//      cânone heads3d.js) mas a matriz da cabeça/capacete usava SÓ o headYaw (±.16 rad) —
//      nunca o `face` do lugar (zuRideFx.js/zuConvoy.js: fileira −Z face +1 olha p/ +Z,
//      fileira +Z face −1 olha p/ −Z; joelhos e pés já seguiam o face em seatAnatomyPose).
//      A fileira −Z (5 de 10 lugares por vagão/caminhão — METADE dos passageiros,
//      incluindo a fileira do jogador) andava com a viseira NA NUCA e a pele nua para o
//      corredor. O reteste de navegador (POV interior, que olha a fileira +Z — viseira
//      certa) não via o defeito; o celular do Lucas, em modo cinema, via.
//   2. VISEIRA FINA DEMAIS P/ O CELULAR. A caixa .19×.05×.03 ficava quase FLUSH com o
//      casco (só 3–6 mm à frente da calota na altura dos olhos) e some a 2–4 m numa tela
//      de celular. A #483 viu "rosto laranja" no navegador — laranja + luz âmbar da
//      cabine (PointLight 0xffd9a0, int 16) = dourado no celular.
//   3. CALOTA = TIGELA. Meia-esfera perfeita r .165 com o rebordo EXATO no equador da
//      cabeça: de lado, um semicírculo preto pousado na bola de pele — sem aba, sem
//      cobertura de orelha/nuca, sem relevo. A cabeça canônica (heads3d.js) nunca foi
//      tigela: casco + aba + banda + trilhos + NVG.
//   4. ESFERA LISA, SEM ROSTO. Sem nariz, sem boca, sem perfil: de lado um círculo
//      perfeito; de frente, uma bola. Pele 0xd9a06b/0xe8b98a (laranja) com rough .75 sob
//      a PointLight a 1 m do crânio.
// Correção (trem E comboio, construção idêntica — zero draw call nova, teto de 147 intacto):
//   • cabeça/capacete com ry = π p/ face +1 (build E update por frame) — viseira e nariz
//     olham para a face do lugar, como joelhos e pés já olhavam;
//   • capacete militar fundido (saia abaixo do equador atrás/lados + aba frontal + NVG +
//     trilhos + viseira .22×.075×.04 + linha da boca), um só material DARK, um só coletor;
//   • crânio esculpido (nariz + queixo, esfera 12×10 — continua SphereGeometry r .15);
//   • pele menos laranja ([0xcb9266, 0x825636, 0xdcac82]) e mais fosca (rough .92).
//   • luz da cabine NÃO muda (int 16, cor do tema): com o capacete cobrindo 2/3 da cabeça
//     e o rosto esculpido abaixo, a pele lê como pele sob ela — o dourado era a bola lisa.
// Avatar do jogador (3ª pessoa): VERIFICADO e sem o defeito — a cabeça canônica
// (heads3d.js) e o proxy (lod3d.js) giram com o ator (viseira sempre na face) e os
// cosméticos já estavam escuros desde a #483; a lanterna do capacete do KHAEL
// (residual conhecido da #483, ponto emissivo amarelo atrás do capacete) NÃO é esta
// correção e segue pendente se o reteste apontar ouro atrás da cabeça em 3ª pessoa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';
import { ZU_CONVOY } from '../src/shared/zuConvoy.js';

// shim headless canônico do repo (mesma base de humanoid-cosmetics.test.js)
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

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const SKIN = [0xcb9266, 0x825636, 0xdcac82];

// Capacete do passageiro: único coletor DARK com `seats` instâncias cuja
// bounding box é a da calota (x ±.166, topo y ≈ .165×1.18). A pelve (DARK,
// 100) cai fora pelo x (±.2125); cabeça (PEOPLE) e torso (OPERATIVE) caem
// fora pela cor do material. (Mesmo finder do reteste-10-12 — o casco
// continua dominando max.x/max.y: a saia só alarga 1 mm.)
function findHelmetBucket(root, seats) {
  let found = null;
  root.traverse((o) => {
    if (!o.isInstancedMesh || o.count !== seats) return;
    if ((o.material?.color?.getHex?.() ?? 0xffffff) > 0x333333) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    if (!bb) return;
    if (Math.abs(bb.max.x - 0.165) > 0.005) return;
    if (Math.abs(bb.max.y - 0.165 * 1.18) > 0.005) return;
    found = o;
  });
  return found;
}

function findHeadBucket(root, seats) {
  let found = null;
  root.traverse((o) => {
    if (!o.isInstancedMesh || o.count !== seats) return;
    if (o.geometry?.parameters?.radius !== 0.15) return;
    found = o;
  });
  return found;
}

function hasVertexIn(geo, pred) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pred(pos.getX(i), pos.getY(i), pos.getZ(i))) return true;
  }
  return false;
}

// direção p/ onde a cabeça/capacete OLHA (local −z pela matriz da instância)
function lookDir(im, g) {
  const m = new THREE.Matrix4();
  im.getMatrixAt(g, m);
  const q = new THREE.Quaternion();
  m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
  return new THREE.Vector3(0, 0, -1).applyQuaternion(q);
}

function countDrawCalls(root) {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n++; });
  return n;
}

// ---------- 1. orientação: viseira/nariz olham p/ a face do lugar ----------

test('reteste-10-12 tigela: TREM — a cabeça OLHA para a face do lugar (viseira fora da nuca)', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  try {
    // lugar 0: fileira −Z, face +1 (olha p/ +Z); lugar 5: fileira +Z, face −1 (olha p/ −Z)
    const f0 = lookDir(ride._heroHeadIM, 0); // P1.1: lugar 0 é tier herói
    const f5 = lookDir(ride._heroHeadIM, 5);
    assert.ok(f0.z > 0.99, `lugar 0 (face +1) olha p/ +Z no build (fwd.z ${f0.z.toFixed(3)})`);
    assert.ok(f5.z < -0.99, `lugar 5 (face −1) olha p/ −Z no build (fwd.z ${f5.z.toFixed(3)})`);
    // o capacete segue a MESMA matriz da cabeça
    const h0 = lookDir(ride._heroHelmetIM, 0);
    const h5 = lookDir(ride._heroHelmetIM, 5);
    assert.ok(h0.z > 0.99, `capacete do lugar 0 olha p/ +Z (fwd.z ${h0.z.toFixed(3)})`);
    assert.ok(h5.z < -0.99, `capacete do lugar 5 olha p/ −Z (fwd.z ${h5.z.toFixed(3)})`);
    // por frame: a base da face sobrevive ao headYaw da respiração
    ride.update(1.0);
    assert.ok(lookDir(ride._heroHeadIM, 0).z > 0.9, 'lugar 0 continua olhando p/ +Z após o update');
    assert.ok(lookDir(ride._heroHeadIM, 5).z < -0.9, 'lugar 5 continua olhando p/ −Z após o update');
    assert.ok(lookDir(ride._heroHelmetIM, 0).z > 0.9, 'capacete do lugar 0 acompanha após o update');
  } finally {
    ride.dispose();
  }
});

test('reteste-10-12 tigela: COMBOIO — a cabeça OLHA para a face do lugar (viseira fora da nuca)', () => {
  const scene = new THREE.Scene();
  const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20 });
  try {
    // lugar 0: fileira −Z, face +1; lugar 10: fileira +Z, face −1 (caminhão 0, 20 lugares)
    const f0 = lookDir(ride._heroHeadIM, 0); // P1.1: lugar 0 é tier herói
    const f10 = lookDir(ride._headIM, 10);
    assert.ok(f0.z > 0.99, `lugar 0 (face +1) olha p/ +Z no build (fwd.z ${f0.z.toFixed(3)})`);
    assert.ok(f10.z < -0.99, `lugar 10 (face −1) olha p/ −Z no build (fwd.z ${f10.z.toFixed(3)})`);
    const h0 = lookDir(ride._heroHelmetIM, 0);
    assert.ok(h0.z > 0.99, `capacete do lugar 0 olha p/ +Z (fwd.z ${h0.z.toFixed(3)})`);
    ride.update(1.0);
    assert.ok(lookDir(ride._heroHeadIM, 0).z > 0.9, 'lugar 0 continua olhando p/ +Z após o update');
    assert.ok(lookDir(ride._headIM, 10).z < -0.9, 'lugar 10 continua olhando p/ −Z após o update');
  } finally {
    ride.dispose();
  }
});

// ---------- 2. capacete militar fundido (não tigela) ----------

function assertHelmetIsHelmet(ride, seats, label) {
  const helmet = findHelmetBucket(ride.group, seats);
  assert.ok(helmet, `${label}: coletor instanciado do capacete existe`);
  assert.equal(helmet.count, seats, `${label}: um capacete por lugar do protocolo`);
  assert.ok(helmet.material.color.getHex() <= 0x333333, `${label}: capacete escuro`);
  const geo = helmet.geometry;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  // viseira MAIOR e saliente: avança além de −.20 (a de .19×.05 parava em −.184)
  assert.ok(bb.min.z < -0.20, `${label}: viseira saliente (min.z ${bb.min.z.toFixed(3)})`);
  // saia: casco desce ABAIXO do equador atrás/lados (a tigela parava em y ≈ 0)
  assert.ok(hasVertexIn(geo, (x, y, z) => z > 0.10 && y < -0.02),
    `${label}: saia cobre orelhas/nuca abaixo do equador`);
  assert.ok(bb.min.y < -0.10, `${label}: capacete desce abaixo do centro da cabeça (min.y ${bb.min.y.toFixed(3)})`);
  // aba frontal quebra o círculo perfeito do casco
  assert.ok(hasVertexIn(geo, (x, y, z) => y > 0.06 && z < -0.19),
    `${label}: aba frontal presente`);
  // suporte NVG na testa
  assert.ok(hasVertexIn(geo, (x, y, z) => y > 0.16 && z < -0.12),
    `${label}: suporte NVG na testa presente`);
  // linha da boca fecha a leitura de rosto
  assert.ok(hasVertexIn(geo, (x, y, z) => y < -0.10 && z < -0.10),
    `${label}: linha da boca presente`);
  // casco preservado no topo (o finder já garante max.y ≈ .195)
  assert.ok(bb.max.y > 0.18, `${label}: casco preservado no topo (max.y ${bb.max.y.toFixed(3)})`);
}

test('reteste-10-12 tigela: TREM — o capacete é CAPACETE MILITAR (saia + aba + NVG + viseira + boca)', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  try {
    assertHelmetIsHelmet(ride, ZU_TRAIN.WAGONS * ZU_TRAIN.WAGON_CAPACITY, 'trem');
  } finally {
    ride.dispose();
  }
});

test('reteste-10-12 tigela: COMBOIO — o capacete é CAPACETE MILITAR (saia + aba + NVG + viseira + boca)', () => {
  const scene = new THREE.Scene();
  const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20 });
  try {
    assertHelmetIsHelmet(ride, ZU_CONVOY.TRUCKS * ZU_CONVOY.TRUCK_CAPACITY, 'comboio');
  } finally {
    ride.dispose();
  }
});

// ---------- 3. crânio esculpido + pele fosca menos laranja ----------

function assertSculptedSkin(ride, seats, label) {
  const head = findHeadBucket(ride.group, seats);
  assert.ok(head, `${label}: coletor instanciado da cabeça (esfera r .15) existe`);
  assert.equal(head.geometry.type, 'SphereGeometry', `${label}: cabeça continua SphereGeometry (pin F72)`);
  assert.equal(head.geometry.parameters.radius, 0.15, `${label}: raio .15 preservado`);
  assert.ok(head.material.metalness <= 0.05, `${label}: cabeça fosca (metalness ${head.material.metalness})`);
  assert.ok(head.material.roughness >= 0.9, `${label}: pele sem brilho especular (roughness ${head.material.roughness})`);
  // nariz esculpido: a ponta avança além da esfera (bbox min.z < −.16; a esfera parava em −.1575)
  head.geometry.computeBoundingBox();
  assert.ok(head.geometry.boundingBox.min.z < -0.16,
    `${label}: nariz esculpido saliente (min.z ${head.geometry.boundingBox.min.z.toFixed(3)})`);
  // queixo esculpido: vértice abaixo de y −.145 e à frente de z −.09 (a esfera não chega lá)
  assert.ok(hasVertexIn(head.geometry, (x, y, z) => y < -0.145 && z < -0.09),
    `${label}: queixo esculpido presente`);
  // tons de pele menos laranja (ciclo de 3 por lugar)
  const c = new THREE.Color();
  for (let i = 0; i < 3; i++) {
    // P1.1: lugares 0–2 pintam no coletor herói (mesmo determinismo)
    ride.collectors.heroHead.getColorAt(i, c);
    assert.equal(c.getHex(), SKIN[i], `${label}: pele do lugar ${i} é o tom dessaturado (#${c.getHexString()})`);
  }
}

test('reteste-10-12 tigela: TREM — crânio esculpido (nariz+queixo) e pele fosca menos laranja', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  try {
    assertSculptedSkin(ride, ZU_TRAIN.WAGONS * ZU_TRAIN.WAGON_CAPACITY, 'trem');
  } finally {
    ride.dispose();
  }
});

test('reteste-10-12 tigela: COMBOIO — crânio esculpido (nariz+queixo) e pele fosca menos laranja', () => {
  const scene = new THREE.Scene();
  const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20 });
  try {
    assertSculptedSkin(ride, ZU_CONVOY.TRUCKS * ZU_CONVOY.TRUCK_CAPACITY, 'comboio');
  } finally {
    ride.dispose();
  }
});

// ---------- 4. orçamento: zero draw call nova ----------

test('reteste-10-12 tigela: TREM — capacete+rosto fundidos não criam draw call (teto de 147)', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  try {
    const total = countDrawCalls(ride.group);
    assert.ok(total <= 147, `malha total ≤ 147 (${total}) — rosto e capacete fundidos, zero coletor novo`);
  } finally {
    ride.dispose();
  }
});

test('reteste-10-12 tigela: COMBOIO — capacete+rosto fundidos não criam draw call (teto de 147)', () => {
  const scene = new THREE.Scene();
  const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20 });
  try {
    const total = countDrawCalls(ride.group);
    assert.ok(total <= 147, `malha total ≤ 147 (${total}) — rosto e capacete fundidos, zero coletor novo`);
    const instanced = [];
    ride.group.traverse((o) => { if (o.isInstancedMesh) instanced.push(o); });
    assert.equal(instanced.length, 41, '41 coletores = 31 + 10 herói P1.1 (teto de 147 intacto)');
  } finally {
    ride.dispose();
  }
});
