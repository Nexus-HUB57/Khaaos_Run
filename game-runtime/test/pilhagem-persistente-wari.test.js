// Lucas, 2026-12-29 (G100): "fiz uma pilhagem, os itens apareceram na
// Packbag em jogo... mas agora no War'I resetou. Porém, tudo que eu
// pilhar deve continuar comigo até o GAME OVER."
// Causa: loot vivia só na sim; War'I lia só a seleção do QG e a partida
// seguinte remontava o loadout do zero. Agora grava a cada coleta,
// War'I mostra, próxima partida restaura, só GAME OVER apaga.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import {
  LOOT_PERSIST_KEY, lootPersistFromPlayer, normalizeLootPersist,
} from '../src/game3d/packbagRules3d.js';
import { packbagLiveItems } from '../src/game3d/hud3d.js';
import {
  LOOT_PERSIST_KEY as PLATFORM_LOOT_KEY, lootPersistSummary,
} from '../src/game3d/platformEntry3d.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('pilhagem continua na partida seguinte: arma fora do Arsenal, estoque e gear', () => {
  const sim = new KhaaosSim3D({ seed: 'pilhagem-1', botCount: 1 });
  sim.applyPackbagLoadout([{ id: 'pistola', qty: 1 }, { id: 'granada', qty: 1 }], { ringNumber: 1 });
  const p = sim.player;
  // Pilhou em jogo: AR-47 no slot 2, granadas, kits, colete nível 3.
  p.slots[2] = 'ar47'; p.activeSlot = 2; p.weapon = 'ar47'; p.ammoMag = 17;
  p.inventory.frag = 3; p.inventory.mine = 2; p.inventory.medkit = 4;
  p.inventory.ammo['7.62'] = 55; p.gear.vest = 3; p.armor = 40;
  p.weaponAttachments = ['mira4x']; p.attachmentRarities = ['RARO'];
  const saved = lootPersistFromPlayer(p);
  assert.ok(saved, 'estado pilhado serializa');

  // Partida seguinte (sim nova, QG sem nada): nada reseta.
  const next = new KhaaosSim3D({ seed: 'pilhagem-2', botCount: 1 });
  next.applyPackbagLoadout([], { ringNumber: 2, loot: saved });
  const q = next.player;
  assert.equal(q.slots[2], 'ar47', 'arma pilhada volta no slot');
  assert.equal(q.weapon, 'ar47');
  assert.equal(q.ammoMag, 17, 'carregador restante volta');
  assert.equal(q.inventory.frag, 3, 'granada pilhada não reseta p/ QG');
  assert.equal(q.inventory.mine, 2);
  assert.equal(q.inventory.medkit, 4, 'kit pilhado não reseta p/ 1');
  assert.equal(q.inventory.ammo['7.62'], 55);
  assert.equal(q.gear.vest, 3, 'gear pilhado não rebaixa');
  assert.deepEqual(q.weaponAttachments, ['mira4x']);
  assert.equal(q.slots[3], 'faca'); assert.equal(q.slots[5], 'kravmaga');

  // Reaplicar o mesmo estado não duplica consumível (absoluto).
  next.applyPackbagLoadout([], { ringNumber: 2, loot: saved });
  assert.equal(next.player.inventory.frag, 3, 'reaplicar não duplica');
  assert.equal(next.player.inventory.medkit, 4);
});

test('GAME OVER não grava espólio; estado inválido não inventa item', () => {
  const sim = new KhaaosSim3D({ seed: 'pilhagem-morte', botCount: 1 });
  sim.player.alive = false;
  assert.equal(lootPersistFromPlayer(sim.player), null, 'morto não persiste');
  assert.equal(normalizeLootPersist(null), null);
  assert.equal(normalizeLootPersist({ slots: {} }), null);
  assert.equal(normalizeLootPersist('lixo'), null);
  const clamped = normalizeLootPersist({
    slots: { 2: 'ar47' }, inventory: { frag: 99999, ammo: { '7.62': -5 } },
  });
  assert.equal(clamped.inventory.frag, 999);
  assert.equal(clamped.inventory.ammo['7.62'], 0);
});

test('Packbag ao vivo e WarI mostram a pilhagem, mesma chave nos dois lados', () => {
  assert.equal(PLATFORM_LOOT_KEY, LOOT_PERSIST_KEY, 'chave única partida/WarI');
  const player = {
    slots: { 1: 'g19', 2: 'ar47', 3: 'faca', 5: 'kravmaga' },
    inventory: { frag: 3, mine: 1 },
  };
  const live = packbagLiveItems({ items: [{ id: 'pistola', qty: 1 }] }, player);
  assert.ok(live.some((item) => item.id === 'ar47' && item.looted), 'arma pilhada na Packbag');
  assert.ok(live.some((item) => item.id === 'granada' && item.qty === 3), 'granada pilhada com número');
  assert.ok(live.length <= 5, 'teto de 5 espaços');

  const summary = lootPersistSummary({
    slots: { 1: 'g19', 2: 'ar47' },
    inventory: { frag: 3, medkit: 4, ammo: { '7.62': 55 } }, ammoMag: 17,
    gear: { vest: 3, helmet: 1 },
  });
  assert.match(summary, /AR-47/);
  assert.match(summary, /Granada ×3/);
  assert.match(summary, /Colete nível 3/);
  assert.equal(lootPersistSummary(null), null, 'sem pilhagem, slot vazio honesto');
});

test('cliente grava na coleta e só apaga no GAME OVER', () => {
  const main = read('../src/game3d/main3d.js');
  assert.match(main, /case 'loot':\s*\n\s*this\.persistLootState\(\)/, 'coleta grava');
  assert.match(main, /case 'eliminated': this\.clearLootStateGameOver\(\)/, 'morte apaga');
  assert.match(main, /e\.survived \|\| p\.extractedOut\) this\.persistLootState\(\)/, 'resgate mantém');
  assert.match(main, /loot: JSON\.parse\(localStorage\.getItem\(LOOT_PERSIST_KEY\)/, 'partida restaura');
  const platform = read('../src/game3d/platformEntry3d.js');
  assert.match(platform, /lootPersistSummary\(readJson\(storage, LOOT_PERSIST_KEY\)\)/, 'WarI lê a pilhagem');
  assert.match(platform, /PILHAGEM COM VOCÊ ATÉ O GAME OVER/);
});
