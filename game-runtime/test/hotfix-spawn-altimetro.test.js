// Khaaos Run — Hotfix spawn/altímetro — o jogo mergeado não era jogável por
// mais de ~30 s (reteste ao vivo no celular do Lucas, 2026-12-07 18:58–19:06):
// o jogador "nascia fora da zona segura" e morria em 25–33 s; o altímetro
// lia "000 m" na queda livre; a tela lavava de branco ao andar para o norte.
//
// Cada teste ancora um fato da reprodução empírica (sim real / buildScene):
// o salto de porta em CIGKV-3D-01 pousa DENTRO do anel e sem dano nos
// primeiros 60 s (a morte de 25–33 s NÃO se reproduz em main atual — ver
// Docs/Hotfix_Spawn_Altimetro.md); o primeiro dano de anel emite o
// diagnóstico 'ringOutside' com pose/raio (para fechar o diagnóstico ao
// vivo); a holowall da vitrine saiu do corredor de marcha e continua
// visível; o feed não rotula mais combate bot-vs-bot como "RING".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildScene, fogDensityFor } from '../src/game3d/world3d.js';
import { getWorldLayout, KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';

const DT = 1 / 30;
const step = (sim, seconds, input = {}) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step({ ...DEFAULT_INPUT, ...input }, DT);
};
// createOperative usa canvas 2D (texturas) — mesmo stub dos testes de marcos
const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}
const fogFactor = (d) => 1 - Math.exp(-((fogDensityFor('CIGKV') * d) ** 2)); // Fase 12 — densidade real do mundo (0,00116)
const SPAWN = SCENARIOS.CIGKV.playerSpawn; // (0, 335)

// câmera do olhar inicial: olho no spawn, yaw 0 (de frente para o centro, -Z)
function spawnFrustum() {
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);
  cam.position.set(SPAWN.x, 1.62, SPAWN.z);
  cam.lookAt(SPAWN.x, 1.62, SPAWN.z - 40);
  cam.updateMatrixWorld(true);
  const frustum = new THREE.Frustum();
  frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  return frustum;
}

const simSrc = readFileSync(new URL('../src/game3d/sim3d.js', import.meta.url), 'utf8');
const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
const hudSrc = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');

// ══════════════════════════════════════════════════════════════════════════
// 1. SPAWN — o salto de porta pousa DENTRO do anel, sem dano nos 1ºs 60 s
// ══════════════════════════════════════════════════════════════════════════

test('Hotfix spawn: desembarque na parada em CIGKV-3D-01 dentro do anel e sem dano de anel nos primeiros 60 s', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 0 });
  sim.start('rush');
  step(sim, 9);
  assert.equal(sim.doorJump(), false, 'sem salto controlado (Lucas, 2026-12-29)');
  step(sim, 8); // parada do vagão 0 (16 s) → desembarque pela porta
  assert.equal(sim.player.trainOnboard, false, 'desembarcou na parada');
  const p = sim.player;
  assert.equal(p.onGround, true, 'jogador no chão após o salto');
  const dist = Math.hypot(p.x - sim.ring.x, p.z - sim.ring.z);
  assert.ok(dist <= 365, `pouso a ${dist.toFixed(1)} m do centro (≤365 m, clamp safeJumpPose do CIGKV 5×)`);
  assert.ok(dist <= sim.ring.radius, `pouso a ${dist.toFixed(1)} m DENTRO do anel inicial (r=${sim.ring.radius} m)`);
  // CIGKV-3D-01 sorteia acidente a bordo: sem salto, o dano é do evento Zu —
  // o que este teste prova é dano de ANEL zero, não vida cheia.
  assert.equal(sim.zuEvent.kind, 'acidente');
  const lifeAposZu = p.life;
  assert.equal(lifeAposZu, 100 - sim.zuEvent.damageVL, 'só o evento Zu a bordo (95)');
  // parado, sem bots: 60 s de combate (desbloqueio aos 31 s + 38 s de zona)
  step(sim, 60);
  assert.equal(p.alive, true, 'vivo após 60 s parado');
  assert.equal(p.life, lifeAposZu, `sem dano de anel parado no pouso (vida ${p.life})`);
  const ringEvents = sim.consumeEvents().filter((e) => e.type === 'ringOutside');
  assert.equal(ringEvents.length, 0, 'nenhum diagnóstico ringOutside — não houve dano de anel');
});

