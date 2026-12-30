// Lucas 2026-12-28 (G100): "Cantil e ração estáticos e não selecionados
// ... mina estático". Cantil/ração selecionam de verdade (mesmo cheios) e
// restauram sede/fome; mina ocupa espaço, consome estoque, arma no chão e
// detona em inimigo próximo pelo caminho de explosão existente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KhaaosSim3D, PACKBAG_MINE, DEFAULT_INPUT } from '../src/game3d/sim3d.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('cantil e ração: selecionam mesmo cheios e restauram quando baixos', () => {
  const sim = new KhaaosSim3D({ seed: 'cantil-racao', botCount: 1 });
  const p = sim.player;
  p.eatCd = 0; p.drinkCd = 0; // nasce com fome/sede no teto (HUNGER/THIRST.MAX)
  p.inventory.food = 0; p.inventory.water = 0; // coldre infinito: sem estoque

  // Cheio: toque NÃO é morto — seleciona, feedback selected/full, true.
  assert.equal(sim.usePackbagItem('agua'), true, 'cantil cheio seleciona');
  assert.deepEqual(p.packbagSelected, ['agua']);
  let ev = sim.consumeEvents().find((e) => e.type === 'packbagUse' && e.item === 'agua');
  assert.ok(ev?.selected && ev.full, 'evento packbagUse selected/full');
  assert.equal(sim.usePackbagItem('racao'), true, 'ração cheia seleciona');
  assert.deepEqual(p.packbagSelected, ['agua', 'racao'], 'os dois selecionados juntos (Lucas 2026-12-29)');
  ev = sim.consumeEvents().find((e) => e.type === 'packbagUse' && e.item === 'racao');
  assert.ok(ev?.selected && ev.full, 'evento packbagUse selected/full');

  // Baixo: restaura de verdade, continua selecionado, nada consumido.
  p.hunger = 40; p.eatCd = 0;
  assert.equal(sim.usePackbagItem('racao'), true);
  assert.ok(p.hunger > 40, `ração restaura fome (${p.hunger})`);
  assert.deepEqual(p.packbagSelected, ['agua', 'racao']);
  p.thirst = 40; p.drinkCd = 0;
  assert.equal(sim.usePackbagItem('agua'), true);
  assert.ok(p.thirst > 40, `cantil restaura sede (${p.thirst})`);
  assert.deepEqual(p.packbagSelected, ['agua', 'racao']);
  assert.equal(p.inventory.food, 0); assert.equal(p.inventory.water, 0);
});

test('mina: sem estoque false honesto; planta, arma e detona em bot próximo', () => {
  const sim = new KhaaosSim3D({ seed: 'mina-packbag', botCount: 1 });
  const p = sim.player; const bot = sim.bots[0];
  // Sem trem (trainT null) = combate liberado, como fixture legado.
  sim.started = true;

  p.inventory.mine = 0;
  assert.equal(sim.usePackbagItem('mina'), false, 'sem estoque não finge');
  assert.equal(sim.mines.length, 0);

  // Protocolo 15 s: não planta durante o grace, sem consumir.
  p.inventory.mine = 2;
  sim.trainT = 0; sim.combatLockedUntil = 15;
  assert.equal(sim.usePackbagItem('mina'), false, 'grace trava a mina');
  assert.equal(p.inventory.mine, 2);
  sim.trainT = null; sim.combatLockedUntil = 0;

  // Planta à frente, consome 1, evento minePlaced.
  sim.consumeEvents();
  assert.equal(sim.usePackbagItem('mina'), true, 'mina planta por toque');
  assert.equal(p.inventory.mine, 1, 'consome do estoque limitado');
  assert.equal(sim.mines.length, 1);
  const mine = sim.mines[0];
  assert.ok(Math.abs(Math.hypot(mine.x - p.x, mine.z - p.z) - PACKBAG_MINE.forward) < 0.01,
    'mina no chão à frente do jogador');
  assert.equal(mine.armed, false, 'nasce armando');
  assert.ok(sim.consumeEvents().some((e) => e.type === 'minePlaced' && e.owner === 'player' && e.left === 1),
    'evento minePlaced');

  // Snapshot/restore offline carrega a mina plantada.
  const snap = sim.snapshot();
  assert.equal(snap.mines.length, 1);
  const restored = new KhaaosSim3D({ seed: 'mina-packbag', botCount: 1 });
  restored.applySnapshot(snap);
  assert.equal(restored.mines.length, 1);
  assert.equal(restored.mines[0].id, mine.id);
  assert.equal(restored.mines[0].owner, 'player');

  // Dono longe + bot longe: arma sem detonar (dono não dispara a própria).
  p.x += 30;
  bot.x = mine.x + 60; bot.z = mine.z; bot.knocked = true; bot.knockT = 999;
  for (let i = 0; i < 40; i += 1) sim.step({ ...DEFAULT_INPUT }, 1 / 30); // > armSeconds
  assert.equal(sim.mines.length, 1, 'não detonou sem inimigo no raio');
  assert.equal(sim.mines[0].armed, true, 'armada após o tempo de armação');

  // Bot pisa no raio: detona, dano atinge defesa antes da vitalidade.
  bot.knocked = false; bot.life = 100; bot.armor = 30;
  bot.gear = { vest: 1, helmet: 1, pack: 0 };
  bot.x = mine.x; bot.z = mine.z; bot.y = mine.y;
  sim.consumeEvents();
  sim.step({ ...DEFAULT_INPUT }, 1 / 30);
  assert.equal(sim.mines.length, 0, 'mina detonou e saiu do mundo');
  assert.ok(bot.armor < 30, `defesa absorveu primeiro (armor ${bot.armor})`);
  assert.ok(bot.life < 100, `excedente feriu a vitalidade (life ${bot.life})`);
  assert.ok(sim.consumeEvents().some((e) => e.type === 'explosion' && e.kind === 'mina' && e.owner === 'player'),
    'evento explosion da mina');
});

