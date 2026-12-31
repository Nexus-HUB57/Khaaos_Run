// Mascotes de Guilda — cânone Lucas 2026-12-31 (gated, SSOT pura).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MASCOT_LEVEL_AH, MASCOT_DONATION_AH, MASCOT_SPECIES,
  mascotLevelForAh, mascotAhToNextLevel, mascotPowers, mascotProfile,
  canDonateCare, donateCare, nameMascot, mascotDeployment, mascotIntercept,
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
    assert.ok(p5.attack > p1.attack * 3, `${id} cresce forte até o 5`);
    assert.ok(p10.attack > p5.attack * 3, `${id} exponencial até o 10`);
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
