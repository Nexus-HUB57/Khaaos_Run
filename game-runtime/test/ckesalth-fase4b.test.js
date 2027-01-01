// Khaaos Run — Fase 4b (P1.4) — CKESALTH, Deserto das Almas Esquecidas.
//
// A auditoria F2.2 (§4) provou que Ckesalth "tem deserto e fogo, mas o
// resort é só um muro": resortwall d0×1 (3 segmentos de pedra), pumpjack
// com ZERO ocorrências em todo o código, vilarejo só como dressing e
// ringFinal chamado 'Vila Sombria'. Os marcos do anel (mesas/colunas/
// tocha/dunas, r 205–340 m) existiam mas eram invisíveis ao vivo. Esta
// fase promove os marcos nomeáveis a heróis DENTRO da arena (grupo
// 'ckesalth-heroes', isento do bounds test como os 'barburhen-heroes'
// da Fase 3), e trava o sol de meio-dia da P1.4. O ringFinal segue
// 'Vila Sombria' (âncora do README, portão F44 R1) — o SETOR é o
// Vilarejo dos Beduínos. Sem tocar em gameplay (sem survival novo,
// sem spawns, sem ZEX novos — ver Docs/Fase4b_Ckesalth.md).
//
// Decisões travadas aqui (conflitos da auditoria, gap 9):
//   - MESAS: as 4 do anel FICAM (P1.4 lista "mesa estratificada" como
//     marco nº 2 e os testes as pinam); nenhuma mesa nova, nenhum herói
//     com mesa/montanha ao fundo.
//   - LAVA: o lavapatch FICA no kit de dressing — os testes da Fase 26
//     pinam as fendas de lava com brasas e a crosta emissiva
//     (district-dressing.test.js). A "erupção de lava" (evento) já saiu
//     em scenarios.js; fenda com brasa ≠ erupção.
//   - AREIA MOVEDIÇA: segue SÓ visual (a mecânica é UE5) — o herói é um
//     disco grande legível como perigo.
//   - groundTint FICA '#cdbb9d' ("areia de refinaria", pinado em
//     world-identity-t71.test.js); a areia pálida #E8D9A8 da P1.4 vive
//     nas dunas/mesas, não no tint do chão.
//
// NOTA DE EXECUÇÃO: estes testes foram escritos sem execução local (o
// ambiente bloqueou a execução do repo); rodar `npm test` em game-runtime/
// antes do merge — ver Docs/Fase4b_Ckesalth.md, seção 6.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene, lightingProfile, atmosphereProfile } from '../src/game3d/world3d.js';
import { SCENARIOS, resolveScenario } from '../src/game3d/scenarios.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { districtDressing } from '../src/game3d/districts3d.js';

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
const S = Math.sqrt(5); // Fase 12.3: centros dos heróis ×√5, geometria/local intactos
const ckesalthScene = () => buildScene(SEED, 'Ckesalth', null, 'high').scene;
const byName = (scene, name) => {
  const found = [];
  scene.traverse((o) => { if (o.name === name) found.push(o); });
  return found;
};
const worldPos = (scene, o) => {
  scene.updateMatrixWorld(true);
  return o.getWorldPosition(new THREE.Vector3());
};

// ---------- luz de meio-dia + ringFinal (P1.4) ----------

test('Fase 4b · sol de MEIO-DIA: alto e branco, não sol baixo laranja', () => {
  const c = SCENARIOS.CKESALTH;
  assert.equal(c.sunDir.y, 0.85, 'sol ALTO de meio-dia (P1.4), não o padrão baixo (y 0.18)');
  assert.equal(c.sunDir.x, -0.2, 'sol de meio-dia');
  // cena construída usa o sol alto (luz direcional + domo do céu)
  const { scene, sun } = buildScene(SEED, 'Ckesalth', null, 'high');
  assert.ok(sun.position.y > 200, `sol direcional alto (y=${sun.position.y.toFixed(0)})`);
  assert.equal(scene.userData.lighting.sunColor, '#fff8ed', 'sol branco de meio-dia no perfil');
  assert.deepEqual(c.sky, { top: '#92b0ba', mid: '#d9cfb6', horizon: '#f0dfb6' }, 'céu claro de deserto, não gradiente de entardecer');
  assert.equal(c.fogColor, '#b6a17d', 'névoa de calor clara, fumaça escura é localizada no hazard');
  // o fim de tarde dourado do CIGKV (A1, Lucas 2026-12-16) NÃO muda
  assert.equal(SCENARIOS.CIGKV.groundTint, '#8a6f4d', 'CIGKV segue terra/lama');
  assert.equal(SCENARIOS.CIGKV.fogColor, '#d8af82', 'CIGKV névoa dourada de fim de tarde (Lucas 2026-12-16)');
  assert.equal(SCENARIOS.CIGKV.sky.top, '#4a6fa5', 'CIGKV zênite azul-aço de fim de tarde (Lucas 2026-12-16)');
  assert.equal(SCENARIOS.CIGKV.sunDir.y, 0.38, 'CIGKV sol baixo de fim de tarde dourado (Lucas 2026-12-16)');
  // groundTint de Ckesalth FICA '#cdbb9d' ("areia de refinaria", pinado T71)
  assert.equal(c.groundTint, '#cdbb9d', 'chão segue areia de refinaria (T71)');
});

