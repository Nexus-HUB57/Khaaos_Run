// Khaaos Run — Fase 4a (P1.3) — PRIADUS, Floresta da Escuridão.
//
// A auditoria F2.2 §3 provou que Priadus tinha floresta mas o templo era
// genérico: lago r 5,5–7,5 m por rng, templo sem nada de Angkor, esqueleto
// na folhagem AUSENTE, matadouro AUSENTE, névoa "alucinógena" só rótulo —
// e em 1ª pessoa a tela era preta no reteste ao vivo. Esta fase promove os
// 3 marcos nomeáveis a heróis DENTRO da arena (grupo 'priadus-heroes',
// isento do bounds test como os pilões de Arukheea), trava o piso de luz
// em 1ª pessoa, materializa a névoa alucinógena (sacos de esporo violeta +
// grade uSpore) e corrige o aviso de modo portal no celular (toast, pois o
// painel do rádio é display:none em pointer:coarse). Sem tocar em
// gameplay (sem survival novo, sem spawns, sem ZEX novos — ver
// Docs/Fase4a_Priadas.md).
//
// NOTA DE EXECUÇÃO: estes testes foram escritos sem execução local (o
// ambiente bloqueou a execução do repo); rodar `npm test` em game-runtime/
// antes do merge — ver Docs/Fase4a_Priadas.md, seção 6.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { buildScene, lightingProfile } from '../src/game3d/world3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { FAUNA_PLAN } from '../src/game3d/fauna3d.js';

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

const SEED = 1234;
const priadusScene = (seed = SEED) => buildScene(seed, 'Priadus', null, 'high').scene;
const byName = (scene, name) => {
  const found = [];
  scene.traverse((o) => { if (o.name === name) found.push(o); });
  return found;
};
const worldPos = (scene, o) => {
  scene.updateMatrixWorld(true);
  return o.getWorldPosition(new THREE.Vector3());
};
// luminância relativa (sRGB) — piso de visibilidade em 1ª pessoa
const luminance = (hex) => {
  const c = new THREE.Color(hex);
  const f = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
};

// ---------- piso de visibilidade em 1ª pessoa (P1.3: "não pode virar tela preta") ----------

test('Fase 4a · céu de Priadus tem luz no zênite — o preto total saiu', () => {
  const p = SCENARIOS.PRIADUS;
  assert.equal(p.sky.top, '#26332c', 'zênite fechado mas com luz (não #0a0f1c quase preto)');
  assert.equal(p.sky.mid, '#42544a', 'meio do céu com luz (não #252c44)');
  assert.equal(p.sky.horizon, '#7e8a84', 'Fase 12.2: horizonte cinza da névoa alucinógena (P1.3)');
  assert.ok(luminance(p.sky.top) > luminance('#0a0f1c') * 3, `zênite legível (lum ${luminance(p.sky.top).toFixed(3)})`);
  assert.ok(luminance(p.sky.mid) > luminance('#252c44'), 'meio do céu mais claro que antes');
  // identidade intacta: névoa verde-esporo e chão de pântano não mudam
  assert.equal(p.fogColor, '#525a58', 'Fase 12.2: névoa alucinógena CINZA, não verde (P1.3/errata)');
  assert.equal(p.groundTint, '#46543e', 'chão de pântano preservado');
  // o fim de tarde dourado do CIGKV (A1, Lucas 2026-12-16) NÃO muda
  assert.equal(SCENARIOS.CIGKV.sky.top, '#4a6fa5', 'CIGKV zênite azul-aço de fim de tarde (Lucas 2026-12-16)');
  assert.equal(SCENARIOS.CIGKV.fogColor, '#d8af82', 'CIGKV névoa dourada de fim de tarde (Lucas 2026-12-16)');
  assert.equal(SCENARIOS.CIGKV.groundTint, '#8a6f4d', 'CIGKV segue terra/lama');
});

