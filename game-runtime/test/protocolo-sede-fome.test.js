// Lucas 2026-12-28 — Protocolo de Sede e Fome por mundo:
// CIGKV não gasta; Barburhen fome -25%/3min sede -25%/4min; Priadus 3/3;
// Ckesalth fome 4min sede 2min; Arukheea fome 2min sede 3min.
// Sede <= 50% reduz velocidade e impede correr; fome <= 50% reduz a
// recuperação e kits só curam 50% do potencial; cantil/ração selecionados
// na Packbag estabilizam o vital correspondente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  VITALS_PROTOCOL, vitalsDrainPerSecond, vitalsStabilized,
  thirstBlocksSprint, hungerRecoveryMul,
} from '../src/game3d/vitalsProtocol3d.js';
import { tickHunger, hungerEffects } from '../src/game3d/hunger3d.js';
import { tickThirst, thirstEffects } from '../src/game3d/thirst3d.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('taxas exatas por mundo: 25 pontos a cada X minutos, CIGKV zero', () => {
  assert.equal(vitalsDrainPerSecond('CIGKV', 'hunger'), 0);
  assert.equal(vitalsDrainPerSecond('CIGKV', 'thirst'), 0);
  const esperado = {
    Barburhen: [3, 4], Priadus: [3, 3], Ckesalth: [4, 2], Arukheea: [2, 3],
  };
  for (const [mundo, [fomeMin, sedeMin]] of Object.entries(esperado)) {
    assert.equal(VITALS_PROTOCOL[mundo].hungerMinutesPer25, fomeMin, `${mundo} fome`);
    assert.equal(VITALS_PROTOCOL[mundo].thirstMinutesPer25, sedeMin, `${mundo} sede`);
    // Em X minutos drena exatamente 25 pontos.
    assert.ok(near(vitalsDrainPerSecond(mundo, 'hunger') * fomeMin * 60, 25), `${mundo} fome 25`);
    assert.ok(near(vitalsDrainPerSecond(mundo, 'thirst') * sedeMin * 60, 25), `${mundo} sede 25`);
  }
  assert.equal(vitalsDrainPerSecond('MundoInventado', 'hunger'), 0, 'desconhecido não inventa gasto');
});

test('tick com taxa do protocolo drena exato, sem multiplicador de sprint', () => {
  const a = { hunger: 100, thirst: 100, alive: true, sprinting: true, sliding: true };
  // Barburhen: 3 min de fome = -25 mesmo sprintando/deslizando.
  tickHunger(a, 180, { drainPerSecond: vitalsDrainPerSecond('Barburhen', 'hunger'), sprinting: true });
  assert.ok(near(a.hunger, 75), `fome ${a.hunger}`);
  // Ckesalth: 2 min de sede = -25.
  tickThirst(a, 120, { drainPerSecond: vitalsDrainPerSecond('Ckesalth', 'thirst'), sprinting: true, arid: true });
  assert.ok(near(a.thirst, 75), `sede ${a.thirst}`);
  // CIGKV: taxa zero, nada drena.
  const b = { hunger: 100, thirst: 100, alive: true };
  tickHunger(b, 600, { drainPerSecond: vitalsDrainPerSecond('CIGKV', 'hunger') });
  tickThirst(b, 600, { drainPerSecond: vitalsDrainPerSecond('CIGKV', 'thirst') });
  assert.equal(b.hunger, 100); assert.equal(b.thirst, 100);
});

