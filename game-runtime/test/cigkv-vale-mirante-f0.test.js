// Khaaos Run — Vale + Mirante do CIGKV, F0: encaixe provado por teste.
// Regras de Lucas (2026-12-18): subidas só Sul/Leste; Norte/Oeste
// penhascos; bandeira KR no alto; primeiro quadro protegido.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VALE_MIRANTE_PLAN as P, valeHeightAt, maxSlopeDeg,
} from '../src/game3d/valeMirantePlan.js';

test('F0 vale: fundo, platô do Hub e mirante nas alturas do desenho', () => {
  assert.ok(Math.abs(valeHeightAt(60, 40) - P.vale.floorY) < 0.1, 'fundo do vale −7 m');
  assert.equal(valeHeightAt(0, 0), 0, 'Hub/base militar permanece y=0');
  assert.equal(valeHeightAt(P.mirante.x, P.mirante.z), P.mirante.y, 'mirante +7 m');
  assert.equal(P.mirante.y - P.vale.floorY, 14, 'mirante 14 m acima do fundo');
  assert.equal(valeHeightAt(0, 335), 0, 'spawn canônico fora da depressão');
});

test('F0 vale: rotas Sul e Leste caminháveis (≤22°), sem terceira rota', () => {
  assert.ok(maxSlopeDeg(0, 150, 0, -88) <= 22, `Sul ${maxSlopeDeg(0, 150, 0, -88).toFixed(1)}°`);
  assert.ok(maxSlopeDeg(140, -88, 0, -88) <= 22, `Leste ${maxSlopeDeg(140, -88, 0, -88).toFixed(1)}°`);
});

test('F0 vale: Norte e Oeste são penhascos honestos (>40°, gramática barra >29°)', () => {
  // Correção areia-movediça: face contínua ~47° (era salto descontínuo
  // >60° que a malha triangulava por cima do jogador); a gramática de
  // inclinação da sim (0,55 ≈ 29°) barra a subida em qualquer velocidade.
  assert.ok(maxSlopeDeg(0, -160, 0, -88) > 40, `Norte ${maxSlopeDeg(0, -160, 0, -88).toFixed(1)}°`);
  assert.ok(maxSlopeDeg(-140, -88, 0, -88) > 40, `Oeste ${maxSlopeDeg(-140, -88, 0, -88).toFixed(1)}°`);
  assert.ok(maxSlopeDeg(-100, -160, 0, -88) > 40, 'diagonal NO também não sobe');
});

test('F0 vale: bandeira KR no alto, legível do spawn sem ocluir o pouso', () => {
  assert.equal(valeHeightAt(P.flag.x, P.flag.z), P.flag.baseY, 'base da bandeira no platô');
  assert.ok(P.flag.topY > P.mirante.y, 'topo acima do mirante');
  // Do spawn (0,335) olhando p/ o centro (−Z): bandeira no eixo, longe
  // do quadro de pouso (tanque/Hummer/barris a ~35 m) — destino, não muro.
  const dist = Math.hypot(P.flag.x - 0, P.flag.z - 335);
  assert.ok(dist > 400, `bandeira a ${Math.round(dist)} m do spawn`);
  const offAxis = Math.atan2(Math.abs(P.flag.x), 335 - P.flag.z) * 180 / Math.PI;
  assert.ok(offAxis < 2, `bandeira a ${offAxis.toFixed(1)}° do eixo do olhar`);
});

test('F0 vale: orçamento medido declarado, margem honesta p/ F1/F2', () => {
  const b = P.budget;
  assert.equal(b.lowSceneTris + b.glbTris + b.margin, b.ceiling, 'conta fecha no teto');
  assert.ok(b.margin < b.structureTargetTris,
    'margem atual não financia a estrutura: F1/F2 exigem financiamento declarado');
  assert.equal(b.maxNewPointLights, 0, 'zero PointLight novo');
});
