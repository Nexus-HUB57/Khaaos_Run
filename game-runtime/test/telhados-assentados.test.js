// Khaaos Run — telhado voador (veredito Lucas no G100, 2026-12-16).
//
// frustumPrism tem BASE em y=0 e topo em y=h. Em worldmarks3d.js os
// telhados eram posicionados como se a origem fosse o CENTRO (topo do
// corpo + h/2), flutuando metade da altura com céu visível sob o beiral
// — o telhado grande ao lado da torre no primeiro quadro do CIGKV, e a
// mesma classe em Barburhen/Priadus. A correção assenta a BASE de cada
// prisma no topo do corpo; este teste trava a classe inteira: nenhum
// placement de prisma de telhado pode voltar a somar h/2 ao assento.
//
// Os valores abaixo são os topos de corpo corroborados pelas peças
// vizinhas já na altura certa (cumeeiras, antenas, baseY dos prasat).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frustumPrism } from '../src/game3d/prisms3d.js';

const src = readFileSync(new URL('../src/game3d/worldmarks3d.js', import.meta.url), 'utf8');

test('frustumPrism: base em y=0, topo em y=h (contrato do assento)', () => {
  const geo = frustumPrism({ wB: 4, wT: 1, lB: 4, lT: 1, h: 1.6 });
  geo.computeBoundingBox();
  assert.equal(geo.boundingBox.min.y, 0);
  assert.ok(Math.abs(geo.boundingBox.max.y - 1.6) < 1e-6);
});

// [rótulo, trecho assentado que precisa existir, trecho flutuante proibido]
const SEATS = [
  ['torre de vigia CIGKV', '0, h + 2.18, 0', '0, h + 2.88, 0'],
  ['casa de oficial CIGKV', 'roofGeo, 0, 3.0, 0', 'roofGeo, 0, 3.8, 0'],
  ['Torre de Comando CIGKV', '0, cmdH + 3.2, 0', '0, cmdH + 4.1, 0'],
  ['tenda foreground CIGKV', 'tentRoofMat, frustumPrism({ wB: 4.6, wT: .8, lB: 3.6, lT: .8, h: 1.3 }), 0, 1.7, 0',
    'tentRoofMat, frustumPrism({ wB: 4.6, wT: .8, lB: 3.6, lT: .8, h: 1.3 }), 0, 2.35, 0'],
  ['estação Barburhen torre', 'towerRoof.position.set(0, 15.0, 0)', 'towerRoof.position.set(0, 15.8, 0)'],
  ['estação Barburhen depósito', 'depotRoof.position.set(-13, 5.0, 7)', 'depotRoof.position.set(-13, 5.7, 7)'],
  ['vitrine Barburhen depósito', 'vDepotRoof.position.set(-8, 4.0, 0.5)', 'vDepotRoof.position.set(-8, 4.75, 0.5)'],
  ['vitrine Barburhen torre', 'vTowerRoof.position.set(10.5, 12.1, -1)', 'vTowerRoof.position.set(10.5, 12.8, -1)'],
  ['templo Priadus capitel', 'cap.position.y = 9.0;', 'cap.position.y = 9.8;'],
  ['POI Templo Antigo capitel', 'poiCap.position.y = 7.8;', 'poiCap.position.y = 8.6;'],
];

test('telhados de prisma assentados no topo do corpo (classe inteira)', () => {
  for (const [label, seated, floating] of SEATS) {
    assert.ok(src.includes(seated), `${label}: assento ${seated}`);
    assert.ok(!src.includes(floating), `${label}: sem flutuar (${floating})`);
  }
  // Prasat (2 funções): shaft nasce na base do grupo, cone em h·0,62.
  assert.equal((src.match(/shaft\.position\.y = 0;/g) ?? []).length, 2,
    'prasat shaft assentado nas 2 funções');
  assert.ok(!src.includes('shaft.position.y = h * .31;'),
    'prasat shaft não flutua metade da altura');
});
