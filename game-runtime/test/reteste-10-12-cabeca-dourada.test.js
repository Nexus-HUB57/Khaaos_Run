// Khaaos Run — Reteste 10-12, achado 2: CABEÇAS DOURADAS NO TREM (Lucas: "canecas" = "cabeças")
// Diagnóstico (evidência de código):
//   • Passageiros do trem/comboio: a #467 trocou a cabeça de OPERATIVE
//     (metal .82) p/ PEOPLE (metal .02) + calota escura — mas a calota só
//     cobre o TOPO e a esfera de pele continuava LISA por baixo, sem nenhum
//     traço de rosto. Sob a luz âmbar da cabine (PointLight 0xffd9a0, int 16)
//     a bola de pele lia como DOURADA no celular — e o lugar 0 (âmbar, o do
//     jogador) é o mais próximo da câmera. Os outros três caminhos de cabeça
//     (canônica heads3d, proxy lod3d, GLB + cosméticos) já tinham a faixa
//     escura sobre os olhos como elemento de leitura do rosto; o passageiro
//     instanciado era o único sem ela. Correção: viseira escura FUNDIDA na
//     geometria do capacete (calota + caixa .19×.05×.03 na frente, −z) —
//     zero draw call nova (teto de 147 intacto) e zero escrita por frame
//     (a viseira segue a matriz da cabeça por construção, como a calota).
//   • Avatar do jogador (GLB, KHAEL VANCE = headset): os copos do headset
//     usavam trimMat (dourado #EAB308, emissivo .45) — dois discos dourados
//     nas laterais da cabeça lisa do GLB; e o monóculo usava trimMat na
//     viseira inteira (barra dourada sobre o rosto — o mesmo defeito que a
//     F9b já tinha corrigido no capacete). Correção: copos e monóculo passam
//     p/ darkMat; o acento dourado da identidade fica só no filete da
//     viseira (hg_visor_trim).
//   • Verificado e DESCARTADO: material do GLB do jogador
//     (rigged-avatar-m-02, corpo padrão do KHAEL por poolBodyForIdentity):
//     metalness médio 0,035 na região da cabeça (canal B do ORM), nenhum
//     vértice acima de 0,5 — a cabeça do GLB é fosca; o dourado vinha dos
//     cosméticos, não do asset. Cabeça procedural (skinM metal 0, capacete
//     escuro, viseira escura) idem — o filete dourado do trim (1,2 cm) é o
//     acento canônico da F9b e fica.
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

const {
  IDENTITY_LOOKS,
  resolveIdentityLook,
  buildHumanoidCosmetics,
} = await import('../src/game3d/humanoidCosmetics3d.js');

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };

// Capacete do passageiro: único coletor DARK com `seats` instâncias cuja
// bounding box é a da calota (x ±.165, topo y ≈ .165×1.18). A pelve (DARK,
// 100) cai fora pelo x (±.2125); cabeça (PEOPLE) e torso (OPERATIVE) caem
// fora pela cor do material.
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

// corpo fake com bones canônicos (mesma forma do boneMap do humanoid3d)
function fakeBones() {
  const mk = (name) => ({
    name, children: [], rotation: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 0, z: 0 },
    add(o) { this.children.push(o); o.parent = this; },
    remove(o) { this.children = this.children.filter((c) => c !== o); delete o.parent; },
    traverse(fn) { fn(this); for (const c of [...this.children]) c.traverse?.(fn); },
  });
  const bones = {
    hips: mk('hips'), spine: mk('spine'), spine1: mk('spine1'), spine2: mk('spine2'),
    neck: mk('neck'), head: mk('head'),
    leftshoulder: mk('leftshoulder'), rightshoulder: mk('rightshoulder'),
    leftarm: mk('leftarm'), rightarm: mk('rightarm'),
    leftforearm: mk('leftforearm'), rightforearm: mk('rightforearm'),
    lefthand: mk('lefthand'), righthand: mk('righthand'),
  };
  const root = { isObject3D: true, name: 'fake_humanoid', children: [], userData: {}, add(o) { this.children.push(o); o.parent = this; }, remove(o) { this.children = this.children.filter((c) => c !== o); delete o.parent; }, traverse(fn) { fn(this); for (const c of this.children) c.traverse?.(fn); } };
  return { bones, root };
}

function headPartsFor(look) {
  const { bones, root } = fakeBones();
  const body = { bones, root, userData: {} };
  const kit = buildHumanoidCosmetics(look);
  assert.equal(kit.attach(body), true, `${look.id}: kit anexa`);
  return bones.head.children;
}

