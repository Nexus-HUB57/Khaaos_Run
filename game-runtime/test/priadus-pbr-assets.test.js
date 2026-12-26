// Regressões dos mapas PBR de Priadus: assets compactos, integração headless,
// cavidade de pitcher, superfícies de fauna/flora e placements determinísticos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildScene } from '../src/game3d/world3d.js';
import { carnivorePlacements } from '../src/game3d/vegetation3d.js';
import { priadusPbrMaterial } from '../src/game3d/textures3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { buildMicroDetailMaps } from '../src/game3d/materials3d.js';
import { buildPriadusSwamp } from '../src/game3d/priadusSwamp3d.js';
import { PRIADUS_SWAMP_COUNTS } from '../src/game3d/priadusSwampPlan.js';
const manifest = JSON.parse(readFileSync(new URL('../../docs/assets/world-references/manifest.json', import.meta.url), 'utf8'));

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

const seed = 'priadus-pbr-regression-2026';
const scene = buildScene(seed, 'Priadus', null, 'low').scene;
const textureDir = new URL('../public/assets/textures/priadus/', import.meta.url);
const requiredMaps = [
  'pitcher-leaf-albedo.jpg', 'pitcher-leaf-normal.png', 'pitcher-leaf-roughness.png',
  'crocodile-scales-albedo.jpg', 'crocodile-scales-normal.png', 'crocodile-scales-roughness.png',
];

test('Priadus PBR: albedo, normal e roughness existem nos dois conjuntos compactos', () => {
  for (const filename of requiredMaps) {
    const bytes = readFileSync(new URL(filename, textureDir));
    assert.ok(bytes.length > 1000, `${filename}: asset não vazio`);
  }
  assert.deepEqual(priadusPbrMaterial('pitcher-leaf').userData.pbrMaps, {
    albedo: '/assets/textures/priadus/pitcher-leaf-albedo.jpg',
    normal: '/assets/textures/priadus/pitcher-leaf-normal.png',
    roughness: '/assets/textures/priadus/pitcher-leaf-roughness.png',
  });
  assert.deepEqual(priadusPbrMaterial('crocodile-scales').userData.pbrMaps, {
    albedo: '/assets/textures/priadus/crocodile-scales-albedo.jpg',
    normal: '/assets/textures/priadus/crocodile-scales-normal.png',
    roughness: '/assets/textures/priadus/crocodile-scales-roughness.png',
  });
});

test('Priadus PBR: a cena aplica mapas às superfícies de jacaré e flora e mantém a boca do pitcher', () => {
  const assets = new Set();
  let interiors = 0, basins = 0;
  scene.traverse((object) => {
    if (object.name === 'priadus-pitcher-interior') interiors++;
    if (object.name === 'priadus-pitcher-basin') basins++;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (material?.userData?.pbrAsset) assets.add(material.userData.pbrAsset);
    }
  });
  assert.ok(assets.has('pitcher-leaf'), 'material PBR da flora presente na cena');
  assert.ok(assets.has('crocodile-scales'), 'material PBR da fauna presente na cena');
  assert.equal(priadusPbrMaterial('crocodile-scales').userData.exclusiveSpecies, 'croc');
  const pitcherCount = scene.userData.carniflora?.counts?.pitcher ?? 0;
  assert.ok(pitcherCount > 0, 'pitchers do plano Priadus continuam presentes');
  assert.equal(interiors, pitcherCount, 'cada pitcher tem parede interna escura');
  assert.equal(basins, pitcherCount, 'cada pitcher tem fundo visível');
});

test('Priadus PBR: geração de materiais não altera determinismo dos placements de flora', () => {
  const layout = getWorldLayout(seed, 'Priadus');
  const first = carnivorePlacements(layout, 'Priadus');
  const second = carnivorePlacements(layout, 'Priadus');
  assert.deepEqual(second, first);
  assert.equal(first.counts.pitcher, 7);
  assert.equal(first.counts.snapTrap, 5);
});


test('Priadus PBR: PNGs têm resolução, canais e orientações de dados válidas', () => {
  for (const name of requiredMaps.filter((x) => x.endsWith('.png'))) {
    const b = readFileSync(new URL(name, textureDir));
    assert.deepEqual([...b.subarray(0, 8)], [137,80,78,71,13,10,26,10], `${name}: assinatura PNG`);
    const width = b.readUInt32BE(16), height = b.readUInt32BE(20);
    assert.ok(width >= 256 && height >= 256, `${name}: resolução >=256²`);
    assert.ok([2, 6].includes(b[25]), `${name}: PNG RGB/RGBA`);
    assert.ok(width === height, `${name}: tile quadrado sem rotação baked-in`);
    assert.equal(b[24], 8, `${name}: profundidade de 8 bits`);
    assert.ok(b.indexOf(Buffer.from('IDAT'), 33) > 0, `${name}: dados PNG presentes`);
  }
});