test('Hotfix spawn: diagnóstico ringOutside dispara 1× com pose/dist/raio quando o jogador está fora do anel', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 0 });
  sim.start('rush');
  step(sim, 17); // desembarque na parada do vagão 0
  assert.equal(sim.player.trainOnboard, false);
  step(sim, 17); // zona aos ~169,7 m (raio Fase 12: 380 m)
  sim.consumeEvents(); // limpa o histórico
  // Reteste 08-12 — o desbloqueio (31 s) RENOVA o escudo de pouso por 15 s,
  // então aos ~34 s o jogador ainda está protegido: zera o escudo aqui para
  // observar o dano de anel (o teste é sobre o DIAGNÓSTICO ringOutside, não
  // sobre o escudo — a expiração natural já é coberta pelos testes T68).
  sim.player.zuShieldT = 0;
  const p = sim.player;
  p.x = 390; p.z = 0; // fora do anel (390 m > 380 m)
  step(sim, 1);
  const events = sim.consumeEvents().filter((e) => e.type === 'ringOutside');
  assert.equal(events.length, 1, 'ringOutside emitido 1× no 1º segundo fora do anel');
  const e = events[0];
  assert.equal(e.x, 390, 'pose real registrada (x=390)');
  assert.equal(e.z, 0, 'pose real registrada (z=0)');
  assert.ok(e.dist > e.ringR, `dist ${e.dist} m > raio ${e.ringR} m (fora do anel)`);
  assert.ok(e.ringR >= 370 && e.ringR <= 381, `raio do anel registrado (${e.ringR} m)`);
  assert.ok(e.ringDps >= 1, `dps do anel registrado (${e.ringDps})`);
  assert.ok(p.life < 100, `dano de anel aplicado (vida ${p.life})`);
  step(sim, 5); // continua fora — o diagnóstico não repete
  const again = sim.consumeEvents().filter((ev) => ev.type === 'ringOutside');
  assert.equal(again.length, 0, 'ringOutside não repete (1ª ocorrência por partida)');
});

// ══════════════════════════════════════════════════════════════════════════
// 2. TELA BRANCA — holowall fora do corredor de marcha, ainda visível
// ══════════════════════════════════════════════════════════════════════════

test('Hotfix tela branca: holowall da vitrine fora do corredor spawn→centro e visível do spawn', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'high');
  scene.updateMatrixWorld(true);
  const holo = scene.getObjectByName('cigkv-vitrine-holowall');
  assert.ok(holo, 'holowall da vitrine presente');
  assert.equal(holo.position.x, -16, 'holowall em x=-16 (era -2, no meio do corredor)');
  assert.equal(holo.position.z, 269, 'holowall em z=269 (era 84; Fase 12 desliza a vitrine com o spawn)');
  // o corredor é a reta x=0 do spawn (0,335) ao centro; a holowall tem
  // 12 m de largura — a borda mais próxima fica a ~10 m do caminho.
  const halfWidth = 6;
  const clearOfPath = Math.abs(holo.position.x) - halfWidth;
  assert.ok(clearOfPath >= 8, `borda da holowall a ${clearOfPath.toFixed(1)} m do corredor (≥8 m)`);
  const d = Math.hypot(holo.position.x - SPAWN.x, holo.position.z - SPAWN.z);
  assert.ok(d <= 100, `holowall a ${d.toFixed(1)} m do spawn (≤100 m)`);
  assert.ok(fogFactor(d) < 0.1, `holowall: névoa ${(100 * fogFactor(d)).toFixed(1)}% (<10%)`);
  const frustum = spawnFrustum();
  let inFrustum = false;
  holo.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (frustum.intersectsObject(o)) inFrustum = true;
  });
  assert.ok(inFrustum, 'holowall dentro do frustum do olhar inicial (yaw 0)');
  // nada mais da vitrine se moveu
  const ring = scene.getObjectByName('cigkv-vitrine-ring');
  assert.deepEqual([ring.position.x, ring.position.z], [-25, 261], 'anel da vitrine parado');
});

// ══════════════════════════════════════════════════════════════════════════
// 3. FEED — o autor da morte viaja até o HUD (contrato de código)
// ══════════════════════════════════════════════════════════════════════════

test('Hotfix feed: sim emite botKill/botKnockFeed com kind e autor; main usa o autor', () => {
  assert.match(simSrc, /emit\('botKill',\s*\{\s*target:\s*bot\.name,\s*kind,/, 'botKill carrega kind');
  assert.match(simSrc, /by:\s*this\.bots\.find\(\(b\) => b\.id === ownerId\)\?\.name \?\? null/, 'botKill/botKnockFeed carregam o NOME do autor (null quando é o mundo)');
  assert.match(mainSrc, /e\.by \?\? \(e\.kind === 'quantum' \? 'ANOMALIA' : 'RING'\)/, 'feed mostra o autor quando há, senão a fonte pelo kind');
  assert.match(mainSrc, /e\.kind === 'quantum' \? 'ANOMALIA' : 'RING'/, 'ternário de paridade world-killer preservado');
  // Reteste 09-12 — o texto do banner mudou de casa: shieldStatusText
  // (hud3d.js) compõe o banner e updateTrainHud (main3d.js) o exibe.
  assert.match(hudSrc, /DENTRO DA ZONA SEGURA/, 'banner do escudo distingue dentro/fora do anel');
  assert.match(mainSrc, /shieldStatusText\(/, 'updateTrainHud usa shieldStatusText para o banner do escudo');
  assert.match(simSrc, /emit\('ringOutside'/, 'diagnóstico ringOutside existe na sim');
});
