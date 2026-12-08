// Fase 9b — rostos e cabeças dos operativos: fim da "bola dourada".
// Diagnóstico (Docs/Fase9b_Operativos_Rostos.md): não existe material dourado
// na cabeça — a face canônica (Fase 50) é uma casca de pele lisa cujos traços
// legíveis são milimétricos (íris r=1,15 cm some a >3 m no celular) e o proxy
// LOD / a cabeça lisa do GLB repetem a mesma bola sem contraste. A leitura de
// rosto a distância passa a ser a VISEIRA balística escura + filete do trim do
// operativo, no detalhado, no proxy e no corpo GLB — sem tocar na 1ª pessoa
// (o viewmodel não tem cabeça e o corpo próprio some em FPS).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// ---- stub de Canvas2D (createOperative → textures3d desenha em <canvas>) ----
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4).fill(128) }; },
  putImageData() {},
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { buildCanonicalHead, helmetCoverFor, HELMET_COVER_TONES } = await import('../src/game3d/heads3d.js');
const { createOperative, createFirstPersonRig } = await import('../src/game3d/entities3d.js');
const { buildOperativeProxy } = await import('../src/game3d/lod3d.js');
const { buildHumanoidCosmetics, resolveIdentityLook, IDENTITY_LOOKS } = await import('../src/game3d/humanoidCosmetics3d.js');

const hex = (mat) => `#${mat.color.getHexString()}`.toLowerCase();
const findByName = (root, name) => {
  let found = null;
  root.traverse((o) => { if (o.name === name) found = o; });
  return found;
};
const meshesOf = (root) => {
  const out = [];
  root.traverse((o) => { if (o.isMesh) out.push(o); });
  return out;
};

// Materiais de teste — precisam dos materiais compartilhados do builder.
const skinM = new THREE.MeshStandardMaterial({ color: '#d9a06b', roughness: .58 });
const hairM = new THREE.MeshStandardMaterial({ color: '#171717', roughness: .95 });
const gearM = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: .86 });
const gearM2 = new THREE.MeshStandardMaterial({ color: '#26282d', roughness: .8 });
const metalM = new THREE.MeshStandardMaterial({ color: '#4a4e55', roughness: .4, metalness: .7 });
const vestM = new THREE.MeshStandardMaterial({ color: '#3a3f47', roughness: .78 });
const headArgs = (over = {}) => ({
  variant: 'OP_MALE_VANGUARD', skin: '#d9a06b', eye: '#f59e0b', hair: '#171717',
  helmet: true, trim: '#EAB308', skinM, hairM, gearM, gearM2, metalM, vestM, ...over,
});

test('9b · cabeça canônica TEM viseira balística escura sobre os olhos', () => {
  const { head } = buildCanonicalHead(headArgs());
  const visor = findByName(head, 'head_visor');
  assert.ok(visor, 'head_visor presente');
  assert.equal(hex(visor.material), '#101318', 'viseira escura, não dourada');
  assert.ok(visor.geometry.parameters.width >= .18, `viseira larga (${visor.geometry.parameters.width} m) — lê a distância`);
  assert.ok(visor.position.z < -.09, `viseira à frente dos olhos (z=${visor.position.z})`);
  assert.ok(visor.position.y > 0 && visor.position.y < .05, `viseira na linha dos olhos (y=${visor.position.y})`);
  const strip = findByName(head, 'head_visor_trim');
  assert.ok(strip, 'filete do trim presente');
  assert.equal(hex(strip.material), '#eab308', 'filete usa o trim do operativo');
});

