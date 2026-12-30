// Khaaos Run — Fase 12.3 CKESALTH FAUNA (worker C): vitrine do primeiro
// quadro ancorada no SLOT REAL do COMBOIO + corredor + bind caça↔visual.
//
// Diagnóstico medido antes (seeds CIGKV-3D-01/FAUNA-1, 1× e 5× simulado):
// 0 fauna no cone retrato do slot e 0 no corredor desembarque→centro — a
// fauna canônica (gafanhotos/mosquitos/escorpiões/abutres) vivia nos
// centros de distrito, invisível no desembarque. Ckesalth desembarca de
// comboio: o slot do jogador é convoySlotPose(rota, caminhão 0, lugar 0)
// (grade 20×5), NÃO o platformSlotPose do trem — ancorar no trem erraria
// o quadro por ~10 m.
//
// O sandbox da 12.3 ainda é 1× (spawn 125,−80); o worker A vira 5×
// (spawn 280,−179, distritos escalam via layout). Este teste prova as
// DUAS escalas: layout real 1× e layout 5× simulado do mesmo jeito que o
// layout3d escala (centros/raios de distrito ×√5, estruturas acompanham o
// centro do distrito, spawn 280,−179) — sem tocar em safeZone/scenarios.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { faunaPlacements, buildFauna, FAUNA_PLAN, FAUNA_REAL_SIZE } from '../src/game3d/fauna3d.js';
import { trainRoute, seedHashOf, platformSlotPose } from '../src/shared/zuTrain.js';
import { convoySlotPose } from '../src/shared/zuConvoy.js';
import { huntSpeciesForScenario } from '../src/game3d/hunger3d.js';

const SEEDS = ['CIGKV-3D-01', 'FAUNA-1', 'CKESALTH-12-3'];

// Layout 5× simulado (gramática do layout3d: distrito escala, cluster de
// estruturas mantém offset a partir do centro do distrito).
function scaledLayout5x(layout) {
  const S = Math.sqrt(5);
  const districts = layout.districts.map((d) => ({
    ...d, cx: Math.round(d.cx * S), cz: Math.round(d.cz * S), r: Math.round(d.r * S),
  }));
  const shiftOf = (x, z) => {
    let best = 0, bd = Infinity;
    layout.districts.forEach((d, i) => {
      const dd = (x - d.cx) ** 2 + (z - d.cz) ** 2;
      if (dd < bd) { bd = dd; best = i; }
    });
    return { dx: districts[best].cx - layout.districts[best].cx, dz: districts[best].cz - layout.districts[best].cz };
  };
  const move = (c) => {
    const { dx, dz } = shiftOf((c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2);
    return { ...c, minX: c.minX + dx, maxX: c.maxX + dx, minZ: c.minZ + dz, maxZ: c.maxZ + dz };
  };
  return {
    ...layout,
    playerSpawn: { x: 280, z: -179 },
    districts,
    colliders: (layout.colliders ?? []).map(move),
    placementColliders: (layout.placementColliders ?? []).map(move),
  };
}

const layoutsOf = (seed) => {
  const real = getWorldLayout(seed, 'Ckesalth');
  return [['1x', real], ['5x-simulado', scaledLayout5x(real)]];
};

// Frame do slot do comboio olhando para o centro (faceCenterYaw).
function slotFrame(layout) {
  const route = trainRoute(layout.playerSpawn, seedHashOf(layout.seed));
  const slot = convoySlotPose(route, 0, 0, 0);
  const len = Math.hypot(slot.x, slot.z) || 1;
  return { route, slot, ux: -slot.x / len, uz: -slot.z / len, len };
}
const rel = (f, p) => {
  const dx = p.x - f.slot.x, dz = p.z - f.slot.z;
  const along = dx * f.ux + dz * f.uz;
  const lat = dx * -f.uz + dz * f.ux;
  return { along, lat, dist: Math.hypot(dx, dz), angDeg: Math.atan2(Math.abs(lat), along) * 180 / Math.PI };
};
// Segmento XZ × AABB (slab) — oclusão da vitrine por estrutura alta.
function segmentHitsBox(x0, z0, x1, z1, c) {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dz = z1 - z0;
  for (const [p, d, lo, hi] of [[x0, dx, c.minX, c.maxX], [z0, dz, c.minZ, c.maxZ]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return null; }
    else {
      let a = (lo - p) / d, b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) return null;
    }
  }
  return t1 > .02 && t0 < .98 ? t0 : null;
}
// Oclusão 3D real: collider só bloqueia se o topo passa da linha de
// visada olho (1,6 m) → alvo (solo ~0,3 m; abutre na altura do térmico)
// no ponto de cruzamento — prédio de 6 m não esconde ave a 17 m.
function occluded(layout, slot, item) {
  const targetH = item.kind === 'vulture' ? item.height : item.kind === 'mosquito' ? 1.05 : .3;
  return (layout.colliders ?? []).some((c) => {
    const t = segmentHitsBox(slot.x, slot.z, item.x, item.z, c);
    return t != null && (c.yMax ?? 99) > 1.6 + (targetH - 1.6) * t;
  });
}

