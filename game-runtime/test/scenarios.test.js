import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KhaaosSim3D, getWorldLayout, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { disembarcarSim, disembarcarSala } from './helpers/zuProtocolo.js'; // Task 53 — fixture do protocolo do trem

test('o seletor usa os operativos canônicos com dados visuais completos', () => {
  // 32 avatares jogáveis (16 militares + 16 não-militares); TALON permanece
  // no catálogo de assets para compatibilidade, mas não pode entrar no seletor.
  const allAssets = JSON.parse(readFileSync(new URL('../../Content/Avatars/avatar_catalog.json', import.meta.url), 'utf8'));
  const roster = allAssets.filter((operative) => operative.selectable !== false);
  const legacy = allAssets.filter((operative) => operative.selectable === false);
  assert.equal(roster.length, 32);
  assert.equal(new Set(roster.map((operative) => operative.id)).size, 32);
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0].id, 'OP_MALE_TALON');
  assert.equal(roster.filter((operative) => operative.faction === 'MILITAR').length, 16);
  const nonMilitary = roster.filter((operative) => operative.faction !== 'MILITAR');
  assert.equal(nonMilitary.length, 16);
  for (const group of [roster.filter((operative) => operative.faction === 'MILITAR'), nonMilitary]) {
    assert.equal(group.filter((operative) => operative.gender === 'MASCULINO').length, 8);
    assert.equal(group.filter((operative) => operative.gender === 'FEMININO').length, 8);
  }
  for (const operative of roster) {
    assert.ok(operative.codename && operative.specialization && operative.defaultWorld);
    assert.ok(operative.colors?.skinTone && operative.colors?.primary && operative.colors?.secondary);
  }
});

test('Barburhen resolve o MUNDO DA DESTRUIÇÃO (diretiva W1) e mapeia os setores competitivos', () => {
  const scenario = resolveScenario('barburhen');
  const layout = getWorldLayout('BARBURHEN-TEST', scenario.id);
  assert.equal(scenario.id, 'Barburhen');
  assert.equal(layout.scenarioId, 'Barburhen');
  // Fase 31 — identidade da diretiva de arte (Mundos W1/C1)
  // Fase 42 — setores 1:1 com a tabela W1 do README ("Área Urbana e Comercial")
  assert.equal(scenario.label, 'Barburhen — O Mundo da Destruição');
  // Fase 12.1 — o rótulo acompanha a geografia: NE = estação de extração,
  // SE = template industrial do desembarque (nomes canônicos intactos).
  assert.deepEqual(layout.sectors.map((sector) => sector.name), [
    'ÁREA URBANA E COMERCIAL', 'ZONA DE EXTRAÇÃO', 'PARQUE ABANDONADO', 'SETOR INDUSTRIAL', 'TERMINAL ZEX',
  ]);
  // Fase 12.1: spawn (80,125) → (179,280), mesma fração do anel de 380 m.
  assert.deepEqual(layout.playerSpawn, { x: 179, z: 280 });
  assert.ok(layout.lootSpots.every((spot) => spot.sectorId && spot.lootZone));
  assert.equal(getWorldLayout('BARBURHEN-TEST', scenario.id), layout);
});

test('Barburhen segue o CÂNON de zona segura do mundo e KRC/XP do multiplicador', () => {
  const training = new KhaaosSim3D({ seed: 'ZONE-RULES', botCount: 0 });
  const barburhen = new KhaaosSim3D({ seed: 'ZONE-RULES', botCount: 0, scenarioId: 'Barburhen' });
  training.start('belt');
  disembarcarSim(training); // Task 53 — protocolo do trem cumprido antes do teste
  barburhen.start('belt');
  disembarcarSim(barburhen); // Task 53 — protocolo do trem cumprido antes do teste
  for (const sim of [training, barburhen]) {
    sim.player.x = sim.ring.radius + 1; // fora do anel inicial DO MUNDO (Fase 12 — CIGKV 380 m, Barburhen 170 m)
    sim.player.z = 0;
    sim.step(DEFAULT_INPUT, 1 / 30);
  }
  // Fase 61 — cânon: fase 0 de CIGKV e Barburhen tem o MESMO dps oficial (1.0);
  // o contraste canônico do W1 é o COLAPSO mais apertado (50 m vs 60 m oficiais).
  assert.ok(Math.abs((100 - training.player.life) - (100 - barburhen.player.life)) < 1e-9,
    'fase 0: mesmo dps oficial nas duas zonas');
  assert.ok(barburhen.zone[4].radius < training.zone[4].radius,
    `W1 colapsa mais fundo (${barburhen.zone[4].radius.toFixed(1)} < ${training.zone[4].radius.toFixed(1)})`);
  assert.equal(barburhen.zone[4].dps, 20);
  assert.equal(barburhen.zone[4].name, 'Colapso da Refinaria');
  // contraste entre mundos: W4 colapsa ao DOBRO do dps do CIGKV
  assert.ok(training.zone[4].dps === 20);

  assert.equal(training.scenario.krcMultiplier, 0.5);
  assert.equal(training.scenario.xpMultiplier, 1.0);
  assert.equal(barburhen.scenario.krcMultiplier, 1.0);
  assert.equal(barburhen.scenario.xpMultiplier, 1.25);
  assert.equal(barburhen.snapshot().scenarioId, 'Barburhen');
  assert.equal(barburhen.exportReplay().scenarioId, 'Barburhen');
});

test('CIGKV continua sendo o cenário padrão e mantém o ponto de inserção anterior', () => {
  const sim = new KhaaosSim3D({ seed: 'DEFAULT-WORLD', botCount: 0 });
  assert.equal(sim.scenario.id, 'CIGKV');
  assert.deepEqual({ x: sim.player.x, z: sim.player.z }, { x: 0, z: 335 }); // Fase 12 — spawn do CIGKV na nova escala
});

test('os quatro Mundos competitivos possuem previews locais selecionáveis e aliases operacionais', () => {
  const worlds = [
    ['Priadus', 'w2/c2'],
    ['Ckesalth', 'W3'],
    ['Arukheea', 'w4'],
  ];
  for (const [canonical, alias] of worlds) {
    const scenario = resolveScenario(alias);
    assert.equal(scenario.id, canonical);
    assert.equal(scenario.sectorNames.length, 5);
    assert.ok(scenario.krcMultiplier >= 1.5);
    assert.ok(scenario.xpMultiplier >= 1.5);
    const sim = new KhaaosSim3D({ seed: `PREVIEW-${canonical}`, botCount: 0, scenarioId: canonical });
    assert.equal(sim.snapshot().scenarioId, canonical);
    assert.ok(sim.scenario.playerSpawn);
  }
});