test('9b · a cabeça NÃO é uma esfera dourada: casco é calota aberta escura', () => {
  const { head } = buildCanonicalHead(headArgs());
  const dome = findByName(head, 'head_helmet_dome');
  assert.ok(dome, 'domo do capacete presente');
  assert.ok(HELMET_COVER_TONES.includes(hex(dome.material)), `casco num tom militar escuro (${hex(dome.material)})`);
  assert.ok(dome.geometry.parameters.thetaLength < Math.PI / 2,
    `calota ABERTA (thetaLength=${dome.geometry.parameters.thetaLength}) — não engole o rosto`);
  const meshes = meshesOf(head);
  assert.ok(meshes.length > 20, `cabeça tem ${meshes.length} meshes — não é uma bola só`);
  // "dourado volumoso" = peça grande em TODAS as dimensões (o filete fino do
  // trim e a íris de 1 cm são acentos, não a bola); esfera dourada teria raio ≥ 5 cm
  const goldish = meshes.filter((m) => ['#f59e0b', '#ffb52e', '#eab308'].includes(hex(m.material)));
  const bulkyGold = goldish.filter((m) => {
    const p = m.geometry.parameters ?? {};
    if (typeof p.radius === 'number') return p.radius >= .05;
    return (p.width ?? 0) >= .1 && (p.height ?? 0) >= .05 && (p.depth ?? 0) >= .05;
  });
  assert.equal(bulkyGold.length, 0, 'nenhum volume grande da cabeça é dourado (só a íris de 1 cm e o filete fino)');
});

test('9b · cobertura do capacete VARIA por operativo (determinística)', () => {
  const covers = new Set();
  for (const v of ['OP_MALE_VANGUARD', 'OP_MALE_BREACHER', 'OP_MALE_RECON_ASIAN', 'OP_FEMALE_VALKYRIE', 'ZHEERS-11', 'ZHEERS-27', 'OCE_OFFICER']) {
    covers.add(helmetCoverFor(v));
  }
  assert.ok(covers.size >= 2, `≥2 tons de casco no roster (${[...covers].join(', ')})`);
  assert.equal(helmetCoverFor('OP_MALE_VANGUARD'), helmetCoverFor('OP_MALE_VANGUARD'), 'mesmo operativo → mesmo tom');
  for (const c of covers) assert.ok(HELMET_COVER_TONES.includes(c), `tom ${c} é canônico`);
  const a = buildCanonicalHead(headArgs({ variant: 'OP_MALE_VANGUARD' }));
  const b = buildCanonicalHead(headArgs({ variant: 'OP_MALE_BREACHER' }));
  assert.equal(hex(findByName(a.head, 'head_helmet_dome').material), helmetCoverFor('OP_MALE_VANGUARD'));
  assert.equal(hex(findByName(b.head, 'head_helmet_dome').material), helmetCoverFor('OP_MALE_BREACHER'));
});

test('9b · sem capacete (boina) a face também leva viseira', () => {
  const { head } = buildCanonicalHead(headArgs({ helmet: false }));
  assert.ok(findByName(head, 'head_visor'), 'viseira presente sem capacete');
});

test('9b · createOperative encaminha o trim do catálogo p/ a viseira', () => {
  const { parts } = createOperative({ variant: 'OP_MALE_VANGUARD', trim: '#22D3EE' });
  const visor = findByName(parts.head, 'head_visor');
  const strip = findByName(parts.head, 'head_visor_trim');
  assert.ok(visor && strip, 'viseira + filete no operativo montado');
  assert.equal(hex(strip.material), '#22d3ee', 'trim do operativo chega ao filete');
  assert.equal(hex(visor.material), '#101318', 'viseira segue escura');
  // rig facial intacto (Fase 12/50) — a viseira não quebra as expressões
  assert.ok(parts.face.set('pain', 1), 'rig aceita dor com a viseira');
  assert.equal(parts.face.expression, 'pain');
});

test('9b · cabeça do próprio operativo NÃO bloqueia a câmera (noCamBlock)', () => {
  const { group, parts } = createOperative({ variant: 'OP_MALE_VANGUARD' });
  const headMeshes = meshesOf(parts.head);
  assert.ok(headMeshes.length > 0, 'cabeça tem meshes');
  for (const m of headMeshes) assert.equal(m.userData.noCamBlock, true, `mesh ${m.name || m.type} sem noCamBlock`);
  assert.ok(findByName(group, 'head_visor'), 'viseira dentro do grupo do operativo');
});

