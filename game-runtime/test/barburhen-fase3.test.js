// Khaaos Run — Fase 3 (P1.2) — BARBURHEN, Mundo da Destruição.
//
// A auditoria F2.2 provou que a identidade de Barburhen existia em código
// mas era invisível ao vivo: coreto/lago seco só como props pequenos e
// espalhados no dressing, estação sem edifício, 0 bunkers, 0 tanques,
// paleta de concreto pálido + golden hour. Esta fase promove os 3 marcos
// nomeáveis a heróis DENTRO da arena (grupo 'barburhen-heroes', isento do
// bounds test como os pilões de Arukheea), adiciona os 5 tanques e 2
// bunkers canônicos e trava a paleta fria/cinza com ferrugem + névoa
// verde-ácida. Sem tocar em gameplay (sem survival novo, sem spawns,
// sem ZEX novos — ver Docs/Fase3_Barburhen.md).
//
// NOTA DE EXECUÇÃO: estes testes foram escritos sem execução local (o
// ambiente bloqueou a execução do repo); rodar `npm test` em game-runtime/
// antes do merge — ver Docs/Fase3_Barburhen.md, seção 6.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene, lightingProfile } from '../src/game3d/world3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';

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
const barburhenScene = () => buildScene(SEED, 'Barburhen', null, 'high').scene;
const byName = (scene, name) => {
  const found = [];
  scene.traverse((o) => { if (o.name === name) found.push(o); });
  return found;
};
const worldPos = (scene, o) => {
  scene.updateMatrixWorld(true);
  return o.getWorldPosition(new THREE.Vector3());
};

// ---------- paleta e luz (P1.2) ----------

test('Fase 3 · paleta P1.2: chão de barro rachado, névoa verde-ácida, céu cinza frio', () => {
  const b = SCENARIOS.BARBURHEN;
  assert.equal(b.groundTint, '#6e5138', 'chão é BARRO RACHADO #6E5138 (não concreto pálido #d9d4ca)');
  assert.equal(b.fogColor, '#5c6b66', 'névoa é CINZA-VERDE DE CHUVA #5C6B66 (não bege #a89e92)');
  assert.equal(b.sky.top, '#4e5a64', 'zênite cinza');
  assert.equal(b.sky.horizon, '#a9b3a4', 'horizonte verde-acinzentado frio (não areia quente #d8b894)');
  assert.equal(b.sunDir.y, 0.65, 'sol difuso de fim de manhã nublada (alto, não baixo de fim de tarde)');
  // cena construída usa a paleta (névoa + luz do cenário, não valores antigos)
  const { scene } = buildScene(SEED, 'Barburhen', null, 'high');
  assert.equal(scene.fog.color.getHexString(), '5c6b66', 'FogExp2 com a cor da bíblia');
  assert.equal(scene.userData.lighting.exposure, 1.08, 'exposição levemente subexposta');
  // o dia claro do CIGKV (opção A, travada pelo Lucas) NÃO muda
  assert.equal(SCENARIOS.CIGKV.groundTint, '#8a6f4d', 'CIGKV segue terra/lama');
  assert.equal(SCENARIOS.CIGKV.fogColor, '#b8ccd9', 'CIGKV segue névoa clara');
  assert.equal(SCENARIOS.CIGKV.sky.top, '#5b9bd5', 'CIGKV segue céu azul de dia claro');
});

test('Fase 3 · perfil de luz: fim de manhã nublada, não golden hour', () => {
  const lp = lightingProfile('Barburhen');
  assert.equal(lp.sunColor, '#e6ede8', 'sol difuso frio e branco, não âmbar #f0c7a2');
  assert.equal(lp.sunIntensity, 1.8, 'sol difuso (piso da faixa plausível F41; não duro de golden hour)');
  assert.equal(lp.hemiGround, '#5c6b66', 'rebatida de chuva verde-acinzentada');
  assert.equal(lp.exposure, 1.08, 'exposição levemente subexposta (P1.2)');
  assert.notEqual(lp.sunColor, '#f0c7a2', 'o golden hour urbano saiu');
  // os 5 mundos mantêm perfil próprio (Q1 da auditoria de fidelidade)
  for (const id of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    assert.ok(lightingProfile(id), `${id}: perfil próprio presente`);
  }
  // CIGKV segue dia claro (opção A)
  assert.equal(lightingProfile('CIGKV').sunColor, '#fff3e0', 'CIGKV segue sol alto e branco');
  assert.equal(lightingProfile('CIGKV').exposure, 1.26, 'CIGKV segue exposição neutra-alta');
});

