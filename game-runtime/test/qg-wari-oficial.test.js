// Veredito Lucas 2026-12-23 00:25 -03: "Painel reprovado ... amador e
// diferente do War'I oficial do jogo ... tudo genérico e vergonhoso".
// Referências oficiais: PDF War'I (QG-War'I = conta/config + War'I
// Inventário de Guerra/Arsenal que abastece a PackBack Tática +
// BanKhaaos Principal Account/FBM/Wallet KRC/Account KR; Avatar,
// Insígnia/Posto de Comando, Hard Skill, Accur/XP, Vitallity/HP VL/VD,
// Guildas até 100) + print oficial (menu esquerdo, grade + Item
// Description, soldado/BATTLE MILLION, bloco Zheers, Guilda embaixo).
// Esta guarda trava a SEMÂNTICA oficial: War'I é Arsenal (não select de
// especialização), PackBack é o selecionado do Arsenal, BanKhaaos é
// estrutura gated sem valor/promessa, nenhum menu morto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  QG_PANELS, WARI_ARSENAL, WARI_LOCKED_SLOTS, arsenalItem,
  packbackWithItem, packbackSummary, normalizeWarBag, bankStatusText,
} from '../src/game3d/platformEntry3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(resolve(here, p), 'utf8');
const html = read('../index.html');
const qg = html.slice(html.indexOf('data-step="qg"'), html.indexOf('data-step="enlist"'));
const css = read('../src/game3d/styles3d.css');

test('qg oficial: layout e terminologia do PDF/print, sem cards genéricos', () => {
  for (const marker of [
    'KHAOS RUN - QG', 'Posição de Comando', 'Especialização / Hard Skill',
    'Dados da Conta', 'Calendário de Batalha', 'Mapa do Mundo',
    "War'I — Inventário de Guerra", 'PackBack Tática', 'Posição no Rank XP',
    'BanKhaaos', 'Forja do Armeiro (Loja)', 'Inventário War\'I — Arsenal',
    'Item Description', 'ENVIAR PARA A PACKBACK TÁTICA',
    'Hard Skill / Especialização Bélica', 'Accur / Experience Points XP',
    'Vitallity / Health Points HP', 'BATTLE MILLION',
    'Posição na Guilda:', 'Ponto de Partida - Khaos Run',
  ]) assert.ok(qg.includes(marker), marker);
  assert.ok(!qg.includes('qg-grid'), 'grade de cards genéricos morreu');
  assert.ok(!qg.includes('Inteligência de guerra'), 'WarI não é "inteligência" genérica');
  assert.ok(!qg.includes('Inventário da incursão'), 'WarBag genérico morreu');
  // menu oficial completo, cada item com painel real
  for (const panel of QG_PANELS) {
    assert.ok(qg.includes(`data-qg-panel="${panel}"`), `painel ${panel}`);
  }
  for (const card of ['dados', 'calendario', 'mapa', 'wari', 'warbag', 'rank', 'bank', 'config', 'forja', 'guild']) {
    assert.ok(qg.includes(`data-qg-card="${card}"`), `menu ${card}`);
  }
  // Arsenal é a tela principal do QG (não nasce escondido)
  assert.match(qg, /class="qg-panel qg-arsenal-panel" data-qg-panel="wari"/);
  // tema oficial metal escuro + responsivo retrato
  for (const sel of ['.qg-official', '.qg-menu-btn', '.qg-arsenal-grid', '.qg-arsenal-cell', '.qg-soldier', '.qg-bottombar']) {
    assert.ok(css.includes(sel), sel);
  }
  assert.match(css, /@media \(max-width: 900px\)/);
});

test('qg oficial: Arsenal abastece a PackBack por pack, slot travado não entra', () => {
  assert.equal(WARI_ARSENAL.length, 9);
  assert.deepEqual([...new Set(WARI_ARSENAL.map((i) => i.pack))].sort(), ['armory', 'life', 'safe']);
  for (const item of WARI_ARSENAL) {
    assert.ok(item.name && item.type && item.desc, item.id);
    assert.equal(arsenalItem(item.id), item);
  }
  assert.equal(WARI_LOCKED_SLOTS.length, 2, 'pilhagem + forja, vazios e honestos');
  const bag = normalizeWarBag(null);
  const withRifle = packbackWithItem(bag, 'rifle');
  assert.equal(withRifle.armory, 'rifle');
  assert.equal(withRifle.safe, bag.safe, 'outros packs preservados');
  assert.equal(packbackWithItem(withRifle, 'pilhagem').armory, 'rifle', 'slot travado não entra na PackBack');
  assert.equal(packbackWithItem(withRifle, 'nada').armory, 'rifle');
  assert.match(packbackSummary(withRifle), /Rifle de Assalto/);
});

test('qg oficial: BanKhaaos estrutura oficial gated, sem valor nem promessa', () => {
  for (const marker of ['Principal Account / FBM', 'Wallet KRC', 'Account KR', 'Weapons Account', 'Bônus Account']) {
    assert.ok(qg.includes(marker), marker);
  }
  assert.doesNotMatch(qg, /US\$|1,000,000|1\.000\.000|saldo de|\d+ KRC/);
  assert.match(bankStatusText({ name: 'Lucas' }), /gated/);
  assert.doesNotMatch(bankStatusText({ name: 'Lucas' }), /US\$|saldo de|\d+ KRC/);
});

test('qg oficial: guilda até 100 e vitallity honesta no texto oficial', () => {
  assert.match(qg, /até 100 membros/);
  assert.match(qg, /não se atacam/);
  assert.match(qg, /Vitallity não renova sozinha/);
  assert.match(qg, /local neste aparelho/);
});