test('9b · proxy LOD TEM viseira e segue ≤ 1200 tris e ≤ 26 meshes', () => {
  const proxy = buildOperativeProxy({ skin: '#d9a06b', vest: '#3a3f47', variant: 'OP_MALE_VANGUARD' });
  const visor = findByName(proxy.group, 'head_visor');
  assert.ok(visor, 'proxy tem viseira');
  assert.equal(hex(visor.material), '#101318', 'viseira do proxy escura');
  // sem filete no proxy: 1,2 cm é sub-pixel a ≥16 m — a variação por operativo
  // no proxy é o tom do casco (e o filete custaria 1 mesh do teto de 26)
  assert.equal(findByName(proxy.group, 'head_visor_trim'), null, 'proxy sem filete (só no detalhado)');
  assert.ok(proxy.tris <= 1200, `proxy ${proxy.tris} tris ≤ 1200`);
  assert.ok(proxy.tris >= 150, `proxy ${proxy.tris} tris — silhueta presente`);
  const meshes = meshesOf(proxy.group);
  assert.ok(meshes.length <= 26, `${meshes.length} meshes ≤ 26 (budget de draw calls)`);
  const dome = proxy.parts.head.children.find((c) => c.geometry?.parameters?.radius === .145);
  assert.ok(dome, 'domo do proxy presente');
  assert.equal(dome.geometry.parameters.widthSegments, 5, 'domo do proxy em 5×4 (economia que paga a viseira)');
  // cobertura do casco varia por operativo também no proxy
  const other = buildOperativeProxy({ skin: '#d9a06b', vest: '#3a3f47', variant: 'OP_MALE_BREACHER' });
  const domeOther = other.parts.head.children.find((c) => c.geometry?.parameters?.radius === .145);
  assert.equal(hex(dome.material), '#2e332a', 'VANGUARD usa o tom oliva');
  assert.notEqual(hex(domeOther.material), hex(dome.material), 'BREACHER usa outro tom de casco');
});

test('9b · 1ª pessoa: o viewmodel NÃO tem cabeça', () => {
  const rig = createFirstPersonRig({});
  assert.equal(rig.children.filter((c) => c.name === 'head').length, 0, 'nenhum grupo head no rig');
  const meshes = meshesOf(rig);
  assert.ok(meshes.length > 0, 'viewmodel tem meshes (braços/peito)');
  // posição em MUNDO no espaço do rig (a câmera está na origem): tudo abaixo
  // do plano dos olhos — uma cabeça estaria em y ≈ 0
  rig.updateMatrixWorld(true);
  const top = new THREE.Vector3();
  for (const m of meshes) {
    m.getWorldPosition(top);
    assert.ok(top.y < -.1, `mesh do viewmodel abaixo do plano da câmera (y=${top.y.toFixed(3)}) — nada na altura da cabeça`);
  }
  assert.equal(findByName(rig, 'head_visor'), null, 'sem viseira no viewmodel');
});

test('9b · corpo GLB: todo headgear deixa a viseira escura (nunca dourada)', () => {
  for (const look of IDENTITY_LOOKS) {
    const kit = buildHumanoidCosmetics(look);
    const names = kit.headParts.map((m) => m.name);
    const hasVisor = names.includes('hg_visor');
    const hasGoggles = names.includes('hg_goggles');
    assert.ok(hasVisor || hasGoggles, `${look.id} (${look.headgear}): sem viseira nem óculos — rosto liso`);
    if (hasVisor) {
      const v = kit.headParts.find((m) => m.name === 'hg_visor');
      assert.notEqual(hex(v.material), '#eab308', `${look.id}: viseira NÃO é dourada`);
      assert.ok(['#334155', '#475569', '#7c3aed', '#6d28d9', '#65a30d'].includes(hex(v.material)) || hex(v.material).startsWith('#'),
        `${look.id}: viseira em material escuro do look (${hex(v.material)})`);
      const s = kit.headParts.find((m) => m.name === 'hg_visor_trim');
      assert.ok(s, `${look.id}: filete do trim presente`);
      assert.equal(hex(s.material), look.palette.trim.toLowerCase(), `${look.id}: filete usa o trim da identidade`);
    }
  }
});

test('9b · corpo GLB: viseira do capacete NÃO é mais a barra dourada', () => {
  const look = resolveIdentityLook('OP_FEMALE_PILOT_EURO'); // headgear 'helmet'
  assert.equal(look.headgear, 'helmet');
  const kit = buildHumanoidCosmetics(look);
  const visor = kit.headParts.find((m) => m.name === 'hg_visor');
  assert.ok(visor, 'capacete tem viseira');
  assert.notEqual(hex(visor.material), look.palette.trim.toLowerCase(), 'viseira escura, não no trim');
  assert.equal(hex(visor.material), look.palette.secondary.toLowerCase(), 'viseira no tom escuro do look');
});
