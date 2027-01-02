// Registry de mascotes derivado da SSOT + guards de payload (gated).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  derivedMascotRegistry, mascotRegistryEntry, mascotMaterialForLevel,
  validateMascotRegistryPayload, validateForge3dManifestPayload,
} from '../src/game3d/guildMascotRegistry3d.js';

test('derivado: AH, rating e tabelas exatas vem da SSOT, sem copia', () => {
  const reg = derivedMascotRegistry();
  assert.deepEqual(Object.keys(reg).sort(),
    ['aguia_americana', 'gorila_costas_brancas', 'pastor_alemao']);
  const pastor10 = reg.pastor_alemao[9];
  assert.equal(pastor10.ahThreshold, 35000);
  assert.deepEqual({ ...pastor10.panelRating },
    { attack: 500, defense: 470, resistance: 1550, kind: 'panel-rating-not-gameplay' });
  // Rating nao e dano: dano exato do Pastor N10 e 12 de vitalidade.
  assert.equal(pastor10.exact.attackVitality, 12);
  assert.equal(pastor10.exact.targetRangeM, 100);
  assert.equal(reg.gorila_costas_brancas[9].exact.attackVitality, 15);
  assert.equal(reg.gorila_costas_brancas[9].exact.targetRangeM, 50);
  assert.equal(reg.aguia_americana[0].exact.defenseLossByWeapon['9mm'], 15);
  assert.equal(reg.aguia_americana[9].displayName, 'Águia de Cabeça Branca');
});

test('material por nivel: natural, prata N9, ouro puro N10', () => {
  assert.equal(mascotMaterialForLevel(1), 'natural');
  assert.equal(mascotMaterialForLevel(8), 'natural');
  assert.equal(mascotMaterialForLevel(9), 'silver_chrome');
  assert.equal(mascotMaterialForLevel(10), 'pure_gold_pbr');
  assert.equal(mascotMaterialForLevel(0), null);
});

test('gates abertos nao somem: Garra em jogador, plumagem, raios', () => {
  const eagle8 = mascotRegistryEntry('aguia_americana', 8);
  assert.ok(eagle8.gates.some((g) => g.includes('jogadores') && g.includes('15 s')));
  assert.ok(mascotRegistryEntry('aguia_americana', 6).gates.some((g) => g.includes('plumagem')));
  assert.ok(mascotRegistryEntry('aguia_americana', 10).gates.some((g) => g.includes('120 m')));
  assert.equal(mascotRegistryEntry('bald_eagle', 1), null, 'id externo nao e canonico');
  assert.equal(mascotRegistryEntry('pastor_alemao', 11), null);
});

test('guard: registry derivado passa; divergente monotonico falha', () => {
  assert.equal(validateMascotRegistryPayload(derivedMascotRegistry()).ok, true);
  const drift = JSON.parse(JSON.stringify(derivedMascotRegistry()));
  drift.pastor_alemao[9].panelRating.attack = 501; // continua monotonico
  const bad = validateMascotRegistryPayload(drift);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.includes('rating')));
});

test('guard: sem tabelas exatas, com massa ou sem gate da Garra falha', () => {
  const noExact = JSON.parse(JSON.stringify(derivedMascotRegistry()));
  delete noExact.gorila_costas_brancas[0].exact;
  assert.equal(validateMascotRegistryPayload(noExact).ok, false);
  const mass = JSON.parse(JSON.stringify(derivedMascotRegistry()));
  mass.gorila_costas_brancas[0].physics = { mass: 150 };
  assert.ok(validateMascotRegistryPayload(mass).errors.some((e) => e.includes('massa')));
  const noGate = JSON.parse(JSON.stringify(derivedMascotRegistry()));
  noGate.aguia_americana[7].gates = ['area-controle gated'];
  assert.ok(validateMascotRegistryPayload(noGate).errors.some((e) => e.includes('Garra')));
  assert.equal(validateMascotRegistryPayload(null).ok, false);
  assert.equal(validateMascotRegistryPayload({ bald_eagle: [] }).ok, false);
});

test('guard manifest: ready false honesto passa, ready sem hash falha', () => {
  assert.equal(validateForge3dManifestPayload(
    { schema: 1, mascots: { shepherd: { ready: false, assets: {}, audit: { warnings: [] } } } },
  ).ok, true);
  const sha = 'a'.repeat(64);
  assert.equal(validateForge3dManifestPayload({
    schema: 1,
    mascots: { shepherd: { ready: true, assets: { web_lod1: { url: `/assets/models/mascots/shepherd/shepherd_lod1.${sha.slice(0, 12)}.glb`, sha256: sha } } } },
  }).ok, true);
  assert.equal(validateForge3dManifestPayload({
    schema: 1,
    mascots: { shepherd: { ready: true, assets: { web_lod1: { url: '/assets/mascots/shepherd/shepherd_LOD1.glb?v=abc', sha256: sha } } } },
  }).ok, false, 'query ?v= nao qualifica immutable');
  assert.equal(validateForge3dManifestPayload(null).ok, false);
  assert.equal(validateForge3dManifestPayload({ schema: 1, mascots: { dragon: { ready: false } } }).ok, false);
});
