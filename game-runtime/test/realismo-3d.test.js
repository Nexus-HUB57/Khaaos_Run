// Realismo 3D — fauna e profundidade modelada (veredito Lucas 2026-12-14,
// moto g(100)): "Precisamos aplicar as referências 3D. Vi que todos os
// gráficos são 2D, por isso a falta de realismo e de padrões. Moscas
// gigantes, animais quadriculados — tá parecendo Roblox e não FreeFire."
// + "estruturas quadriculadas e sem harmonia" + "carros velhos
// apodrecidos e não estes carrinhos de brinquedo".
//
// Causas demonstradas por sonda (seed CIGKV-3D-01, Low):
//   - mosca 47 cm, mosquito 51 cm, gafanhoto 86 cm, chacal 2,19 m,
//     cão 2,30 m, sombra de contato do rato com 3,5 m de diâmetro:
//     reconhecimento comprado com escala exagerada;
//   - flatShading em esferas de 5×3 segmentos = bloco quadriculado;
//   - veículo com pintura brilhante (rough .34/metal .62), vidro preto
//     espelhado e farol/lanterna ACESOS em carro abandonado = brinquedo;
//   - parede com grade regular de juntas = papel quadriculado, e caixa
//     lisa sem relevo arquitetônico (cornija/moldura/peitoril).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { FAUNA_REAL_SIZE, faunaPlacements } from '../src/game3d/fauna3d.js';
import { ghostTownPlacements } from '../src/game3d/barburhenGhostTown3d.js';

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

function faunaBodies(scene) {
  const bySpecies = new Map();
  scene.userData.fauna.group.traverse((o) => {
    const sp = o.userData?.species;
    if (!sp) return;
    if (!bySpecies.has(sp)) bySpecies.set(sp, []);
    bySpecies.get(sp).push(o);
  });
  return bySpecies;
}

test('fauna em tamanho natural: nenhuma espécie gigante', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  scene.updateMatrixWorld(true);
  const bySpecies = faunaBodies(scene);
  // dimensão dominante medida no indivíduo (bandas: primeiro pássaro;
  // enxame: geometria do membro × escala do animador provada abaixo)
  const measure = (o) => {
    let target = o;
    if (o.children?.length && o.children[0].userData?.wings) target = o.children[0];
    const size = new THREE.Box3().setFromObject(target).getSize(new THREE.Vector3());
    return Math.max(size.x, size.z);
  };
  for (const sp of ['rat', 'jackal', 'dog', 'seagull', 'vulture']) {
    const list = bySpecies.get(sp) ?? [];
    assert.ok(list.length, `${sp} presente`);
    for (const body of list) {
      const size = measure(body);
      assert.ok(size <= FAUNA_REAL_SIZE[sp] * 1.18,
        `${sp} ${size.toFixed(2)} m ≤ natural ${FAUNA_REAL_SIZE[sp]} m (+18%)`);
      assert.ok(size >= FAUNA_REAL_SIZE[sp] * .72,
        `${sp} ${size.toFixed(2)} m ≥ natural ${FAUNA_REAL_SIZE[sp]} m (−28%)`);
    }
  }
});

test('insetos são insetos: membro do enxame em centímetros', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const bySpecies = faunaBodies(scene);
  // escala do membro aplicada pelo animador (fly .075, mosquito .07,
  // locust .15) sobre a geometria — o produto é o tamanho no mundo.
  const memberScale = { fly: .075, mosquito: .07, locust: .15 };
  for (const sp of ['fly', 'mosquito', 'locust']) {
    const swarm = (bySpecies.get(sp) ?? [])[0];
    assert.ok(swarm?.userData.swarmMesh, `${sp} enxame presente`);
    swarm.userData.swarmMesh.geometry.computeBoundingBox();
    const size = swarm.userData.swarmMesh.geometry.boundingBox.getSize(new THREE.Vector3());
    const world = Math.max(size.x, size.z) * memberScale[sp];
    assert.ok(world <= FAUNA_REAL_SIZE[sp] * 1.6,
      `${sp} membro ${(world * 100).toFixed(1)} cm ≤ ${(FAUNA_REAL_SIZE[sp] * 160).toFixed(0)} cm`);
    assert.equal(swarm.scale.x, 1, `${sp} sem multiplicador de vitrine`);
  }
});