// ---------- heróis: presença e contagens ----------

test('Fase 3 · heróis presentes com contagens exatas (anel industrial preservado)', () => {
  const scene = barburhenScene();
  assert.deepEqual(scene.userData.worldMarks.counts, {
    coolingTowers: 2, smokestacks: 3, pipeBridges: 1,
    bandstand: 1, dryLake: 1, railwayStation: 1, tanks: 5, bunkers: 2,
    // Fase B (gráficos dos mundos): vitrine + POI visitável no corredor
    // spawn→centro (2ª instância das estruturas-assinatura, ≤100 m do
    // spawn) + detalhe posicionado escalado por preset (valores high).
    vitrineStation: 1, vitrineBandstand: 1, vitrineDryLake: 1, vitrineBenches: 3,
    vitrineTank: 1, vitrineBunker: 1, vitrineSkeleton: 1, vitrineBurntCar: 1,
    vitrineCorpses: 3, vitrineDeadTrees: 2,
    vitrineMoss: 14, vitrineGrass: 36, vitrineCracks: 6, vitrineRubble: 15,
  });
  assert.ok(scene.getObjectByName('barburhen-heroes'), 'grupo de heróis presente');
  assert.ok(scene.getObjectByName('barburhen-bandstand'), 'coreto presente');
  assert.ok(scene.getObjectByName('barburhen-dry-lake'), 'lago seco presente');
  assert.ok(scene.getObjectByName('barburhen-railway-station'), 'estação presente');
  assert.equal(byName(scene, 'barburhen-tank').length, 5, '5 tanques');
  assert.equal(byName(scene, 'barburhen-bunker').length, 2, '2 bunkers');
});

test('Fase 3 · coreto central com 1 coluna caída (deitada, não só inclinada)', () => {
  const scene = barburhenScene();
  const bandstand = scene.getObjectByName('barburhen-bandstand');
  const p = worldPos(scene, bandstand);
  assert.ok(Math.hypot(p.x + 98, p.z - 97) < 1, `coreto no centro do Parque (-98,97), não espalhado (está em ${p.x.toFixed(1)},${p.z.toFixed(1)})`);
  assert.ok(Math.hypot(p.x + 100, p.z - 95) < 4, 'coreto junto ao ringFinal (Parque Abandonado)');
  const fallen = scene.getObjectByName('barburhen-bandstand-fallen-column');
  assert.ok(fallen, 'coluna caída presente');
  const fp = worldPos(scene, fallen);
  assert.ok(fp.y < 0.5, `coluna DEITADA no chão (y=${fp.y.toFixed(2)}, não em pé)`);
  assert.ok(Math.abs(Math.abs(fallen.rotation.z) - Math.PI / 2) < 1e-6, 'coluna com eixo horizontal');
  const roof = scene.getObjectByName('barburhen-bandstand-roof');
  assert.equal(roof.material.color.getHexString(), '8c4a26', 'cúpula de FERRUGEM #8C4A26 (P1.2)');
  const mossBand = scene.getObjectByName('barburhen-bandstand-moss');
  assert.equal(mossBand.material.color.getHexString(), '3e7a34', 'banda de MUSGO VIVO #3E7A34 (P1.2)');
  // altura de herói (~9 m), não prop de dressing (~3 m)
  assert.ok(fp.y < 1 && roof.getWorldPosition(new THREE.Vector3()).y > 7, 'coreto em escala de marco (~9 m)');
});

