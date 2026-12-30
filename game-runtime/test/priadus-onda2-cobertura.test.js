// Missão Priadus Onda 2 — frentes D1+C2 (2026-12-28, referência de qualidade
// CIGKV Onda 2 aplicada a W2, prioridade do Lucas para os gráficos).
//
// Diagnóstico (medido no estado "antes", seed escala-cigkv): o dressing de
// distrito de Priadus tinha 83 itens no tier low com vizinho mediano a
// 25–28 m e ZERO cobertura de setor — o mesmo sintoma que motivou o D1 do
// CIGKV (28,9 m lá). A selva lia "chão pintado" entre os marcos, e as
// estruturas grandes do layout (quartel, hangar, galpões, torres, ruínas)
// eram caixa + tampa plana — leitura maquete. Pinos desta frente:
// NN mediano dressing+cobertura ≤16 m no low (medido: ~8 m); mistura de
// bioma própria por setor (PRIADUS_SECTOR_COVER_MIX, paleta P1.3 sem neon);
// LAGO herói R-SC-06 limpo (nenhum disco a <15 m do espelho (-125,-125)×√5);
// Terminal ZEX (4) e praça central sem cobertura; kit de silhueta com
// paridade plinto↔estrutura elegível, nada na altura do avatar além do
// rodapé de tornozelo, materiais da gramática do Templo Antigo (pedra com
// limo + madeira podre); família nova total ≤4 draws (1 cobertura
// instanciada + 2 kit fundido) — draws/tris do low pinnados exatos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildDistrictDressing, sectorCoverPlacements,
} from '../src/game3d/districts3d.js';
import {
  PRIADUS_SECTOR_COVER_MIX, PRIADUS_HERO_LAKE, CIGKV_SECTOR_COVER_MIX, SECTOR_COVER_MIX,
} from '../src/game3d/districtsPlan.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { qualityTier } from '../src/game3d/quality3d.js';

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
  const layout = getWorldLayout(seed, 'Priadus');
  const scene = new THREE.Scene();
  const reg = buildDistrictDressing(scene, layout, resolveScenario('Priadus'), qualityTier('low'));
  return { layout, scene, reg };
};

const nnMedian = (pts) => {
  const nn = pts.map((p, i) => Math.min(...pts
    .filter((_, j) => j !== i)
    .map((q) => Math.hypot(p.x - q.x, p.z - q.z)))).sort((a, b) => a - b);
  return nn[Math.floor(nn.length / 2)];
};
const drawCount = (obj) => {
  let draws = 0;
  obj.traverse((o) => { if (o.isMesh || o.isInstancedMesh) draws++; });
  return draws;
};
const triCount = (obj) => {
  let tris = 0;
  obj.traverse((o) => {
    if (o.isMesh || o.isInstancedMesh) {
      const g = o.geometry;
      const idx = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
      const n = o.isInstancedMesh ? o.count : 1;
      tris += Math.floor(idx / 3) * n;
    }
  });
  return tris;
};

test('D1 cobertura de setor de Priadus: NN mediano ≤16 m no low (era 25–28 m)', () => {
  const { layout, reg } = build();
  const cover = sectorCoverPlacements(layout, { density: .7, scenarioId: 'Priadus' });
  assert.equal(reg.sectorCoverCount, cover.length, 'registry conta a cobertura construída');
  assert.ok(cover.length >= 800, `discos de cobertura no low: ${cover.length} ≥ 800`);
  const dressingPts = [...reg.placements.items, ...reg.placements.patches];
  const before = nnMedian(dressingPts);
  const after = nnMedian([...dressingPts, ...cover]);
  assert.ok(before > 20, `antes (só dressing): NN mediano ${before.toFixed(1)} m > 20 (o sintoma do D1)`);
  assert.ok(after <= 16, `depois (dressing+cobertura): NN mediano ${after.toFixed(1)} m ≤ 16 (gate Onda 2)`);
  // determinismo do plano puro (mesma seed => mesma cobertura)
  assert.deepEqual(
    sectorCoverPlacements(layout, { density: .7, scenarioId: 'Priadus' }), cover,
    'mesma seed => mesma cobertura');
});

