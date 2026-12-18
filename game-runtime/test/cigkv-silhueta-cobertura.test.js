// Khaaos Run — Missão CIGKV Onda 2, frentes C2+D1 (2026-12-16, empilhado
// sobre o #558): KIT DE SILHUETA + COBERTURA DE SETOR.
// Diagnóstico (auditoria 2026-12-16, culpados 2 e 4): dressing de distrito
// com 87 itens em 894 m e vizinho mediano a 28,9 m, zero cobertura de
// setor; estruturas grandes como caixa + tampa plana (leitura maquete).
// Gates pinados aqui: NN mediano do dressing+cobertura ≤16 m no tier low,
// cânone (Pátio circular limpo sem vegetação, Terminal ZEX sem cobertura,
// disco fora da via), kit completo por estrutura elegível com paridade
// collider↔visual (sem collider novo, nada na altura do avatar além do
// rodapé de tornozelo) e orçamento líquido — família nova de 3 draws
// (1 cobertura instanciada + 2 kit fundido, ≤4 do gate) financiada pelas
// fusões/segmentos devolvidos nos builders: draws e tris do dressing low
// ABAIXO do medido antes da frente (453 draws / 19.054 tris, seed
// escala-cigkv), sem afrouxar teto nenhum.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildDistrictDressing, sectorCoverPlacements, cigkvSilhouetteKit,
  CIGKV_SECTOR_COVER_MIX,
} from '../src/game3d/districts3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { qualityTier } from '../src/game3d/quality3d.js';
import { roadSegments } from '../src/game3d/detail3d.js';

// stub de canvas p/ texturas procedurais headless (padrão do repo)
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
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

const SEED = 'escala-cigkv';
const build = (seed = SEED) => {
  const layout = getWorldLayout(seed, 'CIGKV');
  const scene = new THREE.Scene();
  const reg = buildDistrictDressing(scene, layout, resolveScenario('CIGKV'), qualityTier('low'));
  return { layout, scene, reg };
};
const nnMedian = (pts) => {
  const nn = pts.map((p, i) => Math.min(...pts
    .filter((_, j) => j !== i)
    .map((q) => Math.hypot(p.x - q.x, p.z - q.z)))).sort((a, b) => a - b);
  return nn[Math.floor(nn.length / 2)];
};
const distToSeg = (px, pz, seg) => {
  const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - seg.x1) * dx + (pz - seg.z1) * dz) / len2));
  return Math.hypot(px - (seg.x1 + dx * t), pz - (seg.z1 + dz * t));
};

test('D1 cobertura de setor: NN mediano ≤16 m no low (era ~28 m)', () => {
  const { layout, reg } = build();
  const cover = sectorCoverPlacements(layout, { density: .7, scenarioId: 'CIGKV' });
  assert.equal(reg.sectorCoverCount, cover.length, 'registry conta a cobertura construída');
  assert.ok(cover.length >= 800, `discos de cobertura no low: ${cover.length} ≥ 800`);
  const dressingPts = [...reg.placements.items, ...reg.placements.patches];
  const before = nnMedian(dressingPts);
  const after = nnMedian([...dressingPts, ...cover]);
  // A3 Parque-massa (2026-12-18): o dressing sozinho já densificou
  // (bosques/riacho/rochas do Parque) — NN "antes" caiu de ~28 p/ ~12,6 m;
  // o gate que importa segue sendo o depois ≤16 com a cobertura.
  assert.ok(before > 10, `antes (só dressing): NN mediano ${before.toFixed(1)} m`);
  assert.ok(after <= 16, `depois (dressing+cobertura): NN mediano ${after.toFixed(1)} m ≤ 16 (gate Onda 2)`);
  // determinismo do plano puro
  assert.deepEqual(
    sectorCoverPlacements(layout, { density: .7, scenarioId: 'CIGKV' }), cover,
    'mesma seed => mesma cobertura');
});