test('Fase 3 · lago seco de lama rachada no Parque', () => {
  const scene = barburhenScene();
  const lake = scene.getObjectByName('barburhen-dry-lake');
  const p = worldPos(scene, lake);
  assert.ok(Math.hypot(p.x + 68, p.z - 122) < 1, `lago a leste do coreto (-68,122), não espalhado (está em ${p.x.toFixed(1)},${p.z.toFixed(1)})`);
  assert.ok(Math.hypot(p.x + 100, p.z - 95) < 66, 'lago DENTRO do distrito do Parque (r 66)');
  const disc = scene.getObjectByName('barburhen-dry-lake-disc');
  assert.equal(disc.geometry.type, 'CircleGeometry', 'lago é um disco plano no chão');
  assert.equal(disc.geometry.parameters.radius, 11, 'bacia de 11 m de raio (marco, não patch de 5 m)');
  assert.equal(disc.material.color.getHexString(), '6e5138', 'barro rachado #6E5138 (P1.2)');
  // grietas + anel de musgo ao redor do disco
  let cracks = 0, mossParts = 0;
  lake.traverse((o) => {
    if (o.isMesh && o.geometry?.type === 'BoxGeometry' && o.material?.color?.getHexString?.() === '4a3524') cracks++;
    if (o.isMesh && o.material?.color?.getHexString?.() === '3e7a34') mossParts++;
  });
  assert.equal(cracks, 7, '7 grietas de evaporação');
  assert.ok(mossParts >= 5, `musgo tomando a borda (${mossParts} partes)`);
});

test('Fase 3 · estação ferroviária ao norte com torre de controle', () => {
  const scene = barburhenScene();
  const station = scene.getObjectByName('barburhen-railway-station');
  const p = worldPos(scene, station);
  assert.ok(p.z < -180 && Math.abs(p.x) < 30, `estação na borda NORTE (está em ${p.x.toFixed(1)},${p.z.toFixed(1)})`);
  const beacon = scene.getObjectByName('barburhen-station-beacon');
  const bp = worldPos(scene, beacon);
  assert.ok(bp.y > 19 && bp.y < 20, `torre de controle com ~19 m de altura (farol a ${bp.y.toFixed(1)} m)`);
  assert.equal(beacon.material.emissive?.getHexString?.(), 'b8d94a', 'farol VERDE-ÁCIDO #B8D94A (P1.2)');
  const zex = scene.getObjectByName('barburhen-station-zex');
  assert.ok(zex, 'farol de extração ZEX na plataforma');
  assert.equal(zex.material.emissive?.getHexString?.(), '39ff88', 'ZEX com a luz do terminal canônico');
  const ties = scene.getObjectByName('barburhen-station-ties');
  assert.ok(ties?.isInstancedMesh, 'dormentes em lote instanciado (1 draw call)');
  assert.equal(ties.count, 24, '24 dormentes (12 por linha × 2 linhas paralelas)');
  // 2 linhas de trilhos: 4 trilhos de aço
  let rails = 0;
  station.traverse((o) => {
    if (o.isMesh && o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.width === 40 && o.geometry.parameters.depth === 0.14) rails++;
  });
  assert.equal(rails, 4, '4 trilhos (2 linhas paralelas)');
});

test('Fase 3 · 5 tanques e 2 bunkers por setor', () => {
  const scene = barburhenScene();
  const tanks = byName(scene, 'barburhen-tank');
  const tankPos = tanks.map((t) => { const p = worldPos(scene, t); return `${p.x},${p.z}`; }).sort();
  assert.deepEqual(tankPos, ['-135,55', '-60,-135', '115,-120', '25,-185', '75,-135'].sort(),
    'tanques nas posições por setor (T1/T2 Industrial, T3 Urbano, T4 Parque, T5 Estação)');
  for (const t of tanks) {
    assert.equal(t.children.length, 4, 'tanque: casco + torre + cano + musgo');
    assert.equal(t.children[0].material.color.getHexString(), '8c4a26', 'casco de FERRUGEM #8C4A26');
    assert.ok(Math.abs(Math.abs(t.children[2].rotation.z) - Math.PI / 2) < 1e-6, 'cano horizontal');
    assert.equal(t.children[3].material.color.getHexString(), '3e7a34', 'musgo tomando o casco');
  }
  const bunkers = byName(scene, 'barburhen-bunker');
  const bunkerPos = bunkers.map((b) => { const p = worldPos(scene, b); return `${p.x},${p.z}`; }).sort();
  assert.deepEqual(bunkerPos, ['-125,-110', '55,-90'].sort(), 'bunkers: 1 Industrial (55,-90), 1 Urbano (-125,-110)');
  for (const b of bunkers) {
    assert.equal(b.children.length, 4, 'bunker: corpo + laje + entrada + musgo');
    assert.equal(b.children[2].material.color.getHexString(), '24282c', 'entrada escura');
  }
});

