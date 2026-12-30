// Khaaos Run — chama procedural (Lucas 2026-12-29: "chamas Roblox" fora).
// Cone emissivo liso / plano liso aditivo / emoji 🔥 no botão de tiro
// liam brinquedo. Contrato: flame3d (3 planos cruzados fundidos em 1 draw,
// shader de línguas com gradiente branco-amarelo→laranja→vermelho
// transparente, aditivo, depthWrite off) aplicado no trem (planos lisos),
// nos heróis de Ckesalth (lagoa/flare/tocha/fogueira/chaminé), nos cones
// m.fire dos districts e nos braseiros/barril de Priadus/Arukheea —
// nomes, userData.flame, escala e flicker dos animadores preservados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createFlame, updateFlame, FLAME_PLANES } from '../src/game3d/flame3d.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('flame3d: 3 planos cruzados fundidos, aditivo, sem depthWrite', () => {
  const flame = createFlame({ radius: 1.4, height: 5, name: 'x-flame', phase: 2.4 });
  assert.equal(flame.name, 'x-flame', 'nome preservado');
  assert.equal(FLAME_PLANES, 3);
  assert.equal(flame.userData.flame.planes, 3, '3 planos cruzados');
  // 3 planos × 4 vértices fundidos numa geometria só = 1 draw call
  assert.equal(flame.geometry.attributes.position.count, 12, 'planos fundidos');
  assert.equal(flame.geometry.index.count, 18, '6 triângulos');
  flame.geometry.computeBoundingBox();
  const bb = flame.geometry.boundingBox;
  assert.ok(Math.abs((bb.max.y - bb.min.y) - 5) < 1e-6, 'altura = height do cone substituído');
  assert.ok(Math.abs((bb.max.x - bb.min.x) - 2.8) < 1e-6, 'largura = 2·radius');
  assert.equal(flame.material.blending, THREE.AdditiveBlending, 'aditivo');
  assert.equal(flame.material.depthWrite, false, 'depthWrite desligado');
  assert.equal(flame.material.transparent, true);
  assert.equal(flame.material.side, THREE.DoubleSide);
  assert.equal(flame.castShadow, false, 'fogo não projeta sombra');
  assert.equal(flame.userData.noMerge, true, 'fora da fusão estática');
  // shader: línguas de ruído + gradiente até o núcleo branco-amarelo
  const frag = flame.material.fragmentShader;
  assert.match(frag, /noise\(/, 'línguas de ruído procedural');
  assert.match(frag, /uTime/, 'tempo no shader');
  assert.match(frag, /vec3\(1\.0, \.97, \.82\)/, 'núcleo branco-amarelo');
  assert.match(frag, /vec3\(\.45, \.04, \.01\)/, 'ponta vermelha escura');
});

test('flame3d: contrato dos animadores (emissive/intensity/opacity/update)', () => {
  const flame = createFlame({ radius: .35, height: 1, phase: .7, emissive: '#ff6a00', intensity: 1.5, opacity: .75 });
  assert.equal(flame.material.emissive.getHexString(), 'ff6a00');
  assert.equal(flame.material.emissiveIntensity, 1.5);
  flame.material.emissiveIntensity = 4.2; // boost de hazard legado
  assert.equal(flame.material.uniforms.uIntensity.value, 4.2, 'intensity escreve no uniform');
  assert.equal(flame.material.opacity, .75);
  flame.material.opacity = .4; // flicker do trem legado
  assert.equal(flame.material.uniforms.uOpacity.value, .4, 'opacity escreve no uniform');
  // update avança uTime e tremula; t inválido não quebra nem NaN
  flame.userData.flame.update(2.5);
  assert.equal(flame.material.uniforms.uTime.value, 2.5);
  const flicker = flame.material.uniforms.uFlicker.value;
  assert.ok(Number.isFinite(flicker) && flicker > .7 && flicker < 1.05, `flicker são (${flicker})`);
  flame.userData.flame.update(Number.NaN);
  assert.equal(flame.material.uniforms.uTime.value, 2.5, 't inválido ignorado');
  updateFlame(flame, 3);
  assert.equal(flame.material.uniforms.uTime.value, 3, 'atalho updateFlame');
  assert.equal(flame.userData.updateFlame, flame.userData.flame.update);
  assert.equal(flame.userData.flame.radius, .35);
  assert.equal(flame.userData.flame.height, 1);
  // escala do animator segue livre (boost de smoke escala scale.y)
  flame.scale.y = 2.4;
  assert.equal(flame.scale.y, 2.4);
});

test('guard: nenhum cone/plano de fogo nos sítios migrados', () => {
  const districts = src('../src/game3d/districts3d.js');
  const worldmarks = src('../src/game3d/worldmarks3d.js');
  const train = src('../src/game3d/trainIntro.js');
  // districts: cones m.fire (brazier/campfire/flare/oiltank/ember/barril/oilpool) fora
  assert.doesNotMatch(districts, /ConeGeometry\([^)]*\)\s*,\s*m\.fire/, 'cone m.fire nos districts');
  assert.match(districts, /districtFlame\(m, \.24, \.6\)/, 'campfire procedural');
  assert.match(districts, /userData\.flame\?\.update\(t\)/, 'animator avança o shader');
  // worldmarks: heróis Ckesalth + Priadus/Arukheea sem cone de fogo
  assert.doesNotMatch(worldmarks, /\bheroFireMat\b|\blagoonFlameMat\b/, 'material de cone herói fora');
  assert.doesNotMatch(worldmarks, /ConeGeometry\([^)]*\)\s*,\s*fireMat/, 'cone fireMat nos marcos');
  for (const name of ['ckesalth-oil-lagoon-flame', 'ckesalth-refinery-flare-flame',
    'ckesalth-village-fire', 'ckesalth-vitrine-chimney-flame',
    'ckesalth-vitrine-oil-lagoon-flame']) {
    assert.ok(worldmarks.includes(`name: '${name}'`), `${name} procedural com nome preservado`);
  }
  // trem: plano liso aditivo fora
  assert.doesNotMatch(train, /fireBase/, 'plano liso do incêndio fora');
  assert.match(train, /createFlame\(/, 'incêndio do destroço procedural');
  // botão de tiro: sem emoji, fuzil + faca SVG alternados pelo HUD
  const html = src('../index.html');
  const cluster = html.slice(html.indexOf('class="touch-actions"'), html.indexOf('id="packbagPanel"'));
  assert.ok(!cluster.includes('🔥'), 'nenhum 🔥 no cluster touch');
  assert.match(cluster, /data-fire-icon="gun"><svg class="kr-icon"/, 'fuzil SVG');
  assert.match(cluster, /data-fire-icon="melee" hidden><svg class="kr-icon"/, 'faca SVG');
  const hud = src('../src/game3d/hud3d.js');
  assert.match(hud, /meleeWeapon \? 'GOLPEAR' : 'ATIRAR'/, 'rótulo preservado');
  assert.match(hud, /el\.dataset\.fireIcon !== \(meleeWeapon \? 'melee' : 'gun'\)/, 'ícone junto do rótulo');
  const css = src('../src/game3d/styles3d.css');
  assert.ok(!css.includes('segue emoji'), 'exceção do emoji removida do CSS');
});
