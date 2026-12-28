// Lucas 2026-12-28 20:19 (G100, CIGKV paisagem): "Packbag ainda
// estática ... faca e Kravmaga não acionam ... não desferem golpes ...
// Equipamentos laranjas ... sinais que deveriam ser pop-up pequeno,
// aparecer e sair, mas a informação fica constante, grande e
// atrapalhando". Causas provadas: toque sem feedback visual imediato;
// tocar na faca já equipada só re-equipava; swing sem arco de braço/arma
// (só som/kick) e sala online sem evento meleeSwing; equipamento BASE
// (colete/mochila/capacete) pintado pela cor do operativo; aviso final
// do resgate derivado do relógio inteiro (30 s constante e grande);
// "SEM MUNIÇÃO" com faca equipada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  rescueCountdownAlertAt, rescueCountdownWarningAt, RESCUE_COUNTDOWN_ALERT,
} from '../src/game3d/extraction3d.js';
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
const { createOperative } = await import('../src/game3d/entities3d.js');

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const hud = read('../src/game3d/hud3d.js');
const main = read('../src/game3d/main3d.js');
const entities = read('../src/game3d/entities3d.js');
const humanoid = read('../src/game3d/humanoid3d.js');
const room = read('../server/room3d.js');
const styles = read('../src/game3d/styles3d.css');

test('popup resgate: texto pequeno aparece 3 s e sai; pulso/sirene ficam', () => {
  assert.equal(RESCUE_COUNTDOWN_ALERT.seconds, 3);
  assert.equal(rescueCountdownAlertAt(31), null);
  assert.equal(rescueCountdownAlertAt(30)?.id, 'rescue-final-30');
  assert.equal(rescueCountdownAlertAt(27.1)?.id, 'rescue-final-30');
  assert.equal(rescueCountdownAlertAt(27), null, 'some depois de 3 s');
  assert.equal(rescueCountdownAlertAt(21), null, 'foto do Lucas: 21 s sem popup constante');
  assert.equal(rescueCountdownAlertAt(10)?.id, 'rescue-final-10');
  assert.equal(rescueCountdownAlertAt(7), null);
  assert.equal(rescueCountdownAlertAt(0), null);
  // Pulso vermelho/sirene seguem a janela canônica inteira.
  assert.equal(rescueCountdownWarningAt(21).flash, true);
  assert.equal(rescueCountdownWarningAt(9).siren, true);
  assert.match(hud, /rescueCountdownAlertAt\(ext\?\.remaining\)/);
  assert.doesNotMatch(hud, /warning\.flash\s*\?\s*\{ id: warning\.siren/);
  // Pequeno de verdade no CSS.
  assert.match(styles, /\.rescue-alert \{[^}]*max-width: min\(72vw, 340px\)/s);
  assert.match(styles, /\.rescue-alert strong \{[^}]*font-size: clamp\(13px, 3\.4vw, 17px\)/s);
});

test('Packbag: toque acende a figura na hora (não é estática)', () => {
  assert.match(hud, /btn\.classList\?\.add\('pressed'\)/);
  assert.match(styles, /button\.packbag-qg-item\.pressed \{ transform: scale\(\.94\)/);
});

test('faca/Kravmaga já equipadas: toque na Packbag desfere o golpe', () => {
  assert.match(main, /weaponId === 'faca' \|\| weaponId === 'kravmaga'/);
  assert.match(main, /this\.meleeTapPending = true/);
  assert.match(main, /touch\.fire \|\| !!this\.meleeTapPending/);
  assert.match(main, /this\.meleeTapPending = false/);
});

test('golpe visível: arco no corpo procedural, no GLB e em 1ª pessoa', () => {
  assert.match(entities, /meleeSwing = null/);
  assert.match(entities, /parts\.armR\.shoulder\.rotation\.y \+= -\.85 \* sweep/);
  assert.match(humanoid, /meleeSwing = null/);
  assert.match(humanoid, /tx \+= -\.34 \* sweep/);
  assert.match(humanoid, /if \(!options\.melee\) poseLeftHandSupport/);
  assert.match(main, /meleeSwing: meleeSwingPhase/);
  assert.match(main, /firstPersonRig\.rotation\.z \+= -\.55 \* sweep/);
  assert.match(main, /this\.meleeSwingT = 0\.3/);
});

test('sala online emite meleeSwing mesmo sem alvo (paridade offline)', () => {
  assert.match(room, /#emitTo\(a\.id, 'meleeSwing'/);
});

test('equipamento base sóbrio: operativo laranja não veste laranja', () => {
  const orange = '#ff7a00';
  const { group } = createOperative({ vest: orange, variant: 'OP_TEST_LARANJA' });
  const hexes = [];
  group.traverse((node) => {
    if (node.isMesh && node.material?.color) {
      hexes.push({ name: node.name || '', hex: `#${node.material.color.getHexString()}` });
    }
  });
  assert.ok(hexes.length > 20, 'operativo tem meshes');
  const pack = hexes.filter((m) => m.name.startsWith('pack_'));
  assert.ok(pack.length >= 3, 'mochila base presente');
  for (const m of pack) assert.notEqual(m.hex, orange, `${m.name} sem laranja`);
  assert.match(entities, /const equipmentM = M\('#23262b'/);
  assert.match(entities, /vestMesh = softBox\([^)]*equipmentM/);
  assert.match(entities, /const pack = softBox\([^)]*equipmentM/);
  assert.match(entities, /vestM: equipmentM/);
  // Visual segue o nível escolhido na Packbag.
  assert.match(main, /vest: a\.defenseLevels\?\.colete \?\? a\.gear\.vest/);
  assert.match(main, /helmet: a\.defenseLevels\?\.capacete \?\? a\.gear\.helmet/);
});

test('faca equipada: sem "SEM MUNIÇÃO", botão vira GOLPEAR', () => {
  assert.match(hud, /const meleeWeapon = w\?\.category === 'melee'/);
  assert.match(hud, /meleeWeapon \? 'GOLPEAR' : 'ATIRAR'/);
  assert.match(hud, /toggle\('visible', !meleeWeapon && \(reloading \|\| magEmpty\)\)/);
});