test('Ckesalth fauna: vitrine no slot do COMBOIO (retrato+landscape, LOS livre) em 1× e 5×', () => {
  // meio-FOV horizontal: retrato (FOVy 62, aspect ~0,46) ≈ 15,5°;
  // landscape 16:9 ≈ 46°. A vitrine mira ≤12° — dentro dos dois.
  for (const seed of SEEDS) {
    for (const [scale, layout] of layoutsOf(seed)) {
      const f = slotFrame(layout);
      // âncora é o comboio, não o trem: slots diferem de verdade
      const trainSlot = platformSlotPose(f.route, 0, 0, 0);
      assert.ok(Math.hypot(f.slot.x - trainSlot.x, f.slot.z - trainSlot.z) > 5,
        `${seed}/${scale}: slot do comboio ≠ slot do trem`);
      for (const density of [1, .7]) { // High e Low (moto g100)
        const plan = faunaPlacements(layout, 'Ckesalth', { density });
        const show = plan.items.filter((i) => i.showcase);
        const kinds = show.map((i) => i.kind).sort();
        assert.deepEqual(kinds, ['locust', 'mosquito', 'scorpion', 'scorpion', 'vulture'],
          `${seed}/${scale}/d${density}: vitrine canônica completa (${kinds})`);
        for (const item of show) {
          const r = rel(f, item);
          assert.ok(r.along > 0 && r.angDeg <= 12,
            `${seed}/${scale}: ${item.kind} no cone retrato (ângulo ${r.angDeg.toFixed(1)}° ≤ 12° < 15,5°)`);
          assert.ok(r.angDeg <= 46, `${seed}/${scale}: ${item.kind} também no landscape`);
          assert.equal(occluded(layout, f.slot, item), false,
            `${seed}/${scale}: LOS livre p/ ${item.kind} da vitrine`);
          if (item.kind === 'vulture') {
            const elev = Math.atan2(item.height - 1.6, r.dist) * 180 / Math.PI;
            assert.ok(elev > 8 && elev <= 25,
              `${seed}/${scale}: abutre em térmico baixo no quadro (elevação ${elev.toFixed(1)}° < 31°)`);
          } else {
            assert.ok(item.homeR > 0 && item.homeR <= 5,
              `${seed}/${scale}: ${item.kind} homeR curto anti-deriva (${item.homeR} m)`);
            assert.ok(item.cross, `${seed}/${scale}: ${item.kind} com travessia lateral inicial`);
            const cross = rel(f, item.cross);
            assert.ok(Math.sign(cross.lat) !== Math.sign(r.lat) || Math.abs(cross.lat) > 2,
              `${seed}/${scale}: ${item.kind} cruza o quadro lateralmente`);
          }
        }
        // escorpião natural pede proximidade: o mais perto a ≤9 m do slot
        const nearest = Math.min(...show.filter((i) => i.kind === 'scorpion').map((i) => rel(f, i).dist));
        assert.ok(nearest <= 9, `${seed}/${scale}: escorpião reconhecível a ${nearest.toFixed(1)} m`);
      }
    }
  }
});

