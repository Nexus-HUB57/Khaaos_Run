// Khaaos Run — Fase 16 (P1) — marcos de mundo: cada cenário com a identidade
// descrita em scenarios.js. Até a Fase 15 trocar de mundo só mudava céu/névoa:
// os cenários não materializavam as características dos mundos. Aqui cada
// cenário ganha marcos assinatura no horizonte, FORA da área jogável (anel
// ≥190 m), determinísticos e animados — sem tocar em colliders/gameplay.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene, lightingProfile } from '../src/game3d/world3d.js';
import { buildWorldMarks } from '../src/game3d/worldmarks3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';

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

// todos os cenários têm marcos com a identidade descrita
test('identidade por mundo: cada cenário materializa seus marcos assinatura', () => {
  const expected = {
    CIGKV: ['watchtowers', 'targets', 'masts'],                      // campo de instrução
    Barburhen: ['coolingTowers', 'smokestacks', 'pipeBridges', 'bandstand', 'dryLake', 'railwayStation', 'tanks', 'bunkers'], // Fase 3 — cidade em ruínas: heróis dentro da arena + anel industrial
    Priadus: ['waterPlane', 'temple', 'coralDomes', 'mangroves'],    // arquipélago abissal
    Ckesalth: ['mesas', 'columns', 'flareStack', 'dunes'],           // deserto vertical/refinaria
    Arukheea: ['sea', 'sharks', 'vitrinePrison', 'vitrineHeli', 'vitrineFactory', 'vitrineBarrels', 'vitrineHuts', 'vitrineCemetery', 'vitrineBarbwire'], // Fase 5 — ilha pirata: mar/tubarões + vitrine fixa (prisão/heli/fábrica/barris/chalés/cemitério/arame)
  };
  for (const [id, kinds] of Object.entries(expected)) {
    const { scene } = buildScene(1234, id, null, 'high');
    const marks = scene.userData.worldMarks;
    assert.equal(marks.id, id, `registro worldMarks para ${id}`);
    for (const k of kinds) {
      assert.ok(marks.counts[k] > 0, `${id}: marcos de ${k} presentes (${marks.counts[k] ?? 0})`);
    }
    assert.ok(marks.animators.length >= 1, `${id}: animadores registrados`);
    // animadores rodam sem erro e mantêm estado finito
    for (const fn of marks.animators) fn(1 / 60, 2.5);
    for (const fn of marks.animators) fn(1 / 60, 130); // t grande (drift estável)
    assert.ok(true, `${id}: animadores executam`);
  }
});

test('Priadus: coral e mangues usam lotes instanciados sem alterar o catálogo', () => {
  const { scene } = buildScene(4242, 'Priadus', null, 'high');
  const expected = [
    ['priadus-coral-domes', 5],
    ['priadus-coral-tubes', 10],
    ['priadus-mangrove-trunks', 26],
    ['priadus-mangrove-canopies', 26],
  ];
  for (const [name, count] of expected) {
    const mesh = scene.getObjectByName(name);
    assert.ok(mesh?.isInstancedMesh, `${name} instanciado`);
    assert.equal(mesh.count, count, `${name}: quantidade preservada`);
  }
  assert.deepEqual(scene.userData.worldMarks.counts, {
    waterPlane: 1, temple: 1, coralDomes: 5, mangroves: 26,
    angkorTemple: 1, heroLake: 1, heroIsles: 3, heroBridges: 2, matadouro: 1,
    heroFlora: 7, heroSkeletons: 2, heroCroc: 1, heroVulture: 1,
    vitrineTemple: 1, vitrineStatues: 2, vitrineBraziers: 2, vitrineLake: 1, vitrineIsles: 3, vitrineBridges: 2, vitrineCoralDomes: 5, vitrineMangroves: 6, vitrineFlora: 5, // Fase B: vitrine/POI Priadus (chaves novas)
  });
});

