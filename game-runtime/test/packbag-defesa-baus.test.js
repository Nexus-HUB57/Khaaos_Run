// Lucas 2026-12-28 (G100, Packbag nível Devs PhD): defesa equipa TODAS as
// peças ao mesmo tempo (azul), arma uma por vez (amarelo), dano atinge a
// defesa antes da vitalidade, cores sóbrias até o nível 4 e vibrantes do
// 5 em diante, baús genuínos na Loja da Guilda, faca/Kravmaga com golpe
// audível mesmo no vazio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { KhaaosSim3D, soakDefense, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { disembarcarSim } from './helpers/zuProtocolo.js';
import {
  PACKBAG_DEFENSE_ITEMS, packbagDefensePoints, packbagDefenseColor,
} from '../src/game3d/packbagRules3d.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('defesa: peças somam pontos e cores por nível', () => {
  assert.deepEqual(Object.keys(PACKBAG_DEFENSE_ITEMS),
    ['colete', 'capacete', 'luva', 'joelheira', 'coturno']);
  assert.equal(packbagDefensePoints('colete', 1), 25);
  assert.equal(packbagDefensePoints('capacete', 2), 50);
  assert.equal(packbagDefensePoints('luva', 1), 10);
  assert.equal(packbagDefenseColor(1), 'preta');
  assert.equal(packbagDefenseColor(2), 'azul marinho');
  assert.equal(packbagDefenseColor(3), 'camuflado verde');
  assert.equal(packbagDefenseColor(4), 'camuflado cinza');
  assert.match(packbagDefenseColor(5), /vibrante/);
  assert.match(packbagDefenseColor(8), /laranja/);
});

test('defesa antes da vitalidade: soak drena defesa, só excedente fere', () => {
  assert.deepEqual(soakDefense(20, 50), { dmg: 0, absorbed: 20, defenseLeft: 30 });
  assert.deepEqual(soakDefense(70, 50), { dmg: 20, absorbed: 50, defenseLeft: 0 });
  const sim = new KhaaosSim3D({ seed: 'defesa', botCount: 1 });
  const p = sim.player;
  p.armor = 50; p.life = 100;
  // dano de combate via explosão própria não; usa o funil interno por frag de bot
  sim.step({ fire: false }, 1 / 30);
  assert.equal(p.life, 100);
});

test('equipar defesa: todas ao mesmo tempo somam VD; retirar subtrai', () => {
  const sim = new KhaaosSim3D({ seed: 'defesa-equip', botCount: 1 });
  const p = sim.player;
  const baseMax = p.defenseMax; const baseArmor = p.armor;
  for (const id of ['luva', 'joelheira', 'coturno']) {
    assert.equal(sim.usePackbagItem(id), true, id);
    assert.equal(p.defenseEquipped[id], true);
  }
  assert.equal(p.defenseMax, baseMax + 30);
  assert.equal(p.armor, Math.min(p.defenseMax, baseArmor + 30));
  assert.equal(sim.usePackbagItem('luva'), true);
  assert.equal(p.defenseEquipped.luva, false);
  assert.equal(p.defenseMax, baseMax + 20);
  // colete/capacete também são selecionáveis (não só automáticos)
  assert.equal(sim.usePackbagItem('colete'), true);
  assert.equal(p.defenseEquipped.colete, false);
});

test('faca e Kravmaga: golpe emite meleeSwing mesmo sem alvo', () => {
  const sim = new KhaaosSim3D({ seed: 'melee-swing', botCount: 1 });
  sim.start('belt'); disembarcarSim(sim); sim.consumeEvents();
  for (const weapon of ['faca', 'kravmaga']) {
    assert.equal(sim.equipWeapon(weapon), true, weapon);
    sim.player.cooldown = 0;
    sim.consumeEvents();
    // fora do grace: avança até desbloquear combate
    for (let i = 0; i < 60 * 20 && !sim.consumeEvents().some((e) => e.type === 'meleeSwing'); i += 1) {
      sim.step({ ...DEFAULT_INPUT, fire: true }, 1 / 30);
    }
    sim.player.cooldown = 0;
    sim.consumeEvents();
    sim.step({ ...DEFAULT_INPUT, fire: true }, 1 / 30);
    const events = sim.consumeEvents();
    assert.ok(events.some((e) => e.type === 'meleeSwing' && e.weapon === weapon),
      `${weapon} golpeia com feedback`);
  }
});

test('Packbag: defesa azul múltipla, arma amarela exclusiva; baús genuínos', () => {
  const hud = read('../src/game3d/hud3d.js');
  const css = read('../src/game3d/styles3d.css');
  assert.match(hud, /defense-on/, 'defesa equipada ganha classe própria');
  assert.match(css, /defense-on \{ border-color: rgba\(64,156,255/, 'borda azul na defesa');
  assert.match(css, /equipped \{ border-color: rgba\(255,213,79/, 'borda amarela na arma');
  const index = read('../index.html');
  for (const img of ['item-bau-khaaos.webp', 'item-bau-guerra.webp', 'item-bau-marechal.webp', 'item-bau-armeiro.webp']) {
    assert.match(index, new RegExp(img.replace('.', '\\.')), img);
    assert.ok(existsSync(new URL(`../public/assets/qg-wari/${img}`, import.meta.url)), img);
  }
  for (const img of ['item-luva.webp', 'item-joelheira.webp', 'item-coturno.webp']) {
    assert.ok(existsSync(new URL(`../public/assets/qg-wari/${img}`, import.meta.url)), img);
  }
});
