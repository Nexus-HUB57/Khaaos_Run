// Khaaos Run — construções envelhecidas + flora com textura (veredito do
// Lucas no moto g(100), 2026-12-14, Barburhen):
//   3. "as construções com aspectos regulares, lisos, sem detalhes
//      envelhecidos" — mancha/ferrugem/rachadura/musgo por algoritmo
//      próprio, variação por construção, preset-scaled, Low leve;
//   5. "flora regular ainda sem textura, mas aceitável" — textura
//      procedural da flora sem roubar foco nem orçamento.
// Prova: determinismo por seed, variação mensurável entre construções,
// presença na cena real (estruturas/cascas/overlays/flora) e teto Low.
import assert from 'node:assert/strict';
import { test } from 'node:test';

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

const { weatheringProfile, weatheredVariantIndex, weatheredMaterial } =
  await import('../src/game3d/textures3d.js');
const { qualityTier } = await import('../src/game3d/quality3d.js');
const { floraTexture } = await import('../src/game3d/vegetation3d.js');
const { buildScene } = await import('../src/game3d/world3d.js');

test('perfil de envelhecimento: determinístico por seed, distinto entre construções', () => {
  const a = weatheringProfile('555:concrete:0', 'concrete');
  assert.deepEqual(a, weatheringProfile('555:concrete:0', 'concrete'), 'mesma seed ⇒ mesmo perfil');
  const profiles = [0, 1, 2, 3].map((v) => weatheringProfile(`555:concrete:${v}`, 'concrete'));
  const keys = new Set(profiles.map((p) => JSON.stringify(p)));
  assert.equal(keys.size, 4, 'variantes não são gêmeas');
  for (const p of profiles) {
    for (const k of ['damp', 'streaks', 'rust', 'cracks', 'moss', 'peel', 'grime']) {
      assert.ok(p[k] > .15 && p[k] <= 1, `${k} presente e limitado (${p[k]})`);
    }
  }
  // kind modula o desgaste: metal enferruja mais, ruína racha/expõe mais
  assert.ok(weatheringProfile(7, 'metal').rust > weatheringProfile(7, 'stone').rust);
  assert.ok(weatheringProfile(7, 'ruin').cracks >= weatheringProfile(7, 'metal').cracks);
  assert.ok(weatheringProfile(7, 'ruin').brick > weatheringProfile(7, 'metal').brick);
});

test('variante por construção: hash determinístico e distribuído', () => {
  assert.equal(weatheredVariantIndex('shell:barrack:-212:-212', 4),
    weatheredVariantIndex('shell:barrack:-212:-212', 4));
  const seen = new Set();
  for (let i = 0; i < 64; i++) seen.add(weatheredVariantIndex(`shell:building:${i * 37}:${i * -53}`, 4));
  assert.equal(seen.size, 4, 'âncoras distintas usam todas as variantes do Low');
});

test('preset-scaled: Low essencial leve, Medium/High mais resolução/variantes', () => {
  const low = qualityTier('low').weathering;
  const med = qualityTier('medium').weathering;
  const high = qualityTier('high').weathering;
  assert.deepEqual(low, { size: 256, variants: 4, featureScale: 1 });
  assert.ok(med.size > low.size && med.variants > low.variants && med.featureScale > low.featureScale);
  assert.ok(high.size > med.size && high.variants >= med.variants && high.featureScale > med.featureScale);
  // material memoizado por variante (memória de textura limitada no Low)
  const m1 = weatheredMaterial({ seed: 't:0', kind: 'concrete', size: 256, repeatX: 2.2 });
  const m2 = weatheredMaterial({ seed: 't:0', kind: 'concrete', size: 256, repeatX: 2.2 });
  assert.equal(m1, m2, 'mesma variante ⇒ mesmo material compartilhado');
  assert.equal(m1.map.repeat.y, 1, 'repeatY=1: musgo na base, escorrido do topo');
  assert.ok(m1.normalMap, 'relevo derivado da própria textura');
});

test('flora: textura procedural headless com variação real (folhagem ≠ casca)', () => {
  for (const kind of ['foliage', 'bark']) {
    const tex = floraTexture(kind);
    assert.equal(tex, floraTexture(kind), 'cache por tipo');
    const data = tex.image.data;
    // ciclo 2 flora: copa Low segue 128²; casca Low 96² (padrão de baixa
    // frequência) financia o bump linear próprio sem aumentar o conjunto
    const lado = kind === 'foliage' ? 128 : 96;
    assert.equal(data.length, lado * lado * 4);
    let mean = 0;
    for (let i = 0; i < data.length; i += 4) mean += data[i + 1];
    mean /= (data.length / 4);
    let sd = 0;
    for (let i = 0; i < data.length; i += 4) sd += (data[i + 1] - mean) ** 2;
    sd = Math.sqrt(sd / (data.length / 4));
    assert.ok(sd > 12, `${kind} tem textura mensurável (SD ${sd.toFixed(1)}, não cor chapada)`);
    assert.equal(tex.anisotropy, 2, 'banda do Low respeitada');
  }
  assert.notDeepEqual([...floraTexture('foliage').image.data.slice(0, 64)],
    [...floraTexture('bark').image.data.slice(0, 64)]);
});

test('cena Barburhen Low: construções variadas envelhecidas dentro do teto', () => {
  const { scene } = buildScene('CIGKV-3D-01', 'Barburhen', null, 'low');
  assert.deepEqual(scene.userData.weathering, { world: 'Barburhen', size: 256, variants: 4, featureScale: 1 });

  let meshes = 0, tris = 0;
  const weatheredMaps = new Set();
  let floraTextured = 0, ghostTextured = 0, ghostJitter = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m?.map && m?.normalMap) weatheredMaps.add(m.map);
    if (o.isInstancedMesh && m?.map && m?.vertexColors) floraTextured++;
    if (o.name?.startsWith('barburhen-ghost-')) {
      if (m?.map) ghostTextured++;
      if (o.instanceColor) ghostJitter++;
    }
  });
  assert.ok(weatheredMaps.size >= 12,
    `famílias/variantes envelhecidas na cena (${weatheredMaps.size} texturas distintas)`);
  assert.ok(floraTextured >= 3, `flora instanciada com textura (${floraTextured} campos)`);
  assert.ok(ghostTextured >= 10, `overlays/flora da cidade fantasma com grão (${ghostTextured})`);
  assert.ok(ghostJitter >= 10, `jitter anti-cópia por instância (${ghostJitter} famílias)`);
  // teto do Low pós-colisão sólida (mesmo pin da cidade fantasma):
  // sólido invariante por preset sobe a cena; envelhecimento segue
  // sendo só textura, delta de geometria zero sobre esse baseline
  assert.ok(tris <= 258000, `Low ${Math.round(tris)} tris ≤ 258.000 pós-colisão`);
  assert.ok(meshes <= 5900, `Low ${meshes} meshes ≤ 5.900 pós-colisão`);
});

test('escopo: CIGKV tem envelhecimento próprio, sem virar cidade fantasma', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  assert.deepEqual(scene.userData.weathering,
    { world: 'CIGKV', size: 256, variants: 4, featureScale: 1 });
  assert.equal(scene.userData.ghostTown, undefined, 'identidade própria: sem ghost town');
});