test('vitrine por proximidade: fauna do primeiro quadro no corredor', () => {
  const plan = faunaPlacements(layout, 'Barburhen', { density: .7 });
  const spawn = layout.playerSpawn;
  for (const kind of ['rat', 'fly', 'jackal', 'dog', 'seagull', 'vulture']) {
    const item = plan.items.find((p) => p.kind === kind && p.showcase);
    assert.ok(item, `${kind} com vitrine`);
    const dist = Math.hypot(item.x - spawn.x, item.z - spawn.z);
    assert.ok(dist <= 55, `${kind} vitrine a ${dist.toFixed(0)} m do spawn (≤55)`);
  }
  const rat = plan.items.find((p) => p.kind === 'rat' && p.showcase);
  // Reconciliação #528×#522: a vitrine ancora no SLOT real de
  // desembarque (~13 m do spawn canônico), não no spawn — proximidade
  // se mede de onde o jogador pousa (corridor = metros do slot).
  assert.ok(rat.corridor <= 12, `rato da vitrine a ${rat.corridor} m do slot (≤12)`);
});

test('carcaças apodrecidas: sem brilho de brinquedo nem farol aceso', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const stats = scene.userData.trafficStats;
  assert.ok(stats.car + stats.van > 0, 'veículos presentes');
  assert.ok((stats.wreckWheels ?? 0) >= 1, `rodas faltando/murchas na frota (${stats.wreckWheels})`);
  // Presença medida em INSTÂNCIAS, não em meshes: o chunking E1 (#559)
  // fatia o campo em células de cull e cada célula pode ter <10
  // instâncias — contar meshes com count>=10 lia 0 vidros com os mesmos
  // 305 vidros na cena. O limiar de presença continua o mesmo em
  // instâncias (lataria ≥2×10, vidro ≥1×10), só a unidade acompanha
  // o fatiamento.
  let painted = 0, glass = 0;
  scene.traverse((o) => {
    if (!o.isInstancedMesh || !o.material) return;
    const m = o.material;
    if (m.map && m.roughness >= .8 && m.metalness <= .1) painted += o.count;
    if (m.map && m.roughness >= .5 && m.roughness < .8) glass += o.count;
  });
  assert.ok(painted >= 20, `lataria apodrecida fosca com textura (${painted} instâncias)`);
  assert.ok(glass >= 10, `vidro fosco trincado (${glass} instâncias)`);
  assert.equal(stats.wreck.lightsEmissive, 0, 'farol/lanterna apagados na carcaça');
  assert.ok(stats.wreck.paintRough >= .8, 'lataria fosca apodrecida');
});

test('estruturas com profundidade: relevo de fachada no corredor', () => {
  const plan = ghostTownPlacements(layout, { density: .7 });
  const relief = plan.items.filter((p) => p.kind === 'facadeRelief');
  assert.ok(relief.length >= 8, `relevo de fachada presente (${relief.length})`);
  assert.ok(relief.every((p) => p.structureIndex != null && p.face),
    'relevo preso à casca real da estrutura');
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  assert.ok(scene.userData.ghostTown.meshes.facadeRelief, 'mesh instanciado do relevo');
});

test('orçamento: Low dentro do teto, sem apagar identidade', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  let tris = 0, meshes = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  // Teto pós-colisão sólida (#522): sólido invariante por preset subiu o
  // Low de ~209k para ~252k; pin alinhado ao teto 258.000 das outras
  // suítes na reconciliação — compensação é LOD, nunca remover sólido.
  assert.ok(tris <= 258000, `Low ${Math.round(tris)} tris ≤ teto 258.000 pós-colisão`);
  // Corte de draws (staticMerge3d): a fusão estática por célula absorve
  // peças em meshes fundidas — a CONTAGEM de meshes cai por representação,
  // não por identidade apagada (tris idênticos acima). O inventário se mede
  // somando de volta o que a fusão absorveu (saved = peças − fundidas):
  // mesmo piso de 2.600, mesma força, régua nova.
  const saved = scene.userData.staticMerge?.saved ?? 0;
  assert.ok(saved >= 400, `fusão cortou draws (${saved})`);
  assert.ok(meshes + saved >= 2600,
    `inventário preservado (${meshes} meshes + ${saved} absorvidas pela fusão)`);
});
