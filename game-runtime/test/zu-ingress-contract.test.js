// Contrato SSOT do ingresso (zuIngress) — limpeza pós-#473.
//
// scenarios.js é a ÚNICA fonte do modo de entrada: todos os 5 mundos
// oficiais entram por transporte ('train' ou 'convoy'), com protocolo e
// evento coerentes e duração canônica de embarque (3400 ms). O fallback do
// portal foi REMOVIDO de sim3d.js/room3d.js e os ramos de exibição saíram
// de main3d.js — este teste pina o contrato e impede o regresso do modo
// aposentado (decisão do Lucas em 2026-12-09).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENARIOS, resolveScenario } from '../src/game3d/scenarios.js';

const MODE_PROTOCOL = { train: 'zu_train_v1', convoy: 'zu_convoy_v1' };
const MODE_EVENT = { train: 'ZU_TRAIN_V1', convoy: 'ZU_CONVOY_V1' };
const WORLDS = ['CIGKV', 'BARBURHEN', 'PRIADUS', 'CKESALTH', 'ARUKHEEA'];

test('zuIngress: 5 mundos com contrato congelado e coerente (trem/comboio)', () => {
  assert.deepEqual(Object.keys(SCENARIOS).sort(), [...WORLDS].sort());
  for (const key of WORLDS) {
    const scenario = SCENARIOS[key];
    assert.ok(scenario.zuIngress, `${key}: zuIngress ausente`);
    assert.ok(Object.isFrozen(scenario.zuIngress), `${key}: zuIngress deve ser congelado`);
    const { mode, protocol, eventProtocol, durationMs } = scenario.zuIngress;
    assert.ok(mode === 'train' || mode === 'convoy', `${key}: modo inválido (${mode})`);
    assert.equal(protocol, MODE_PROTOCOL[mode], `${key}: protocolo ≠ modo`);
    assert.equal(eventProtocol, MODE_EVENT[mode], `${key}: evento ≠ modo`);
    assert.equal(durationMs, 3400, `${key}: duração canônica do embarque`);
  }
  // Distribuição canônica (decisão 09-12): trem no campo e nos mundos W1/W2,
  // comboio de guerra nos mundos W3/W4.
  assert.equal(SCENARIOS.CIGKV.zuIngress.mode, 'train');
  assert.equal(SCENARIOS.BARBURHEN.zuIngress.mode, 'train');
  assert.equal(SCENARIOS.PRIADUS.zuIngress.mode, 'train');
  assert.equal(SCENARIOS.CKESALTH.zuIngress.mode, 'convoy');
  assert.equal(SCENARIOS.ARUKHEEA.zuIngress.mode, 'convoy');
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
    const { mode, protocol, eventProtocol, durationMs } = scenario.zuIngress;
    assert.ok(mode === 'train' || mode === 'convoy', `alias "${alias}": modo inválido (${mode})`);
    assert.equal(protocol, MODE_PROTOCOL[mode], `alias "${alias}": protocolo ≠ modo`);
    assert.equal(eventProtocol, MODE_EVENT[mode], `alias "${alias}": evento ≠ modo`);
    assert.equal(durationMs, 3400, `alias "${alias}": duração canônica`);
  }
});

test('fonte: o modo portal não volta (sem fallback nem ramo de exibição)', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const simSrc = read('../src/game3d/sim3d.js');
  const roomSrc = read('../server/room3d.js');
  const mainSrc = read('../src/game3d/main3d.js');
  // Sem o protocolo legado em sim/room — nem em comentário com o literal.
  assert.doesNotMatch(simSrc, /zu_portal_v1/);
  assert.doesNotMatch(simSrc, /ZU_PORTAL_V1/);
  assert.doesNotMatch(roomSrc, /zu_portal_v1/);
  assert.doesNotMatch(roomSrc, /ZU_PORTAL_V1/);
  // Sem os avisos de entrada em solo em main3d (feed/toast do modo antigo).
  assert.doesNotMatch(mainSrc, /MODO PORTAL/);
  assert.doesNotMatch(mainSrc, /Entrada pelo portal/);
  assert.doesNotMatch(mainSrc, /mode === 'portal'/);
  // A porta de entrada continua o zuIngress da SSOT (sem default embutido).
  assert.match(simSrc, /const zuIngress = this\.scenario\.zuIngress;/);
  assert.match(roomSrc, /const zuIngress = this\.scenario\?\.zuIngress;/);
});
