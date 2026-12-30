// Khaaos Run — correção montanha + HUD clean (veredito G100 2026-12-18).
//
// Lucas: "tá lá ... mas o terreno é de areia movediça rs ... fui
// engolido e o HUD ainda tá poluído".
//
// Causa demonstrada do afundamento (medição na main 872b7a8):
// 1. valeHeightAt era DESCONTÍNUA na borda dos corredores Sul/Leste:
//    em (7,-59) valia +5,11 m e em (7,1,-59) −5,34 m — salto de
//    10,45 m em 0,1 m. A malha visual (patch ~6,6 m/célula + malha
//    global ~29 m/célula por baixo) triangulava por cima do suporte
//    analítico: até 6,27 m (patch) / 8,77 m (global) acima dos pés.
// 2. O suporte lia a função analítica, não a superfície triangulada
//    que o olho vê — pés e desenho discordavam por metros.
// 3. O bloqueio de penhasco era por passo (>STEP_UP/tick): agachado
//    (passo curto) subia a face Norte/Oeste devagar.
//
// Correção pinada aqui: relevo contínuo (ombros angulares Sul/Leste),
// suporte = triangulação do patch (valeSurfaceHeightAt, mesma grade
// em todos os tiers), malha global sem faces sob o patch, gramática
// de inclinação independente de velocidade e HUD clean de Lucas
// (sem nome de música, mapa mínimo, comandos harmoniosos).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  VALE_F1_PLAN as F, valeHeightAt, valeSurfaceHeightAt,
} from '../src/game3d/valeMirantePlan.js';
import { buildTerrain, buildValeTerrainPatch, terrainHeightAt } from '../src/game3d/terrain3d.js';
import { getWorldLayout, stepActorMovement, groundHeightAt } from '../src/game3d/sim3d.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
  bezierCurveTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

const layout = getWorldLayout('555', 'CIGKV');
const world = {
  colliders: layout.colliders, floors: layout.floors,
  size: layout.size, scenarioId: 'CIGKV',
};

test('montanha: relevo contínuo — sem salto na borda das rotas', () => {
  const lines = [
    [0, -59, 30, -59],   // atravessa a borda leste do corredor Sul
    [50, -70, 50, -100], // atravessa a borda norte da trilha Leste
    [-30, -88, 30, -88], // atravessa o mirante de oeste a leste
    [0, -125, 0, -40],   // face norte → platô → rampa sul
    [-40, -70, 40, -70], // ombro sudeste inteiro
  ];
  for (const [x0, z0, x1, z1] of lines) {
    let prev = valeHeightAt(x0, z0);
    for (let i = 1; i <= 3000; i++) {
      const t = i / 3000;
      const h = valeHeightAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
      assert.ok(Math.abs(h - prev) < 0.2,
        `salto de ${Math.abs(h - prev).toFixed(2)} m em (${(x0 + (x1 - x0) * t).toFixed(1)},${(z0 + (z1 - z0) * t).toFixed(1)})`);
      prev = h;
    }
  }
});

test('montanha: suporte é a superfície triangulada que o olho vê', () => {
  const patch = buildValeTerrainPatch({ id: 'CIGKV' }, 'low');
  const pos = patch.geometry.attributes.position;
  const idx = patch.geometry.index.array;
  // centroide de cada face: suporte == plano do triângulo (sem o +0,02
  // de viés visual do patch sobre a malha global)
  for (let f = 0; f < idx.length; f += 3) {
    let cx = 0, cz = 0, cy = 0;
    for (let k = 0; k < 3; k++) {
      cx += pos.getX(idx[f + k]); cz += pos.getZ(idx[f + k]); cy += pos.getY(idx[f + k]);
    }
    cx /= 3; cz /= 3; cy /= 3;
    assert.ok(Math.abs(valeSurfaceHeightAt(cx, cz) - (cy - 0.02)) < 1e-5, // Float32 da geometria
      `face (${cx.toFixed(1)},${cz.toFixed(1)}): suporte ${valeSurfaceHeightAt(cx, cz)} ≠ visual ${cy - 0.02}`);
  }
  // sim e ancoragem leem a mesma superfície
  for (const [x, z] of [[7.2, -59], [13, -70], [50, -82], [0, -110], [6, -49]]) {
    assert.equal(groundHeightAt(world, x, z), valeSurfaceHeightAt(x, z));
    assert.ok(Math.abs(terrainHeightAt(x, z, 'CIGKV') - valeSurfaceHeightAt(x, z)) < 0.001);
  }
  assert.equal(valeSurfaceHeightAt(0, 335), 0, 'spawn intacto fora do patch');
  assert.ok(Math.abs(valeSurfaceHeightAt(0, -88) - 7) < 0.05, 'platô do mirante +7 m');
});

