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
// cofre KRC real do ledger do servidor, nenhum menu morto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  QG_PANELS, WARI_ARSENAL, WARI_LOCKED_SLOTS, arsenalItem,
  packbackWithItem, packbackSummary, normalizeWarBag, bankStatusText, bankView, formatKrcAmount, loadBankhaaos, BANK_API,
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

test('qg oficial: BanKhaaos abre o cofre KRC real, sem placeholder', async () => {
  // Veredito Lucas 2026-12-23 01:33: card caía em "Em breve" gated.
  const bankPanel = qg.slice(qg.indexOf('data-qg-panel="bank"'), qg.indexOf('data-qg-panel="guild"'));
  for (const marker of ['BanKhaaos', 'bankTotal', 'bankVaults', 'bankTransactions', 'Extrato do cofre', 'TRANSFERIR', 'kr-emblem-official']) {
    assert.ok(bankPanel.includes(marker), marker);
  }
  assert.doesNotMatch(bankPanel, /Em breve|gated|fase gated|Ben57 AI|US\$|1,000,000/);
  assert.doesNotMatch(bankStatusText({ name: 'Lucas' }), /gated|em breve|US\$/i);
  assert.match(bankStatusText({ name: 'Lucas' }), /moeda exclusiva/);
  // saldos reais formatados exatos, total somado em minor units
  assert.equal(formatKrcAmount('1234.56'), '1.234,56');
  assert.equal(formatKrcAmount('lixo'), null);
  const view = bankView({ weaponsBalance: '100.00', bonusBalance: '25.50', fbmBalance: '0.00' });
  assert.equal(view.total, '125,50');
  assert.deepEqual(view.vaults.map((v) => v.name), ['Conta Principal', 'Conta Bônus', 'FBM — Fundo Battle Million']);
  assert.equal(bankView({ weaponsBalance: 'x', bonusBalance: '0', fbmBalance: '0' }), null, 'saldo inválido não vira zero fake');
  // rota tocável: abrir o card lê /api/bank + extrato com sessão
  const calls = [];
  const fetchFn = async (url, opts) => {
    calls.push([url, opts?.credentials]);
    if (url === BANK_API.account) return { ok: true, status: 200, json: async () => ({ weaponsBalance: '100.00', bonusBalance: '25.50', fbmBalance: '0.00' }) };
    return { ok: true, status: 200, json: async () => [{ id: 1, type: 'bonus', description: 'Bônus de alistamento', amountKrc: '25.50' }] };
  };
  const ready = await loadBankhaaos(fetchFn);
  assert.equal(ready.kind, 'ready');
  assert.equal(ready.total, '125,50');
  assert.equal(ready.transactions.length, 1);
  assert.deepEqual(calls, [[BANK_API.account, 'include'], [BANK_API.transactions, 'include']]);
  // sem sessão do servidor: estado honesto, nenhum saldo inventado
  const auth = await loadBankhaaos(async () => ({ ok: false, status: 401, json: async () => ({}) }));
  assert.deepEqual(auth, { kind: 'auth' });
  const err = await loadBankhaaos(async () => { throw new Error('rede'); });
  assert.deepEqual(err, { kind: 'error' });
});

test('qg oficial: guilda até 100 e vitallity honesta no texto oficial', () => {
  assert.match(qg, /até 100 membros/);
  assert.match(qg, /não se atacam/);
  assert.match(qg, /Vitallity não renova sozinha/);
  assert.match(qg, /local neste aparelho/);
});

test('qg oficial: BanKhaaos forjado — porta pesada, rivets, moeda, sem asset externo', () => {
  // Veredito Lucas 2026-12-23 04:23 -03: "visual longe da referência
  // forjada". A guarda trava a ESTRUTURA forjada (porta circular com
  // aro/rivets/dobradiças/raios/cubo, moldura, moeda com emblema) e o
  // custo: textura procedural em CSS, nenhum asset externo novo.
  const bankPanel = qg.slice(qg.indexOf('data-qg-panel="bank"') - 60, qg.indexOf('data-qg-panel="guild"'));
  for (const marker of [
    'qg-bank-panel', 'qg-vault-door', 'qg-vault-ring', 'qg-vault-hub',
    'qg-vault-hinge-top', 'qg-vault-hinge-bottom', 'qg-bank-kicker',
    'qg-bank-coin-wrap', 'Os três cofres', 'qg-bank-transfer', 'qg-bank-actions',
  ]) assert.ok(bankPanel.includes(marker), marker);
  assert.equal((bankPanel.match(/qg-vault-rivet/g) || []).length, 12, '12 rivets no aro da porta');
  assert.equal((bankPanel.match(/qg-vault-spoke/g) || []).length, 4, 'volante de 8 raios (4 barras)');
  assert.doesNotMatch(bankPanel, /https?:\/\//, 'sem asset externo');
  for (const sel of [
    '.qg-bank-panel', '.qg-vault-door', '.qg-vault-rivet', '.qg-vault-spoke',
    '.qg-vault-hinge', '.qg-bank-section', '.qg-bank-cell', '.qg-bank-tx',
  ]) assert.ok(css.includes(sel), sel);
  assert.match(css, /repeating-radial-gradient/, 'ferro da porta é procedural');
  assert.match(css, /@media \(max-width: 640px\)/, 'retrato G100 empilha o cofre');
  assert.match(css, /orientation: landscape\) and \(max-height: 500px\)/, 'paisagem G100 compacta a porta');
  assert.match(css, /prefers-reduced-motion/, 'movimento respeita o aparelho');
  // função intacta atrás do visual: mesmos IDs que o JS lê
  for (const id of ['bankStatus', 'bankTotal', 'bankState', 'bankVaults', 'bankTransactions',
    'bankTransferAmount', 'bankTransferDest', 'bankTransferBtn', 'bankRetryBtn', 'bankTransferStatus']) {
    assert.ok(bankPanel.includes(`id="${id}"`), id);
  }
});
