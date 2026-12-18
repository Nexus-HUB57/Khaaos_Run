// Khaaos Run — guarda da TELA PRETA com HUD vivo (2026-12-18, G100).
//
// Incidente (Lucas, BUILD 6be658c, retrato): HUD completo na tela
// (topbar, comandos, vitais, arma), minimapa vazio e o mundo 100%
// preto/roxo (--bg). Causa demonstrada: o bloco de opacidade do pátio
// de extração (#587) caiu dentro de applyGearVisuals(), onde `ext`
// não é declarado — ReferenceError a cada frame no loop(), ANTES de
// renderer.render(). O requestAnimationFrame já estava agendado e a
// sim já tinha dado o passo, então o jogo "vivia" sem desenhar nada;
// hud.update() também ficava depois do throw (minimapa vazio).
//
// Contrato guardado aqui:
//  1. applyGearVisuals() executa sem lançar e aplica o gear (corpo
//     real extraído da fonte, `this` falso — sem DOM/WebGL).
//  2. O bloco do pátio (extractionBeam/Disc/Flag) mora em
//     syncExtraction(), onde `ext` existe e o pátio já foi criado.
//  3. No loop(), o render continua depois dos syncs (ordem viva).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const main3d = readFileSync(resolve(here, '../src/game3d/main3d.js'), 'utf8');

function methodBody(name) {
  const m = main3d.match(new RegExp(`\\n  ${name}\\(\\) \\{([\\s\\S]*?)\\n  \\}\\n`));
  assert.ok(m, `método ${name} encontrado em main3d.js`);
  return m[1];
}

test('tela preta: applyGearVisuals executa sem lançar e aplica o gear', () => {
  const body = methodBody('applyGearVisuals');
  assert.ok(!/\bext\?\./.test(body), 'applyGearVisuals não referencia `ext` (não declarado ali)');
  assert.ok(!body.includes('extractionPad'), 'applyGearVisuals não toca no pátio de extração');
  const applied = [];
  const fn = new Function('applyOperativeGear', 'syncHumanoidGear', body);
  const fake = {
    sim: { player: { id: 'player', gear: { vest: 1, helmet: 0, pack: 2 } }, bots: [] },
    playerOp: { parts: { userData: {} } },
    botOps: new Map(),
    extractionPad: null,
    extractionDrones: new Map(),
    scene: { remove() {} },
  };
  fn.call(fake, (parts, gear) => applied.push(gear), () => {});
  assert.equal(applied.length, 1, 'gear do jogador aplicado uma vez');
  assert.equal(fake.playerOp.parts.userData.gearSig, '1.0.2');
});

test('tela preta: bloco do pátio mora em syncExtraction, com ext declarado', () => {
  const body = methodBody('syncExtraction');
  assert.ok(body.includes('const ext = this.sim.extraction'), 'ext declarado em syncExtraction');
  for (const name of ['extractionBeam', 'extractionDisc', 'extractionFlag']) {
    assert.ok(body.includes(name), `${name} sincronizado em syncExtraction`);
  }
  const padAt = body.indexOf('this.extractionPad = pad');
  const beamAt = body.indexOf("getObjectByName('extractionBeam')");
  assert.ok(padAt >= 0 && beamAt > padAt, 'pátio criado antes de ler beam/disc/flag');
});

test('tela preta: loop renderiza depois dos syncs (ordem viva)', () => {
  const loop = methodBody('loop');
  const gearAt = loop.indexOf('this.applyGearVisuals()');
  const renderAt = loop.indexOf('this.renderer.render(this.scene, this.camera)');
  assert.ok(gearAt >= 0 && renderAt > gearAt, 'render depois de applyGearVisuals no loop');
});