test('Fase 4a · perfil de luz: piso de rebatida no chão, sem virar dia claro', () => {
  const lp = lightingProfile('Priadus');
  assert.equal(lp.hemiGround, '#3e4a38', 'PRIADUS REALISMO: rebatida de musgo fundo (não #2c3138 quase preto)');
  assert.ok(luminance(lp.hemiGround) > luminance('#2c3138') * 1.5, 'chão devolve luz (PRIADUS REALISMO: musgo fundo, piso anti-preto preservado)');
  assert.equal(lp.hemiIntensity, 0.85, 'Priadus A1: hemisfério cai no rebalance do dossel (era 1.25 — quadro chapado 1,71:1)');
  assert.equal(lp.fillIntensity, 0.45, 'Priadus A1: fill sem sombra não vaza mais por parede (era 0.7)');
  assert.equal(lp.exposure, 1.16, 'exposição subiu do piso 1.12 sem virar dia claro');
  assert.equal(lp.sunIntensity, 3.4, 'Priadus A1: sol de dossel dominante (era 2.0; feixes rasantes de 16°)');
  assert.ok(lp.sunIntensity >= 1.8 && lp.sunIntensity <= 3.8, 'sol plausível (F41, teto 3.8 da Onda 1/A1 do CIGKV)');
  assert.ok(lp.exposure >= 1.0 && lp.exposure <= 1.4, 'exposição ACES plausível (F41)');
  assert.ok(lp.exposure < lightingProfile('CIGKV').exposure, 'Priadus continua o mais escuro (1.16 < 1.22)');
  // os 5 mundos mantêm perfil próprio e exposição na faixa F41
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const p = lightingProfile(id);
    assert.ok(p, `${id}: perfil próprio presente`);
    assert.ok(p.exposure >= 1.0 && p.exposure <= 1.4, `${id}: exposição na faixa F41`);
  }
  assert.equal(lightingProfile('CIGKV').sunColor, '#ffb066', 'CIGKV sol quente de fim de tarde (Lucas 2026-12-16)');
  // cena construída usa o perfil (névoa + luz do cenário, não valores antigos)
  const { scene } = buildScene(SEED, 'Priadus', null, 'high');
  assert.equal(scene.fog.color.getHexString(), '525a58', 'FogExp2 cinza alucinógeno');
  assert.equal(scene.userData.lighting.exposure, 1.16, 'exposição do perfil na cena');
});

// ---------- heróis: templo Angkor ----------

test('Fase 4a · templo Angkor é o marco herói no fim do anel (foto de BAIXO, p. 26)', () => {
  const scene = priadusScene();
  const heroes = scene.getObjectByName('priadus-heroes');
  assert.ok(heroes, "grupo 'priadus-heroes' presente");
  const temple = scene.getObjectByName('priadus-temple-angkor');
  assert.ok(temple, 'templo Angkor presente');
  const pos = worldPos(scene, temple);
  assert.ok(Math.abs(pos.x - 100 * Math.sqrt(5)) < 0.01 && Math.abs(pos.z - 110 * Math.sqrt(5)) < 0.01, `Fase 12.2: templo em (100√5, 110√5), não por rng (${pos.x}, ${pos.z})`);
  // silhueta dominante: 3 terraços + capitel, altura ≥ 10 m
  const box = new THREE.Box3().setFromObject(temple);
  const size = new THREE.Vector3();
  box.getSize(size);
  assert.ok(size.y >= 10, `templo com altura de marco (${size.y.toFixed(1)} m)`);
  assert.ok(size.x >= 13 && size.z >= 13, `base de pirâmide (${size.x.toFixed(1)}×${size.z.toFixed(1)} m)`);
  // portão esculpido + calçada + estátuas guardiãs
  assert.ok(scene.getObjectByName('priadus-temple-gate'), 'vão escuro do portão presente');
  assert.equal(byName(scene, 'priadus-temple-statue').length, 2, '2 estátuas guardiãs');
  // contagens exatas dos heróis (anel preservado + heróis novos)
  assert.deepEqual(scene.userData.worldMarks.counts, {
    waterPlane: 1, temple: 1, coralDomes: 5, mangroves: 26,
    angkorTemple: 1, heroLake: 1, heroIsles: 3, heroBridges: 2, matadouro: 1,
    heroFlora: 7, heroSkeletons: 2, heroCroc: 1, heroVulture: 1,
    vitrineTemple: 1, vitrineStatues: 2, vitrineBraziers: 2, vitrineLake: 1, vitrineIsles: 3, vitrineBridges: 2, vitrineCoralDomes: 5, vitrineMangroves: 6, vitrineFlora: 5, // Fase B: vitrine/POI Priadus (chaves novas)
  });
});

