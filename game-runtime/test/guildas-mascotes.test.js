// Mascotes de Guilda — cânone Lucas 2026-12-31 (gated, SSOT pura).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MASCOT_LEVEL_AH, MASCOT_DONATION_AH, MASCOT_SPECIES,
  mascotLevelForAh, mascotAhToNextLevel, mascotPowers, mascotProfile,
  canDonateCare, donateCare, nameMascot, mascotDeployment, mascotIntercept,
  MASCOT_ATTACK_BY_LEVEL, chooseMascot, arukheeaMascotReturn, MASCOT_TARGET_RANGE_M_BY_LEVEL, MASCOT_DEFENSE_LOSS_BY_LEVEL, mascotTargetRangeM, mascotDefenseLoss,
} from '../src/game3d/guildMascot3d.js';

test('canon: limiares AH dos 10 níveis', () => {
  assert.deepEqual([...MASCOT_LEVEL_AH],
    [500, 1200, 2200, 3500, 5000, 7000, 10000, 15000, 22000, 35000]);
  assert.equal(mascotLevelForAh(0), 0);
  assert.equal(mascotLevelForAh(499), 0);
  assert.equal(mascotLevelForAh(500), 1);
  assert.equal(mascotLevelForAh(34999), 9);
  assert.equal(mascotLevelForAh(35000), 10);
  assert.equal(mascotAhToNextLevel(500), 700);
  assert.equal(mascotAhToNextLevel(35000), null);
});

test('canon: três espécies, poderes exponenciais', () => {
  assert.deepEqual(Object.keys(MASCOT_SPECIES).sort(),
    ['aguia_americana', 'gorila_costas_brancas', 'pastor_alemao']);
  for (const id of Object.keys(MASCOT_SPECIES)) {
    const p1 = mascotPowers(id, 1); const p5 = mascotPowers(id, 5);
    const p10 = mascotPowers(id, 10);
    assert.ok(p10.attack > p5.attack && p5.attack > p1.attack, `${id} dano sobe por nível`);
    assert.ok(p10.defense > p1.defense && p10.aggressiveness > p1.aggressiveness);
  }
  assert.equal(mascotPowers('pastor_alemao', 0), null, 'sem nível, sem mascote');
});

test('canon: doação 50 AH, renova ring sobrevivido ou 25h', () => {
  const t0 = 1_000_000;
  const first = donateCare({ totalAh: 450 }, {}, t0);
  assert.equal(first.accepted, true);
  assert.equal(first.guild.totalAh, 500);
  assert.equal(first.guild.level, 1, '500 AH libera o nível 1');
  assert.equal(MASCOT_DONATION_AH, 50);
  const again = donateCare(first.guild, first.playerState, t0 + 1000);
  assert.equal(again.accepted, false, 'sem renovar, não doa de novo');
  const afterRing = { ...first.playerState, ringsSurvivedSinceDonation: 1 };
  assert.equal(canDonateCare(afterRing, t0 + 1000), true, 'sobreviveu ring, renova');
  assert.equal(canDonateCare(first.playerState, t0 + 25 * 3600 * 1000), true, '25h renova');
  assert.equal(canDonateCare(first.playerState, t0 + 24 * 3600 * 1000), false);
});

test('canon: nome só pelo Alto Líder', () => {
  assert.equal(nameMascot({}, { byRole: 'cabeca_de_prego', name: 'Rex' }).accepted, false);
  const named = nameMascot({}, { byRole: 'alto_lider', name: '  Rex  ' });
  assert.equal(named.accepted, true);
  assert.equal(named.guild.mascotName, 'Rex');
  assert.equal(nameMascot({}, { byRole: 'alto_lider', name: ' ' }).accepted, false);
});

test('canon: Barburhen–Priadus em campo, Arukheea recolhido', () => {
  assert.equal(mascotDeployment('barburhen', 1).deployed, true);
  assert.equal(mascotDeployment('priadus', 10).deployed, true);
  assert.equal(mascotDeployment('barburhen', 0).deployed, false);
  const aru = mascotDeployment('arukheea', 10);
  assert.equal(aru.deployed, false);
  assert.match(aru.reason, /Embaixadora.*Marechal/);
});

test('canon: perfil visual ganha acessórios por nível', () => {
  assert.deepEqual([...mascotProfile(1).accessories], [], 'começa animal normal');
  assert.ok(mascotProfile(5).accessories.length > mascotProfile(2).accessories.length);
  assert.ok(mascotProfile(10).accessories.length >= 9);
  assert.match(mascotProfile(9).presence, /aterr|imponente|manto/i);
  assert.equal(mascotProfile(0), null);
});

test('canon: protege de mascote rival, predador, dedo-duro e flora', () => {
  const hit = mascotIntercept('pastor_alemao', 5, [
    { kind: 'flora' }, { kind: 'dedo_duro' }, { kind: 'mascote_rival' },
  ]);
  assert.equal(hit.threat.kind, 'mascote_rival', 'rival primeiro');
  assert.ok(hit.counterAttack > 0);
  const snitch = mascotIntercept('aguia_americana', 3, [{ kind: 'dedo_duro' }]);
  assert.equal(snitch.signalSuppressed, true, 'dedo-duro não denuncia');
  assert.equal(mascotIntercept('gorila_costas_brancas', 0, [{ kind: 'predador' }]), null);
  assert.equal(mascotIntercept('pastor_alemao', 5, []), null);
});

