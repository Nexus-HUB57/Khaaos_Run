// Khaaos Run — P1.1: passageiro HERÓI do vagão da câmera (2026-12-17).
//
// Diagnóstico (observação CIGKV 2026-12-16, manhã e tarde): depois do
// upgrade de 14/12 o passageiro ainda lia "Roblox" — silhueta de
// primitivas de baixa segmentação (tronco 10 seg, cabeça 12×10, membros
// 8 lados), cor chapada sem textura/AO e fidelidade única para os 100
// lugares; no RES 55% do LOW o detalhe fino some e sobra o contorno
// poligonal. Rota aprovada pelo Benjamin: tier HERÓI procedural v2 só
// nos 10 lugares do vagão da câmera (comboio: 10 primeiros do líder),
// fundo intocado, sem GLB no trem.
//
// Contratos pinados aqui:
//   • segmentação de silhueta herói > fundo (tronco/cabeça/capacete/membros);
//   • ≤ 2.500 tris por passageiro herói CONTANDO membros pares
//     (fundo soma 3.012 — herói é mais liso E mais barato);
//   • trem ≤ 147 draw calls no total (coletores herói compensados
//     fundindo peças estáticas da locomotiva);
//   • roteamento por lugar: g<10 escreve nos coletores herói (fundo
//     oculto escala 0), g>=10 segue no fundo; face do lugar preservada;
//   • textura procedural + AO em vertex color, determinismo de cor por
//     lugar idêntico ao fundo; respiração continua escrevendo as matrizes.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import {
  PASSENGER_HERO_SEATS, PASSENGER_PARTS, isHeroPassengerSeat,
  passengerGeometries, heroPassengerGeometries, heroPassengerMaterials,
  passengerTriCount, PASSENGER_VEST_COLORS, PASSENGER_SKIN_COLORS,
} from '../src/game3d/passenger3d.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const makeScene = () => new THREE.Scene();
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const scaleAt = (im, i) => {
  const m = new THREE.Matrix4(); im.getMatrixAt(i, m);
  const s = new THREE.Vector3();
  m.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
  return s.x;
};
const quatAt = (im, i) => {
  const m = new THREE.Matrix4(); im.getMatrixAt(i, m);
  const q = new THREE.Quaternion();
  m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
  return q;
};
const colorAt = (im, i) => { const c = new THREE.Color(); im.getColorAt(i, c); return c.getHex(); };

test('P1.1 herói: silhueta mais segmentada que o fundo, dentro de 2.500 tris', () => {
  const fundo = passengerGeometries();
  const heroi = heroPassengerGeometries();
  // tronco/cabeça/capacete/membros: mais tris de silhueta que o fundo
  assert.ok(tris(heroi.torso) > tris(fundo.torso), `tronco herói ${tris(heroi.torso)} > fundo ${tris(fundo.torso)}`);
  assert.ok(tris(heroi.head) > tris(fundo.head), `cabeça herói ${tris(heroi.head)} > fundo ${tris(fundo.head)}`);
  assert.ok(tris(heroi.helmet) > tris(fundo.helmet), `capacete herói ${tris(heroi.helmet)} > fundo ${tris(fundo.helmet)}`);
  // membros: lados radiais sobem (8 → 10–12) mas a calota econômica
  // (capSegments 3 → 1) mantém o total abaixo do fundo
  const totalHeroi = passengerTriCount(heroi);
  const totalFundo = passengerTriCount(fundo);
  assert.ok(totalHeroi <= 2500, `herói ≤ 2.500 tris/passageiro contando pares (${totalHeroi})`);
  assert.ok(totalHeroi < totalFundo, `herói (${totalHeroi}) mais barato que fundo (${totalFundo})`);
  // envelope preservado: mesma pose, mesmo lugar no banco
  for (const part of PASSENGER_PARTS) {
    heroi[part].computeBoundingBox();
    fundo[part].computeBoundingBox();
    const hb = heroi[part].boundingBox, fb = fundo[part].boundingBox;
    assert.ok(Math.abs((hb.max.x - hb.min.x) - (fb.max.x - fb.min.x)) < 0.05, `${part}: largura ~ fundo`);
    assert.ok(Math.abs((hb.max.y - hb.min.y) - (fb.max.y - fb.min.y)) < 0.08, `${part}: altura ~ fundo`);
  }
});

test('P1.1 herói: textura procedural sem download + AO em vertex color', () => {
  const mats = heroPassengerMaterials();
  for (const name of ['OPERATIVE', 'PEOPLE', 'DARK']) {
    assert.ok(mats[name].map, `${name} com textura procedural`);
    assert.equal(mats[name].vertexColors, true, `${name} com AO em vertex color`);
    assert.ok(mats[name].metalness <= (name === 'DARK' ? 0.3 : 0.1), `${name} fosco (sem tubo metálico)`);
  }
  // determinismo: mesma geração → mesmos pixels (cliente = apresentação)
  const a = heroPassengerMaterials().OPERATIVE.map.image;
  const b = heroPassengerMaterials().OPERATIVE.map.image;
  const dataA = a.data ?? a;
  const dataB = b.data ?? b;
  assert.deepEqual([...dataA.slice(0, 64)], [...dataB.slice(0, 64)], 'textura determinística');
  // AO assado: toda geometria herói tem color com variação real
  const heroi = heroPassengerGeometries();
  for (const part of PASSENGER_PARTS) {
    const color = heroi[part].attributes.color;
    assert.ok(color, `${part} com vertex color`);
    let min = 1, max = 0;
    for (let i = 0; i < color.count; i++) { min = Math.min(min, color.getX(i)); max = Math.max(max, color.getX(i)); }
    assert.ok(max - min > 0.08, `${part}: AO varia (${min.toFixed(2)}–${max.toFixed(2)})`);
    assert.ok(max <= 1 && min >= 0.5, `${part}: AO dentro do razoável`);
  }
});

