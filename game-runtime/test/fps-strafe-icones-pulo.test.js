// Lucas 2026-12-21 (veredito G100 BUILD c66b500): falta botão de
// Primeira Pessoa no celular; correndo para o lado o avatar anda de
// lado sem virar; balanço dos braços precisa ser real e sincronizado
// com a passada; ícones confusos — reformulação: Packbag (mochila),
// Correr (>>>), Agachar/Rastejar (personagem agachado com arma em
// punho), Tiro (fogo), Mira (alvo), Pulo (personagem pulando ^^^),
// sem Recolher (o aviso contextual de tocar na tela basta), todos
// brancos com 75% de opacidade ao entorno do mapa redondo sem
// moldura quadrada, do lado direito da tela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { advanceGait, newGait, bodyYawStep, armSwingForGait } from '../src/game3d/gait.js';
import { humanGaitPose } from '../src/game3d/humanoid3d.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');

test('strafe: sem mirar o corpo vira para a direção do movimento; mirando segue a mira', () => {
  const g = newGait();
  advanceGait(g, { x: 0, z: 0, dt: 1 / 60 });
  // correndo para +x (lado direito de quem encara -z): moveYaw = -90°
  advanceGait(g, { x: 0.12, z: 0, dt: 1 / 60 });
  assert.ok(Math.abs(g.moveYaw - (-Math.PI / 2)) < 1e-6, `moveYaw=${g.moveYaw}`);
  let body = 0;
  for (let i = 0; i < 90; i++) body = bodyYawStep(body, { aimYaw: 0, moveYaw: g.moveYaw, speedNorm: 1, aiming: false, dt: 1 / 60 });
  assert.ok(Math.abs(body - (-Math.PI / 2)) < 0.05, `corpo virado p/ o lado: ${body}`);
  // mirando (ADS/tiro): corpo volta/seguindo a mira, passada lateral
  for (let i = 0; i < 90; i++) body = bodyYawStep(body, { aimYaw: 0, moveYaw: g.moveYaw, speedNorm: 1, aiming: true, dt: 1 / 60 });
  assert.ok(Math.abs(body) < 0.05, `mirando corpo na mira: ${body}`);
  // parado: corpo na mira (nunca gira sozinho)
  body = bodyYawStep(0.3, { aimYaw: 0, moveYaw: g.moveYaw, speedNorm: 0, aiming: false, dt: 1 / 60 });
  assert.ok(body < 0.3 && body > 0, 'parado converge p/ mira');
  assert.match(main, /bodyYawStep/, 'main3d usa a gramática do corpo');
});

test('braços: balanço real em contrafase com a passada, menor mirando', () => {
  const a = armSwingForGait({ phase: Math.PI / 2, speedNorm: 1.2, ads: false, sprintK: 1 });
  const b = armSwingForGait({ phase: 3 * Math.PI / 2, speedNorm: 1.2, ads: false, sprintK: 1 });
  assert.ok(Math.abs(a.shoulderR) > 0.12, `amplitude real no sprint: ${a.shoulderR}`);
  assert.ok(Math.sign(a.shoulderR) === -Math.sign(b.shoulderR), 'contrafase com a passada');
  assert.ok(Math.sign(a.shoulderL) === -Math.sign(a.shoulderR), 'braços em oposição');
  assert.ok(Math.abs(a.elbowR) > 0.03, 'cotovelo acompanha com atraso');
  const ads = armSwingForGait({ phase: Math.PI / 2, speedNorm: 0.6, ads: true, sprintK: 0 });
  assert.ok(Math.abs(ads.shoulderR) < Math.abs(a.shoulderR) * 0.5, 'mirando o balanço encolhe');
  const idle = armSwingForGait({ phase: Math.PI / 2, speedNorm: 0, ads: false, sprintK: 0 });
  assert.equal(idle.shoulderR, 0, 'parado sem balanço fantasma');
  // rig GLB armado também balança (antes: zero quando armado)
  const armed = humanGaitPose({ phase: Math.PI / 2, sn: 1.1, t: 0, locomotion: 1, armed: true });
  assert.ok(Math.abs(armed.armSwingL) > 0.04 && Math.abs(armed.armSwingR) > 0.04,
    `GLB armado balança: ${armed.armSwingL}/${armed.armSwingR}`);
});

test('HUD: botão de primeira pessoa tocável no celular, estado legível', () => {
  assert.match(html, /class="tbtn view" id="viewBtn"/, 'viewBtn é botão redondo do lado direito');
  assert.match(html, /data-view-icon="fps"/, 'ícone 1ª pessoa');
  assert.match(html, /data-view-icon="tps"/, 'ícone 3ª pessoa');
  assert.doesNotMatch(css, /#gfxBtn, #mapBtn, #viewBtn \{ display: none; \}/,
    'viewBtn não some no toque');
});

test('HUD: ícones do Lucas — mochila, corrida, agachado c/ arma, fuzil, alvo, salto, sem Recolher', () => {
  const cluster = html.slice(html.indexOf('touch-actions'), html.indexOf('packbagPanel'));
  assert.match(cluster, /id="packbagBtn"/, 'Packbag mochila');
  assert.match(cluster, /data-key="sprint"[^>]*>.*data-icon="run"/s, 'Correr personagem em corrida (redesenho 19:44)');
  assert.match(cluster, /id="postureBtn"/, 'Agachar/Rastejar');
  assert.match(cluster, /data-posture-icon="crouch"[^>]*>.*<path/s, 'personagem agachado');
  assert.match(cluster, /data-key="fire"[^>]*>.*data-fire-icon="gun".*<svg class="kr-icon"/s, 'Tiro fuzil SVG (🔥 saiu 2026-12-29)');
  assert.match(cluster, /data-fire-icon="melee"/, 'Golpe faca SVG');
  assert.ok(!cluster.includes('🔥'), 'nenhum emoji no cluster touch');
  assert.match(cluster, /data-key="ads"/, 'Mira alvo');
  assert.match(cluster, /data-key="jump"[^>]*>.*data-icon="jump"/s, 'Pulo personagem em salto (redesenho 19:44)');
  assert.doesNotMatch(cluster, /data-key="interact"/, 'sem botão Recolher no cluster');
  assert.match(html, /id="interactPrompt"/, 'aviso contextual de tocar na tela fica');
});

test('HUD: mapa redondo sem moldura quadrada à direita; ícones brancos 75%', () => {
  assert.match(css, /\.minimap-frame \{[^}]*border-radius: 50%/s, 'mapa redondo');
  assert.match(css, /\.minimap-frame canvas \{[^}]*border-radius: 50%/s, 'canvas recortado redondo');
  assert.doesNotMatch(css, /\.map-corner \{ top: 38px; left: 6px; \}/, 'mapa não vai p/ esquerda em paisagem');
  assert.doesNotMatch(css, /\.map-corner \{ left: calc\(6px/, 'mapa fica à direita também c/ safe-area');
  assert.match(css, /\.tbtn \{[^}]*color: rgba\(255,255,255,\.75\)/s, 'ícones brancos 75%');
  // tela circular (19:44): anel ao redor do mapa no centro, sem grid
  assert.match(css, /\.touch-actions, \.map-corner \{[^}]*width: var\(--ring-size\)/s,
    'mapa no centro do anel, lado direito');
  assert.match(html.slice(html.indexOf('touch-actions'), html.indexOf('packbagPanel')),
    /id="viewBtn"/, 'vista no anel ao redor do mapa');
});