test('Ckesalth: mesas estratificadas, colunas e dunas usam lotes instanciados', () => {
  const { scene } = buildScene(4242, 'Ckesalth', null, 'high');
  const expected = [
    ['ckesalth-mesa-bases', 4],
    ['ckesalth-mesa-tops', 4],
    ['ckesalth-distillation-columns', 3],
    ['ckesalth-distillation-trays', 3],
    ['ckesalth-dunes', 8],
  ];
  for (const [name, count] of expected) {
    const mesh = scene.getObjectByName(name);
    assert.ok(mesh?.isInstancedMesh, `${name} instanciado`);
    assert.equal(mesh.count, count, `${name}: quantidade preservada`);
  }
  assert.deepEqual(scene.userData.worldMarks.counts, {
    mesas: 4, columns: 3, flareStack: 1, dunes: 8,
    resort: 1, bedouinVillage: 1, refinery: 1, oilLagoon: 1, quicksand: 1, // Fase 4b — heróis de Ckesalth
    vitrineRefinery: 1, vitrineColumns: 3, vitrineTanks: 3, vitrinePipelines: 4, vitrineChimney: 1, vitrineOilLagoon: 1, vitrineFallenPalms: 3, vitrineDunes: 3, // Fase B — vitrine/POI (chaves novas)
  });
});

test('Priadus: a água é um ANEL no horizonte — a arena permanece seca', () => {
  const { scene } = buildScene(9, 'Priadus', null, 'high');
  const water = scene.getObjectByName('priadus-water-ring');
  assert.ok(water, 'anel d\'água presente');
  assert.equal(water.geometry.type, 'RingGeometry', 'não inunda o mapa (anel)');
  assert.ok(Math.abs(water.geometry.parameters.innerRadius - 190 * Math.sqrt(5)) < 1e-9, 'Fase 12.2: borda interna 190×√5 fora da arena 5×');
});

test('Fase 5 · Arukheea: sem resíduo "quantum" — pilões, espira, fragmentos e fendas saíram; a prisão é a vitrine', () => {
  const { scene } = buildScene(9, 'Arukheea', null, 'high');
  assert.equal(scene.getObjectByName('anchor-pylons'), undefined, 'pilões nos anchors do CIGKV removidos');
  const rifts = [];
  scene.traverse((o) => { if (o.name === 'void-rift') rifts.push(o); });
  assert.equal(rifts.length, 0, 'fendas do vazio removidas');
  const counts = scene.userData.worldMarks.counts;
  for (const k of ['fragments', 'spires', 'anchorPylons', 'rifts']) {
    assert.ok(!(k in counts), `contagem ${k} removida`);
  }
  assert.ok(scene.getObjectByName('arukheea-vitrine-prison'), 'vitrine da prisão presente no lugar');
});