test('Fase 4b · perfil de luz: sol branco de meio-dia, exposição alta', () => {
  const lp = lightingProfile('Ckesalth');
  assert.equal(lp.sunColor, '#fff8ed', 'sol branco, não laranja #ffb27a');
  assert.equal(lp.sunIntensity, 2.45, 'sol duro de deserto');
  assert.equal(lp.hemiSky, '#d9ded9', 'fill de céu neutro claro, não castanho/crepúsculo');
  assert.equal(lp.fillColor, '#bca47d', 'sombras recebem rebatida de areia quente');
  assert.equal(lp.exposure, 1.28, 'exposição alta (P1.4: meio-dia)');
  assert.equal(atmosphereProfile('Ckesalth').sunHaloColor, '#fff0d2', 'halo solar claro e discreto');
  assert.equal(atmosphereProfile('Ckesalth').sunHaloStrength, .78, 'o halo não substitui o brilho do fogo como assinatura');
  assert.notEqual(lp.sunColor, '#ffb27a', 'o sol laranja de sol baixo saiu');
  // os 5 mundos mantêm perfil próprio e o sol continua distinto por mundo
  const suns = new Set(['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'].map((id) => lightingProfile(id).sunColor));
  assert.ok(suns.size >= 4, 'temperatura do sol varia por mundo');
  // CIGKV segue fim de tarde dourado (A1)
  assert.equal(lightingProfile('CIGKV').sunColor, '#ffb066', 'CIGKV sol quente de fim de tarde (Lucas 2026-12-16)');
  assert.equal(lightingProfile('CIGKV').exposure, 1.22, 'CIGKV exposição de fim de tarde (Lucas 2026-12-16)');
});

test('Fase 4b · ringFinal segue a VILA SOMBRIA (âncora do README, F44 R1)', () => {
  assert.deepEqual({ ...SCENARIOS.CKESALTH.ringFinal }, { x: 212, z: -212, name: 'Vila Sombria' }); // Fase 12.3: (95,-95) ×√5 arredondado
  // posição do fecho NÃO muda; o SETOR canônico é o Vilarejo dos Beduínos
  // (sectorNames[1]) — o nome do fecho é a âncora do README, não o setor
  assert.deepEqual(SCENARIOS.CKESALTH.sectorNames,
    ['Resort Abandonado', 'Vilarejo dos Beduínos', 'Refinaria de Petróleo', 'Areia Movediça', 'Terminal ZEX']);
  assert.equal(SCENARIOS.CKESALTH.survival.type, 'TOXIC_SMOKE', 'dinâmica Assassino Silencioso intacta');
  assert.equal(SCENARIOS.CKESALTH.survival.smokeTopY, 180, 'teto de fumaça intacto');
});

// ---------- heróis: presença e contagens ----------

test('Fase 4b · heróis presentes com contagens exatas (anel preservado)', () => {
  const scene = ckesalthScene();
  assert.deepEqual(scene.userData.worldMarks.counts, {
    mesas: 4, columns: 3, flareStack: 1, dunes: 8,
    resort: 1, bedouinVillage: 1, refinery: 1, oilLagoon: 1, quicksand: 1,
    vitrineRefinery: 1, vitrineColumns: 3, vitrineTanks: 3, vitrinePipelines: 4, vitrineChimney: 1, vitrineOilLagoon: 1, vitrineFallenPalms: 3, vitrineDunes: 3, // Fase B — vitrine/POI Refinaria no corredor spawn→centro (chaves novas)
  });
  assert.ok(scene.getObjectByName('ckesalth-heroes'), 'grupo de heróis presente');
  assert.ok(scene.getObjectByName('ckesalth-resort'), 'resort presente');
  assert.ok(scene.getObjectByName('ckesalth-bedouin-village'), 'vilarejo beduíno presente');
  assert.ok(scene.getObjectByName('ckesalth-refinery'), 'refinaria presente');
  assert.ok(scene.getObjectByName('ckesalth-oil-lagoon'), 'lagoa de óleo presente');
  assert.ok(scene.getObjectByName('ckesalth-quicksand'), 'areia movediça presente');
  // o anel antigo segue lá (mesas/colunas/tocha/dunas — nada removido p/ FPS)
  assert.ok(scene.getObjectByName('ckesalth-mesa-bases'), 'mesas do anel preservadas');
  assert.ok(scene.getObjectByName('ckesalth-distillation-columns'), 'colunas preservadas');
  assert.ok(scene.getObjectByName('ckesalth-dunes'), 'dunas preservadas');
});

// ---------- resort ----------