test('reteste-10-12 dourado: o capacete do passageiro do TREM tem VISEIRA escura fundida', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const seats = ZU_TRAIN.WAGONS * ZU_TRAIN.WAGON_CAPACITY;
  const helmet = findHelmetBucket(ride.group, seats);
  assert.ok(helmet, 'coletor instanciado do capacete (calota r .165) existe');
  assert.equal(helmet.count, seats, 'um capacete por lugar do protocolo (100)');
  assert.ok(helmet.material.color.getHex() <= 0x333333, `capacete escuro (#${helmet.material.color.getHexString()})`);
  const bb = helmet.geometry.boundingBox;
  // a viseira (.19×.05×.03 em (0, .02, −.16), escala 1/1.18/1.05) avança
  // além da calota (frente z −.173) e mergulha abaixo do centro da cabeça
  assert.ok(bb.min.z < -0.175, `viseira avança à frente da calota (min.z ${bb.min.z.toFixed(3)})`);
  assert.ok(bb.min.y < 0, `viseira desce abaixo do centro da cabeça (min.y ${bb.min.y.toFixed(3)})`);
  assert.ok(bb.max.y > 0.18, `calota preservada no topo (max.y ${bb.max.y.toFixed(3)})`);
});

test('reteste-10-12 dourado: a cabeça do passageiro do TREM continua pele FOSCA', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const seats = ZU_TRAIN.WAGONS * ZU_TRAIN.WAGON_CAPACITY;
  const head = findHeadBucket(ride.group, seats);
  assert.ok(head, 'coletor instanciado da cabeça (esfera r .15) existe');
  assert.ok(head.material.metalness <= 0.05, `cabeça fosca (metalness ${head.material.metalness})`);
  assert.equal(head.count, seats, 'uma cabeça por lugar do protocolo (100)');
});

test('reteste-10-12 dourado: o capacete do passageiro do COMBOIO tem VISEIRA escura fundida', () => {
  const scene = new THREE.Scene();
  const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20 });
  const seats = ZU_CONVOY.TRUCKS * ZU_CONVOY.TRUCK_CAPACITY;
  const helmet = findHelmetBucket(ride.group, seats);
  assert.ok(helmet, 'coletor instanciado do capacete do comboio (calota r .165) existe');
  assert.equal(helmet.count, seats, 'um capacete por lugar do protocolo (100)');
  assert.ok(helmet.material.color.getHex() <= 0x333333, `capacete escuro (#${helmet.material.color.getHexString()})`);
  const bb = helmet.geometry.boundingBox;
  assert.ok(bb.min.z < -0.175, `viseira avança à frente da calota (min.z ${bb.min.z.toFixed(3)})`);
  assert.ok(bb.min.y < 0, `viseira desce abaixo do centro da cabeça (min.y ${bb.min.y.toFixed(3)})`);
});

test('reteste-10-12 dourado: a cabeça do passageiro do COMBOIO continua pele FOSCA', () => {
  const scene = new THREE.Scene();
  const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20 });
  const seats = ZU_CONVOY.TRUCKS * ZU_CONVOY.TRUCK_CAPACITY;
  const head = findHeadBucket(ride.group, seats);
  assert.ok(head, 'coletor instanciado da cabeça do comboio (esfera r .15) existe');
  assert.ok(head.material.metalness <= 0.05, `cabeça fosca (metalness ${head.material.metalness})`);
  assert.equal(head.count, seats, 'uma cabeça por lugar do protocolo (100)');
});

test('reteste-10-12 dourado: KHAEL VANCE (headset) não tem mais discos DOURADOS nas orelhas', () => {
  const parts = headPartsFor(resolveIdentityLook('OP_MALE_VANGUARD'));
  const byName = new Map(parts.map((m) => [m.name, m]));
  const band = byName.get('hg_headset');
  const cupL = byName.get('hg_cupL');
  const cupR = byName.get('hg_cupR');
  assert.ok(band && cupL && cupR, 'headset tem faixa + 2 copos');
  assert.equal(cupL.material.emissiveIntensity, 0, 'copo esquerdo sem emissivo dourado');
  assert.equal(cupR.material.emissiveIntensity, 0, 'copo direito sem emissivo dourado');
  assert.equal(cupL.material, band.material, 'copos usam o mesmo material escuro da faixa');
  // o acento dourado da identidade SOBREVIVE — só no filete da viseira
  const strip = byName.get('hg_visor_trim');
  assert.ok(strip, 'filete da viseira existe');
  assert.ok(strip.material.emissiveIntensity > 0, 'filete mantém o trim dourado emissivo');
});

test('reteste-10-12 dourado: monóculo não tem mais barra DOURADA sobre o rosto', () => {
  const parts = headPartsFor(resolveIdentityLook('OP_MALE_MEDIC_AFRICAN'));
  const goggles = parts.find((m) => m.name === 'hg_goggles');
  assert.ok(goggles, 'monóculo existe');
  assert.equal(goggles.material.emissiveIntensity, 0, 'viseira do monóculo sem emissivo dourado');
});

test('reteste-10-12 dourado: NENHUMA cabeça do roster carrega ouro emissivo além do filete', () => {
  for (const look of IDENTITY_LOOKS) {
    const parts = headPartsFor(look);
    for (const m of parts) {
      if (m.name === 'hg_visor_trim') continue; // filete canônico da F9b — único dourado
      assert.equal(m.material?.emissiveIntensity ?? 0, 0,
        `${look.id}: ${m.name} sem emissivo (era ${m.material?.emissiveIntensity})`);
    }
  }
});