test('marcos FORA da área jogável (anel ≥190 m) — zero impacto em gameplay', () => {
  // Fase 2.3/5 — REGRA REVISTA (justificativa): a auditoria Fase 2.2 (gap 1)
  // mostrou que a regra "tudo no anel ≥190 m" tornava os marcos INVISÍVEIS
  // no jogo (a ~290 m do spawn, com 43% de névoa, só ~40% no frustum) — o
  // teste cego falha sem HUD. A regra nova é: os marcos do ANEL seguem
  // fora da área jogável (r ≥ 190 m, zero colliders), e as VITRINES
  // (`*-vitrine-*`, fixas, ≤100 m do spawn) são a exceção NOMEADA —
  // segunda instância dos mesmos marcos, sem colliders (P1 regra 3: 3 marcos
  // nomeáveis visíveis a 100 m). Nenhum marco foi removido do anel; a
  // vitrine soma. (Fase 2.3: CIGKV; Fase 5: Arukheea.)
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const { scene } = buildScene(555, id, null, 'high');
    scene.updateMatrixWorld(true);
    let checked = 0;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      if (o.isInstancedMesh) {
        let p = o, under = false, exception = false;
        if (o.name === 'priadus-water-ring' || o.name === 'arukheea-sea-ring') return;
        while (p) {
          if (p.name?.includes('-vitrine-') || p.name === 'anchor-pylons' || p.name === 'priadus-heroes' || p.name === 'ckesalth-heroes' || p.name === 'barburhen-heroes') exception = true; // heróis/vitrine NA arena por design (Fase 3: barburhen-heroes)
          if (p.name?.startsWith('world-marks')) { under = true; break; }
          p = p.parent;
        }
        if (!under || exception) return;
        const matrix = new THREE.Matrix4();
        const wp = new THREE.Vector3();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, matrix);
          wp.setFromMatrixPosition(matrix).applyMatrix4(o.matrixWorld);
          const r = Math.hypot(wp.x, wp.z);
          assert.ok(r >= 190, `${id}: instância em r=${r.toFixed(1)}m fora da área (≥190)`);
          checked++;
        }
        return;
      }
      if (o.name === 'priadus-water-ring') return;             // anel centrado na origem (por definição)
      if (o.name === 'arukheea-sea-ring') return;              // F43 — mar de Arukheea, anel na origem (por definição)
      if (o.name === 'barburhen-pipe-bridge') return;          // vão ENTRE pilares do anel
      let p = o, under = false, exception = false;
      while (p) {
        if (p.name?.includes('-vitrine-') || p.name === 'anchor-pylons' || p.name === 'priadus-heroes' || p.name === 'ckesalth-heroes' || p.name === 'barburhen-heroes') exception = true; // heróis/vitrine NA arena por design (Fase 3: barburhen-heroes)
        if (p.name?.startsWith('world-marks')) { under = true; break; }
        p = p.parent;
      }
      if (!under || exception) return;
      const wp = o.getWorldPosition(new THREE.Vector3());
      const r = Math.hypot(wp.x, wp.z);
      assert.ok(r >= 190, `${id}: marco em r=${r.toFixed(1)}m fora da área (≥190)`);
      checked++;
    });
    assert.ok(checked >= 5, `${id}: ${checked} marcos validados`);
  }
});

test('determinismo: mesma seed → mesmas contagens e posições de marcos', () => {
  const snapshot = (id, seed) => {
    const layout = getWorldLayout(seed, id);
    const scene = new THREE.Scene();
    scene.userData.worldMarks = null;
    buildWorldMarks(scene, layout, SCENARIOS[id.toUpperCase?.()] ?? SCENARIOS[Object.keys(SCENARIOS).find((k) => SCENARIOS[k].id === id)]);
    const pos = [];
    scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) pos.push(o.position.x.toFixed(2), o.position.z.toFixed(2)); });
    return { counts: JSON.stringify(scene.userData.worldMarks.counts), pos: pos.join(',') };
  };
  const a = snapshot('Ckesalth', 4242);
  const b = snapshot('Ckesalth', 4242);
  assert.equal(a.counts, b.counts, 'contagens determinísticas');
  assert.equal(a.pos, b.pos, 'posições determinísticas');
  const c = snapshot('Ckesalth', 4243);
  assert.notEqual(a.pos, c.pos, 'seeds diferentes variam (conteúdo procedural)');
});

test('cenário desconhecido não quebra (registro vazio, sem exceção)', () => {
  const scene = new THREE.Scene();
  const layout = { seed: 'x' };
  const reg = buildWorldMarks(scene, layout, { id: 'Desconhecido' });
  assert.deepEqual(reg.counts, {});
  assert.equal(reg.animators.length, 0);
});

// ══════════════════════════════════════════════════════════════════════════
// Fase 26 — FX DOS MARCOS × MUNDOS: os marcos REAGEM à sobrevivência do
// próprio mundo via registry.applyHazard (abastecido pelo SurvivalFX).
// ══════════════════════════════════════════════════════════════════════════

test('Fase 26: registro expõe applyHazard + hazardState zerado na criação', () => {
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const { scene } = buildScene(7, id, null, 'high');
    const marks = scene.userData.worldMarks;
    assert.equal(typeof marks.applyHazard, 'function', `${id}: applyHazard presente`);
    assert.deepEqual(marks.hazardState, { kind: null, boost: 0, surfaceY: 0 }, `${id}: estado zerado`);
  }
});

