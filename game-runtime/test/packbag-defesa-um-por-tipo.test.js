// Lucas 2026-12-28: "os itens de defesa podem ser aplicados um de cada
// apenas ... o sistema nao e acumulativo ... se o jogador tem colete
// nivel 1,2,3 e 4 ... ele so pode escolher um para se equipar".
// Um nivel por tipo: trocar substitui, total nunca soma os niveis do
// mesmo tipo; tipos diferentes seguem equipando juntos (azul).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import {
  packbagDefenseChoose, packbagDefenseNextLevel, packbagDefenseTotal,
  packbagDefenseNormalize, packbagDefenseEffectiveGear,
} from '../src/game3d/packbagRules3d.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('regra pura: colete 1-4 possuido, um nivel escolhido, sem acumular', () => {
  const gear = { vest: 4, helmet: 3, pack: 0 };
  let levels = packbagDefenseNormalize({ colete: true, capacete: true }, gear);
  assert.equal(levels.colete, 4);
  assert.equal(packbagDefenseTotal(levels, gear), 100 + 75);
  // Escolher o nivel 2 SUBSTITUI o 4: conta 50, nunca 100+75+50 nem 25+50+75+100.
  levels = packbagDefenseChoose(levels, 'colete', 2, gear);
  assert.equal(levels.colete, 2);
  assert.equal(packbagDefenseTotal(levels, gear), 50 + 75);
  levels = packbagDefenseChoose(levels, 'colete', 1, gear);
  assert.equal(packbagDefenseTotal(levels, gear), 25 + 75);
  // Retirar zera o tipo; capacete (outro tipo) continua equipado.
  levels = packbagDefenseChoose(levels, 'colete', null, gear);
  assert.equal(levels.colete, null);
  assert.equal(levels.capacete, 3);
  assert.equal(packbagDefenseTotal(levels, gear), 75);
  // Nao equipa nivel nao possuido: prende ao maximo possuido.
  assert.equal(packbagDefenseChoose(levels, 'capacete', 9, gear).capacete, 3);
  // Toque alterna um de cada vez: max -> 3 -> 2 -> 1 -> retirado -> max.
  assert.equal(packbagDefenseNextLevel(4, 4), 3);
  assert.equal(packbagDefenseNextLevel(1, 4), null);
  assert.equal(packbagDefenseNextLevel(null, 4), 4);
  // Protecao vale pelo nivel escolhido, nao pelo maximo possuido.
  assert.deepEqual(packbagDefenseEffectiveGear(gear, { colete: 1, capacete: null }),
    { vest: 1, helmet: 0, pack: 0 });
});

test('sim: toque no colete alterna nivel substituindo, defesa nao acumula', () => {
  const sim = new KhaaosSim3D({ seed: 'defesa-um-por-tipo', botCount: 1 });
  const p = sim.player;
  p.gear = { vest: 4, helmet: 1, pack: 0 }; // possui colete 1,2,3,4
  p.defenseLevels = undefined; p.defenseEquipped = { colete: true, capacete: true };
  p.defenseMax = 125; p.armor = 125;
  // 4 -> 3: total 75+25=100 (nao 125+75)
  assert.equal(sim.usePackbagItem('colete'), true);
  assert.equal(p.defenseLevels.colete, 3);
  assert.equal(p.defenseMax, 100);
  assert.equal(p.armor, 100);
  // 3 -> 2 -> 1 -> retirado -> volta ao 4, um de cada vez
  sim.usePackbagItem('colete'); assert.equal(p.defenseLevels.colete, 2);
  assert.equal(p.defenseMax, 75);
  sim.usePackbagItem('colete'); assert.equal(p.defenseLevels.colete, 1);
  assert.equal(p.defenseMax, 50);
  sim.usePackbagItem('colete'); assert.equal(p.defenseLevels.colete, null);
  assert.equal(p.defenseEquipped.colete, false);
  assert.equal(p.defenseMax, 25); // so o capacete
  sim.usePackbagItem('colete'); assert.equal(p.defenseLevels.colete, 4);
  assert.equal(p.defenseMax, 125);
  // Outro tipo equipa junto sem mexer na escolha do colete.
  sim.usePackbagItem('luva');
  assert.equal(p.defenseLevels.colete, 4);
  assert.equal(p.defenseMax, 135);
});

test('paridade: sala autoritativa e HUD usam a mesma escolha um-por-tipo', () => {
  const room = read('../server/room3d.js');
  assert.match(room, /packbagDefenseNextLevel/);
  assert.match(room, /packbagDefenseTotal\(a\.defenseLevels, a\.gear\)/);
  assert.match(room, /defenseLevels: \{ \.\.\.\(a\.defenseLevels \?\? \{\}\) \}/);
  const hud = read('../src/game3d/hud3d.js');
  assert.match(hud, /data-defense-level/);
  assert.match(hud, /um por tipo/);
});