test('Ckesalth fauna: espécies só do cânone W3 (sem gaivota, sem espécie nova)', () => {
  assert.deepEqual(Object.keys(FAUNA_PLAN.Ckesalth).sort(),
    ['locust', 'mosquito', 'scorpion', 'vulture']);
  for (const seed of SEEDS) {
    for (const [, layout] of layoutsOf(seed)) {
      const plan = faunaPlacements(layout, 'Ckesalth', { density: 1 });
      assert.deepEqual([...plan.species].sort(), ['locust', 'mosquito', 'scorpion', 'vulture']);
      assert.equal(plan.counts.seagull ?? 0, 0, 'nenhuma gaivota no deserto');
    }
  }
  assert.deepEqual(huntSpeciesForScenario('Ckesalth'), ['scorpion', 'locust']);
});

test('Ckesalth fauna: corredor desembarque→centro povoado + Cemitério mantém abutres', () => {
  for (const seed of SEEDS) {
    for (const [scale, layout] of layoutsOf(seed)) {
      const f = slotFrame(layout);
      for (const density of [1, .7]) {
        const plan = faunaPlacements(layout, 'Ckesalth', { density });
        // fauna de solo fora da vitrine reancorada no corredor (flag) e
        // de fato dentro da faixa do eixo slot→centro
        const corridor = plan.items.filter((i) => !i.showcase && !i.band && i.corridor != null);
        assert.ok(corridor.length >= 3,
          `${seed}/${scale}/d${density}: corredor povoado (${corridor.length}; antes: 0)`);
        for (const item of corridor) {
          const r = rel(f, item);
          assert.ok(r.along >= 55 && Math.abs(r.lat) <= 45,
            `${seed}/${scale}: ${item.kind} no corredor (along ${r.along.toFixed(0)}, lat ${r.lat.toFixed(0)})`);
          assert.ok(Math.hypot(item.x, item.z) < f.len * 1.15,
            `${seed}/${scale}: ${item.kind} dentro do anel inicial`);
        }
        // cânone F48: banda NÃO-vitrine segue sobre o Cemitério de Areia
        // (distrito 3) em térmico alto — inclusive no Low
        const cemetery = layout.districts[3];
        const home = plan.items.filter((i) => i.kind === 'vulture' && !i.showcase);
        assert.ok(home.length >= 1, `${seed}/${scale}/d${density}: abutres do Cemitério presentes`);
        for (const band of home) {
          assert.ok(Math.hypot(band.x - cemetery.cx, band.z - cemetery.cz) <= cemetery.r,
            `${seed}/${scale}: térmico sobre o Cemitério de Areia`);
          assert.ok(band.height >= 24, `${seed}/${scale}: térmico alto do Cemitério (${band.height.toFixed(0)} m)`);
        }
      }
    }
  }
});

test('Ckesalth fauna: tamanho natural na vitrine (sem multiplicador showcase)', () => {
  const layout = getWorldLayout('CIGKV-3D-01', 'Ckesalth');
  const scene = new THREE.Scene();
  const fauna = buildFauna(scene, layout, resolveScenario('Ckesalth'), { dressingFactor: .7 });
  const sizeOf = (obj) => {
    const box = new THREE.Box3().setFromObject(obj);
    const s = box.getSize(new THREE.Vector3());
    return Math.max(s.x, s.y, s.z);
  };
  const scorpions = fauna.group.children.filter((c) => c.userData.species === 'scorpion');
  const showScorpions = scorpions.filter((c) => c.userData.showcase);
  assert.equal(showScorpions.length, 2, 'vitrine de escorpiões marcada (bind não rouba)');
  for (const s of showScorpions) {
    const dim = sizeOf(s);
    assert.ok(dim >= .1 && dim <= .22,
      `escorpião da vitrine em tamanho natural (${(dim * 100).toFixed(0)} cm; referência ${FAUNA_REAL_SIZE.scorpion * 100} cm)`);
  }
  // vitrine não é maior que o escorpião comum (só variação de indivíduo)
  const common = scorpions.filter((c) => !c.userData.showcase).map(sizeOf);
  assert.ok(Math.max(...showScorpions.map(sizeOf)) <= Math.max(...common) * 1.15,
    'sem multiplicador de escala na vitrine');
  const band = fauna.group.children.find((c) => c.userData.species === 'vulture' && c.userData.showcase);
  assert.ok(band, 'banda de abutres da vitrine presente no Low');
  for (const bird of band.children) {
    const span = sizeOf(bird);
    assert.ok(span >= 2 && span <= 3.1, `envergadura natural do abutre (${span.toFixed(2)} m)`);
  }
});