test('HUD Packbag: cantil selecionado e mina armada ganham borda/aria-pressed', async () => {
  const els = { '#packbagQgItems': { innerHTML: '' }, '#packbagColdreItems': { innerHTML: '' } };
  globalThis.document = {
    querySelector: (s) => els[s] ?? null, querySelectorAll: () => [],
    createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => null }),
  };
  globalThis.localStorage = {
    getItem: () => JSON.stringify({ items: [{ id: 'mina', qty: 2 }, { id: 'pistola', qty: 1 }] }),
  };
  const hud = await import('../src/game3d/hud3d.js');
  const h = Object.create(hud.HUD.prototype);
  h.flashlightOn = false;
  h.sim = {
    player: {
      id: 'player', weapon: 'g19', packbagSelected: ['agua', 'racao'], ammoMag: 15,
      inventory: { mine: 1, frag: 0, ammo: {}, medkit: 1, bandage: 1, adrenaline: 1, gloo: 1 },
      gear: { vest: 1, helmet: 1 }, defenseEquipped: { colete: true, capacete: true },
      gasMaskEquipped: false,
    },
    mines: [{ id: 9, x: 0, z: 0, owner: 'player', armed: true }],
  };
  h.renderPackbagQg();
  const coldre = els['#packbagColdreItems'].innerHTML;
  assert.match(coldre, /equipped" data-packbag-use="agua"[^>]*aria-pressed="true"/,
    'cantil selecionado com borda equipped + aria-pressed');
  assert.match(coldre, /equipped" data-packbag-use="racao"[^>]*aria-pressed="true"/,
    'ração selecionada JUNTO do cantil, os dois amarelos');
  const spaces = els['#packbagQgItems'].innerHTML;
  assert.match(spaces, /equipped" data-packbag-use="mina"[^>]*aria-pressed="true"/,
    'mina armada do jogador com estado na figura');
  assert.match(spaces, /×1/, 'número restante da mina visível');
});

test('fiação online/main: seleção e mina viajam no snapshot e no feed', () => {
  const online = read('../src/game3d/online3d.js');
  assert.match(online, /if \(s\.mines\) this\.mines = s\.mines/, 'view aplica minas do snapshot');
  assert.match(online, /packbagSelected/, 'view aplica seleção no player local');
  const main = read('../src/game3d/main3d.js');
  assert.match(main, /mina: 'Mina Terrestre'/, 'nome da mina no feed');
  assert.match(main, /selecionado/, 'feedback de selecionado p/ cantil/ração');
  assert.match(main, /mineMeshes/, 'mesh da mina armada no mundo');
});