// ---------- heróis livres das estruturas fixas dos distritos ----------
// AABBs em metros, copiadas de layout3d.js (estruturas com posição fixa —
// as 6 caixas de container do Industrial e os 14 props espalhados usam rng
// e NÃO entram aqui: a sobreposição com eles só se prova na captura ao
// vivo, ver Docs/Fase3_Barburhen.md §6). Sobreposição = intersecção nos
// DOIS eixos; uma folga num eixo só já basta.
const rectsOverlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

test('Fase 3 · heróis livres das estruturas fixas dos distritos (layout3d)', () => {
  const heroes = [
    { name: 'coreto', x0: -104.5, x1: -93.2, z0: 92.2, z1: 107.0 },
    { name: 'lago seco', x0: -79, x1: -57, z0: 111, z1: 133 },
    { name: 'estação', x0: -20, x1: 20, z0: -197, z1: -179.5 },
    { name: 'T1', x0: 70.5, x1: 79.5, z0: -139.5, z1: -130.5 },
    { name: 'T2', x0: 110.5, x1: 119.5, z0: -124.5, z1: -115.5 },
    { name: 'T3', x0: -64.5, x1: -55.5, z0: -139.5, z1: -130.5 },
    { name: 'T4', x0: -139.5, x1: -130.5, z0: 50.5, z1: 59.5 },
    { name: 'T5', x0: 20.5, x1: 29.5, z0: -189.5, z1: -180.5 },
    { name: 'bunker Industrial', x0: 50.1, x1: 59.9, z0: -94.9, z1: -85.1 },
    { name: 'bunker Urbano', x0: -129.9, x1: -120.1, z0: -114.9, z1: -105.1 },
  ];
  const structures = [
    // Parque (distrito 2, centro -100,95)
    { name: 'ruína do Parque 1', x0: -129, x1: -111, z0: 67, z1: 83 },
    { name: 'ruína do Parque 2', x0: -83, x1: -69, z0: 95, z1: 107 },
    { name: 'pavilion do Parque', x0: -102, x1: -94, z0: 121, z1: 129 },
    { name: 'caixa do Parque 1', x0: -137, x1: -131, z0: 116, z1: 122 },
    { name: 'caixa do Parque 2', x0: -108, x1: -104, z0: 87, z1: 91 },
    { name: 'depot do Parque', x0: -67, x1: -61, z0: 70, z1: 80 },
    { name: 'muro do Parque', x0: -92, x1: -80, z0: 65.5, z1: 68.5 },
    // Urbano (distrito 0, centro -95,-95)
    { name: 'quartel', x0: -108, x1: -82, z0: -102, z1: -88 },
    { name: 'torre urbana', x0: -130, x1: -120, z0: -82, z1: -72 },
    { name: 'depot urbano', x0: -71, x1: -59, z0: -115, z1: -107 },
    { name: 'caixa urbana 1', x0: -89.5, x1: -84.5, z0: -71.5, z1: -66.5 },
    { name: 'caixa urbana 2', x0: -112, x1: -106, z0: -120, z1: -114 },
    { name: 'prédio urbano 1', x0: -82, x1: -68, z0: -71, z1: -59 },
    { name: 'prédio urbano 2', x0: -132, x1: -120, z0: -70.5, z1: -59.5 },
    { name: 'muro urbano', x0: -100.5, x1: -97.5, z0: -137, z1: -121 },
    { name: 'muro do Pátio', x0: -80, x1: -66, z0: -86.5, z1: -83.5 },
    // Proving Grounds (distrito 1, centro 95,-95 — no runtime web este é o
    // "Setor Industrial" de Barburhen; os galpões/silos ficam no distrito 3)
    { name: 'hangar', x0: 78, x1: 112, z0: -106, z1: -84 },
    { name: 'torre do Proving', x0: 118.5, x1: 127.5, z0: -107.5, z1: -98.5 },
    { name: 'depot do Proving', x0: 82, x1: 92, z0: -127.5, z1: -122.5 },
    { name: 'barreira do Proving 1', x0: 65.5, x1: 72.5, z0: -78.5, z1: -71.5 },
    { name: 'barreira do Proving 2', x0: 109.5, x1: 116.5, z0: -72.5, z1: -65.5 },
    { name: 'caixa do Proving 1', x0: 98.5, x1: 103.5, z0: -85.5, z1: -80.5 },
    { name: 'caixa do Proving 2', x0: 72.5, x1: 77.5, z0: -115.5, z1: -110.5 },
    { name: 'barreira da estação 1', x0: 45, x1: 81, z0: -58.5, z1: -55.5 },
    { name: 'barreira da estação 2', x0: 109, x1: 145, z0: -58.5, z1: -55.5 },
    { name: 'depot da estação', x0: 86, x1: 104, z0: -57, z1: -49 },
    // Zona de Extração (distrito 3, centro 100,95 — galpões, silos e
    // containers do template compartilhado; longe dos heróis, mas pinados)
    { name: 'galpão 1', x0: 61, x1: 91, z0: 68, z1: 86 },
    { name: 'galpão 2', x0: 115, x1: 137, z0: 102, z1: 116 },
    { name: 'silo 1', x0: 56.5, x1: 63.5, z0: 125.5, z1: 132.5 },
    { name: 'silo 2', x0: 136.5, x1: 143.5, z0: 59.5, z1: 66.5 },
    { name: 'silo extra', x0: 58, x1: 66, z0: 57, z1: 65 },
    { name: 'caixa industrial', x0: 103.5, x1: 108.5, z0: 58.5, z1: 63.5 },
    { name: 'barreira industrial', x0: 123, x1: 145, z0: 127.5, z1: 132.5 },
  ];
  for (const h of heroes) {
    for (const s of structures) {
      assert.ok(!rectsOverlap(h, s), `${h.name} sobrepõe ${s.name}`);
    }
  }
  // Heróis dentro dos limites quadrados do mapa 400×400. A estação fica na
  // borda norte, em z=-195, e sua AABB chega a -197, ainda dentro do mapa.
  const layout = getWorldLayout(SEED, 'Barburhen');
  assert.equal(layout.size, 400, 'arena 400×400');
  const halfSize = layout.size / 2;
  for (const h of heroes) {
    assert.ok(Math.abs(h.x0) < halfSize && Math.abs(h.x1) < halfSize && Math.abs(h.z0) < halfSize && Math.abs(h.z1) < halfSize, `${h.name} dentro da arena`);
  }
});

