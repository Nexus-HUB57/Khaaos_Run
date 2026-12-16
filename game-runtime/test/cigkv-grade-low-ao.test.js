// Khaaos Run — Onda 2/A2 da Missão CIGKV (2026-12-16): grade barato no tier
// low + AO fake estrutural. O low (moto g(100)) era render direto sem grade
// nenhum — o mundo que Lucas julga era o mais cru e com cor divergente.
// Pinos: plano low é grade-only de 1 passe (sem SAO/bloom/SSR/grão/sharpen),
// shader fundido com 1 tap + ACES/sRGB idênticos ao OutputPass, split-tone
// dourado × sombra azul (calibrado p/ o fim de tarde do PR #556) e saia de
// contato instanciada (1 draw) só em estrutura, deslocada p/ longe do sol.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { postFxPlanFor } from '../src/game3d/perf3d.js';
import { qualityTier } from '../src/game3d/quality3d.js';
import {
  LowGradeShader, collectFakeAoCandidates, buildFakeAoSkirts,
  removeFakeAoSkirts, FAKE_AO_NAME,
} from '../src/game3d/postfx3d.js';

const grad = { addColorStop() {} };
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    createElement() {
      return {
        width: 0, height: 0, style: {},
        getContext: () => ({ fillStyle: '', fillRect() {}, createRadialGradient: () => grad }),
      };
    },
  };
}

test('[A2] plano low: grade-only de 1 passe, sem SAO/bloom/SSR/grão/sharpen', () => {
  const low = postFxPlanFor('low');
  assert.ok(low, 'low não é mais render direto (null)');
  assert.equal(low.gradeOnly, true);
  assert.equal(low.ssao, null, 'low NÃO cria SAO');
  assert.equal(low.ssr, false);
  assert.equal(low.bloomStrength, 0, 'low NÃO paga bloom');
  assert.equal(low.grain, 0, 'sem grão no low (legibilidade + ALU)');
  assert.equal(low.sharpen, 0, 'sem sharpen no low (4 taps a menos)');
  assert.equal(low.samples, 2, 'MSAA 2× no RT preserva o antialias do canvas direto');
  assert.ok(low.fakeAo && low.fakeAo.maxSkirts > 0 && low.fakeAo.maxSkirts <= 200,
    'AO fake com teto de instâncias (1 draw)');
});

test('[A2] grade low: split-tone dourado × sombra azul, legibilidade contida', () => {
  const g = postFxPlanFor('low').grade;
  const med = postFxPlanFor('medium').grade;
  // altas luzes quentes (R sobe, B desce) coerentes com o fim de tarde #556
  assert.ok(g.highTint[0] > 1 && g.highTint[2] < 1, 'alta luz quente');
  assert.ok(g.highTint[0] >= med.highTint[0] && g.highTint[2] <= med.highTint[2],
    'low pelo menos tão dourado quanto o medium');
  // sombras azuis (B sobe, R desce) — contraste dourado × sombra azul
  assert.ok(g.shadowTint[2] > 1 && g.shadowTint[0] < 1, 'sombra azul');
  // compensação sem SAO/bloom, mas sem esmagar leitura competitiva
  assert.ok(g.contrast > med.contrast && g.contrast <= 1.1, 'contraste contido');
  assert.ok(g.saturation > med.saturation && g.saturation <= 1.12, 'saturação contida');
  assert.ok(g.vignette >= med.vignette && g.vignette <= 0.3, 'vinheta não fecha a tela');
});

test('[A2] medium/high: grade histórico preservado (sem regressão de look)', () => {
  for (const tier of ['medium', 'high']) {
    const g = postFxPlanFor(tier).grade;
    assert.equal(g.contrast, 1.035);
    assert.equal(g.saturation, 1.045);
    assert.equal(g.vignette, 0.23);
    assert.deepEqual(g.shadowTint, [0.93, 0.985, 1.06]);
    assert.deepEqual(g.highTint, [1.05, 1.0, 0.94]);
    assert.equal(postFxPlanFor(tier).gradeOnly, undefined);
    assert.equal(postFxPlanFor(tier).fakeAo, undefined, 'SAO real dispensa saia fake');
  }
});

test('[A2] quality3d: low tem grade+fakeAo; medium/high têm grade sem fakeAo', () => {
  assert.equal(qualityTier('low').grade, true);
  assert.equal(qualityTier('low').fakeAo, true);
  assert.equal(qualityTier('low').bloom, false);
  for (const tier of ['medium', 'high']) {
    assert.equal(qualityTier(tier).grade, true);
    assert.equal(qualityTier(tier).fakeAo, false);
  }
});