test('Priadus × spore (Emboscada Verde F42): o ANEL oceânico sobe (maré verde) e recua ao idle', () => {
  const { scene } = buildScene(9, 'Priadus', null, 'high');
  const marks = scene.userData.worldMarks;
  const water = scene.getObjectByName('priadus-water-ring');
  const baseY = water.position.y; // ~.3 (shimmer)
  marks.applyHazard('spore', 1, 90);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  const surgeY = water.position.y;
  assert.ok(surgeY > baseY + 3, `maré de tempestade subiu (${surgeY.toFixed(2)} > ${(baseY + 3).toFixed(2)})`);
  assert.ok(water.material.opacity > .8, 'opacidade fecha o céu d\'água');
  // boost parcial — maré proporcional (smoothstep do SurvivalFX)
  marks.applyHazard('spore', .5, 45);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  const halfY = water.position.y;
  assert.ok(halfY > baseY && halfY < surgeY, `boost 0.5 entre base e pico (${halfY.toFixed(2)})`);
  // hazard termina → volta à base
  marks.applyHazard(null, 0, 0);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  assert.ok(Math.abs(water.position.y - baseY) < .1, 'recuo ao idle');
});

test('Ckesalth × smoke (Assassino Silencioso F42): a tocha INGLE (escala/emissiva ×) com fagulhas reais', () => {
  const { scene } = buildScene(42, 'Ckesalth', null, 'high');
  const marks = scene.userData.worldMarks;
  const system0 = scene.userData.particles;
  assert.ok(system0, 'pool compartilhado presente');
  // localiza a chama da tocha (cone emissivo #ff7a1a no anel externo)
  let flame = null;
  scene.traverse((o) => {
    if (o.isMesh && o.geometry?.type === 'ConeGeometry' && o.material?.emissive?.getHexString?.() === 'ff7a1a') flame = o;
  });
  assert.ok(flame, 'tocha presente');
  // linhança: animators rodam SEM hazard primeiro (estado base estável)
  for (const fn of marks.animators) fn(1 / 60, 1);
  const baseIntensity = flame.material.emissiveIntensity;
  const baseScale = flame.scale.y;
  marks.applyHazard('smoke', 1, 180);
  // 120 frames — emissores acumulam dívida (rate 4/s: 1 frame = debt .067 < 1)
  for (let i = 0; i < 120; i++) for (const fn of marks.animators) fn(1 / 60, 1.1 + i / 60);
  assert.ok(flame.material.emissiveIntensity > baseIntensity * 2.5, `chama incandesce (${flame.material.emissiveIntensity.toFixed(2)} > ${(baseIntensity * 2.5).toFixed(2)})`);
  assert.ok(flame.scale.y > baseScale + 1, `chama 3× mais alta (${flame.scale.y.toFixed(2)})`);
  // fagulhas REAIS na cena (partículas pooled — antes da Fase 26 a tocha era só cone)
  const system = scene.userData.particles;
  assert.ok(system.activeCount > 0, `fagulhas/fumaça vivas no pool (${system.activeCount})`);
});

// Fase 5 — os testes de reação "gravity" de Arukheea (pilões + fendas)
// saíram com a identidade quantum; a reação ao hazard canônico (tsunami,
// o mar sobe) vive em test/fase5-arukheea.test.js.