test('Fase 4b · resort abandonado: concreto branco curvo em ruína + piscina verde (não óleo)', () => {
  const scene = ckesalthScene();
  const resort = scene.getObjectByName('ckesalth-resort');
  const p = worldPos(scene, resort);
  assert.ok(Math.hypot(p.x + 70 * S, p.z + 130 * S) < 1, `resort no distrito do Resort (-70√5,-130√5), não espalhado (está em ${p.x.toFixed(1)},${p.z.toFixed(1)})`);
  assert.ok(Math.hypot(p.x + 212, p.z + 212) < 66 * S, 'resort DENTRO do distrito do Resort 5× (r 139 + margem)');
  const main = scene.getObjectByName('ckesalth-resort-main');
  assert.equal(main.material.color.getHexString(), 'f2ead8', 'concreto BRANCO-OSSO #F2EAD8 (P1.4)');
  assert.equal(main.geometry.parameters.width, 18, 'bloco principal de 18 m (marco, não muro de 3 segmentos)');
  assert.equal(main.geometry.parameters.height, 7, 'bloco principal com ~7 m de altura');
  // ala curva: 3 segmentos em arco
  let wings = 0;
  resort.traverse((o) => {
    if (o.isMesh && o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.width === 5) wings++;
  });
  assert.equal(wings, 3, 'ala curva brutalista com 3 segmentos');
  // manchas de ferrugem no concreto branco
  let rustParts = 0;
  resort.traverse((o) => {
    if (o.isMesh && o.material?.color?.getHexString?.() === '9a4a1a') rustParts++;
  });
  assert.ok(rustParts >= 3, `ferrugem manchando o branco (${rustParts} partes)`);
  // piscina verde estagnada — e NÃO é lagoa de petróleo
  const pool = scene.getObjectByName('ckesalth-resort-pool');
  assert.ok(pool, 'piscina estagnada presente');
  assert.equal(pool.material.color.getHexString(), '4a6b3a', 'piscina VERDE estagnada (errata p. 31)');
  const lagoonDisc = scene.getObjectByName('ckesalth-oil-lagoon-disc');
  assert.notEqual(pool.material.color.getHexString(), lagoonDisc.material.color.getHexString(),
    'o verde da piscina NÃO é o preto-óleo da lagoa');
  assert.ok(scene.getObjectByName('ckesalth-resort-lounger'), 'espreguiçadeira caída presente');
  assert.ok(scene.getObjectByName('ckesalth-resort-roof-slab'), 'laje de telhado caída presente');
  // SEM mar e SEM montanhas no mundo (o resort fica no deserto plano)
  let mountains = 0, seas = 0;
  scene.traverse((o) => {
    if (o.name === 'skyline-mountain') mountains++;
    if (o.name === 'arukheea-sea-ring' || o.name === 'priadus-water-ring') seas++;
  });
  assert.equal(mountains, 0, 'Ckesalth sem cordilheira de fundo');
  assert.equal(seas, 0, 'Ckesalth sem anel de mar');
});

// ---------- vilarejo beduíno ----------

test('Fase 4b · vilarejo dos beduínos: 3 tendas + fogueira no ringFinal', () => {
  const scene = ckesalthScene();
  const village = scene.getObjectByName('ckesalth-bedouin-village');
  const p = worldPos(scene, village);
  assert.ok(Math.hypot(p.x - 80 * S, p.z + 50 * S) < 1, `vilarejo em (80√5,-50√5), não espalhado (está em ${p.x.toFixed(1)},${p.z.toFixed(1)})`);
  assert.ok(Math.hypot(p.x - 212, p.z + 212) < 66 * S, 'vilarejo DENTRO do distrito do Vilarejo 5× (r 139 + margem)');
  assert.ok(Math.hypot(p.x - 212, p.z + 212) < 50 * S, 'vilarejo junto ao ringFinal (212,-212)');
  const tents = byName(scene, 'ckesalth-bedouin-tent');
  assert.equal(tents.length, 3, '3 tendas de tecido');
  const tentPos = tents.map((t) => { const q = worldPos(scene, t); return `${q.x},${q.z}`; }).sort();
  // Fase 12.3: centro do vilarejo ×√5 + offsets locais das tendas intactos
  assert.deepEqual(tentPos, [[-8, -3], [6, -5], [11, 7]].map(([lx, lz]) => `${80 * S + lx},${-50 * S + lz}`).sort(), 'tendas nas posições canônicas 5×');
  for (const t of tents) {
    assert.equal(t.children.length, 2, 'tenda: cone de tecido + mastro');
    assert.equal(t.children[0].geometry.type, 'ConeGeometry', 'tenda é pirâmide de tecido');
  }
  const fire = scene.getObjectByName('ckesalth-village-fire');
  assert.ok(fire, 'fogueira do vilarejo presente');
  assert.equal(fire.material.emissive?.getHexString?.(), 'ff6a00', 'chama laranja-chama #FF6A00 (P1.4)');
  assert.ok(scene.getObjectByName('ckesalth-bedouin-banner'), 'estandarte presente');
});

// ---------- refinaria ----------

