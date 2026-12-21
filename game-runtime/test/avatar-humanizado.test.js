// Avatar humanizado — veredito Lucas 2026-12-15 ("cadê ele", "100% Roblox").
// Causa demonstrada por sonda: deitado, só o tronco girava horizontal —
// quadril fixo a .84 m e pernas-pilar em pé (corpo quebrado na cintura);
// agachado, quadril fixo e pé flutuando a .38 m; postura trocava em snap.
// HUD em retrato duplicava chips e cobria minimapa/painel da arma.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData() { return { data: new Uint8ClampedArray(4).fill(128) }; },
  putImageData() {},
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}
const { createOperative, animateOperative } = await import('../src/game3d/entities3d.js');

function settled(pose, frames = 120) {
  const op = createOperative({});
  for (let i = 0; i < frames; i++) {
    animateOperative(op.parts, { t: i / 60, dt: 1 / 60, phase: i / 60 * 8, ...pose });
  }
  op.group.updateMatrixWorld(true);
  const wp = (o) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return v; };
  return { op, wp };
}

test('deitado é corpo inteiro no chão: cabeça à frente, pés atrás, nada em pé', () => {
  const { op, wp } = settled({ prone: true });
  const head = wp(op.parts.head), hip = wp(op.parts.legL.hip);
  const knee = wp(op.parts.legL.knee), foot = wp(op.parts.legL.foot);
  assert.ok(hip.y < .45, `quadril deitado baixo sem enterrar (y=${hip.y.toFixed(2)}, antes .84)`);
  assert.ok(knee.y < .38 && foot.y < .28, 'pernas rentes ao chão sem enterrar, não pilares');
  assert.ok(head.z < -.3 && foot.z > .6, 'corpo em linha: cabeça −Z, pés +Z');
  assert.ok(head.y > foot.y, 'cabeça erguida sobre os cotovelos');
  assert.ok(op.parts.pelvis.position.y < .45, 'pelve acompanha o corpo');
});

test('agachado desce o quadril e mantém o pé no chão', () => {
  const { op, wp } = settled({ crouch: true });
  assert.ok(wp(op.parts.legL.hip).y < .65, 'quadril desce no agachamento');
  assert.ok(wp(op.parts.legL.foot).y < .2, `pé no chão (y=${wp(op.parts.legL.foot).y.toFixed(2)}, antes .38)`);
  assert.ok(wp(op.parts.head).y < 1.45, 'silhueta agachada abaixo da em pé (1.68)');
});

test('postura é transição suave, nunca snap de um frame', () => {
  const op = createOperative({});
  animateOperative(op.parts, { t: 0, dt: 1 / 60, prone: true });
  const hipY1 = op.parts.legL.hip.position.y;
  assert.ok(hipY1 < .84 && hipY1 > .3, `1º frame já desce sem teleportar (y=${hipY1.toFixed(2)})`);
  const op2 = createOperative({});
  animateOperative(op2.parts, { t: 0, dt: 1 / 60, crouch: true });
  assert.ok(op2.parts.torso.position.y < 1.22 && op2.parts.torso.position.y > .88,
    'tronco agacha em transição, não em snap');
});

test('rastejo alterna joelhos em contrafase (empurrão legível)', () => {
  const knees = [];
  const op = createOperative({});
  for (let i = 0; i < 240; i++) {
    animateOperative(op.parts, { t: i / 60, dt: 1 / 60, phase: i / 60 * 8, prone: true, speedNorm: .38 });
    if (i > 120) knees.push(op.parts.legL.knee.rotation.x - op.parts.legR.knee.rotation.x);
  }
  assert.ok(Math.max(...knees) > .3 && Math.min(...knees) < -.3,
    'joelhos alternam dos dois lados (contrafase, não pernas travadas)');
});

test('HUD retrato sem duplicação nem sobreposição (contrato CSS)', () => {
  const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');
  const portrait = css.slice(css.indexOf('@media (max-width: 700px)'));
  assert.match(portrait, /\.weapon-panel \.throwables-row, \.weapon-panel \.ability-chip \{ display: none; \}/,
    'chips duplicados somem em retrato');
  assert.match(portrait, /\.touch-actions \{[^}]*bottom: 132px/, 'cluster acima do painel da arma');
  assert.match(portrait, /\.minimap-frame canvas \{ width: 88px/, 'minimapa menor, fora do cluster');
  assert.match(css, /\.tbtn\[data-count\]::after/, 'contagem vive no botão circular');
});