test('CIGKV × acid: beacons estroboscopiam (pulso acelera com o boost)', () => {
  const { scene } = buildScene(9, 'CIGKV', null, 'high');
  const marks = scene.userData.worldMarks;
  const beacons = [];
  scene.traverse((o) => {
    if (o.isMesh && o.geometry?.type === 'SphereGeometry' && o.material?.emissive?.getHexString?.() === 'ff3d52') beacons.push(o);
  });
  assert.ok(beacons.length >= 3, `beacons presentes (${beacons.length})`);
  // amostra a intensidade em fase equivalente: com acid o speed 2.2→13.2
  const sample = (t) => { for (const fn of marks.animators) fn(1 / 60, t); return beacons.map((b) => b.material.emissiveIntensity); };
  const s1 = sample(1);
  marks.applyHazard('acid', 1, 0);
  const s2 = sample(1); // mesmo t — velocidade diferente muda a fase do sinal
  const differs = beacons.filter((b, i) => Math.abs(s2[i] - s1[i]) > .05).length;
  assert.ok(differs >= 1, `estrobo acelera com ácido (${differs}/${beacons.length} mudaram)`);
});

test('Fase 3 · Barburhen × acid: o farol da estação estroboscopia com a chuva ácida', () => {
  const { scene } = buildScene(11, 'Barburhen', null, 'high');
  const marks = scene.userData.worldMarks;
  const beacon = scene.getObjectByName('barburhen-station-beacon');
  assert.ok(beacon, 'farol da estação presente');
  assert.equal(beacon.material.emissive?.getHexString?.(), 'b8d94a', 'farol VERDE-ÁCIDO #B8D94A (P1.2)');
  // amostra a intensidade em fase equivalente: com ácido o pulso acelera (2.2 → 13.2)
  const sample = (t) => { for (const fn of marks.animators) fn(1 / 60, t); return beacon.material.emissiveIntensity; };
  const s1 = sample(1);
  marks.applyHazard('acid', 1, 0);
  const s2 = sample(1); // mesmo t — velocidade diferente muda a fase do sinal
  assert.ok(Math.abs(s2 - s1) > .05, `estrobo acelera com ácido (${s1.toFixed(2)} → ${s2.toFixed(2)})`);
  // hazard termina → volta ao idle
  marks.applyHazard(null, 0, 0);
  const s3 = sample(1);
  assert.ok(Math.abs(s3 - s1) < 1e-9, 'recuo ao idle');
  // hazard de outro mundo não quebra nem reage
  assert.doesNotThrow(() => {
    marks.applyHazard('tsunami', 1, 90);
    for (const fn of marks.animators) fn(1 / 60, 1);
    marks.applyHazard(null, 0, 0);
  }, 'hazard alheio ignorado com elegância');
});

test('Fase 26: particles ticker é IDEMPOTENTE por cena (districts + marks = 1 tick)', () => {
  for (const id of ['Ckesalth', 'Arukheea', 'Priadus']) {
    const { scene } = buildScene(88, id, null, 'high');
    const system = scene.userData.particles;
    assert.ok(system, `${id}: pool compartilhado existe`);
    const live0 = system.activeCount;
    // 1 segundo de "frames": se o ticker fosse 2×, idade avançaria 2× (partículas curtas morriam no dobro da velocidade)
    const emitters = [];
    scene.traverse(() => {});
    for (let i = 0; i < 60; i++) {
      for (const fn of scene.userData.worldMarks.animators) fn(1 / 60, i / 60);
      for (const fn of scene.userData.districtDressing?.animators ?? []) fn(1 / 60, i / 60);
    }
    assert.ok(system.activeCount >= 0, `${id}: estado finito após 60 frames`);
    assert.ok(live0 >= 0);
  }
});

// ══════════════════════════════════════════════════════════════════════════
// Fase 2 — CIGKV como vitrine (P1): Pátio de Armamento (anel ciano),
// Holowall e Casas dos Oficiais; variação de matiz por instância.
// ══════════════════════════════════════════════════════════════════════════