test('Fase 4b · refinaria: PUMPJACK + flare + 2 tanques', () => {
  const scene = ckesalthScene();
  const refinery = scene.getObjectByName('ckesalth-refinery');
  const p = worldPos(scene, refinery);
  assert.ok(Math.hypot(p.x - (-118 * S - 9), p.z - 108 * S) < 1, `refinaria no distrito da Refinaria (-118√5-9,108√5; -9 m de colisão), não espalhada (está em ${p.x.toFixed(1)},${p.z.toFixed(1)})`);
  assert.ok(Math.hypot(p.x + 224, p.z - 212) < 66 * S, 'refinaria DENTRO do distrito da Refinaria 5× (r 148)');
  // pumpjack — o elemento que tinha ZERO ocorrências em todo o código
  const pumpjack = scene.getObjectByName('ckesalth-pumpjack');
  assert.ok(pumpjack, 'pumpjack presente (antes: grep zero)');
  const pp = worldPos(scene, pumpjack);
  assert.ok(Math.hypot(pp.x - (-118 * S - 13), pp.z - (108 * S - 4)) < 1, `pumpjack no centro 5× + local (-4,-4) (está em ${pp.x.toFixed(1)},${pp.z.toFixed(1)})`);
  const beam = scene.getObjectByName('ckesalth-pumpjack-beam');
  assert.ok(beam, 'viga (gangorra) do pumpjack presente');
  assert.equal(beam.geometry.parameters.width, 4.2, 'viga de 4,2 m');
  assert.equal(beam.children.length, 2, 'viga: cabeça de cavalo + contrapeso');
  assert.equal(beam.material.color.getHexString(), '9a4a1a', 'viga de FERRUGEM #9A4A1A (P1.4)');
  // flare com chama + 2 tanques
  const stack = scene.getObjectByName('ckesalth-refinery-flare-stack');
  assert.ok(stack, 'flare stack da refinaria presente');
  assert.equal(stack.geometry.parameters.height, 12, 'flare stack com 12 m');
  const flame = scene.getObjectByName('ckesalth-refinery-flare-flame');
  assert.equal(flame.material.emissive?.getHexString?.(), 'ff6a00', 'chama do flare laranja-chama');
  const tanks = byName(scene, 'ckesalth-refinery-tank');
  assert.equal(tanks.length, 2, '2 tanques de refinaria');
  const tankPos = tanks.map((t) => { const q = worldPos(scene, t); return `${q.x},${q.z}`; }).sort();
  assert.deepEqual(tankPos, [[-8, 6], [6, -8]].map(([lx, lz]) => `${-118 * S - 9 + lx},${108 * S + lz}`).sort(), 'tanques nas posições canônicas 5×');
  for (const t of tanks) {
    assert.equal(t.children.length, 3, 'tanque: corpo + tampa + respiro');
    assert.equal(t.children[0].material.color.getHexString(), '9a4a1a', 'tanque de FERRUGEM #9A4A1A');
  }
});

// ---------- lagoa de óleo ----------

test('Fase 4b · lagoa de óleo em chamas: disco negro r 9 m + 3 chamas + fagulhas reais', () => {
  const scene = ckesalthScene();
  const lagoon = scene.getObjectByName('ckesalth-oil-lagoon');
  const p = worldPos(scene, lagoon);
  assert.ok(Math.hypot(p.x + 46 * S, p.z - 60 * S) < 1, `lagoa em (-46√5,60√5), entre Refinaria e Terminal (está em ${p.x.toFixed(1)},${p.z.toFixed(1)})`);
  const disc = scene.getObjectByName('ckesalth-oil-lagoon-disc');
  assert.equal(disc.geometry.type, 'CircleGeometry', 'lagoa é um disco plano no chão');
  assert.equal(disc.geometry.parameters.radius, 9, 'lagoa de 9 m de raio (marco, não patch de dressing)');
  assert.equal(disc.material.color.getHexString(), '1a1512', 'óleo PRETO #1A1512 (P1.4)');
  const flames = byName(scene, 'ckesalth-oil-lagoon-flame');
  assert.equal(flames.length, 3, '3 chamas sobre a lagoa');
  for (const f of flames) {
    // chama procedural (flame3d, Lucas 2026-12-29): cone liso lia Roblox
    assert.ok(f.userData.flame?.isFlame, 'chama procedural, não cone');
    assert.equal(f.userData.flame.planes, 3, '3 planos cruzados');
    assert.equal(f.material.emissive?.getHexString?.(), 'ff6a00', 'chama laranja-chama #FF6A00');
  }
  // fagulhas/fumaça REAIS no pool após o tick (não só cone emissivo)
  const system = scene.userData.particles;
  for (let i = 0; i < 150; i++) for (const fn of scene.userData.worldMarks.animators) fn(1 / 60, i / 60);
  assert.ok(system.activeCount > 0, `fogo da lagoa vivo no pool (${system.activeCount})`);
});

// ---------- areia movediça + palmeiras caídas ----------

test('Fase 4b · areia movediça: disco r 10 m + palmeira meio-afundada + Cemitério de Areia', () => {
  const scene = ckesalthScene();
  const qs = scene.getObjectByName('ckesalth-quicksand');
  const p = worldPos(scene, qs);
  assert.ok(Math.hypot(p.x - 95 * S, p.z - 130 * S) < 1, `areia movediça em (95√5,130√5), não espalhada (está em ${p.x.toFixed(1)},${p.z.toFixed(1)})`);
  assert.ok(Math.hypot(p.x - 224, p.z - 212) < 66 * S, 'areia movediça DENTRO do distrito da Areia Movediça 5× (r 148)');
  const disc = scene.getObjectByName('ckesalth-quicksand-disc');
  assert.equal(disc.geometry.type, 'CircleGeometry', 'areia movediça é um disco plano no chão');
  assert.equal(disc.geometry.parameters.radius, 10, 'disco de 10 m de raio (marco, não patch de dressing)');
  const wet = scene.getObjectByName('ckesalth-quicksand-wet');
  assert.equal(wet.geometry.parameters.radius, 5.5, 'centro molhado de 5,5 m (aspecto de areia que engole)');
  assert.equal(wet.material.color.getHexString(), '7a5c3e', 'centro molhado escuro');
  // Cemitério de Areia como lugar nomeado (antes: só abutres, sem estrutura)
  const graves = byName(scene, 'ckesalth-sand-grave');
  assert.equal(graves.length, 3, '3 lápides do Cemitério de Areia');
  for (const g of graves) {
    assert.ok(Math.abs(g.rotation.z) > 0.1, 'lápide inclinada (ruína, não nova)');
  }
});

