// Khaaos Run — lanterna do Packbag (Lucas, 2026-12-18 noite):
// "Devemos criar o botão lanterna no Packbag... para que em ambiente
// escuro ele tenha um feixe de luz iluminando a sua frente... num
// perímetro triangular."
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  FLASHLIGHT, FLASHLIGHT_COST, FLASHLIGHT_HOTKEY,
  createFlashlight, flashlightFootprintM, flashlightForward,
} from '../src/game3d/flashlight3d.js';
import { PERF_BUDGETS } from '../src/game3d/perfBudget3d.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('lanterna nasce desligada e invisível: custo zero no Low', () => {
  const fl = createFlashlight({ THREE });
  assert.equal(fl.on, false);
  assert.equal(fl.group.visible, false, 'desligada não submete draw nem luz');
  assert.equal(fl.update({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }), false);
  assert.equal(fl.group.visible, false);
});

test('feixe triangular: spotlight real sem sombra + cone dentro do teto', () => {
  const fl = createFlashlight({ THREE });
  assert.equal(fl.spot.isSpotLight, true, 'luz real, não só desenho');
  assert.equal(fl.spot.castShadow, false, 'sem shadow map em nenhum preset');
  assert.equal(fl.spot.distance, FLASHLIGHT.rangeM);
  assert.equal(fl.spot.angle, FLASHLIGHT.halfAngleRad);
  const tris = fl.cone.geometry.index.count / 3;
  assert.equal(tris, FLASHLIGHT_COST.triangles);
  assert.ok(FLASHLIGHT_COST.drawCalls <= 1 && FLASHLIGHT_COST.lights <= 1
    && FLASHLIGHT_COST.shadowMaps === 0, 'custo estrutural mínimo');
  // margem da Fase 11: o feixe cabe em qualquer mundo Low sem re-pin
  for (const [world, b] of Object.entries(PERF_BUDGETS)) {
    assert.ok(FLASHLIGHT_COST.triangles < b.low.triangles * 0.001,
      `${world}: cone é <0,1% do teto Low de tris`);
  }
  // perímetro triangular legível no fim do alcance (~17 m de largura)
  const foot = flashlightFootprintM();
  assert.ok(foot > 14 && foot < 20, `footprint ${foot.toFixed(1)} m`);
  // cone não bloqueia câmera nem escreve profundidade (não vira parede)
  assert.equal(fl.cone.userData.noCamBlock, true);
  assert.equal(fl.cone.material.depthWrite, false);
  assert.equal(fl.cone.material.blending, THREE.AdditiveBlending);
});

test('toggle + update: feixe segue o olhar do jogador', () => {
  const fl = createFlashlight({ THREE });
  assert.equal(fl.toggle(), true);
  // yaw 0 = olhar p/ -Z (convenção da câmera): alvo à frente, cone idem
  assert.equal(fl.update({ x: 10, y: 2, z: 20, yaw: 0, pitch: 0 }), true);
  assert.equal(fl.group.visible, true);
  assert.ok(fl.group.position.z < 20.4 && fl.group.position.x > 10,
    'origem no ombro direito, um passo à frente do corpo');
  assert.ok(Math.abs(fl.spot.target.position.z + FLASHLIGHT.rangeM) < 1e-6,
    'alvo do spotlight a rangeM à frente');
  const axis = new THREE.Vector3(0, -1, 0).applyQuaternion(fl.cone.quaternion);
  assert.ok(axis.z < -0.999, `cone aponta p/ -Z (${axis.z})`);
  // virar 90° (yaw -PI/2 = olhar p/ +X): alvo e cone acompanham
  fl.update({ x: 10, y: 2, z: 20, yaw: -Math.PI / 2, pitch: 0 });
  assert.ok(fl.spot.target.position.x > FLASHLIGHT.rangeM - 1e-6);
  const axis2 = new THREE.Vector3(0, -1, 0).applyQuaternion(fl.cone.quaternion);
  assert.ok(axis2.x > 0.999, `cone aponta p/ +X (${axis2.x})`);
  // mirar p/ baixo inclina o feixe (pitch entra na direção)
  const down = flashlightForward(0, -0.5);
  assert.ok(down.y < -0.47 && down.z < -0.87);
  // morto/espectador: feixe some sem perder o estado; revive volta
  assert.equal(fl.update({ x: 10, y: 2, z: 20, yaw: 0, pitch: 0, alive: false }), false);
  assert.equal(fl.group.visible, false);
  assert.equal(fl.on, true, 'estado do botão preservado');
  assert.equal(fl.toggle(), false);
  assert.equal(fl.group.visible, false);
});

test('botão lanterna vive no Packbag, com estado claro e tecla L', () => {
  const html = read('../index.html');
  const pack = html.slice(html.indexOf('id="packbagPanel"'));
  assert.match(pack, /id="packbagColdreItems"/, 'coldre dentro do Packbag');
  // Lucas 2026-12-27: lanterna constante em figura no coldre,
  // renderizada pelo HUD (sem escrita nem ícone), estado acessível.
  const hudSrc = read('../src/game3d/hud3d.js');
  assert.match(hudSrc, /id="flashlightBtn" data-packbag-item="lanterna" aria-pressed=/,
    'botão lanterna em figura dentro do Packbag');
  assert.match(hudSrc, /figure\('lanterna'\)/, 'figura real da lanterna');
  assert.doesNotMatch(hudSrc.slice(hudSrc.indexOf('flashlightBtn') - 120, hudSrc.indexOf('flashlightBtn') + 160),
    /data-key=/, 'toggle não é hold (sem data-key)');
  const actions = html.slice(html.indexOf('class="touch-actions"'),
    html.indexOf('</div>', html.indexOf('class="touch-actions"')));
  assert.doesNotMatch(actions, /flashlightBtn/,
    'fora da tela de combate (essenciais do #604 intactos)');
  const hud = read('../src/game3d/hud3d.js');
  assert.match(hud, /flashlightBtn/, 'hud liga o botão');
  assert.match(hud, /setFlashlightUI/, 'hud reflete o estado');
  assert.match(hud, /aria-pressed/, 'estado acessível');
  const css = read('../src/game3d/styles3d.css');
  assert.match(css, /\.flashlight-btn\.on/, 'brilho de acesa');
  const main = read('../src/game3d/main3d.js');
  assert.match(main, /createFlashlight/, 'main cria a lanterna');
  assert.match(main, /toggleFlashlight/, 'main alterna');
  assert.match(main, /FLASHLIGHT_HOTKEY/, 'tecla do desktop ligada');
  assert.equal(FLASHLIGHT_HOTKEY, 'l');
  const chunks = JSON.parse(read('../vite.game-chunks.json'));
  assert.equal(chunks['flashlight3d.js'], 'game-pack-00',
    'módulo novo registrado no chunk (sem ciclo)');
});
