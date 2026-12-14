// Khaaos Run — guarda anti-chiado da ambiência (2026-12-11).
//
// Relato ao vivo: "chiado junto com a música de fundo" nos mundos.
// Auditoria offline (OfflineAudioContext, 4 s/mundo, RMS por banda):
//   Barburhen: energia >6 kHz a -0,9 dB do total — a chuva era chiado
//   branco puro (bandpass largo 3,2 kHz Q .35 + sizzle ácido HP 6,2 kHz
//   com ganho .5, base .34), RMS da ambiência -15,7 dB ≈ nível da música.
//   Ckesalth: areia HP 5,2 kHz → HF a -4,3 dB do total.
//   Arukheea: chuva → HF a -6,2 dB. Priadus: insetos base .17 → -17 dB.
// Fix: corpo grave da chuva (lowpass) + patter estreito, tetos de
// submix agudo (AMBIENCE_HISS_GUARD) e bases menores. Pós-fix medido:
//   Barburhen HF -11,8 dB rel (chuva solo HF -34,6 dB, -18 dB),
//   Ckesalth -14,3, Arukheea -23,3, Priadus -21,7, CIGKV -22,2.
// Esta guarda trava os parâmetros que produziram o chiado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AMBIENCE_HISS_GUARD, WORLD_AMBIENCE } from '../src/game3d/ambience3d.js';

test('anti-chiado: tetos dos submixes agudos (sizzle ácido e areia)', () => {
  assert.ok(AMBIENCE_HISS_GUARD.acidSizzle <= .05, `acidSizzle ${AMBIENCE_HISS_GUARD.acidSizzle} (equalizado #518)`);
  assert.ok(AMBIENCE_HISS_GUARD.sand <= .12, `sand ${AMBIENCE_HISS_GUARD.sand}`);
});

test('anti-chiado: bases das camadas de ruído agudo sob o teto medido', () => {
  assert.ok(WORLD_AMBIENCE.Barburhen.layers.rain.base <= .15, 'base W1 equalizada (#518)');
  assert.ok(WORLD_AMBIENCE.Arukheea.layers.rain.base <= .12);
  assert.ok(WORLD_AMBIENCE.Priadus.layers.insects.base <= .10);
  for (const [world, profile] of Object.entries(WORLD_AMBIENCE)) {
    const rain = profile.layers.rain;
    if (rain) assert.ok(rain.base <= .22, `${world} rain base ${rain.base}`);
    const insects = profile.layers.insects;
    if (insects) assert.ok(insects.base <= .10, `${world} insects base ${insects.base}`);
  }
});