test('Fase 4b · palmeiras caídas como lápides: 3 heróis (2 no resort, 1 na areia)', () => {
  const scene = ckesalthScene();
  const palms = byName(scene, 'ckesalth-fallen-palm');
  assert.equal(palms.length, 3, '3 palmeiras caídas heróis');
  const palmPos = palms.map((t) => { const q = worldPos(scene, t); return `${q.x},${q.z}`; }).sort();
  // Fase 12.3: centros (resort/areia) ×√5 + offsets locais intactos
  assert.deepEqual(palmPos, [`${-70 * S - 13},${-130 * S + 4}`, `${-70 * S + 13},${-130 * S - 7}`, `${95 * S + 3},${130 * S - 2}`].sort(), 'palmeiras nas posições canônicas 5×');
  for (const palm of palms) {
    const trunk = palm.children[0];
    assert.equal(trunk.geometry.type, 'CylinderGeometry', 'tronco tombado');
    assert.ok(Math.abs(trunk.rotation.z - Math.PI / 2) < 0.3, 'tronco DEITADO (eixo horizontal)');
    assert.ok(trunk.position.y < 0.5, 'tronco no chão');
    assert.equal(palm.children.length, 5, 'palmeira: tronco + raízes + 3 frondes');
    for (const frond of palm.children.slice(2)) {
      assert.equal(frond.geometry.type, 'PlaneGeometry', 'fronde em quad com custo geométrico mínimo');
      assert.equal(frond.geometry.index.count / 3, 2, 'folíolos não elevam o budget de triângulos');
      assert.ok(frond.material.map?.isDataTexture, 'cartela RGBA procedural, sem asset externo');
      const alpha = frond.material.map.image.data.filter((_, i) => i % 4 === 3);
      assert.ok(alpha.some((a) => a === 0) && alpha.some((a) => a === 255),
        'textura recorta fundo transparente e preserva ráquis/folíolos');
      assert.equal(frond.material.alphaTest, .35, 'recorte alfa elimina o quad de fundo');
      frond.geometry.computeBoundingBox();
      const box = frond.geometry.boundingBox;
      assert.ok(box.max.x - box.min.x > 2.3, 'fronde longa o bastante para ler em cenário aberto');
      assert.ok(box.max.y - box.min.y > .8, 'folíolos ocupam faixa lateral da ráquis');
    }
  }
  // a da areia movediça está MEIO-AFUNDADA (mais inclinada e mais baixa)
  const sunk = palms.find((t) => { const q = worldPos(scene, t); return q.x === 95 * S + 3 && q.z === 130 * S - 2; });
  assert.ok(sunk, 'palmeira da areia movediça presente');
  assert.ok(Math.abs(sunk.children[0].rotation.z - Math.PI / 2) > 0.2, 'ponta afundada (inclinação maior)');
  assert.ok(sunk.children[0].position.y < 0.25, 'tronco afundado no disco');
});

// ---------- heróis livres das estruturas fixas dos distritos ----------
// AABBs em metros, copiadas de layout3d.js (estruturas com posição fixa —
// os 6 containers do Industrial (d3) e os 14 props espalhados usam rng e
// NÃO entram aqui: a sobreposição com eles só se prova na captura ao
// vivo, ver Docs/Fase4b_Ckesalth.md §6). Sobreposição = intersecção nos
// DOIS eixos; uma folga num eixo só já basta.
const rectsOverlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