test('D1 cânone de W2: lago herói limpo, Terminal/praça sem cobertura, bioma por setor', () => {
  const { layout } = build();
  const cover = sectorCoverPlacements(layout, { density: 1, scenarioId: 'Priadus' });
  const S = linearScaleFor('Priadus');
  const lx = PRIADUS_HERO_LAKE.x * S, lz = PRIADUS_HERO_LAKE.z * S; // (-125,-125)×√5, worldmarks3d
  // R-SC-06: espelho d'água escuro com ilhotas, pontes e jacaré — nenhum
  // disco de solo dentro do lago herói (exclusão radial do plano puro)
  const emLago = cover.filter((c) => Math.hypot(c.x - lx, c.z - lz) < PRIADUS_HERO_LAKE.exclusion);
  assert.equal(emLago.length, 0, `discos no lago herói: ${emLago.length} (exclusão ${PRIADUS_HERO_LAKE.exclusion} m)`);
  // Terminal ZEX (distrito 4) e praça central r 46 não recebem cobertura
  assert.ok(cover.every((c) => c.district !== 4), 'sem cobertura no distrito do Terminal');
  assert.ok(cover.every((c) => Math.hypot(c.x, c.z) >= 46),
    'nenhum disco dentro da praça do Terminal ZEX');
  // bioma próprio: só paleta da selva (zero asphalt/oil/moss do urbano)
  const kindOk = new Set(['wetmud', 'swampmoss', 'litter', 'stonedust']);
  assert.ok(cover.every((c) => kindOk.has(c.kind)), 'todos os discos usam a paleta P1.3 de Priadus');
  // Templo Antigo (3) lê pedra com limo dominante; spawn (2) lê musgo
  const d3 = cover.filter((c) => c.district === 3);
  const stone3 = d3.filter((c) => c.kind === 'stonedust').length / Math.max(1, d3.length);
  assert.ok(stone3 >= .45, `Templo Antigo pedra com limo: ${(stone3 * 100).toFixed(0)}% ≥ 45%`);
  const d2 = cover.filter((c) => c.district === 2);
  const moss2 = d2.filter((c) => c.kind === 'swampmoss').length / Math.max(1, d2.length);
  assert.ok(moss2 >= .35, `Área de Caça (spawn) musgo dominante: ${(moss2 * 100).toFixed(0)}% ≥ 35%`);
  // corredor do desembarque usa a mistura do distrito 2 (não a 3 herdada)
  const corredor = cover.filter((c) => c.district === 2).length;
  assert.ok(corredor > d3.length, `corredor do spawn (${corredor}) > setor sem corredor (${d3.length})`);
  // mistura declarada = mistura aplicada (frozen, 4 setores)
  assert.equal(Object.keys(PRIADUS_SECTOR_COVER_MIX).length, 4);
  // regressão zero: Barburhen (default) e CIGKV mantêm suas misturas
  assert.ok(SECTOR_COVER_MIX[0][0][0] === 'moss');
  assert.ok(CIGKV_SECTOR_COVER_MIX[0][0][0] === 'worn');
});

test('C2 kit de silhueta de Priadus: ruínas tecnológicas deixam de ler maquete', () => {
  const { layout, scene, reg } = build();
  const kit = scene.userData.silhouetteKit;
  assert.ok(kit, 'kit de silhueta presente no tier low');
  assert.equal(kit.name, 'priadus-silhouette-kit', 'grupo nomeado próprio (contrato de teste)');
  const pieces = kit.userData.pieces;
  assert.equal(reg.silhouettePieces.length, pieces.length, 'registry expõe as peças');
  assert.ok(pieces.length >= 40, `peças de silhueta: ${pieces.length} ≥ 40 (3 famílias fundidas)`);
  // paridade plinto↔estrutura: toda estrutura elegível ganha rodapé
  const eligible = (layout.structures ?? []).filter((s) => (s.yMin ?? 0) <= .01 && s.h >= 3
    && ['barrack', 'hangar', 'warehouse', 'depot', 'pavilion', 'tower', 'ruin'].includes(s.kind));
  const plinths = pieces.filter((p) => p.piece === 'plinth').length;
  assert.equal(plinths, eligible.length, `plinto por estrutura elegível: ${plinths}/${eligible.length}`);
  // nada na altura do avatar além do rodapé de tornozelo (y é o CENTRO da
  // caixa: topo = y + h/2, base = y − h/2)
  for (const p of pieces) {
    const top = p.y + p.h / 2, bottom = p.y - p.h / 2;
    if (p.piece === 'plinth') {
      assert.ok(top <= .51, `rodapé ≤ tornozelo (.5 m): topo ${top.toFixed(2)}`);
    } else {
      assert.ok(bottom >= 2.2, `peça ${p.piece} base ${bottom.toFixed(2)} m ≥ 2,2 (acima do avatar)`);
    }
  }
  // materiais da gramática do Templo Antigo: pedra com limo + madeira podre
  const trim = kit.children.find((c) => c.name === 'priadus-silhouette-trim');
  const roofs = kit.children.find((c) => c.name === 'priadus-silhouette-roofs');
  assert.ok(trim && roofs, '2 meshes fundidos (plinto/cornija/parapeto + telhados)');
  assert.equal(trim.material.color.getHexString(), '6e6455', 'pedra do templo com limo (#6e6455)');
  assert.equal(roofs.material.color.getHexString(), '5c4a33', 'madeira podre da selva (#5c4a33)');
  // zero collider novo: o kit é visual por construção — nada entra no layout
  const collidersAntes = (getWorldLayout(SEED, 'Priadus')).colliders.length;
  assert.equal((layout.colliders ?? []).length, collidersAntes, 'layout.colliders intocado');
});

test('Orçamento da frente: família nova ≤4 draws, low pinnado, nada saiu do cenário', () => {
  const { scene, reg } = build();
  let draws = 0, tris = 0;
  for (const child of scene.children) { draws += drawCount(child); tris += triCount(child); }
  // família nova: 1 cobertura instanciada + 2 kit fundido = 3 ≤ 4
  const cover = scene.userData.sectorCover;
  assert.equal(drawCount(cover), 1, 'cobertura em 1 draw instanciado');
  assert.equal(drawCount(scene.userData.silhouetteKit), 2, 'kit fundido em 2 draws');
  // low pinnado exato (determinístico, seed escala-cigkv): 450 antes + 3
  assert.equal(draws, 453, `draws do dressing low: ${draws} (450 antes + família de 3)`);
  assert.equal(tris, 13548, // 2026-12-29 chama shader braseiros: -32 tris
     `tris do dressing low: ${tris} (11210 antes + cobertura/kit)`);
  // nada saiu do cenário para ganhar FPS (regra dura do roadmap)
  const pts = [...reg.placements.items, ...reg.placements.patches];
  assert.ok(pts.length >= 83, `itens do dressing intactos: ${pts.length} ≥ 83`);
  assert.equal(scene.userData.sectorCover.name, 'priadus-sector-cover', 'cobertura nomeada por mundo');
});
