// Comboio de caminhões de guerra — temas por mundo (derivação, sem hex novo).
// O comboio NÃO inventa cor: veste o tema do mundo já existente em
// zuTrainTheme.js (o mesmo do trem) — carcaça, lituraria, stripe, luz e
// marcador do lugar do jogador derivam do tema; o resto é equipamento ZU
// fixo (aço militar, base neutra dos operativos).
import test from 'node:test';
import assert from 'node:assert/strict';

import * as THREE from 'three';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import { resolveTrainTheme, ZU_TRAIN_THEMES } from '../src/shared/zuTrainTheme.js';
import { convoyDressing, convoyNameFor, convoyRadioFor, CONVOY_NAMES, CONVOY_RADIO } from '../src/shared/zuConvoy.js';
import { shade } from '../src/shared/zuInterior.js';
import { ZU_CONVOY } from '../src/shared/zuConvoy.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };

const makeScene = () => new THREE.Scene();
const collect = (root) => {
  const out = [];
  root.traverse((o) => out.push(o));
  return out;
};
const dispose = (ride) => { ride?.dispose(); };

// ---------- 1. temas derivados ----------

test('temas: Ckesalth e Arukheea derivam do tema do trem (nenhum hex inventado)', () => {
  const ck = resolveTrainTheme('Ckesalth');
  assert.equal(ck.body, 0xe8d9a8, 'Ckesalth: areia pálida');
  assert.equal(ck.livery, 0x9a4a1a, 'Ckesalth: ferrugem de refinaria');
  assert.equal(ck.stripe, 0xff6a00, 'Ckesalth: laranja-chama');
  assert.equal(ck.seatPlayer, 0x9a4a1a);
  assert.equal(ck.interiorLight, 0xfff2d8, 'Ckesalth: branco de meio-dia');
  const ar = resolveTrainTheme('Arukheea');
  assert.equal(ar.body, 0x0e2a3a, 'Arukheea: azul-marinho do porto');
  assert.equal(ar.livery, 0x8a6a3a, 'Arukheea: palha queimada');
  assert.equal(ar.stripe, 0xc22e12, 'Arukheea: vermelho de óleo em chamas');
  assert.equal(ar.seatPlayer, 0x8a6a3a);
  assert.equal(ar.interiorLight, 0xd8e2e8, 'Arukheea: luz fria de fim de tarde');
  // os temas do comboio SÃO os temas do trem (mesma fonte, sem cópia)
  assert.equal(ck, ZU_TRAIN_THEMES.CKESALTH);
  assert.equal(ar, ZU_TRAIN_THEMES.ARUKHEEA);
  assert.notEqual(ck.body, ar.body, 'mundos com identidade distinta');
});

test('dressing: convoyDressing deriva do tema — painel, ripas, acento, luz, marcador', () => {
  for (const id of ['Ckesalth', 'Arukheea']) {
    const t = resolveTrainTheme(id);
    const d = convoyDressing(t);
    assert.equal(d.panel, shade(t.body, 0.42), `${id}: painel = carcaça escurecida`);
    assert.equal(d.benchSlat, shade(t.body, 0.55), `${id}: ripas na cor do tema`);
    assert.equal(d.benchMetal, 0x4a4f57, `${id}: banco de aço militar FIXO (equipamento ZU)`);
    assert.equal(d.accent, t.livery, `${id}: acento = lituraria do mundo`);
    assert.equal(d.livery, t.livery, `${id}: lona enrolada na lituraria`);
    assert.equal(d.stripe, t.stripe, `${id}: faixa = stripe do mundo`);
    assert.equal(d.playerMarker, t.seatPlayer, `${id}: marcador do jogador = seatPlayer`);
    assert.equal(d.light, t.interiorLight, `${id}: luz = interiorLight do mundo`);
    assert.equal(d.smoke, t.interiorLight, `${id}: fumaça do evento na luz do mundo`);
    assert.equal(d.dirt, shade(t.body, 0.55), `${id}: faixa de terra batida escurecida`);
    assert.equal(d.convoyName, CONVOY_NAMES[id], `${id}: nome do comboio`);
  }
  // sem tema → default CIGKV (o comboio nunca quebra a construção)
  const d0 = convoyDressing(null);
  assert.equal(d0.worldId, 'CIGKV');
  assert.equal(d0.benchMetal, 0x4a4f57);
});