test('Fase 4b · heróis livres das estruturas fixas dos distritos (layout3d)', () => {
  const heroes = [
    { name: 'resort', x0: -87, x1: -54, z0: -139, z1: -117 },
    { name: 'vilarejo', x0: 67, x1: 94, z0: -58, z1: -40 },
    { name: 'refinaria', x0: -128, x1: -107, z0: 98, z1: 116 },
    { name: 'lagoa de óleo', x0: -57, x1: -35, z0: 49, z1: 71 },
    { name: 'areia movediça', x0: 85, x1: 105, z0: 120, z1: 140 },
  ];
  const structures = [
    // Resort (distrito 0, centro -95,-95)
    { name: 'quartel', x0: -108, x1: -82, z0: -102, z1: -88 },
    { name: 'torre do Resort', x0: -130, x1: -120, z0: -82, z1: -72 },
    { name: 'depot do Resort', x0: -71, x1: -59, z0: -115, z1: -107 },
    { name: 'caixa do Resort 1', x0: -91, x1: -83, z0: -73, z1: -65 },
    { name: 'caixa do Resort 2', x0: -112, x1: -106, z0: -120, z1: -114 },
    { name: 'muro do Resort 1', x0: -80, x1: -66, z0: -86.5, z1: -83.5 },
    { name: 'muro do Resort 2', x0: -100.5, x1: -97.5, z0: -137, z1: -121 },
    // Vilarejo (distrito 1, centro 95,-95)
    { name: 'hangar', x0: 78, x1: 112, z0: -106, z1: -84 },
    { name: 'barreira do Vilarejo 1', x0: 65.5, x1: 72.5, z0: -78.5, z1: -71.5 },
    { name: 'barreira do Vilarejo 2', x0: 109.5, x1: 116.5, z0: -72.5, z1: -65.5 },
    { name: 'torre do Vilarejo', x0: 118.5, x1: 127.5, z0: -107.5, z1: -98.5 },
    { name: 'depot do Vilarejo', x0: 82, x1: 92, z0: -127.5, z1: -122.5 },
    { name: 'caixa do Vilarejo 1', x0: 98.5, x1: 103.5, z0: -85.5, z1: -80.5 },
    { name: 'caixa do Vilarejo 2', x0: 72.5, x1: 77.5, z0: -115.5, z1: -110.5 },
    // Refinaria (distrito 2, centro -100,95)
    { name: 'ruína da Refinaria 1', x0: -129, x1: -111, z0: 67, z1: 83 },
    { name: 'ruína da Refinaria 2', x0: -83, x1: -69, z0: 95, z1: 107 },
    { name: 'pavilion da Refinaria', x0: -102, x1: -94, z0: 121, z1: 129 },
    { name: 'caixa da Refinaria 1', x0: -137, x1: -131, z0: 116, z1: 122 },
    { name: 'caixa da Refinaria 2', x0: -108, x1: -104, z0: 87, z1: 91 },
    { name: 'depot da Refinaria', x0: -67, x1: -61, z0: 70, z1: 80 },
    { name: 'muro da Refinaria', x0: -92, x1: -80, z0: 65.5, z1: 68.5 },
    // Areia Movediça (distrito 3, centro 100,95)
    { name: 'galpão 1', x0: 61, x1: 91, z0: 68, z1: 86 },
    { name: 'galpão 2', x0: 115, x1: 137, z0: 102, z1: 116 },
    { name: 'silo 1', x0: 56.5, x1: 63.5, z0: 125.5, z1: 132.5 },
    { name: 'silo 2', x0: 136.5, x1: 143.5, z0: 59.5, z1: 66.5 },
    { name: 'caixa da Areia', x0: 103.5, x1: 108.5, z0: 58.5, z1: 63.5 },
    // Terminal ZEX (distrito 4, centro 0,0)
    { name: 'monolito', x0: -5, x1: 5, z0: -5, z1: 5 },
    { name: 'barreira do Terminal 1', x0: 15.4, x1: 21.4, z0: 6.3, z1: 9.3 },
    { name: 'barreira do Terminal 2', x0: -10.8, x1: -4.8, z0: 16.9, z1: 19.9 },
    { name: 'barreira do Terminal 3', x0: -21.4, x1: -15.4, z0: -9.3, z1: -6.3 },
    { name: 'barreira do Terminal 4', x0: 4.8, x1: 10.8, z0: -19.9, z1: -16.9 },
    { name: 'caixa do Terminal 1', x0: -16.5, x1: -11.5, z0: 9.5, z1: 14.5 },
    { name: 'caixa do Terminal 2', x0: 12.5, x1: 17.5, z0: -14.5, z1: -9.5 },
  ];
  // Fase 12.3: tabelas acima são a especificação 1×; na arena 5× o CENTRO
  // de cada herói/estrutura escala ×√5 (centro do distrito ×√5 + offset
  // local intacto) e os tamanhos não mudam — mesmo assert de não-sobreposição
  // sobre a geometria real 5×.
  const districtCenters1x = [[-95, -95], [95, -95], [-100, 95], [100, 95], [0, 0]];
  const scaleRect = (r) => {
    const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const [dcx, dcz] = districtCenters1x.reduce((best, d) =>
      (Math.hypot(cx - d[0], cz - d[1]) < Math.hypot(cx - best[0], cz - best[1]) ? d : best));
    const nx = Math.round(dcx * S) + (cx - dcx), nz = Math.round(dcz * S) + (cz - dcz);
    return { ...r, x0: nx - (r.x1 - r.x0) / 2, x1: nx + (r.x1 - r.x0) / 2, z0: nz - (r.z1 - r.z0) / 2, z1: nz + (r.z1 - r.z0) / 2 };
  };
  // heróis: centro absoluto ×√5 (não é offset de distrito)
  const scaleHero = (r) => {
    const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const dx = r.name === 'refinaria' ? -9 : 0; // deslocamento mínimo de colisão (worldmarks3d)
    return { ...r, x0: cx * S + dx - (r.x1 - r.x0) / 2, x1: cx * S + dx + (r.x1 - r.x0) / 2, z0: cz * S - (r.z1 - r.z0) / 2, z1: cz * S + (r.z1 - r.z0) / 2 };
  };
  const heroes5x = heroes.map(scaleHero);
  const structures5x = structures.map(scaleRect);
  for (const h of heroes5x) {
    for (const s of structures5x) {
      assert.ok(!rectsOverlap(h, s), `${h.name} sobrepõe ${s.name} (5×)`);
    }
  }
  // e os heróis estão dentro da arena jogável 5× (|x|,|z| < 434)
  const layout = getWorldLayout(SEED, 'Ckesalth');
  assert.equal(layout.size, 894, 'arena 894×894 (Fase 12.3)');
  for (const h of heroes5x) {
    assert.ok(Math.abs(h.x0) < 434 && Math.abs(h.x1) < 434 && Math.abs(h.z0) < 434 && Math.abs(h.z1) < 434, `${h.name} dentro da arena 5×`);
  }
});