test('montanha: malha global não triangula por cima do patch', () => {
  const ground = buildTerrain({ id: 'CIGKV' }, { segments: F.financing.horizonLowTo });
  const pos = ground.geometry.attributes.position;
  const idx = ground.geometry.index.array;
  const R = F.patch;
  let facesInside = 0;
  for (let f = 0; f < idx.length; f += 3) {
    const inside = [0, 1, 2].every((k) => {
      const x = pos.getX(idx[f + k]), z = pos.getZ(idx[f + k]);
      return x > R.minX && x < R.maxX && z > R.minZ && z < R.maxZ;
    });
    if (inside) facesInside++;
  }
  assert.equal(facesInside, 0, 'nenhuma face global inteira sob o patch do vale');
});

test('montanha: penhasco bloqueia em qualquer velocidade (agachado incluso)', () => {
  const actorAt = (x, z) => ({
    x, z, y: groundHeightAt(world, x, z), vy: 0, yaw: 0,
    speed: 5.2, stamina: 100, onGround: true, alive: true,
  });
  const walk = (a, dx, dy, seconds, input = {}) => {
    for (let t = 0; t < seconds * 60; t++) {
      stepActorMovement(a, { dx, dy, ...input }, 1 / 60, world);
    }
    return a;
  };
  const north = walk(actorAt(0, -160), 0, 1, 60, { crouch: true });
  assert.ok(north.y < 2.5 && north.z < -104, `Norte agachado bloqueado (y=${north.y.toFixed(2)}, z=${north.z.toFixed(1)})`);
  const west = walk(actorAt(-60, -88), 1, 0, 60, { crouch: true });
  assert.ok(west.y < 2.5 && west.x < -16, `Oeste agachado bloqueado (y=${west.y.toFixed(2)}, x=${west.x.toFixed(1)})`);
  // e as rotas seguem subindo andando (sem sprint, sem salto)
  const south = walk(actorAt(6, 150), 0, -1, 44);
  assert.ok(south.y > 6.5 && south.z < -72, `Sul andando sobe (y=${south.y.toFixed(2)}, z=${south.z.toFixed(1)})`);
  const east = walk(actorAt(140, -88), -1, 0, 27);
  assert.ok(east.y > 6.5 && east.x < 16, `Leste andando sobe (y=${east.y.toFixed(2)}, x=${east.x.toFixed(1)})`);
});

test('HUD clean: sem nome de música, mapa mínimo, comandos harmoniosos', () => {
  const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const cleanAt = css.lastIndexOf('.now-playing { display: none; }');
  assert.ok(cleanAt > css.indexOf('.now-playing {'),
    'bloco clean DEPOIS da regra base da música (cascata não ressuscita o nome)');
  const clean = css.slice(cleanAt);
  assert.match(clean, /\.now-playing \{ display: none; \}/, 'nome da música fora da tela de jogo');
  assert.match(clean, /\.brand, \.seed-box, \.operator-chip \{ display: none; \}/,
    'topbar touch sem marca/seed/operativo');
  assert.match(clean, /\.minimap-frame canvas \{ width: 72px; height: 72px; \}/,
    'mapa mínimo em paisagem');
  assert.match(clean, /\.minimap-frame canvas \{ width: 88px; height: 88px; \}/,
    'mapa mínimo em retrato');
  assert.match(clean, /\.tbtn small \{ display: none; \}/, 'comandos só ícone (postura mantém estado)');
  // Lucas 2026-12-28: as quatro referências sempre no painel — sede/fome
  // não somem mais quando cheias (lado a lado em .vitals-pair).
  assert.doesNotMatch(clean, /\.vitality-row\.(hunger|thirst):not\(\.low\) \{ display: none; \}/,
    'fome/sede nunca somem do painel');
  assert.match(clean, /\.vitals-pair \{ gap: 5px; \}/, 'sede/fome lado a lado');
  assert.match(clean, /\.weapon-icon, \.attach-strip, \.mythic-stage, \.weapon-swap-hint \{ display: none; \}/,
    'arma = munição + nome, sem enfeite');
});
