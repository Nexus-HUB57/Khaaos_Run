// Contrato SSOT do ingresso (zuIngress) — limpeza pós-#473.
//
// scenarios.js é a ÚNICA fonte do modo de entrada: todos os 5 mundos
// oficiais entram por transporte ('train' ou 'convoy'), com o protocolo
// público único ZU_VEHICLE_ENTRY_V1 e duração canônica de embarque (3400 ms).
// O fallback do portal foi REMOVIDO de sim3d.js/room3d.js e os ramos de
// exibição saíram de main3d.js — este teste impede regressões.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENARIOS, resolveScenario } from '../src/game3d/scenarios.js';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';

const MODE_PROTOCOL = { train: 'ZU_VEHICLE_ENTRY_V1', convoy: 'ZU_VEHICLE_ENTRY_V1', landing: 'ZU_VEHICLE_ENTRY_V1' };
const MODE_EVENT = { train: 'ZU_VEHICLE_ENTRY_V1', convoy: 'ZU_VEHICLE_ENTRY_V1', landing: 'ZU_VEHICLE_ENTRY_V1' };
const MODE_VEHICLE = { train: 'train', convoy: 'truck', landing: 'landing-craft' };
const WORLDS = ['CIGKV', 'BARBURHEN', 'PRIADUS', 'CKESALTH', 'ARUKHEEA'];

test('zuIngress: 5 mundos com contrato congelado e coerente (trem/comboio/desembarque naval)', () => {
  assert.deepEqual(Object.keys(SCENARIOS).sort(), [...WORLDS].sort());
  for (const key of WORLDS) {
    const scenario = SCENARIOS[key];
    assert.ok(scenario.zuIngress, `${key}: zuIngress ausente`);
    assert.ok(Object.isFrozen(scenario.zuIngress), `${key}: zuIngress deve ser congelado`);
    const { mode, protocol, eventProtocol, vehicle, durationMs } = scenario.zuIngress;
    assert.ok(mode === 'train' || mode === 'convoy' || mode === 'landing', `${key}: modo inválido (${mode})`);
    assert.equal(protocol, MODE_PROTOCOL[mode], `${key}: protocolo ≠ contrato canônico`);
    assert.equal(eventProtocol, MODE_EVENT[mode], `${key}: evento ≠ contrato canônico`);
    assert.equal(vehicle, MODE_VEHICLE[mode], `${key}: veículo ≠ modo`);
    assert.equal(durationMs, 3400, `${key}: duração canônica do embarque`);
  }
  assert.equal(SCENARIOS.CIGKV.zuIngress.mode, 'train');
  assert.equal(SCENARIOS.BARBURHEN.zuIngress.mode, 'train');
  assert.equal(SCENARIOS.PRIADUS.zuIngress.mode, 'train');
  assert.equal(SCENARIOS.CKESALTH.zuIngress.mode, 'convoy');
  assert.equal(SCENARIOS.ARUKHEEA.zuIngress.mode, 'landing'); // desembarque naval (Lucas 2026-12-26)
});

test('resolveScenario: todo caminho devolve um mundo com ingresso válido', () => {
  const aliases = [
    'CIGKV', 'cigkv', '  cigkv  ', '', 'desconhecido',
    'Barburhen', 'barburhen', 'w1', 'w1/c1',
    'Priadus', 'priadus', 'w2', 'w2/c2',
    'Ckesalth', 'ckesalth', 'w3', 'w3/c3',
    'Arukheea', 'arukheea', 'w4', 'w4/c4',
  ];
  for (const alias of aliases) {
    const scenario = resolveScenario(alias);
    assert.ok(scenario && scenario.zuIngress, `alias "${alias}" sem ingresso`);
    const { mode, protocol, eventProtocol, vehicle, durationMs } = scenario.zuIngress;
    assert.ok(mode === 'train' || mode === 'convoy' || mode === 'landing', `alias "${alias}": modo inválido (${mode})`);
    assert.equal(protocol, MODE_PROTOCOL[mode], `alias "${alias}": protocolo ≠ contrato canônico`);
    assert.equal(eventProtocol, MODE_EVENT[mode], `alias "${alias}": evento ≠ contrato canônico`);
    assert.equal(vehicle, MODE_VEHICLE[mode], `alias "${alias}": veículo ≠ modo`);
    assert.equal(durationMs, 3400, `alias "${alias}": duração canônica`);
  }
});

test('fonte: ingresso não volta a portal, paraquedas ou protocolo legado', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const simSrc = read('../src/game3d/sim3d.js');
  const roomSrc = read('../server/room3d.js');
  const mainSrc = read('../src/game3d/main3d.js');
  assert.doesNotMatch(simSrc, /zu_portal_v1|ZU_PORTAL_V1|zu_train_v1|zu_convoy_v1|ZU_TRAIN_V1|ZU_CONVOY_V1/);
  assert.doesNotMatch(roomSrc, /zu_portal_v1|ZU_PORTAL_V1|zu_train_v1|zu_convoy_v1|ZU_TRAIN_V1|ZU_CONVOY_V1/);
  assert.doesNotMatch(mainSrc, /MODO PORTAL|Entrada pelo portal|mode === 'portal'/);
  assert.match(simSrc, /const zuIngress = this\.scenario\.zuIngress;/);
  assert.match(roomSrc, /const zuIngress = this\.scenario\?\.zuIngress;/);
});

test('zuIngress: evento público expõe o protocolo único e o veículo canônico', () => {
  const train = new KhaaosSim3D({ seed: 'ZU-CANONICAL-TRAIN', botCount: 0, scenarioId: 'CIGKV' });
  train.start('belt');
  const trainEvent = train.events.find((event) => event.type === 'zuIngress');
  assert.equal(trainEvent.protocol, 'ZU_VEHICLE_ENTRY_V1');
  assert.equal(trainEvent.vehicle, 'train');

  const truck = new KhaaosSim3D({ seed: 'ZU-CANONICAL-TRUCK', botCount: 0, scenarioId: 'Ckesalth' });
  truck.start('belt');
  const truckEvent = truck.events.find((event) => event.type === 'zuIngress');
  assert.equal(truckEvent.protocol, 'ZU_VEHICLE_ENTRY_V1');
  assert.equal(truckEvent.vehicle, 'truck');
});