test('selecionado estabiliza: cantil congela a sede, ração congela a fome', () => {
  assert.equal(vitalsStabilized('agua', 'thirst'), true);
  assert.equal(vitalsStabilized('agua', 'hunger'), false);
  assert.equal(vitalsStabilized('racao', 'hunger'), true);
  assert.equal(vitalsStabilized('racao', 'thirst'), false);
  assert.equal(vitalsStabilized(null, 'hunger'), false);
  // Lucas 2026-12-29: os dois juntos estabilizam sede E fome.
  assert.equal(vitalsStabilized(['agua', 'racao'], 'thirst'), true);
  assert.equal(vitalsStabilized(['agua', 'racao'], 'hunger'), true);
  const a = { hunger: 80, thirst: 80, alive: true };
  tickThirst(a, 300, {
    drainPerSecond: vitalsDrainPerSecond('Ckesalth', 'thirst'),
    stabilized: vitalsStabilized('agua', 'thirst'),
  });
  assert.equal(a.thirst, 80, 'sede estabilizada não drena');
  tickHunger(a, 300, {
    drainPerSecond: vitalsDrainPerSecond('Arukheea', 'hunger'),
    stabilized: vitalsStabilized('agua', 'hunger'),
  });
  assert.ok(a.hunger < 80, 'fome drena só com o cantil selecionado');
  const both = { hunger: 80, thirst: 80, alive: true };
  tickHunger(both, 300, { drainPerSecond: vitalsDrainPerSecond('Barburhen', 'hunger'), stabilized: vitalsStabilized(['agua', 'racao'], 'hunger') });
  tickThirst(both, 300, { drainPerSecond: vitalsDrainPerSecond('Barburhen', 'thirst'), stabilized: vitalsStabilized(['agua', 'racao'], 'thirst') });
  assert.equal(both.hunger, 80); assert.equal(both.thirst, 80, 'os dois estabilizados não drenam');
});

test('sede em 50% ou abaixo: velocidade reduzida e não corre', () => {
  assert.equal(thirstBlocksSprint(51), false);
  assert.equal(thirstBlocksSprint(50), true);
  assert.equal(thirstBlocksSprint(10), true);
  assert.equal(thirstEffects(51).canSprint, true);
  assert.equal(thirstEffects(50).canSprint, false);
  assert.ok(thirstEffects(50).speedMul <= 0.85, `speed ${thirstEffects(50).speedMul}`);
  assert.equal(thirstEffects(100).speedMul, 1);
  // A trava vive no movimento compartilhado (offline + sala + predição).
  const sim = read('../src/game3d/sim3d.js');
  assert.match(sim, /thirstBlocksSprint\(a\.thirst\)/, 'sprint travado no stepActorMovement');
  const predict = read('../src/game3d/predict3d.js');
  assert.match(predict, /player\.thirst/, 'preditor recebe a sede do snapshot');
});

test('fome em 50% ou abaixo: recuperação e kits a 50% do potencial', () => {
  assert.equal(hungerRecoveryMul(51), 1);
  assert.equal(hungerRecoveryMul(50), 0.5);
  assert.equal(hungerRecoveryMul(0), 0.5);
  assert.equal(hungerEffects(50).healMul, 0.5);
  assert.equal(hungerEffects(80).healMul, 1);
  assert.ok(hungerEffects(50).staminaRegenMul <= 0.5, 'regen de fôlego reduzido');
  // Os três medicamentos passam pelo multiplicador, offline e na sala.
  for (const rel of ['../src/game3d/sim3d.js', '../server/room3d.js']) {
    const src = read(rel);
    for (const item of ['kit', 'bandagem', 'adrenalina']) {
      assert.match(
        src,
        new RegExp(`packbagMedicineHeal\\('${item}', 100\\) \\* hungerRecoveryMul`),
        `${rel} ${item} a 50% com fome baixa`,
      );
    }
  }
});

test('sim e sala consomem a mesma SSOT; sala drena uma vez por tick', () => {
  const sim = read('../src/game3d/sim3d.js');
  assert.match(sim, /vitalsDrainPerSecond\(worldId, 'hunger'\)/);
  assert.match(sim, /vitalsStabilized\(a\.packbagSelected, 'thirst'\)/);
  const room = read('../server/room3d.js');
  assert.match(room, /vitalsDrainPerSecond\(this\.scenario\?\.id, 'hunger'\)/);
  assert.match(room, /vitalsStabilized\(a\.packbagSelected, 'thirst'\)/);
  // O tick de vitais da sala NÃO pode viver no #stepActor (até 3 inputs
  // por tick multiplicariam a taxa): ele fica no tick(dt).
  const stepActor = room.slice(room.indexOf('#stepActor(a, input, dt)'), room.indexOf('#applyAbilityDerivatives'));
  assert.doesNotMatch(stepActor, /tickHunger|tickThirst/, 'sem dreno por input');
  // Restauração da sala unificada com a offline (sem +35 divergente).
  assert.doesNotMatch(room, /cur \+ 35/);
  assert.match(room, /drinkWater\(a, \{ infinite: true \}\)/);
  assert.match(room, /eatFood\(a, \{ infinite: true \}\)/);
});
