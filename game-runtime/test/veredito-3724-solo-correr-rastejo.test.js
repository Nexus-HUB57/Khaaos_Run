// Khaaos Run — veredito G100 BUILD 3724d26 (2026-12-18 22:35 BRT).
// Lucas: "Solo ainda marcado" (grade em retrato no Terminal), "Esquecemos
// o botão de correr", Packbag legal (manter), "o rastejar ainda está
// transformando o avatar em fantasma".
// Causas demonstradas:
// 1. Solo: a gramática do setor Terminal desenhava juntas de laje em
//    GRADE reta de 6 m (fract(krXZ/6) no shader, escurecendo 20%) — o
//    canvas tileável da #604 não era a marca; era a grade do shader.
// 2. Correr: a #604 tirou o botão e deixou sprint só no joystick no
//    limite; touch.sprint já estava ligado no input, faltava o botão.
// 3. Fantasma: poseProne gira a raiz -1.22 rad (o corpo já deita: quadril
//    de ~0,95 m cai p/ ~0,32 m) E ainda descia o quadril -.55 m — dupla
//    queda: quadril a ~0,14 m, tronco enterrado no terreno, só fragmentos
//    acima do solo (fantasma). Procedural usa quadril a 0,30 m.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('solo sem grade: shader do Terminal não desenha junta reta de laje', () => {
  const mat = read('../src/game3d/materials3d.js');
  const sector = mat.slice(mat.indexOf('export function applySectorGround'));
  assert.doesNotMatch(sector, /fract\(krXZ \/ 6\.0\)|krSlab|krJoint/,
    'grade reta de 6 m fora do shader (marca no solo do veredito)');
  assert.match(sector, /krW_terminal/, 'setor Terminal continua com identidade própria');
});

test('correr volta aos essenciais e a Packbag fica', () => {
  const html = read('../index.html');
  const actions = html.slice(html.indexOf('class="touch-actions"'),
    html.indexOf('</div>', html.indexOf('class="touch-actions"')));
  assert.match(actions, /data-key="sprint"/, 'botão CORRER sempre visível');
  assert.match(actions, /CORRER/, 'rótulo CORRER legível');
  assert.match(actions, /id="packbagBtn"/, 'Packbag mantida (aprovada)');
  for (const key of ['ads', 'jump', 'fire']) { // Recolher saiu do cluster (Lucas 2026-12-21): aviso contextual
    assert.match(actions, new RegExp(`data-key="${key}"`), `essencial ${key} mantido`);
  }
  assert.doesNotMatch(actions, /data-key="interact"/, 'sem botão Recolher no cluster');
  assert.match(html, /id="interactPrompt"/, 'aviso contextual de recolher mantido');
  const main = read('../src/game3d/main3d.js');
  assert.match(main, /touch\.sprint/, 'input touch.sprint ligado na sim');
});

test('rastejo sem fantasma: quadril deitado acima do terreno', () => {
  const hum = read('../src/game3d/humanoid3d.js');
  const prone = hum.slice(hum.indexOf('function poseProne'), hum.indexOf('function poseKnocked'));
  const rot = Number(prone.match(/root\.rotation\.x = -([\d.]+)/)[1]);
  const drop = Number(prone.match(/addRootVec\(entry, 'hips', 0, -([\d.]+)/)[1]);
  // quadril em pé ~0,95 m; raiz girada deita o corpo, drop desce antes
  const hipWorldY = (0.95 - drop) * Math.cos(rot);
  assert.ok(hipWorldY >= 0.22 && hipWorldY <= 0.42,
    `quadril deitado a ${hipWorldY.toFixed(2)} m (nem enterrado/fantasma, nem flutuando)`);
});