test('nomes e rádio: o comboio fala por mundo (spec §6), sem "vagão"', () => {
  assert.equal(convoyNameFor('Ckesalth'), 'Comboio de expedição no deserto');
  assert.equal(convoyNameFor('Arukheea'), 'Comboio de suprimento do porto');
  assert.equal(convoyNameFor('Barburhen'), 'Comboio do Zu', 'mundo sem comboio: nome genérico');
  for (const id of ['Ckesalth', 'Arukheea']) {
    const radio = convoyRadioFor(id);
    assert.equal(radio, CONVOY_RADIO[id]);
    assert.ok(radio.includes('carroceria'), `${id}: rádio fala em carroceria`);
    assert.ok(radio.includes('lateral'), `${id}: rádio fala em desembarque pela lateral na parada`);
    assert.ok(!radio.includes('vagão') && !radio.includes('porta'), `${id}: rádio sem vocabulário do trem`);
  }
});

// ---------- 2. ConvoyRide veste o tema ----------

test('ConvoyRide: materiais por mundo — carcaça, lituraria, stripe e marcador do jogador', () => {
  const rides = [];
  try {
    for (const id of ['Ckesalth', 'Arukheea']) {
      const scene = makeScene();
      const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: id, operativeCount: 20 });
      rides.push({ id, ride, scene });
      const t = resolveTrainTheme(id);
      // carcaça do caminhão = body do mundo; lona = livery; faixa = stripe
      // (cores de MATERIAL — os coletores do veículo não usam instanceColor)
      assert.equal(ride.collectors.cab.material.color.getHex(), t.body, `${id}: cabine na carcaça do mundo`);
      assert.equal(ride.collectors.canvasRoll.material.color.getHex(), t.livery, `${id}: lona na lituraria do mundo`);
      assert.equal(ride.collectors.stripe.material.color.getHex(), t.stripe, `${id}: faixa no stripe do mundo`);
      // marcador do lugar do jogador = seatPlayer do mundo (instanceColor)
      const c = new THREE.Color();
      ride.collectors.benchMarker.getColorAt(0, c);
      assert.equal(c.getHex(), t.seatPlayer, `${id}: lugar do jogador marcado com seatPlayer`);
      // base dos operativos NEUTRA (o bug da #462 não volta: nunca a
      // carcaça do mundo). Upgrade avatares (2026-12-14): base neutra
      // clara 0xa7aeb8 e FOSCA (tecido/colete — o aço metálico 0x8f97a3
      // metal .82 lia como tubo de boneco).
      assert.equal(ride.collectors.torso.material.color.getHex(), 0xa7aeb8, `${id}: base do operativo neutra, não tingida`);
      assert.ok(ride.collectors.torso.material.metalness <= .1, `${id}: tronco fosco, não metálico`);
      assert.notEqual(ride.collectors.torso.material.color.getHex(), t.body, `${id}: torso não herda a carcaça`);
      // holowall ciano do CIGKV NÃO aparece no comboio
      const all = collect(ride.group);
      const hasCyan = all.some((o) => o.isInstancedMesh && o.material?.color?.getHex?.() === 0x00e5ff);
      assert.equal(hasCyan, false, `${id}: sem holowall ciano no comboio`);
    }
    // mesmo orçamento de draw calls nos dois mundos
    const counts = rides.map(({ ride }) => collect(ride.group).length);
    assert.equal(counts[0], counts[1], 'mesma cena nos dois mundos');
  } finally {
    rides.forEach(({ ride }) => dispose(ride));
  }
});

test('ConvoyRide: sem tema explícito, resolve o tema do mundo (não cai no default CIGKV)', () => {
  const scene = makeScene();
  const ride = new ConvoyRide({ scene, route: ROUTE, startAt: 0, worldId: 'Arukheea', operativeCount: 1 });
  try {
    assert.equal(ride.theme.worldId, 'Arukheea');
    assert.equal(ride.dressing.convoyName, 'Comboio de suprimento do porto');
    assert.equal(ride.collectors.cab.material.color.getHex(), 0x0e2a3a, 'Arukheea: cabine azul-marinho, não cinza CIGKV');
  } finally {
    dispose(ride);
  }
});