test('P1.1 trem: 10 lugares herói roteados, fundo oculto, teto de 147', () => {
  const ride = new TrainRide({ scene: makeScene(), route: ROUTE });
  assert.equal(PASSENGER_HERO_SEATS, 10);
  assert.ok(isHeroPassengerSeat(0) && isHeroPassengerSeat(9) && !isHeroPassengerSeat(10));
  // coletores herói com capacidade 10 (20 por membro par)
  assert.equal(ride.collectors.heroTorso.count, 10, 'heroTorso: 10 lugares');
  assert.equal(ride.collectors.heroThigh.count, 20, 'heroThigh: 20 (pares)');
  assert.equal(ride.collectors.torso.count, 100, 'fundo: capacidade 100 preservada');
  // lugar 0 (herói ocupado): herói visível, fundo oculto; face preservada
  assert.ok(scaleAt(ride.collectors.heroTorso, 0) > 0.9, 'herói lugar 0 visível');
  assert.ok(scaleAt(ride.collectors.heroHead, 0) > 0.9, 'cabeça herói visível (escala não zerada pelo hide do fundo)');
  assert.equal(scaleAt(ride.collectors.torso, 0), 0, 'fundo lugar 0 oculto (sem duplicar)');
  const q0 = quatAt(ride.collectors.heroTorso, 0);
  assert.ok(Math.abs(Math.abs(q0.y) - 1) < 1e-6, 'tronco herói gira com a face (+Z)');
  const q5 = quatAt(ride.collectors.heroTorso, 5);
  assert.ok(Math.abs(q5.y) < 1e-6, 'tronco herói lugar 5 encara −Z');
  // determinismo de cor: mesmo hex do fundo para o mesmo lugar
  assert.equal(colorAt(ride.collectors.heroHead, 1),
    PASSENGER_SKIN_COLORS[1 % PASSENGER_SKIN_COLORS.length], 'pele herói determinística');
  assert.equal(colorAt(ride.collectors.heroTorso, 3),
    PASSENGER_VEST_COLORS[3 % PASSENGER_VEST_COLORS.length], 'colete herói determinístico');
  // orçamento: trem inteiro ≤ 147 draw calls com os coletores herói
  let meshes = 0;
  ride.group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes <= 147, `trem ≤ 147 meshes (${meshes})`);
  // respiração continua escrevendo as matrizes herói (bob/yaw por frame)
  const before = new THREE.Matrix4();
  ride.collectors.heroTorso.getMatrixAt(3, before);
  for (let i = 0; i < 90; i++) ride.update(1 / 60);
  const after = new THREE.Matrix4();
  ride.collectors.heroTorso.getMatrixAt(3, after);
  assert.notDeepEqual([...after.elements], [...before.elements], 'respiração move o tronco herói');
  assert.equal(scaleAt(ride.collectors.torso, 3), 0, 'fundo do lugar herói segue oculto após update');
  ride.dispose();
});

test('P1.1 trem: fundo (g>=10) intocado quando ocupado', () => {
  const ride = new TrainRide({ scene: makeScene(), route: ROUTE, operativeCount: 25 });
  // lugar 15 (vagão 1): fundo visível, sem instância herói correspondente
  assert.ok(scaleAt(ride.collectors.torso, 15) > 0.9, 'fundo lugar 15 visível');
  assert.equal(colorAt(ride.collectors.torso, 15),
    PASSENGER_VEST_COLORS[15 % PASSENGER_VEST_COLORS.length], 'cor do fundo inalterada');
  let meshes = 0;
  ride.group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes <= 147, `trem ≤ 147 meshes (${meshes})`);
  ride.dispose();
});

test('P1.1 comboio: herói nos 10 primeiros lugares do líder, teto de 147', () => {
  const ride = new ConvoyRide({
    scene: makeScene(), route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20,
  });
  assert.equal(ride.collectors.heroTorso.count, 10, 'heroTorso comboio: 10 lugares');
  assert.ok(scaleAt(ride.collectors.heroTorso, 0) > 0.9, 'herói lugar 0 visível no comboio');
  assert.ok(scaleAt(ride.collectors.torso, 0) < 0.01, 'fundo lugar 0 oculto no comboio');
  assert.ok(scaleAt(ride.collectors.torso, 15) > 0.9, 'fundo lugar 15 visível no comboio');
  let meshes = 0;
  ride.group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes <= 147, `comboio ≤ 147 meshes (${meshes})`);
  for (let i = 0; i < 30; i++) ride.update(1 / 60);
  assert.ok(scaleAt(ride.collectors.heroTorso, 3) > 0.9, 'herói segue visível após update');
  ride.dispose();
});