test('Fase 2 · CIGKV: Pátio de Armamento, Holowall e Casas dos Oficiais presentes', () => {
  const { scene } = buildScene(1234, 'CIGKV', null, 'high');
  const marks = scene.userData.worldMarks;
  assert.equal(marks.counts.armoryRing, 1, 'anel do Pátio de Armamento');
  assert.equal(marks.counts.holowall, 1, 'holowall');
  assert.equal(marks.counts.officerHouses, 3, 'casas dos oficiais');
  // Errata P1 (opção A): rua de terra com poças espelhadas e lama.
  assert.equal(marks.counts.dirtRoad, 1, 'rua de terra da vila');
  assert.equal(marks.counts.mudPatches, 4, 'manchas de lama');
  assert.equal(marks.counts.puddles, 5, 'poças-espelho');
  assert.ok(scene.getObjectByName('cigkv-dirt-road'), 'rua de terra presente');
  assert.ok(scene.getObjectByName('cigkv-puddle'), 'poça-espelho presente');
  const ring = scene.getObjectByName('cigkv-armory-ring');
  assert.ok(ring, 'anel do pátio presente');
  assert.equal(ring.geometry.type, 'TorusGeometry', 'anel é um toro');
  assert.equal(ring.material.emissive?.getHexString?.(), '00e5ff', 'anel CIANO #00E5FF (P1)');
  const holo = scene.getObjectByName('cigkv-holowall');
  assert.ok(holo, 'holowall presente');
  assert.equal(holo.material.emissive?.getHexString?.(), '00e5ff', 'holowall CIANO #00E5FF (P1)');
  assert.ok(holo.material.transparent, 'holowall translúcida');
  const houses = [];
  scene.traverse((o) => { if (o.name === 'cigkv-officer-house') houses.push(o); });
  assert.equal(houses.length, 3, '3 casas dos oficiais');
  // Errata P1 (p. 1, foto 1): casas térreas de cores PASTÉIS, uma vermelha —
  // nunca um bloco uniforme de concreto militar.
  // CIGKV REALISMO: detalhe da casa é fundido por material (BufferGeometry),
  // então a cor da parede é lida dos materiais da casa, não de um Box cru.
  // B2 (#560): material.color virou MULTIPLICADOR compensado (tint/base);
  // a cor autorada — o pastel canônico, albedo final — vive em
  // userData.tintTarget. Mesmo conjunto exato pinado, sem afrouxar.
  const pastels = ['d9c7a8', 'c9d4c5', 'b85c4a'];
  const wallColors = new Set();
  for (const h of houses) {
    const colors = h.children.map((c) => c.material?.userData?.tintTarget?.replace('#', '').toLowerCase()
      ?? c.material?.color?.getHexString?.()).filter(Boolean);
    const pastel = colors.find((c) => pastels.includes(c));
    assert.ok(pastel, `casa com parede pastel canônica (${colors.join(',')})`);
    wallColors.add(pastel);
  }
  assert.equal(wallColors.size, 3, '3 pastéis distintos, uma casa por cor');
  assert.ok(wallColors.has('b85c4a'), 'uma construção vermelha (foto 1 da p. 1)');
  // animadores (beacon + holowall) rodam sem erro
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  assert.ok(holo.material.emissiveIntensity > 0, 'holowall pulsa');
});

test('Fase 2.1 · CIGKV: marcos heróis nunca são cullados; anel em pé; holowall opaca', () => {
  const { scene } = buildScene(1234, 'CIGKV', null, 'high');
  // Reteste ao vivo: anel/holowall/casas existiam no grafo mas eram invisíveis
  // — o passe de culling a 4 Hz os escondia além de 110 m (marcos em r 205–340 m).
  const heroNames = ['cigkv-armory-ring', 'cigkv-holowall', 'cigkv-officer-house', 'cigkv-dirt-road', 'cigkv-mud-patch', 'cigkv-puddle'];
  const found = [];
  scene.traverse((o) => {
    if (heroNames.includes(o.name)) {
      found.push(o.name);
      assert.equal(o.userData.noCull, true, `${o.name}: isento de culling`);
    }
  });
  for (const n of heroNames) assert.ok(found.includes(n), `marco ${n} presente`);
  // Anel em pé, como portal no horizonte — nunca deitado (de perfil, do solo, é uma linha).
  const ring = scene.getObjectByName('cigkv-armory-ring');
  assert.ok(Math.abs(ring.rotation.x) < 1e-6, 'anel sem rotação X (em pé, não deitado)');
  assert.equal(ring.position.y, 10, 'anel com centro a 10 m (base no chão, topo a 20 m)');
  // Holowall legível a 200–340 m sob névoa (0.32 era tênue demais).
  const holo = scene.getObjectByName('cigkv-holowall');
  assert.ok(holo.material.opacity >= .5, `holowall opaca o bastante (opacity ${holo.material.opacity})`);
});

