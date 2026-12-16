// T74-opt T02 — contrato do PÓS-PROCESSO verde-ácido (DOCX W1: chuva ácida
// canônica, ACID_RAIN F42). O comportamento E2E é pinado pelo probe do smoke
// (flags.acidTint no browser); aqui pinamos o CONTRATO de código: uniforms do
// grade, lerp de 1,5 s, API setAcidTint e a ativação no clima canônico do W1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const postfxSrc = readFileSync(new URL('../src/game3d/postfx3d.js', import.meta.url), 'utf8');
const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');

test('T02 — GradeShader tem uniforms uAcid + uAcidColor #8fbf3f', () => {
  assert.match(postfxSrc, /uAcid:\s*\{\s*value:\s*0\s*\}/);
  assert.match(postfxSrc, /uAcidColor:\s*\{\s*value:\s*new THREE\.Color\('#8fbf3f'\)\s*\}/);
  assert.match(postfxSrc, /uniform float uAcid/);
  assert.match(postfxSrc, /uniform vec3 uAcidColor/);
});

test('T02 — fragment shader aplica tint + vinheta que fecha + fogGain', () => {
  // vinheta ganha fechamento proporcional ao ácido
  assert.match(postfxSrc, /uVignette \+ uAcid \* 0\.10/);
  // mancha esverdeada multiplicativa
  assert.match(postfxSrc, /c\.rgb \* uAcidColor \+ vec3\(0\.015, 0\.045, 0\.010\)/);
  // fogGain: escuros sobem para o verde (1.0 - l)
  assert.match(postfxSrc, /uAcidColor \* 0\.55, uAcid \* 0\.10 \* \(1\.0 - l\)/);
});

test('T02 — lerp linear de 1,5 s in/out via acidTarget', () => {
  assert.match(postfxSrc, /let acidTarget = 0/);
  assert.match(postfxSrc, /dt \/ 1\.5/);
});

test('T02 — API pública setAcidTint + leitura acidTintActive', () => {
  assert.match(postfxSrc, /setAcidTint\(on\)\s*\{\s*acidTarget = on \? 1 : 0/);
  assert.match(postfxSrc, /get acidTintActive/);
});

test('T02 — main3d liga o tint só na área de risco (veredito #518) e publica flag', () => {
  // Dentro da safe zone o céu é limpo também no grade: o tint segue a
  // exposição à chuva ácida calculada no updateRing, não nasce ligado.
  assert.match(mainSrc, /acidRainExposureAt\(px, pz, r\)/);
  assert.match(mainSrc, /this\.post\?\.setAcidTint\(tintOn\)/);
  assert.match(mainSrc, /acidTint = tintOn/);
  assert.match(mainSrc, /Barburhen/);
});