test('Fase 4a · lago herói com pontes em deterioração, ilhotas e jacaré', () => {
  const scene = priadusScene();
  const lake = scene.getObjectByName('priadus-hero-lake');
  assert.ok(lake, 'lago herói presente');
  const pos = worldPos(scene, lake);
  assert.ok(Math.abs(pos.x + 125 * Math.sqrt(5)) < 0.01 && Math.abs(pos.z + 125 * Math.sqrt(5)) < 0.01, `Fase 12.2: lago em (-125√5, -125√5) (${pos.x}, ${pos.z})`);
  const disc = scene.getObjectByName('priadus-hero-lake-disc');
  assert.ok(disc, 'espelho d\'água presente');
  assert.equal(disc.geometry.parameters.radius, 11, 'espelho r 11 m — legível a 100 m (o do dressing tem r 5,5–7,5 m)');
  // 3 ilhotas DENTRO do espelho
  const isles = byName(scene, 'priadus-hero-isle');
  assert.equal(isles.length, 3, '3 ilhotas');
  for (const isle of isles) {
    const p = worldPos(scene, isle);
    assert.ok(Math.hypot(p.x + 125 * Math.sqrt(5), p.z + 125 * Math.sqrt(5)) < 11, `ilhota dentro do espelho (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  }
  // 2 pontes em deterioração: 3 pranchas (1 faltando) + 2 postes cada
  const bridges = byName(scene, 'priadus-hero-bridge');
  assert.equal(bridges.length, 2, '2 pontes em deterioração');
  for (const b of bridges) {
    assert.equal(b.children.length, 5, 'ponte: 3 pranchas + 2 postes (o vão da 4ª prancha é o deteriorado)');
    const bp = worldPos(scene, b);
    const d = Math.hypot(bp.x + 125 * Math.sqrt(5), bp.z + 125 * Math.sqrt(5));
    assert.ok(d >= 11 * 0.6 && d <= 11 * 1.15, `ponte na borda do lago (dist ${d.toFixed(1)} m)`);
  }
  // jacaré tomando sol na ilhota (4, 2) → mundo (-121, -123)
  const croc = scene.getObjectByName('priadus-hero-croc');
  assert.ok(croc, 'jacaré estático no lago');
  const cp = worldPos(scene, croc);
  assert.ok(Math.hypot(cp.x + 125 * Math.sqrt(5) - 4, cp.z + 125 * Math.sqrt(5) - 2) < 0.5, `jacaré sobre a ilhota (${cp.x.toFixed(1)}, ${cp.z.toFixed(1)})`);
});

test('Fase 4a · matadouro, flora carnívora herói, esqueletos e abutre', () => {
  const scene = priadusScene();
  const slaughter = scene.getObjectByName('priadus-matadouro');
  assert.ok(slaughter, 'matadouro presente (marco nº 3 da P1.3)');
  const sp = worldPos(scene, slaughter);
  assert.ok(Math.abs(sp.x + 100 * Math.sqrt(5)) < 0.01 && Math.abs(sp.z - 45 * Math.sqrt(5)) < 0.01, `Fase 12.2: matadouro em (-100√5, 45√5) (${sp.x}, ${sp.z})`);
  assert.equal(byName(scene, 'priadus-hero-pitcher').length, 3, '3 plantas-bulbo herói');
  assert.equal(byName(scene, 'priadus-hero-snaptrap').length, 2, '2 armadilhas de mandíbula herói');
  assert.equal(byName(scene, 'priadus-spore-sac').length, 4, '4 sacos de esporo violeta (2 no templo + 2 na flora)');
  const skels = byName(scene, 'priadus-hero-skeleton');
  assert.equal(skels.length, 2, '2 esqueletos inteiros na folhagem (não concreto)');
  const skelPos = skels.map((s) => { const p = worldPos(scene, s); return `${Math.round(p.x)},${Math.round(p.z)}`; }).sort();
  assert.deepEqual(skelPos, ['-264,-250', '250,264'], 'Fase 12.2: esqueletos nas posições canônicas ×√5 (margem do lago e templo)');
  const vulture = scene.getObjectByName('priadus-hero-vulture');
  assert.ok(vulture, 'abutre pousado no templo');
  const vp = worldPos(scene, vulture);
  assert.ok(vp.y > 8, `abutre no alto do templo (y=${vp.y.toFixed(1)} m)`);
});

// ---------- heróis: regras estruturais ----------

test('Fase 4a · heróis livres das estruturas fixas dos distritos (layout3d)', () => {
  // AABBs em metros, copiadas de layout3d.js (estruturas com posição fixa —
  // as 6 caixas de container do Industrial (distrito 3 = Templo, rng) e os
  // 14 props espalhados usam rng e NÃO entram aqui: a sobreposição com eles
  // só se prova na captura ao vivo, ver Docs/Fase4a_Priadas.md §6).
  // Sobreposição = intersecção nos DOIS eixos; uma folga num eixo só já basta.
  const rectsOverlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
  const heroes = [
    { name: 'templo Angkor', x0: 90, x1: 110, z0: 100, z1: 120 },
    { name: 'lago herói', x0: -137, x1: -113, z0: -137, z1: -113 },
    { name: 'matadouro', x0: -105, x1: -95, z0: 40, z1: 50 },
    { name: 'flora do lago', x0: -113, x1: -107, z0: -112, z1: -107 },
    { name: 'flora do templo', x0: 85, x1: 91, z0: 115, z1: 121 },
    { name: 'esqueleto do lago', x0: -119, x1: -117, z0: -113, z1: -111 },
    { name: 'esqueleto do templo', x0: 111, x1: 113, z0: 117, z1: 119 },
  ];
  const structures = [
    // Área Pantanosa (distrito 0, centro -95,-95)
    { name: 'quartel', x0: -108, x1: -82, z0: -102, z1: -88 },
    { name: 'torre', x0: -130, x1: -120, z0: -82, z1: -72 },
    { name: 'depot', x0: -71, x1: -59, z0: -115, z1: -107 },
    { name: 'caixa 1', x0: -91, x1: -83, z0: -73, z1: -65 },
    { name: 'caixa 2', x0: -112, x1: -106, z0: -120, z1: -114 },
    { name: 'muro 1', x0: -80, x1: -66, z0: -86.5, z1: -83.5 },
    { name: 'muro 2', x0: -100.5, x1: -97.5, z0: -137, z1: -121 },
    // Bosque (distrito 1, centro 95,-95)
    { name: 'hangar', x0: 78, x1: 112, z0: -106, z1: -84 },
    { name: 'barreira 1', x0: 65.5, x1: 72.5, z0: -78.5, z1: -71.5 },
    { name: 'barreira 2', x0: 109.5, x1: 116.5, z0: -72.5, z1: -65.5 },
    { name: 'torre do Bosque', x0: 118.5, x1: 127.5, z0: -107.5, z1: -98.5 },
    { name: 'depot do Bosque', x0: 82, x1: 92, z0: -127.5, z1: -122.5 },
    { name: 'caixa do Bosque 1', x0: 98.5, x1: 103.5, z0: -85.5, z1: -80.5 },
    { name: 'caixa do Bosque 2', x0: 72.5, x1: 77.5, z0: -115.5, z1: -110.5 },
    // Área de Caça (distrito 2, centro -100,95)
    { name: 'ruína da Caça 1', x0: -129, x1: -111, z0: 67, z1: 83 },
    { name: 'ruína da Caça 2', x0: -83, x1: -69, z0: 95, z1: 107 },
    { name: 'pavilion da Caça', x0: -102, x1: -94, z0: 121, z1: 129 },
    { name: 'caixa da Caça 1', x0: -137, x1: -131, z0: 116, z1: 122 },
    { name: 'muro da Caça', x0: -92, x1: -80, z0: 65.5, z1: 68.5 },
    { name: 'caixa da Caça 2', x0: -108, x1: -104, z0: 87, z1: 91 },
    { name: 'depot da Caça', x0: -67, x1: -61, z0: 70, z1: 80 },
    // Templo Antigo (distrito 3, centro 100,95)
    { name: 'galpão do Templo 1', x0: 61, x1: 91, z0: 68, z1: 86 },
    { name: 'galpão do Templo 2', x0: 115, x1: 137, z0: 102, z1: 116 },
    { name: 'silo do Templo 1', x0: 56.5, x1: 63.5, z0: 125.5, z1: 132.5 },
    { name: 'silo do Templo 2', x0: 136.5, x1: 143.5, z0: 59.5, z1: 66.5 },
    { name: 'caixa do Templo', x0: 103.5, x1: 108.5, z0: 58.5, z1: 63.5 },
    // Terminal ZEX (distrito 4, centro 0,0)
    { name: 'monolito', x0: -5, x1: 5, z0: -5, z1: 5 },
    { name: 'caixa do Terminal 1', x0: -16.5, x1: -11.5, z0: 9.5, z1: 14.5 },
    { name: 'caixa do Terminal 2', x0: 12.5, x1: 17.5, z0: -14.5, z1: -9.5 },
  ];
  for (const s of structures) {
    for (const h of heroes) {
      assert.ok(!rectsOverlap(h, s), `${h.name} sobrepõe ${s.name} (${s.x0}..${s.x1}, ${s.z0}..${s.z1})`);
    }
  }
});

test('Fase 4a · heróis nunca são cullados e estão no mesmo lugar em toda seed', () => {
  for (const seed of [SEED, 777, 4242]) {
    const scene = priadusScene(seed);
    const heroes = scene.getObjectByName('priadus-heroes');
    assert.ok(heroes, `heróis presentes na seed ${seed}`);
    let meshes = 0;
    heroes.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        assert.equal(o.userData.noCull, true, `${o.name ?? o.type} sem noCull (passe de culling esconderia o herói)`);
      }
    });
    assert.ok(meshes >= 100, `heróis com corpo (${meshes} meshes)`);
  }
  const a = priadusScene(111);
  const b = priadusScene(222);
  for (const name of ['priadus-temple-angkor', 'priadus-hero-lake', 'priadus-matadouro']) {
    const pa = worldPos(a, a.getObjectByName(name));
    const pb = worldPos(b, b.getObjectByName(name));
    assert.deepEqual([pb.x, pb.z], [pa.x, pa.z], `${name} canônico entre seeds`);
  }
});

test('Fase 4a · outros mundos não ganham heróis de Priadus; anel preservado', () => {
  for (const id of ['CIGKV', 'Barburhen', 'Ckesalth', 'Arukheea']) {
    const { scene } = buildScene(SEED, id, null, 'high');
    assert.equal(scene.getObjectByName('priadus-heroes') ?? null, null, `${id}: sem heróis de Priadus`);
    assert.equal(scene.getObjectByName('priadus-temple-angkor') ?? null, null, `${id}: sem templo Angkor`);
  }
  const { scene: ckesalth } = buildScene(SEED, 'Ckesalth', null, 'high');
  // Ckesalth pinado COM os heróis da Fase 4b (#452): o deepEqual original
  // (só o anel) quebrou quando os heróis entraram — espelho do fix da
  // Fase 4b em ckesalth-fase4b.test.js (Priadus com heróis da Fase 4a).
  assert.deepEqual(ckesalth.userData.worldMarks.counts, {
    mesas: 4, columns: 3, flareStack: 1, dunes: 8,
    resort: 1, bedouinVillage: 1, refinery: 1, oilLagoon: 1, quicksand: 1,
    vitrineRefinery: 1, vitrineColumns: 3, vitrineTanks: 3, vitrinePipelines: 4, vitrineChimney: 1, vitrineOilLagoon: 1, vitrineFallenPalms: 3, vitrineDunes: 3, // Fase B — vitrine/POI (chaves novas)
  }, 'Ckesalth intacto');
  // o anel de Priadus (geração antiga) segue existindo — nada foi removido por FPS
  const scene = priadusScene();
  assert.ok(scene.getObjectByName('priadus-water-ring'), 'anel d\'água preservado');
  assert.equal(scene.userData.worldMarks.counts.waterPlane, 1, 'lâmina d\'água preservada');
  assert.equal(scene.userData.worldMarks.counts.coralDomes, 5, 'domos de coral preservados');
  assert.equal(scene.userData.worldMarks.counts.mangroves, 26, 'mangues preservados');
});

// ---------- névoa alucinógena como efeito ----------

test('Fase 4a · sacos de esporo pulsam e INCANDESCEM com o SPORE_FOG', () => {
  const scene = priadusScene();
  const marks = scene.userData.worldMarks;
  assert.ok(marks.animators.length >= 2, 'animadores: maré + pulso de esporo');
  const sac = byName(scene, 'priadus-spore-sac')[0];
  assert.ok(sac, 'saco de esporo presente');
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  const idle = sac.material.emissiveIntensity;
  assert.ok(Number.isFinite(idle) && idle >= 0.3 && idle <= 0.9, `pulso em idle finito (${idle.toFixed(2)})`);
  marks.applyHazard('spore', 1, 90);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  const boosted = sac.material.emissiveIntensity;
  assert.ok(boosted - idle > 1.0, `esporos incandescem com o hazard (+${(boosted - idle).toFixed(2)})`);
  marks.applyHazard(null, 0, 0);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  const back = sac.material.emissiveIntensity;
  assert.ok(Math.abs(back - idle) < 0.01, 'recuo ao idle sem erro');
  for (const fn of marks.animators) fn(1 / 60, 130); // t grande (drift estável)
  assert.ok(Number.isFinite(sac.material.emissiveIntensity), 'estado finito em t grande');
  // hazard alheio não quebra nem acende os esporos
  marks.applyHazard('acid', 1, 0);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  assert.ok(Math.abs(sac.material.emissiveIntensity - idle) < 0.01, 'ácido de outro mundo não acende esporo');
  marks.applyHazard(null, 0, 0);
});

// ---------- fauna visual (plano canônico + cena) ----------

test('Fase 4a · fauna de Priadus: jacaré hero, chacal e abutre como elementos visuais', () => {
  const plan = FAUNA_PLAN.Priadus;
  assert.equal(plan.croc.count, 7, 'Fauna/Flora IA: jacarés 7 — Low round(7×.7)=5 − 2 vitrine = 3 bindáveis = caça da sim (antes 1 jacaré invisível no Low)');
  assert.deepEqual(plan.croc.districts, [0, 2], 'jacarés patrulham Pantanosa e Caça');
  assert.equal(plan.jackal.count, 5, 'Fase 12.2: chacais 5 no Bosque/Caça');
  assert.equal(plan.vulture.bands, 2, 'Fase 12.2: abutres 2 bandas de 3 aves');
  assert.equal(plan.vulture.birdsPerBand, 3, 'abutres: 3 aves por banda');
  // fauna presente na cena construída (visual/ambiente — sem sistema novo)
  const scene = priadusScene();
  const species = {};
  scene.traverse((o) => {
    if (o.userData?.species) species[o.userData.species] = (species[o.userData.species] ?? 0) + 1;
  });
  assert.ok((species.croc ?? 0) >= 4, `jacarés na cena (${species.croc ?? 0})`);
  assert.ok((species.jackal ?? 0) >= 2, `chacais na cena (${species.jackal ?? 0})`);
  assert.ok((species.vulture ?? 0) >= 3, `abutres na cena (${species.vulture ?? 0})`);
});

// ---------- pós-processo alucinógeno (contrato de código, como o T02 ácido) ----------

const postfxSrc = readFileSync(new URL('../src/game3d/postfx3d.js', import.meta.url), 'utf8');
const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
const hudSrc = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');
const stylesSrc = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');

test('Fase 4a · GradeShader tem uniforms uSpore + uSporeColor violeta #7a4a8c (P1.3)', () => {
  assert.match(postfxSrc, /uSpore:\s*\{\s*value:\s*0\s*\}/);
  assert.match(postfxSrc, /uSporeColor:\s*\{\s*value:\s*new THREE\.Color\('#7a4a8c'\)\s*\}/);
  assert.match(postfxSrc, /uniform float uSpore/);
  assert.match(postfxSrc, /uniform vec3 uSporeColor/);
});

test('Fase 4a · fragment shader aplica warp alucinógeno + tint violeta', () => {
  assert.match(postfxSrc, /wuv = vUv \+ vec2\(sin\(vUv\.y \* 24\.0 \+ uTime \* 0\.9\), cos\(vUv\.x \* 20\.0 \+ uTime \* 0\.7\)\) \* 0\.0016 \* uSpore/);
  assert.match(postfxSrc, /texture2D\(tDiffuse, wuv\)/);
  assert.match(postfxSrc, /c\.rgb \* uSporeColor \+ vec3\(0\.030, 0\.010, 0\.045\)/);
  assert.match(postfxSrc, /uSporeColor \* 0\.55, uSpore \* 0\.08 \* \(1\.0 - l\)/);
});

test('Fase 4a · lerp de 1,5 s + API setSporeTint + ativação no clima canônico W2', () => {
  assert.match(postfxSrc, /let sporeTarget = 0/);
  assert.match(postfxSrc, /setSporeTint\(on\)\s*\{\s*sporeTarget = on \? 1 : 0/);
  assert.match(postfxSrc, /get sporeTintActive/);
  assert.match(mainSrc, /this\.post\.setSporeTint\(true\)/);
  assert.match(mainSrc, /sporeTint = true/);
  assert.match(mainSrc, /scenario\?\.id === 'Priadus'/);
});

// ---------- rádio do embarque no celular (causa confirmada na Fase 4a) ----------

test('Fase 4a · aviso de embarque vai TAMBÉM por toast — o feed some no celular', () => {
  // Diagnóstico pinado: o painel do rádio é display:none em telas de toque,
  // por isso o feed('ZU', ...) nunca foi visto no reteste no celular.
  assert.match(stylesSrc, /@media \(pointer: coarse\)/);
  assert.match(stylesSrc, /\.feed-panel, \.mission-panel \{ display: none; \}/);
  // O toast (Task 62) não tem regra de mídia que o esconda — é o canal visível no celular.
  assert.match(hudSrc, /viewToast\(msg\)/);
  // Pós-#473 (decisão 09-12): o modo portal foi aposentado — startMatch não
  // pode mais anunciar entrada em solo nem ter gate por modo de portal;
  // só trem/comboio (contrato pino por test/zu-ingress-contract.test.js).
  assert.doesNotMatch(mainSrc, /mode === 'portal'/);
  assert.doesNotMatch(mainSrc, /Entrada pelo portal/);
  assert.doesNotMatch(mainSrc, /MODO PORTAL/);
  // Comboio (#472) — o toast do embarque segue pinado (Ckesalth/Arukheea).
  assert.match(mainSrc, /viewToast\('MODO COMBOIO — NA CARROCERIA · ESCUDO 15s'\)/);
});