test('canon Lucas 18:36: tabelas de ataque exatas e movimento', () => {
  assert.deepEqual([...MASCOT_ATTACK_BY_LEVEL.aguia_americana], [2,3,4,5,6,7,8,9,10,15]);
  assert.deepEqual([...MASCOT_ATTACK_BY_LEVEL.gorila_costas_brancas], [2,3,4,5,6,7,8,9,10,15]);
  assert.deepEqual([...MASCOT_ATTACK_BY_LEVEL.pastor_alemao], [1,2,3,4,5,6,7,8,9,12]);
  for (let lv = 1; lv <= 10; lv++) {
    assert.equal(mascotPowers('aguia_americana', lv).attack, MASCOT_ATTACK_BY_LEVEL.aguia_americana[lv-1]);
    assert.equal(mascotPowers('pastor_alemao', lv).attack, MASCOT_ATTACK_BY_LEVEL.pastor_alemao[lv-1]);
  }
  assert.match(MASCOT_SPECIES.aguia_americana.movement.attackStyle, /rasantes/);
  assert.equal(MASCOT_SPECIES.aguia_americana.movement.mode, 'voo');
  assert.match(MASCOT_SPECIES.gorila_costas_brancas.movement.speedClass, /menos veloz/);
  assert.match(MASCOT_SPECIES.gorila_costas_brancas.movement.attackStyle, /mais agressivos/);
  assert.equal(MASCOT_SPECIES.pastor_alemao.movement.speedClass, 'veloz');
  assert.match(MASCOT_SPECIES.pastor_alemao.movement.attackStyle, /menos agressiva/);
  assert.ok(mascotProfile(2).accessories.some((a) => /colete/.test(a)), 'colete no nível 2');
  assert.ok(mascotProfile(10).accessories.some((a) => /ouro/.test(a)), 'ouro no nível 10');
});

test('canon: escolha imutável e retorno em Arukheea por XP no empate', () => {
  const chosen = chooseMascot({}, 'aguia_americana');
  assert.equal(chosen.accepted, true);
  assert.equal(chooseMascot(chosen.guild, 'pastor_alemao').accepted, false, 'não troca');
  assert.equal(chooseMascot({}, 'dragao').accepted, false);
  const ret = arukheeaMascotReturn([
    { playerId: 'a', xp: 100, firstSeventhRingAt: 1000 },
    { playerId: 'b', xp: 250, firstSeventhRingAt: 1000 },
    { playerId: 'c', xp: 999, firstSeventhRingAt: 2000 },
  ]);
  assert.equal(ret.playerId, 'b', 'empate no 7o Ring: maior XP');
  assert.equal(arukheeaMascotReturn([{ playerId: 'x', xp: 1, firstSeventhRingAt: null }]), null);
});

test('canon Lucas 18:41-18:58: distância de alvo e defesa por arma', () => {
  assert.deepEqual([...MASCOT_TARGET_RANGE_M_BY_LEVEL.aguia_americana],[5,10,15,20,25,30,35,40,45,100]);
  assert.deepEqual([...MASCOT_TARGET_RANGE_M_BY_LEVEL.pastor_alemao],[5,10,15,20,25,30,35,40,45,100]);
  assert.deepEqual([...MASCOT_TARGET_RANGE_M_BY_LEVEL.gorila_costas_brancas],[3,5,10,15,20,25,30,35,40,50]);
  assert.equal(mascotTargetRangeM('gorila_costas_brancas',10),50);
  assert.deepEqual([...MASCOT_DEFENSE_LOSS_BY_LEVEL.aguia_americana['9mm']],[15,10,9,8,7,6,5,4,3,2]);
  assert.deepEqual([...MASCOT_DEFENSE_LOSS_BY_LEVEL.pastor_alemao.escopeta],[11,10,9,8,7,6,5,4,3,2]);
  assert.deepEqual([...MASCOT_DEFENSE_LOSS_BY_LEVEL.gorila_costas_brancas.fuzil],[12,11,10,9,8,7,6,5,4,3]);
  assert.equal(mascotDefenseLoss('aguia_americana',10,'fuzil'),4);
  assert.equal(mascotDefenseLoss('aguia_americana',10,'canhao'),null);
  // distância serve p/ atacar e defender: fora do alcance não intercepta
  assert.equal(mascotIntercept('gorila_costas_brancas',1,[{kind:'predador',distanceM:4}]),null);
  assert.ok(mascotIntercept('gorila_costas_brancas',1,[{kind:'predador',distanceM:3}]));
});

import { MASCOT_PANEL_SHEET_BY_LEVEL, mascotPanelSheet, MASCOT_TACTICAL_ROLE } from '../src/game3d/guildMascot3d.js';
test('fichas Lucas 2027-01-01: Gorila/Pastor painel sem sobrescrever exatas', () => {
  assert.equal(mascotPanelSheet('gorila_costas_brancas',10).attack, 515);
  assert.equal(mascotPanelSheet('gorila_costas_brancas',10).role, 'Pancada Terrestre');
  assert.equal(mascotPanelSheet('pastor_alemao',1).attack, 12);
  assert.equal(mascotPanelSheet('pastor_alemao',10).resistance, 1550);
  assert.equal(mascotPanelSheet('aguia_americana',10).attack, 525); assert.equal(mascotPowers('aguia_americana',10).attack, 15, 'painel nao vira dano');
  // rating de painel NAO vira dano: exatas intactas
  assert.equal(mascotPowers('gorila_costas_brancas',10).attack, 15);
  assert.equal(mascotPowers('pastor_alemao',10).attack, 12);
  assert.equal(MASCOT_TACTICAL_ROLE.gorila_costas_brancas, 'tanque provocador');
  for (const id of ['gorila_costas_brancas','pastor_alemao','aguia_americana']) {
    const s = MASCOT_PANEL_SHEET_BY_LEVEL[id];
    assert.equal(s.length, 10);
    for (let i=1;i<10;i++) assert.ok(s[i].attack > s[i-1].attack && s[i].resistance > s[i-1].resistance);
  }
});