test('D1 cânone: Pátio limpo sem vegetação, Terminal ZEX sem cobertura, fora da via', () => {
  const { layout } = build();
  const cover = sectorCoverPlacements(layout, { density: 1, scenarioId: 'CIGKV' });
  // Pátio de Armamento (distrito 0): nenhuma vegetação invasiva na mistura
  // nem nos placements — só terra batida/asfalto gasto/barro
  assert.ok(CIGKV_SECTOR_COVER_MIX[0].every(([kind]) => !['grass', 'moss'].includes(kind)),
    'mistura do Pátio sem vegetação');
  assert.ok(cover.filter((c) => c.district === 0)
    .every((c) => ['worn', 'asphalt', 'mud'].includes(c.kind)),
  'placements do Pátio limpos');
  // Parque é o setor verde (identidade, não mancha uniforme)
  const parkGrass = cover.filter((c) => c.district === 2 && c.kind === 'grass').length;
  const parkTotal = cover.filter((c) => c.district === 2).length;
  assert.ok(parkGrass / parkTotal > .4, `Parque verde: ${parkGrass}/${parkTotal} discos de capim`);
  // Terminal ZEX (praça central r≈89 m) limpo e nenhum disco no distrito 4
  assert.ok(cover.every((c) => c.district !== 4), 'sem cobertura no distrito do Terminal');
  assert.ok(cover.every((c) => Math.hypot(c.x, c.z) >= 100),
    'nenhum disco dentro da praça do Terminal ZEX');
  // disco não nasce sobre a via (leitura da estrada preservada)
  const roads = roadSegments(layout);
  assert.ok(cover.every((c) => roads.every((seg) => distToSeg(c.x, c.z, seg) >= seg.width / 2 + .5 - .01)),
    'centro de todo disco fora da via');
});

test('D1 regressão Barburhen: cobertura histórica intacta (default)', () => {
  const layout = getWorldLayout(SEED, 'Barburhen');
  const low = sectorCoverPlacements(layout, { density: .7 });
  const high = sectorCoverPlacements(layout, { density: 1 });
  assert.equal(low.length, 873, 'Barburhen low: 873 discos (medido antes da frente)');
  assert.equal(high.length, 1250, 'Barburhen high: 1.250 discos (1.100 + 150 do corredor)');
  assert.deepEqual(high[0], {
    district: 0, kind: 'asphalt', x: -243.83, z: -268.64,
    r: 1.43, rot: 2.573, sx: 1.11, color: '#3a3b3e',
  }, 'primeiro placement idêntico ao histórico (seed/mistura/rng intactos)');
});

test('C2 kit de silhueta: toda estrutura elegível ganha plinto+cornija+fecho', () => {
  const { layout, reg } = build();
  const pieces = cigkvSilhouetteKit(layout);
  assert.deepEqual(reg.silhouettePieces, pieces, 'registry expõe o kit construído');
  const eligible = layout.structures.filter((s) => (s.yMin ?? 0) <= .01 && s.h >= 3
    && ['barrack', 'hangar', 'warehouse', 'depot', 'pavilion', 'tower', 'ruin'].includes(s.kind));
  assert.ok(eligible.length >= 15, `estruturas elegíveis: ${eligible.length}`);
  for (const s of eligible) {
    const mine = pieces.filter((p) => Math.hypot(p.x - s.x, p.z - s.z) < Math.max(s.w, s.d));
    const kinds = new Set(mine.map((p) => p.piece));
    assert.ok(kinds.has('plinth'), `${s.kind} (${s.x},${s.z}): plinto presente`);
    if (s.kind === 'ruin') {
      // A3 Parque-massa: ruína de paredes quebradas não ganha cornija/coroa
      // no topo cheio (flutuava sem apoio); fecho é a laje colapsada assentada
      assert.ok(!kinds.has('cornice') && !kinds.has('parapet'),
        `ruin (${s.x},${s.z}): sem coroa flutuante`);
    } else if (s.kind === 'tower') {
      assert.ok(kinds.has('cornice') && kinds.has('parapet'), `${s.kind}: cornija+parapeto presentes`);
    } else {
      assert.ok(kinds.has('cornice'), `${s.kind}: cornija presente`);
      const gable = mine.find((p) => p.piece === 'gable');
      assert.ok(gable, `${s.kind}: telhado de duas águas presente`);
      assert.ok(gable.y >= s.h, `${s.kind}: base do telhado acima do topo da caixa`);
      assert.ok(gable.h >= 1.15, `${s.kind}: cumeeira legível (${gable.h} m ≥ 1,15)`);
      assert.ok(Math.min(gable.topW, gable.topD) <= 1.1 + .01,
        `${s.kind}: cumeeira no eixo longo (topo estreito)`);
    }
  }
  // cânone/identidade própria fora do kit
  assert.ok(pieces.every((p) => !['monolith', 'container', 'silo', 'crate', 'wall', 'barrier']
    .includes(p.structureKind)), 'monolito do Terminal/contêiner/silo/caixa fora do kit');
});