test('[A2] LowGradeShader: 1 tap, ACES+sRGB fundidos, tints de clima presentes', () => {
  const frag = LowGradeShader.fragmentShader;
  assert.equal((frag.match(/texture2D\(/g) || []).length, 1, 'exatamente 1 tap de textura');
  assert.ok(!/uGrain|uSharpen|hash\(/.test(frag), 'sem grão/sharpen no passe low');
  // curva ACES Narkowicz idêntica à do three/OutputPass
  for (const k of ['2.51', '0.03', '2.43', '0.59', '0.14', 'uExposure']) {
    assert.ok(frag.includes(k), `ACES fundido contém ${k}`);
  }
  // LinearTosRGB idêntico ao colorspace_pars_fragment
  for (const k of ['0.41666', '1.055', '12.92', '0.0031308']) {
    assert.ok(frag.includes(k), `sRGB fundido contém ${k}`);
  }
  // paridade de clima entre tiers: ácido (Barburhen) e esporo (Priadus)
  assert.ok(frag.includes('uAcid') && frag.includes('uSpore'));
  assert.ok(LowGradeShader.uniforms.uAcid && LowGradeShader.uniforms.uSpore);
});

function box(w, h, d, x, z, { y = null, transparent = false, name = '' } = {}) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ transparent }),
  );
  m.position.set(x, y ?? h / 2, z);
  m.name = name;
  return m;
}

test('[A2] candidatos da saia: só estrutura, sem duplicata concêntrica', () => {
  const scene = new THREE.Scene();
  scene.add(box(6, 4, 5, 0, 0));            // casa — entra
  scene.add(box(5, 1.5, 4, 0, 0, { y: 4.7 })); // telhado concêntrico — duplicata
  scene.add(box(1.6, 6, 1.6, 30, 0));       // tronco/poste fino — blob próprio já cobre
  scene.add(box(60, 8, 40, -80, 0));        // fundido de distrito — fora (>36 m)
  scene.add(box(6, 4, 5, 60, 0, { transparent: true })); // transparente — fora
  scene.add(box(6, 4, 5, 90, 0, { y: 8 })); // flutuando (base longe do chão) — fora
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 4, 4),
    new THREE.MeshStandardMaterial(), 3);
  im.position.set(120, 2, 0);
  scene.add(im);                            // instanciado — fora
  const cand = collectFakeAoCandidates(scene, { maxSkirts: 160 });
  assert.equal(cand.length, 1, `esperado 1 candidato, veio ${JSON.stringify(cand)}`);
  assert.equal(Math.round(cand[0].w), 6);
});

test('[A2] saia: 1 InstancedMesh, idempotente, blob p/ longe do sol', () => {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(-60, 38, -70); // fim de tarde dourado (#556): sol a noroeste
  sun.castShadow = true;
  scene.add(sun);
  scene.add(box(6, 4, 5, 0, 0));
  scene.add(box(8, 5, 6, 40, 20));
  const first = buildFakeAoSkirts(scene, { maxSkirts: 160, opacity: 0.5 });
  assert.ok(first && first.isInstancedMesh && first.count === 2);
  assert.equal(first.name, FAKE_AO_NAME);
  assert.equal(first.castShadow, false);
  assert.equal(first.frustumCulled, false);
  const second = buildFakeAoSkirts(scene, { maxSkirts: 160, opacity: 0.5 });
  let named = 0;
  scene.traverse((o) => { if (o.name === FAKE_AO_NAME) named++; });
  assert.equal(named, 1, 'rebuild (troca de tier) não duplica a saia');
  assert.equal(second.count, 2);
  // deslocamento oposto ao sol NW ⇒ centro da instância puxa p/ sudeste (+x,+z)
  const m = new THREE.Matrix4(), pos = new THREE.Vector3();
  second.getMatrixAt(0, m);
  pos.setFromMatrixPosition(m);
  const biggest = Math.abs(pos.x - 40) < 20 ? { x: 40, z: 20 } : { x: 0, z: 0 };
  assert.ok(pos.x > biggest.x && pos.z > biggest.z,
    `blob deveria puxar p/ SE do centro ${JSON.stringify(biggest)}, veio ${pos.x},${pos.z}`);
  assert.equal(removeFakeAoSkirts(scene), true);
  assert.equal(scene.getObjectByName(FAKE_AO_NAME), undefined);
  assert.equal(removeFakeAoSkirts(scene), false);
});