// ---------- culling, determinismo, regressão ----------

test('Fase 4b · heróis nunca são cullados (Fase 2.1)', () => {
  const scene = ckesalthScene();
  const heroes = scene.getObjectByName('ckesalth-heroes');
  assert.ok(heroes, 'grupo de heróis presente');
  let checked = 0;
  heroes.traverse((o) => {
    assert.equal(o.userData.noCull, true, `${o.name || o.type}: isento de culling`);
    checked++;
  });
  assert.ok(checked >= 70, `${checked} nós de herói isentos de culling`);
});

test('Fase 4b · posições canônicas idênticas em toda seed (heróis fixos, anel procedural)', () => {
  const heroPos = (seed) => {
    const { scene } = buildScene(seed, 'Ckesalth', null, 'high');
    return ['ckesalth-resort', 'ckesalth-bedouin-village', 'ckesalth-refinery', 'ckesalth-oil-lagoon', 'ckesalth-quicksand']
      .map((n) => { const p = worldPos(scene, scene.getObjectByName(n)); return `${p.x},${p.z}`; }).join(';');
  };
  assert.equal(heroPos(111), heroPos(222), 'heróis fixos: mesma posição em qualquer seed');
  assert.equal(heroPos(111), [[-70, -130], [80, -50], [-118, 108], [-46, 60], [95, 130]].map(([x, z], i) => `${x * S + (i === 2 ? -9 : 0)},${z * S}`).join(';'), 'posições canônicas 5× (refinaria -9 m de colisão)');
});

test('Fase 4b · outros mundos pinados (nada muda fora de Ckesalth)', () => {
  const { scene: barburhen } = buildScene(SEED, 'Barburhen', null, 'high');
  // Barburhen pinado COM os heróis da Fase 3 (#450, mergeada na main):
  // o deepEqual original (só o anel) quebrou no merge da main.
  assert.deepEqual(barburhen.userData.worldMarks.counts, {
    coolingTowers: 2, smokestacks: 3, pipeBridges: 1,
    bandstand: 1, dryLake: 1, railwayStation: 1, tanks: 5, bunkers: 2,
    // Fase B (gráficos dos mundos): vitrine + POI visitável de Barburhen
    // no corredor spawn→centro + detalhe por preset (valores high).
    vitrineStation: 1, vitrineBandstand: 1, vitrineDryLake: 1, vitrineBenches: 3,
    vitrineTank: 1, vitrineBunker: 1, vitrineSkeleton: 1, vitrineBurntCar: 1,
    vitrineCorpses: 3, vitrineDeadTrees: 2,
    vitrineMoss: 14, vitrineGrass: 36, vitrineCracks: 6, vitrineRubble: 15,
  }, 'Barburhen: anel industrial + heróis da Fase 3 + vitrine da Fase B');
  const { scene: priadus } = buildScene(SEED, 'Priadus', null, 'high');
  // Priadus pinado COM os heróis da Fase 4a (#453, mergeada na main):
  // o deepEqual original (só o anel) quebrou no merge da main.
  assert.deepEqual(priadus.userData.worldMarks.counts, {
    waterPlane: 1, temple: 1, coralDomes: 5, mangroves: 26,
    angkorTemple: 1, heroLake: 1, heroIsles: 3, heroBridges: 2, matadouro: 1,
    heroFlora: 7, heroSkeletons: 2, heroCroc: 1, heroVulture: 1,
    vitrineTemple: 1, vitrineStatues: 2, vitrineBraziers: 2, vitrineLake: 1, vitrineIsles: 3, vitrineBridges: 2, vitrineCoralDomes: 5, vitrineMangroves: 6, vitrineFlora: 5, // Fase B: vitrine/POI Priadus (chaves novas)
  }, 'Priadus pinado');
  const { scene: cigkv } = buildScene(SEED, 'CIGKV', null, 'high');
  assert.equal(cigkv.userData.worldMarks.counts.armoryRing, 1, 'CIGKV: anel do pátio intacto');
  assert.equal(cigkv.userData.worldMarks.counts.officerHouses, 3, 'CIGKV: casas dos oficiais intactas');
  const { scene: arukheea } = buildScene(SEED, 'Arukheea', null, 'high');
  assert.equal(arukheea.userData.worldMarks.counts.sea, 1, 'Arukheea: mar intacto');
  assert.equal(arukheea.userData.worldMarks.counts.sharks, 3, 'Arukheea: tubarões intactos');
  // nenhum herói de Ckesalth vaza para outro mundo
  // getObjectByName devolve undefined (não null) quando não acha — com
  // assert/strict, undefined !== null; o `?? null` é o mesmo padrão do
  // teste da Fase 4a (priadus-fase4a.test.js). Sem ele, este laço falhava
  // sempre, mesmo sem nenhum herói vazando.
  for (const s of [barburhen, priadus, cigkv, arukheea]) {
    assert.equal(s.getObjectByName('ckesalth-heroes') ?? null, null, 'heróis de Ckesalth só em Ckesalth');
  }
});