test('Priadus PBR: microdetalhe fauna/pântano tipado, determinístico e escamas exclusivas do jacaré', () => {
  const a = buildMicroDetailMaps('swamp-wet', 0x51a8, 32);
  const b = buildMicroDetailMaps('swamp-wet', 0x51a8, 32);
  assert.deepEqual(a.params, b.params);
  assert.ok(a.params.roughBase >= .65 && a.params.roughBase <= .71);
  assert.equal(priadusPbrMaterial('crocodile-scales').userData.pbrAsset, 'crocodile-scales');
  assert.throws(() => priadusPbrMaterial('fauna-fur'), /Unknown Priadus PBR surface/);
});

test('Priadus pântano: wet/dry compartilham exatamente os meshes e placements canônicos', () => {
  const swampScene = new (scene.constructor)();
  const layout = getWorldLayout(seed, 'Priadus');
  const handle = buildPriadusSwamp(swampScene, layout, { id: 'Priadus' }, { dressingFactor: 1 });
  assert.equal(Object.keys(handle.meshes).length, Object.keys(PRIADUS_SWAMP_COUNTS).length);
  assert.deepEqual(handle.counts, PRIADUS_SWAMP_COUNTS);
  assert.equal(Object.keys(handle.meshes).length, 11, 'uma InstancedMesh por cada uma das 11 famílias');
  assert.equal(Object.values(handle.meshes).filter((m) => m.material.transparent).length, 1, 'poça continua com material independente');
  assert.equal(Object.values(handle.meshes).filter((m) => m.material.userData.pbrPreset === 'swamp-wet-water').length, 1, 'a família de poça mantém um material aquático wet dedicado');
  assert.equal(Object.values(handle.meshes).filter((m) => m.material.emissive?.getHex() !== 0).length, 1, 'esporos continuam com material emissivo independente');
  const wetKinds = ['mudMound', 'rootCluster', 'fallenLog'];
  const dryKinds = ['mossPad', 'fernTuft', 'mangroveSapling', 'skeletonCorpse', 'templeStone', 'walkwayPlank'];
  for (const kind of wetKinds) assert.equal(handle.meshes[kind].material.userData.pbrPreset, 'swamp-wet', `${kind}: perfil úmido`);
  for (const kind of dryKinds) assert.equal(handle.meshes[kind].material.userData.pbrPreset, 'swamp-dry', `${kind}: perfil seco`);
  for (const kind of [...wetKinds, ...dryKinds, 'swampPuddle']) {
    assert.ok(handle.meshes[kind].material.normalMap, `${kind}: normal map conectado`);
    assert.ok(handle.meshes[kind].material.roughnessMap, `${kind}: roughnessMap conectado`);
  }
  assert.equal(handle.meshes.swampPuddle.material.userData.pbrPreset, 'swamp-wet-water');
  assert.equal(handle.meshes.sporeSacCluster.material.userData.pbrPreset, undefined, 'material de esporo continua fora dos perfis solo');
});

test('Manifesto Priadus: profiles e famílias correspondem às 11 famílias de runtime', () => {
  const profiles = manifest.procedural_materials.profiles;
  const byId = Object.fromEntries(profiles.map((profile) => [profile.id, profile]));
  assert.deepEqual(byId['swamp-dry'].families, ['mossPad', 'fernTuft', 'mangroveSapling', 'skeletonCorpse', 'templeStone', 'walkwayPlank']);
  assert.deepEqual(byId['swamp-wet'].families, ['mudMound', 'rootCluster', 'fallenLog']);
  assert.deepEqual(byId['swamp-wet-water'].families, ['swampPuddle']);
  assert.deepEqual(byId['swamp-spore-emissive'].families, ['sporeSacCluster']);
  const families = profiles.flatMap((profile) => profile.families);
  assert.equal(families.length, 11);
  assert.equal(new Set(families).size, 11, 'cada família aparece em um único perfil');
  assert.deepEqual([...families].sort(), Object.keys(PRIADUS_SWAMP_COUNTS).sort());
  for (const profile of profiles.slice(0, 3)) {
    assert.ok(profile.maps.normalMap);
    assert.ok(profile.maps.roughnessMap);
  }
  assert.match(manifest.procedural_materials.integration_contract.roughness_map, /roughnessMap/);
});