// ---------- culling, determinismo, regressão ----------

test('Fase 3 · heróis nunca são cullados (Fase 2.1)', () => {
  const scene = barburhenScene();
  const heroes = scene.getObjectByName('barburhen-heroes');
  assert.ok(heroes, 'grupo de heróis presente');
  let checked = 0;
  heroes.traverse((o) => {
    assert.equal(o.userData.noCull, true, `${o.name || o.type}: isento de culling`);
    checked++;
  });
  assert.ok(checked > 50, `${checked} nós de herói marcados`);
});

test('Fase 3 · posições canônicas (iguais em toda seed), rotações variam', () => {
  const pos = (seed) => {
    const { scene } = buildScene(seed, 'Barburhen', null, 'high');
    scene.updateMatrixWorld(true);
    const out = [];
    scene.traverse((o) => {
      if (['barburhen-bandstand', 'barburhen-dry-lake', 'barburhen-railway-station', 'barburhen-tank', 'barburhen-bunker'].includes(o.name)) {
        const p = o.getWorldPosition(new THREE.Vector3());
        out.push(`${o.name}:${p.x.toFixed(2)},${p.z.toFixed(2)}`);
      }
    });
    return out.sort().join('|');
  };
  assert.equal(pos(1234), pos(4242), 'heróis no mesmo lugar em qualquer seed (canônico, não procedural)');
  // variação por instância: os 5 tanques não apontam todos para o mesmo lado
  const { scene } = buildScene(SEED, 'Barburhen', null, 'high');
  const rots = byName(scene, 'barburhen-tank').map((t) => t.rotation.y.toFixed(3));
  assert.ok(new Set(rots).size > 1, `tanques com rotações distintas (${rots.join(', ')})`);
});