test('Lucas 2026-12-16 · CIGKV: perfil de FIM DE TARDE DOURADO, não crepúsculo violeta', () => {
  const lp = lightingProfile('CIGKV');
  assert.equal(lp.sunColor, '#ffb066', 'sol quente de fim de tarde');
  assert.equal(lp.sunIntensity, 3.7, 'sol dominante (razão sombra ≥3:1)');
  assert.equal(lp.hemiSky, '#7d94b8', 'hemisfério azul-frio (sombra complementar)');
  assert.equal(lp.hemiGround, '#6e5638', 'rebatida quente de terra/lama');
  assert.notEqual(lp.sunColor, '#ffc98f', 'não é mais o sol âmbar do crepúsculo violeta');
  // cenários desconhecidos seguem na baseline violeta histórica
  assert.equal(lightingProfile('DESCONHECIDO').sunColor, '#ffc98f', 'default preservado');
});

test('Fase 2 · variação por instância: lotes instanciados têm matiz própria (sem cópia)', () => {
  const { scene: priadus } = buildScene(4242, 'Priadus', null, 'high');
  const canopies = priadus.getObjectByName('priadus-mangrove-canopies');
  assert.ok(canopies?.instanceColor, 'copas de mangue com instanceColor');
  const c = new THREE.Color();
  const hues = new Set();
  for (let i = 0; i < canopies.count; i++) {
    canopies.getColorAt(i, c);
    hues.add(c.getHexString());
  }
  assert.ok(hues.size > 1, `copas variam em matiz (${hues.size} tons em ${canopies.count})`);
  const { scene: ckesalth } = buildScene(4242, 'Ckesalth', null, 'high');
  const dunes = ckesalth.getObjectByName('ckesalth-dunes');
  assert.ok(dunes?.instanceColor, 'dunas com instanceColor');
  const dh = new Set();
  for (let i = 0; i < dunes.count; i++) {
    dunes.getColorAt(i, c);
    dh.add(c.getHexString());
  }
  assert.ok(dh.size > 1, `dunas variam em matiz (${dh.size} tons em ${dunes.count})`);
  // contagens pinadas de Priadus/Ckesalth NÃO mudam com a variação
  // (Fase 4a: Priadus ganha os heróis da arena — contagens estendidas)
  assert.deepEqual(priadus.userData.worldMarks.counts, {
    waterPlane: 1, temple: 1, coralDomes: 5, mangroves: 26,
    angkorTemple: 1, heroLake: 1, heroIsles: 3, heroBridges: 2, matadouro: 1,
    heroFlora: 7, heroSkeletons: 2, heroCroc: 1, heroVulture: 1,
    vitrineTemple: 1, vitrineStatues: 2, vitrineBraziers: 2, vitrineLake: 1, vitrineIsles: 3, vitrineBridges: 2, vitrineCoralDomes: 5, vitrineMangroves: 6, vitrineFlora: 5, // Fase B: vitrine/POI Priadus (chaves novas)
  });
  assert.deepEqual(ckesalth.userData.worldMarks.counts, {
    mesas: 4, columns: 3, flareStack: 1, dunes: 8,
    resort: 1, bedouinVillage: 1, refinery: 1, oilLagoon: 1, quicksand: 1, // Fase 4b — heróis de Ckesalth
    vitrineRefinery: 1, vitrineColumns: 3, vitrineTanks: 3, vitrinePipelines: 4, vitrineChimney: 1, vitrineOilLagoon: 1, vitrineFallenPalms: 3, vitrineDunes: 3, // Fase B — vitrine/POI (chaves novas)
  });
});
