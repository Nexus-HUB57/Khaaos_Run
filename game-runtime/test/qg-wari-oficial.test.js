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
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  QG_PANELS, WARI_ARSENAL, WARI_LOCKED_SLOTS, arsenalItem,
  packbackWithItem, packbackWithoutItem, packbackWithQty, packbackHasItem, packbackSpacesUsed,
  PACKBACK_SPACES, HOLSTER_KNIFE, packbackSummary, normalizeWarBag, bankStatusText, bankView, formatKrcAmount, loadBankhaaos, BANK_API,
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

test('qg oficial: PackBack é grade de 5 espaços, stack por item, faca no coldre', () => {
  // Lucas 2026-12-24 12:50/12:51 -03: não é uma seleção por segmento;
  // Packbag item inicial com regramento de espaços (5 slots,
  // shared/character-studio.ts; docs/AUDITORIA_WARI), cada item
  // distinto ocupa 1 espaço independente da quantidade, faca nível 1
  // inicial no coldre sem ocupar espaço.
  assert.equal(WARI_ARSENAL.length, 5, 'só armamentos/explosivos ocupam espaço; constantes fora do Arsenal');
  assert.deepEqual([...new Set(WARI_ARSENAL.map((i) => i.pack))].sort(), ['armory']); // espaços = armamentos/explosivos
  for (const item of WARI_ARSENAL) {
    assert.ok(item.name && item.type && item.desc, item.id);
    assert.equal(arsenalItem(item.id), item);
  }
  assert.equal(WARI_LOCKED_SLOTS.length, 2, 'pilhagem + forja, vazios e honestos');
  assert.equal(PACKBACK_SPACES, 5, 'regramento: PackBack inicial de 5 espaços');
  assert.equal(HOLSTER_KNIFE.name, 'Faca Nível 1');
  // armas múltiplas: escopeta + fuzil + pistola = 3 espaços
  let bag = normalizeWarBag(null);
  assert.equal(packbackSpacesUsed(bag), 0);
  bag = packbackWithItem(packbackWithItem(packbackWithItem(bag, 'escopeta'), 'rifle'), 'pistola');
  assert.equal(packbackSpacesUsed(bag), 3);
  assert.ok(packbackHasItem(bag, 'escopeta') && packbackHasItem(bag, 'rifle') && packbackHasItem(bag, 'pistola'));
  // Lucas resumo: medicamentos constantes não entram na grade.
  bag = packbackWithItem(bag, 'bandagem', 20);
  assert.equal(packbackSpacesUsed(bag), 3);
  assert.equal(packbackHasItem(bag, 'bandagem'), false);
  // stack de explosivo: quantidade empilha no mesmo espaço
  bag = packbackWithItem(bag, 'granada', 20);
  assert.equal(packbackSpacesUsed(bag), 4);
  bag = packbackWithQty(bag, 'granada', 21);
  assert.equal(packbackSpacesUsed(bag), 4, 'quantidade não consome espaço');
  bag = packbackWithItem(bag, 'mina');
  assert.equal(packbackSpacesUsed(bag), 5);
  // coldre nunca ocupa: água/ração/muro/máscara não entram na grade
  assert.equal(packbackSpacesUsed(packbackWithItem(bag, 'agua')), 5);
  assert.equal(packbackSpacesUsed(packbackWithItem(bag, 'muro')), 5);
  assert.equal(packbackSpacesUsed(packbackWithItem(bag, 'mascara-gas')), 5);
  // retirar libera espaço; travado/desconhecido não entra
  bag = packbackWithoutItem(bag, 'mina');
  assert.equal(packbackSpacesUsed(bag), 4);
  assert.equal(packbackSpacesUsed(packbackWithItem(bag, 'pilhagem')), 4);
  assert.equal(packbackSpacesUsed(packbackWithItem(bag, 'nada')), 4);
  // migração do formato antigo: medicamento legado sai dos espaços
  const legacy = normalizeWarBag({ armory: 'rifle', safe: 'bandagem', life: 'racao' });
  assert.deepEqual(legacy.items.map((e) => e.id), ['rifle'], 'bandagem/ração legadas migram pras constantes, sem espaço');
  // resumo nomeia espaços, stack e constantes sem espaço
  assert.match(packbackSummary(bag), /4\/5 espaços/);
  assert.match(packbackSummary(bag), /Granada ×21/);
  assert.match(packbackSummary(bag), /coldre sem espaço: Água · Ração de Campanha · Faca Nível 1/);
  assert.match(packbackSummary(bag), /Máscara de Gás/);
  // tela: grade + coldre, sem os selects um-por-segmento
  const panel = qg.slice(qg.indexOf('data-qg-panel="warbag"'), qg.indexOf('data-qg-panel="bank"'));
  for (const marker of ['packbackGrid', 'packbackPicker', 'Faca Nível 1', '5 espaços', 'armamentos e explosivos']) {
    assert.ok(panel.includes(marker), marker);
  }
  assert.ok(!panel.includes('warbagArmory') && !panel.includes('<select'), 'select por segmento morreu');
  assert.ok(css.includes('.qg-packback-grid') && css.includes('.qg-packback-slot'));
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

test('qg arte oficial: assets reais, soldado/avatar/itens, sem manequim CSS', () => {
  // Veredito Lucas 2026-12-23 04:02: semântica certa, arte longe.
  for (const marker of ['zheers-soldier.webp', 'zheers-avatar.webp', 'qg-insignia',
    'wariItemImg', 'wariItemAttrs', 'qg-menu-icon', 'qg-status-bank']) {
    assert.ok(qg.includes(marker), marker);
  }
  assert.ok(!qg.includes('qg-soldier-figure'), 'manequim CSS morreu');
  assert.ok(!css.includes('.qg-soldier-head { position') || css.includes('.qg-soldier-img'), 'soldado é imagem real');
  for (const item of WARI_ARSENAL) {
    assert.ok(item.img?.startsWith('assets/qg-wari/item-'), item.id);
    assert.ok(Array.isArray(item.attrs) && item.attrs.length >= 3, `attrs ${item.id}`);
    const f = resolve(here, '../public', item.img);
    assert.ok(existsSync(f) && statSync(f).size > 2000, `asset ${item.id}`);
  }
  for (const asset of ['zheers-soldier.webp', 'zheers-avatar.webp', 'qg-background.webp']) {
    const f = resolve(here, '../public/assets/qg-wari', asset);
    assert.ok(existsSync(f) && statSync(f).size > 5000, asset);
  }
  assert.ok(css.includes("url('/assets/qg-wari/qg-background.webp')"), 'textura real de fundo');
  assert.ok(css.includes('.qg-arsenal-img') && css.includes('.qg-item-img'), 'grade e detalhe visuais');
});