// ---------- animadores + reação à fumaça tóxica ----------

test('Fase 4b · animadores rodam sem erro e o pumpjack balança', () => {
  const { scene } = buildScene(SEED, 'Ckesalth', null, 'high');
  const marks = scene.userData.worldMarks;
  assert.ok(marks.animators.length >= 5, `${marks.animators.length} animadores (tocha + lagoa + pumpjack + emissores)`);
  const beam = scene.getObjectByName('ckesalth-pumpjack-beam');
  for (const fn of marks.animators) fn(1 / 60, 0);
  assert.ok(Math.abs(beam.rotation.z) < 1e-9, 'gangorra no zero em t=0');
  for (const fn of marks.animators) fn(1 / 60, 1.1);
  assert.ok(Math.abs(beam.rotation.z) > 0.1, `gangorra balançou (rotation.z=${beam.rotation.z.toFixed(3)})`);
  // t grande, estado finito
  for (const fn of marks.animators) fn(1 / 60, 130);
  assert.ok(Number.isFinite(beam.rotation.z), 'estado finito em t grande');
  scene.traverse((o) => {
    if (o.isMesh) assert.ok(Number.isFinite(o.position.x + o.position.y + o.position.z), 'posição finita');
  });
});

test('Fase 4b · Ckesalth × smoke: a LAGOA ingle (chama ×) e recua ao idle', () => {
  const { scene } = buildScene(SEED, 'Ckesalth', null, 'high');
  const marks = scene.userData.worldMarks;
  const flames = byName(scene, 'ckesalth-oil-lagoon-flame');
  assert.equal(flames.length, 3, '3 chamas da lagoa');
  const mat = flames[0].material;
  for (const fn of marks.animators) fn(1 / 60, 1);
  const baseIntensity = mat.emissiveIntensity;
  const baseScale = flames[0].scale.y;
  marks.applyHazard('smoke', 1, 180);
  for (const fn of marks.animators) fn(1 / 60, 1); // mesmo t — o boost muda a chama
  assert.ok(mat.emissiveIntensity > baseIntensity * 2, `lagoa incandesce (${mat.emissiveIntensity.toFixed(2)} > ${(baseIntensity * 2).toFixed(2)})`);
  assert.ok(flames[0].scale.y > baseScale + 1, `chama cresce (${flames[0].scale.y.toFixed(2)} > ${(baseScale + 1).toFixed(2)})`);
  // hazard termina → volta à base
  marks.applyHazard(null, 0, 0);
  for (const fn of marks.animators) fn(1 / 60, 1);
  assert.ok(Math.abs(mat.emissiveIntensity - baseIntensity) < 1e-9, 'recuo ao idle');
  // hazard alheio não queima a lagoa nem explode
  assert.doesNotThrow(() => {
    marks.applyHazard('acid', 1, 0);
    for (const fn of marks.animators) fn(1 / 60, 1);
    marks.applyHazard(null, 0, 0);
  }, 'hazard alheio ignorado sem erro');
});

// ---------- decisões travadas (gaps 9 da auditoria) ----------

test('Fase 4b · DECIDIDO: mesas do anel ficam (P1.4 marco nº 2), sem mesa nova', () => {
  const scene = ckesalthScene();
  assert.equal(scene.userData.worldMarks.counts.mesas, 4, '4 mesas do anel preservadas');
  const bases = scene.getObjectByName('ckesalth-mesa-bases');
  assert.ok(bases?.isInstancedMesh, 'mesas em lote instanciado');
  assert.equal(bases.count, 4, 'nenhuma mesa nova');
  // nenhum herói é mesa — os heróis são resort/vila/refinaria/lagoa/areia
  for (const n of ['ckesalth-resort', 'ckesalth-bedouin-village', 'ckesalth-refinery', 'ckesalth-oil-lagoon', 'ckesalth-quicksand']) {
    assert.ok(scene.getObjectByName(n), `${n} presente`);
  }
});

test('Fase 4b · DECIDIDO: lavapatch fica no dressing (Fase 26 o pina); erupção segue fora', () => {
  // A auditoria (gap 9) pediu "remover lavapatch ×2", mas os testes da
  // Fase 26 pinam as fendas de lava com brasas (counts.lavapatch >= 2) e
  // a crosta emissiva — remover quebraria o contrato. O que saiu foi a
  // ERUPÇÃO (evento vulcânico), não a fenda com brasa.
  const scenario = resolveScenario('Ckesalth');
  const layout = getWorldLayout('F4B-LAVA', scenario.id);
  const d = districtDressing(layout, scenario, { density: 1 });
  assert.ok((d.counts.lavapatch ?? 0) >= 2, `fendas de lava com brasas no dressing (${d.counts.lavapatch ?? 0})`);
  assert.notEqual(scenario.survival?.type, 'VOLCANIC_LAVA', 'erupção de lava não é cânon');
  assert.equal(scenario.survival?.type, 'TOXIC_SMOKE', 'o cânon W3 é a fumaça tóxica');
});