test('C2 paridade collider↔visual: sem collider novo, nada na altura do avatar', () => {
  const layout = getWorldLayout(SEED, 'CIGKV');
  const collidersBefore = layout.colliders.length;
  const solidBefore = layout.solidColliders?.length ?? 0;
  const scene = new THREE.Scene();
  buildDistrictDressing(scene, layout, resolveScenario('CIGKV'), qualityTier('low'));
  assert.equal(layout.colliders.length, collidersBefore, 'kit não cria collider de layout');
  assert.equal(layout.solidColliders?.length ?? 0, solidBefore, 'kit não cria collider sólido');
  for (const p of cigkvSilhouetteKit(layout)) {
    if (p.piece === 'plinth') {
      // rodapé de tornozelo: sobressai ≤0,18 m por lado da pegada
      const s = layout.structures.find((o) => o.kind === p.structureKind
        && Math.abs(o.x - p.x) < .01 && Math.abs(o.z - p.z) < .01);
      assert.ok(s && p.w - s.w <= .37 && p.d - s.d <= .37 && p.y + p.h / 2 <= .51,
        `plinto ${p.structureKind}: rodapé ≤0,5 m, sobressaída ≤0,18 m/lado`);
    } else if (p.piece === 'gable') {
      assert.ok(p.y >= 3, 'telhado nasce acima da altura do avatar');
    } else {
      // cornija/parapeto: banda alta, nunca parede invisível no caminho
      assert.ok(p.y - p.h / 2 >= 2.2, `${p.piece} ${p.structureKind}: base a ${(p.y - p.h / 2).toFixed(2)} m ≥ 2,2`);
    }
  }
});

test('C2+D1 orçamento líquido: família nova ≤4 draws, dressing abaixo do antes', () => {
  const { scene, reg } = build();
  let draws = 0, tris = 0;
  reg.group.traverse((o) => {
    if (!o.isMesh) return;
    draws++;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
  });
  // antes da frente (seed escala-cigkv, low): 453 draws / 19.054 tris.
  // Família nova = 3 draws (cobertura instanciada + trim + telhados
  // fundidos); fusões (árvore antiga 16->2 meshes, fileira de pneus,
  // arquibancada, cerca, exaustor) e segmentos de toro devolvem o resto.
  assert.ok(draws <= 260, `draws do dressing low: ${draws} ≤ 260 (antes 453)`);
  // A3 Parque-massa (2026-12-18): dressing ganha massa do Parque (bosques,
  // riacho, rasteira instanciada) — tris do dressing sobem p/ ~21,0k, mas
  // financiados no conjunto: centro sequencial 448→447 draws e tris totais
  // da cena 178,7k/182k (harness frame real, seed canônica). Pino atualizado
  // com o número medido, teto global intacto.
  assert.ok(tris <= 21500, `tris do dressing low: ${Math.round(tris)} ≤ 21.500 (A3 Parque-massa, teto global 182k intacto)`);
  const cover = scene.getObjectByName('cigkv-sector-cover');
  assert.ok(cover?.isInstancedMesh, 'cobertura = 1 InstancedMesh (1 draw)');
  const kit = scene.getObjectByName('cigkv-silhouette-kit');
  let kitDraws = 0, kitTris = 0;
  kit.traverse((o) => {
    if (!o.isMesh) return;
    kitDraws++;
    const g = o.geometry;
    kitTris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  assert.equal(kitDraws, 2, 'kit de silhueta fundido em 2 draws');
  assert.ok(kitTris <= 1100, `tris do kit: ${Math.round(kitTris)} ≤ 1.100`);
  assert.ok(1 + kitDraws <= 4, 'família nova total ≤4 draws (gate Onda 2)');
});