test('Fase 3 · outros mundos intactos (contagens pinadas)', () => {
  const counts = (id) => buildScene(SEED, id, null, 'high').scene.userData.worldMarks.counts;
  assert.deepEqual(counts('CIGKV'), {
    watchtowers: 4, targets: 6, masts: 3, armoryRing: 1, holowall: 1,
    officerHouses: 3, dirtRoad: 1, mudPatches: 4, puddles: 5,
    vitrineRing: 1, vitrineHolowall: 1, vitrineHouses: 3,
    vitrineRoad: 1, vitrineMudPatches: 4, vitrinePuddles: 5,
    // BUG 2 — anel/holowall CRUZADOS (segundo toro/plano a 90°): o par
    // cruzado garante o anel legível de qualquer direção de pouso.
    vitrineRingCross: 1, vitrineHolowallCross: 1,
    commandTower: 1, commandTowerHolo: 2, commandTowerRing: 1,
    foregroundRoad: 1, foregroundHouses: 2, foregroundTents: 2, foregroundMasts: 4,
    foregroundBarriers: 6, foregroundCrates: 6, foregroundMudPatches: 4, foregroundPuddles: 6,
  });
  // Contagens dos outros mundos = main atual (Fase 4a Priadus: heróis do
  // templo/lago; Fase 5 Arukheea: quantum removido, vitrine no lugar) +
  // os heróis DESTA PR (Fase 4b Ckesalth: resort, vila, refinaria, lagoa,
  // areia movediça). A Fase 3 só toca Barburhen — estes deepEqual travam
  // regressão cruzada.
  assert.deepEqual(counts('Priadus'), { waterPlane: 1, temple: 1, coralDomes: 5, mangroves: 26, angkorTemple: 1, heroLake: 1, heroIsles: 3, heroBridges: 2, matadouro: 1, heroFlora: 7, heroSkeletons: 2, heroCroc: 1, heroVulture: 1, vitrineTemple: 1, vitrineStatues: 2, vitrineBraziers: 2, vitrineLake: 1, vitrineIsles: 3, vitrineBridges: 2, vitrineCoralDomes: 5, vitrineMangroves: 6, vitrineFlora: 5 }); // Fase B: +vitrine/POI Priadus (chaves novas)
  assert.deepEqual(counts('Ckesalth'), { mesas: 4, columns: 3, flareStack: 1, dunes: 8, resort: 1, bedouinVillage: 1, refinery: 1, oilLagoon: 1, quicksand: 1, vitrineRefinery: 1, vitrineColumns: 3, vitrineTanks: 3, vitrinePipelines: 4, vitrineChimney: 1, vitrineOilLagoon: 1, vitrineFallenPalms: 3, vitrineDunes: 3 }); // Fase B — chaves novas da vitrine/POI
  // Gráficos W4 (2026-12-13): Arukheea ganha o complexo da prisão — pin
  // atualizado acrescentando as chaves novas (vitrineBarbwire 1 → 2 pela
  // cerca de primeiro plano); os demais mundos seguem intactos.
  assert.deepEqual(counts('Arukheea'), { sea: 1, sharks: 3, vitrinePrison: 1, vitrineHeli: 1, vitrineFactory: 1, vitrineBarrels: 3, vitrineHuts: 2, vitrineCemetery: 1, vitrineBarbwire: 2, vitrineCellWings: 2, vitrineGate: 1, vitrineSearchlights: 2, vitrineForegroundRibs: 1 });
});

test('Fase 3 · musgo vivo no mato rasteiro (scrub)', () => {
  const scene = barburhenScene();
  let scrub = 0;
  scene.traverse((o) => {
    if (o.isInstancedMesh && o.geometry?.type === 'PlaneGeometry'
      && o.geometry.parameters.width === 0.9 && o.geometry.parameters.height === 1.35
      && ['5d7a34', '4a6b2f'].includes(o.material?.color?.getHexString?.())) scrub++;
  });
  assert.ok(scrub >= 1, `mato rasteiro de musgo vivo presente (${scrub} lotes)`);
});

test('Fase 3 · animadores rodam sem erro e mantêm estado finito', () => {
  const scene = barburhenScene();
  const marks = scene.userData.worldMarks;
  assert.ok(marks.animators.length >= 4, `animadores registrados (${marks.animators.length}: 3 fumaças + pulso ácido)`);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  for (const fn of marks.animators) fn(1 / 60, 130);
  const beacon = scene.getObjectByName('barburhen-station-beacon');
  assert.ok(Number.isFinite(beacon.material.emissiveIntensity), 'farol com estado finito');
});