test('Ckesalth fauna: bind caça↔visual fechado no Low (sem caça invisível)', () => {
  // sim spawna 4 escorpiões + 3 enxames de gafanhoto (sim3d
  // #spawnGameAnimals); a vitrine não é bindável — o Low precisa de
  // meshes bindáveis ≥ caça, e o bind real precisa amarrar todos.
  for (const seed of SEEDS) {
    for (const [scale, layout] of layoutsOf(seed)) {
      const plan = faunaPlacements(layout, 'Ckesalth', { density: .7 });
      const bindable = (kind) => plan.items.filter((i) => i.kind === kind && !i.showcase && !i.band).length;
      assert.ok(bindable('scorpion') >= 4, `${seed}/${scale}: escorpiões bindáveis no Low (${bindable('scorpion')} ≥ 4)`);
      assert.ok(bindable('locust') >= 3, `${seed}/${scale}: enxames bindáveis no Low (${bindable('locust')} ≥ 3)`);
    }
  }
  const layout = getWorldLayout('CIGKV-3D-01', 'Ckesalth');
  const scene = new THREE.Scene();
  const fauna = buildFauna(scene, layout, resolveScenario('Ckesalth'), { dressingFactor: .7 });
  const gameAnimals = [
    ...Array.from({ length: 4 }, (_, i) => ({ id: `ga-s${i}`, species: 'scorpion', x: 0, z: 0, alive: true })),
    ...Array.from({ length: 3 }, (_, i) => ({ id: `ga-l${i}`, species: 'locust', x: 0, z: 0, alive: true })),
  ];
  fauna.bindGameAnimals(gameAnimals);
  assert.equal(fauna.meshById.size, 7, 'toda a caça da sim tem corpo visual no Low');
  for (const mesh of fauna.meshById.values()) {
    // 2026-12-21 (Lucas): vitrine terrestre E caca atingivel — bind amarra vitrine primeiro
    assert.ok(mesh.userData.gameId != null, 'mesh amarrado a animal de gameplay');
  }
});

test('Ckesalth fauna: determinismo (mesma seed/layout → mesmos placements)', () => {
  const layout = scaledLayout5x(getWorldLayout('CIGKV-3D-01', 'Ckesalth'));
  const a = faunaPlacements(layout, 'Ckesalth', { density: .7 });
  const b = faunaPlacements(layout, 'Ckesalth', { density: .7 });
  assert.deepEqual(a.items, b.items);
});

test('Ckesalth fauna: gafanhoto mantém pernas articuladas, geometria determinística e escala natural', () => {
  const layout = getWorldLayout('CIGKV-3D-01', 'Ckesalth');
  const buildLocust = () => {
    const scene = new THREE.Scene();
    const fauna = buildFauna(scene, layout, resolveScenario('Ckesalth'), { dressingFactor: .7 });
    const swarm = fauna.group.children.find((child) => child.userData.species === 'locust');
    assert.ok(swarm, 'enxame de gafanhotos presente no Ckesalth');
    return swarm.userData.swarmMesh.geometry;
  };
  const a = buildLocust();
  const b = buildLocust();
  assert.equal(a.attributes.position.count / 3, 68,
    'tíbia/tarso articulados sem aumentar os 68 tris por indivíduo');
  assert.deepEqual([...a.attributes.position.array], [...b.attributes.position.array],
    'mesma geometria procedural em builds repetidos');
  assert.deepEqual([...a.attributes.color.array], [...b.attributes.color.array],
    'tonalidade das articulações determinística');
  a.computeBoundingBox();
  const size = a.boundingBox.getSize(new THREE.Vector3());
  const naturalSpan = Math.max(size.x, size.y, size.z) * .15; // escala fixa aplicada pelo builder do enxame
  assert.ok(naturalSpan >= .065 && naturalSpan <= .085,
    `gafanhoto permanece em escala natural (~7 cm; ${naturalSpan.toFixed(3)} m)`);
});
