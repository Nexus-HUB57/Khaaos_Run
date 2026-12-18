// Khaaos Run — Fase 20 — decals de morte direcional com LOD (backlog LOD/decals).
// Headless por design: geometria mesclada procedural (sem textura/canvas),
// planos determinísticos por seed e LOD com histerese — mesma filosofia do
// pool de partículas (Fase 17) e do LOD de personagens (Fase 10/12).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DECAL_LOD_TIERS, decalThresholds, decalLODDecision,
  fallDirectionWorld, decalYawWorld, decalPlan, decalColor, decalEnvelope,
  buildDecalGeometry, POOL_VERTS, BLOOD_POOL_VERTS, BLOOD_POOL_SEGS,
  DeathDecalSystem, corpseDecayState, applyCorpseDecay, restoreCorpse,
  enforceCorpseCap, corpseCapFor, corpseFlies, CORPSE_DECAY,
} from '../src/game3d/decals3d.js';

const close = (a, b, eps = 1e-9, msg = '') =>
  assert.ok(Math.abs(a - b) < eps, `${msg} (esperado ~${b}, veio ${a})`);

// ---------- direção mundial da queda (matemática pura) ----------
// Task 62 — convenção do modelo: rotation.y = yaw (face = −z local = mira).
// angle 0 = tiro da FRENTE → corpo cai de costas = +z local = +z mundial (yaw 0).
test('queda mundial: atirador à FRENTE (angle 0) → corpo cai p/ +z; de TRÁS (π) → −z', () => {
  const front = fallDirectionWorld({ angle: 0, yaw: 0 });
  close(front.x, 0, 1e-9, 'componente lateral zero');
  close(front.z, 1, 1e-9, 'cai para +z (longe do atirador à frente — de costas)');
  const back = fallDirectionWorld({ angle: Math.PI, yaw: 0 });
  close(back.x, 0, 1e-9);
  close(back.z, -1, 1e-9, 'cai para −z (longe do atirador atrás)');
});

test('queda lateral: tiro do lado +x do modelo → cai p/ −x mundial (longe do atirador)', () => {
  const right = fallDirectionWorld({ angle: Math.PI / 2, yaw: 0 });
  close(right.x, -1, 1e-9, 'cai para −x mundial');
  close(right.z, 0, 1e-9);
});

test('yaw gira a direção da queda: angle 0 com yaw π/2 → queda p/ +x mundial', () => {
  const d = fallDirectionWorld({ angle: 0, yaw: Math.PI / 2 });
  close(d.x, 1, 1e-9);
  close(d.z, 0, 1e-9);
});

test('direção de queda é unitária p/ qualquer combinação angle+yaw', () => {
  for (const angle of [0, .7, -2.1, Math.PI]) {
    for (const yaw of [0, 1.3, -4.2]) {
      const { x, z } = fallDirectionWorld({ angle, yaw });
      close(Math.hypot(x, z), 1, 1e-9, `angle=${angle} yaw=${yaw}`);
    }
  }
});

test('decalYawWorld alinha o +z do decal com a queda (φ = atan2(dx, dz))', () => {
  close(decalYawWorld({ angle: 0, yaw: 0 }), 0, 1e-9);
  const yawW = decalYawWorld({ angle: .7, yaw: 2.1 });
  const { x, z } = fallDirectionWorld({ angle: .7, yaw: 2.1 });
  close(Math.sin(yawW), x, 1e-9, '+z local do decal aponta p/ dx');
  close(Math.cos(yawW), z, 1e-9, '+z local do decal aponta p/ dz');
});

// ---------- plano determinístico ----------
test('plano determinístico: mesmo seed ⇒ plano idêntico; seed diferente ⇒ plano diferente', () => {
  const a = decalPlan({ angle: .7, yaw: 2.1, power: .8, seed: 42 });
  const b = decalPlan({ angle: .7, yaw: 2.1, power: .8, seed: 42 });
  assert.deepEqual(a, b);
  const c = decalPlan({ angle: .7, yaw: 2.1, power: .8, seed: 43 });
  assert.notDeepEqual(a, c, 'seed diferente muda a assimetria do decal');
});

test('plano: power satura em 1, zera riscos em <0.25 e não produz NaN', () => {
  assert.deepEqual(decalPlan({ power: 7, seed: 9 }), decalPlan({ power: 1, seed: 9 }), 'power satura em 1');
  const zero = decalPlan({ power: 0, seed: 3 });
  assert.equal(zero.streaks.length, 0, 'power < .25: sem riscos de arraste');
  assert.equal(zero.droplets.length >= 2, true, 'gotículas mínimas mesmo em power 0');
  const full = decalPlan({ power: 1, seed: 5 });
  assert.ok(full.streaks.length >= 3 && full.streaks.length <= 5, '3–5 filetes de escorrimento');
  assert.ok(full.droplets.length >= 5 && full.droplets.length <= 8, '5–8 respingos');
  // borda QUEBRADA (veredito 2026-12-18: nada de disco): rim varia por ângulo
  assert.equal(full.rim.length, BLOOD_POOL_SEGS);
  assert.ok(Math.max(...full.rim) - Math.min(...full.rim) > .25, 'rim irregular (lobos)');
  assert.ok(full.rim.every((r) => r >= .55 && r <= 1.3), 'rim dentro da faixa segura');
  assert.ok(full.poolR > zero.poolR, 'tiro forte abre poça maior');
  const sweep = decalPlan({ angle: 1.2, yaw: -3, power: .5, seed: 77 });
  for (const v of [sweep.poolR, sweep.poolStretch, sweep.poolOffset, sweep.yawWorld, sweep.tint, sweep.opacity]) {
    assert.ok(Number.isFinite(v), `campo finito (${v})`);
  }
  for (const st of sweep.streaks) {
    for (const v of [st.off, st.len, st.w, st.alpha]) assert.ok(Number.isFinite(v), 'risco finito');
    assert.ok(st.len > 0 && st.w > 0 && st.alpha > 0, 'comprimento/largura/alpha positivos');
    assert.ok(Math.abs(st.off) <= sweep.poolR * .7 + 1e-9, 'desvio lateral dentro da faixa da mancha');
  }
});

test('cor do sangue: marrom-avermelhado escuro dessaturado (sRGB, sem rosa-choque)', () => {
  for (const tint of [0, .5, 1]) {
    const c = decalColor(tint);
    assert.ok(c.r > c.g * 2 && c.r > c.b * 2, 'vermelho ainda domina (legibilidade)');
    assert.ok(c.r > .25 && c.r < .4, 'escuro, não vivo');
    assert.ok(c.g > .08, 'dessaturado: verde/azul presentes (marrom, não escarlate)');
  }
  assert.notDeepEqual(decalColor(0), decalColor(1), 'tint muda a cor');
});

// ---------- LOD com histerese ----------
test('LOD do decal: full → simple → hidden pela distância', () => {
  const th = DECAL_LOD_TIERS.high;
  assert.equal(decalLODDecision(10, 'full', th), 'full');
  assert.equal(decalLODDecision(50, 'full', th), 'full');
  assert.equal(decalLODDecision(th.simple, 'full', th), 'simple');
  assert.equal(decalLODDecision(th.cull + 1, 'full', th), 'hidden');
});

test('LOD do decal: histerese impede vibração na fronteira', () => {
  const th = DECAL_LOD_TIERS.high;
  // full → só volta de simple com dist < full·(1−HYST) = 25.5
  assert.equal(decalLODDecision(26, 'simple', th), 'simple', '26 m ainda é simple (histerese)');
  assert.equal(decalLODDecision(25, 'simple', th), 'full', '25 m já volta a full');
  // hidden → só sai com dist < cull·(1−HYST) = 187
  assert.equal(decalLODDecision(190, 'hidden', th), 'hidden', '190 m continua escondido');
  assert.equal(decalLODDecision(180, 'hidden', th), 'simple', '180 m reaparece em simple');
  assert.equal(decalLODDecision(20, 'hidden', th), 'full');
  // simple → hidden só ALÉM do cull integral (mesma semântica do lod3d: proxy
  // só culla com dist > cull; dentro dele o decal continua legível como poça)
  assert.equal(decalLODDecision(200, 'simple', th), 'simple', '200 m ainda é simple (< cull 220)');
  assert.equal(decalLODDecision(th.cull + 1, 'simple', th), 'hidden');
});

// ---------- geometria mesclada ----------
test('geometria: partição do drawRange (mancha com banda de absorção | full = + filetes + respingos)', () => {
  const plan = decalPlan({ angle: .4, yaw: 1.2, power: 1, seed: 5 });
  const { geometry, simpleVerts, fullVerts } = buildDecalGeometry(plan);
  assert.equal(simpleVerts, BLOOD_POOL_VERTS, 'LOD simple = núcleo + banda de absorção');
  assert.equal(fullVerts, BLOOD_POOL_VERTS + 12 * plan.streaks.length + 15 * plan.droplets.length);
  // feather: alpha por vértice morre na borda (absorção), núcleo opaco
  const col = geometry.attributes.color;
  assert.equal(col.itemSize, 4, 'RGBA por vértice');
  let minA = 1, maxA = 0;
  for (let i = 0; i < col.count; i++) { minA = Math.min(minA, col.getW(i)); maxA = Math.max(maxA, col.getW(i)); }
  assert.equal(minA, 0, 'borda transparente (sem silhueta de disco)');
  assert.ok(maxA >= .9, 'núcleo denso');
  assert.ok(simpleVerts < fullVerts, 'full tem detalhe extra além da poça');
  const count = geometry.attributes.position.count;
  assert.equal(count, fullVerts, 'buffer tem exatamente os verts do LOD full');
  geometry.dispose();
});

test('geometria: planar (y=0), dentro do raio de segurança e poça alongada na queda', () => {
  const plan = decalPlan({ angle: 0, yaw: 0, power: 1, seed: 8 });
  const { geometry, simpleVerts } = buildDecalGeometry(plan);
  const pos = geometry.attributes.position.array;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < pos.length; i += 3) {
    assert.equal(pos[i + 1], 0, 'decal é plano no chão (y=0)');
    minX = Math.min(minX, pos[i]); maxX = Math.max(maxX, pos[i]);
    minZ = Math.min(minZ, pos[i + 2]); maxZ = Math.max(maxZ, pos[i + 2]);
    assert.ok(Math.hypot(pos[i], pos[i + 2]) < 5, 'vert dentro do raio de segurança do decal');
  }
  // só a poça (simpleVerts): extensão z (queda) > extensão x (lateral)
  let sxMin = 1e9, sxMax = -1e9, szMin = 1e9, szMax = -1e9;
  for (let i = 0; i < simpleVerts * 3; i += 3) {
    sxMin = Math.min(sxMin, pos[i]); sxMax = Math.max(sxMax, pos[i]);
    szMin = Math.min(szMin, pos[i + 2]); szMax = Math.max(szMax, pos[i + 2]);
  }
  assert.ok((szMax - szMin) > (sxMax - sxMin), `poça alongada na direção da queda (${(szMax - szMin).toFixed(2)} > ${(sxMax - sxMin).toFixed(2)})`);
  geometry.dispose();
});

// ---------- sistema (pool + LOD + fade) ----------
function makeSys(overrides = {}) {
  const scene = new THREE.Scene();
  const sys = new DeathDecalSystem(scene, { capacity: 4, life: 10, ...overrides });
  return { scene, sys };
}

test('pool em ring buffer: capacidade fixa, spawn acima recicla o decal MAIS ANTIGO', () => {
  const { scene, sys } = makeSys();
  const powers = [.2, .4, .6, .8, 1, .5]; // poolR distintos (exceto os reciclados)
  powers.forEach((p) => sys.spawn({ x: 1, y: 0, z: 1, power: p, seed: 3 }));
  assert.equal(sys.activeCount, 4, 'nunca excede a capacidade');
  const snap = sys.snapshot();
  assert.equal(snap.length, 4);
  const poolRs = snap.map((d) => d.poolR).sort((a, b) => a - b);
  // os dois primeiros (.2/.4) foram reciclados — restam .5/.6/.8/1
  assert.deepEqual(poolRs.map((r) => Math.round(r * 1000) / 1000), [.71, .752, .836, .92]);
  assert.equal(scene.children.length, 4, 'meshes pertencem à cena');
});

test('mundo: decal nasce na posição do ator, acima da sombra, orientado pela queda', () => {
  const { sys } = makeSys();
  sys.spawn({ x: 10, y: 2, z: -4, angle: 0, yaw: 0, power: .8, seed: 3 });
  const s = sys.slots[0];
  close(s.mesh.position.x, 10);
  close(s.mesh.position.z, -4);
  assert.ok(s.mesh.position.y > 2.12 && s.mesh.position.y < 2.15, `y acima da via+EPS (${s.mesh.position.y})`);
  close(s.mesh.rotation.y, 0, 1e-9, 'queda mundial (0,+1) ⇒ rotation.y = 0 (Task 62)');
  assert.equal(s.mesh.visible, true);
  assert.equal(s.mesh.geometry.drawRange.count, s.fullVerts, 'nascimento em LOD full');
});

test('LOD ao vivo: câmera perto = full, longe = simple, além do cull = hidden (e reaparece)', () => {
  const { sys } = makeSys();
  sys.spawn({ x: 0, y: 0, z: 0, power: .8, seed: 3 });
  const s = sys.slots[0];
  sys.update(0, { x: 5, y: 0, z: 0 });
  assert.equal(s.level, 'full');
  assert.equal(s.mesh.visible, true);
  assert.equal(s.mesh.geometry.drawRange.count, s.fullVerts);
  sys.update(0, { x: 100, y: 0, z: 0 });
  assert.equal(s.level, 'simple', '100 m ≥ simple (85) rebaixa');
  assert.equal(s.mesh.geometry.drawRange.count, s.simpleVerts, 'simple desenha só a poça');
  sys.update(0, { x: 300, y: 0, z: 0 });
  assert.equal(s.level, 'hidden');
  assert.equal(s.mesh.visible, false);
  sys.update(0, { x: 100, y: 0, z: 0 });
  assert.equal(s.level, 'simple', 'câmera voltou: decal reaparece (histerese zera em hidden)');
  assert.equal(s.mesh.visible, true);
  sys.update(0, { x: 5, y: 0, z: 0 });
  assert.equal(s.level, 'full');
});

test('vida do sangue: espalha, segura, seca devagar e vira vestígio (×6 a vida base)', () => {
  const { sys } = makeSys(); // life base 10 → sangue 60
  sys.spawn({ x: 0, y: 0, z: 0, power: .8, seed: 3 });
  const s = sys.slots[0];
  const near = { x: 2, y: 0, z: 0 };
  assert.equal(s.life, 60, 'sangue vive ×6 (vestígio junto do corpo)');
  sys.update(.25, near);
  const opSurge = s.material.opacity, scaleSurge = s.mesh.scale.x;
  sys.update(2.75, near); // age 3 → espalhamento completo, pico
  const opHold = s.material.opacity;
  assert.ok(opHold > opSurge, 'surge sob o corpo e firma');
  assert.ok(scaleSurge < .9 && s.mesh.scale.x > .99, 'mancha ESPALHA (55% → 100%)');
  sys.update(27, near); // age 30 → secando, ainda legível
  assert.ok(s.material.opacity < opHold && s.material.opacity > opHold * .6, 'seca devagar, sem sumir');
  sys.update(31, near); // age 61 ≥ 60 → expira (teto de vida do pool)
  assert.equal(sys.activeCount, 0, 'expira só no fim da vida longa');
  assert.equal(s.mesh.visible, false, 'mesh morto nunca rasteriza');
  // envelope puro: scorch mantém o da Fase 21
  close(decalEnvelope(1, 10, 'scorch'), 1, 1e-9);
  close(decalEnvelope(.4, 10, 'scorch'), .5, 1e-9);
  assert.ok(decalEnvelope(30, 60, 'blood') > .7, 'sangue aos 30 s ainda presente');
});

test('update(0) não envelhece (LOD sem avanço de idade) e fade nunca produz NaN', () => {
  const { sys } = makeSys();
  sys.spawn({ x: 0, y: 0, z: 0, power: .8, seed: 3 });
  const s = sys.slots[0];
  sys.update(0, { x: 2, y: 0, z: 0 });
  assert.equal(s.age, 0, 'dt=0: idade intacta');
  assert.ok(Number.isFinite(s.material.opacity));
});

test('clear() esvazia; dispose() devolve a cena ao estado original', () => {
  const { scene, sys } = makeSys();
  const before = scene.children.length;
  sys.spawn({ x: 1, y: 0, z: 1, seed: 1 });
  sys.spawn({ x: 2, y: 0, z: 2, seed: 2 });
  assert.equal(sys.activeCount, 2);
  sys.clear();
  assert.equal(sys.activeCount, 0);
  assert.equal(scene.children.length, before, 'clear mantém os meshes no pool (reuso)');
  sys.spawn({ x: 3, y: 0, z: 3, seed: 3 });
  assert.equal(sys.activeCount, 1, 'pool reutilizável após clear');
  sys.dispose();
  assert.equal(scene.children.length, 0, 'dispose remove todos os meshes');
});

test('tiers: low simplifica mais perto, culla antes e retém menos decals', () => {
  const low = decalThresholds('low'), med = decalThresholds('medium'), high = decalThresholds('high');
  assert.ok(low.full < med.full && med.full < high.full);
  assert.ok(low.cull < med.cull && med.cull < high.cull);
  assert.ok(low.capacity < med.capacity && med.capacity < high.capacity);
  assert.equal(decalThresholds('inexistente'), DECAL_LOD_TIERS.high, 'tier desconhecido cai p/ high');
  const { sys } = makeSys({ tier: 'low', capacity: null });
  assert.equal(sys.capacity, DECAL_LOD_TIERS.low.capacity, 'capacity herda do tier');
});

// ---------- decomposição do corpo (2026-12-18) ----------
test('decomposição: estágios fresh → darkening → collapse → vestige (nunca some)', () => {
  assert.equal(corpseDecayState(5).stage, 'fresh');
  assert.equal(corpseDecayState(40).stage, 'darkening');
  assert.equal(corpseDecayState(100).stage, 'collapse');
  assert.equal(corpseDecayState(400).stage, 'vestige');
  assert.ok(corpseDecayState(40).flies, 'moscas na janela 18–95 s');
  assert.ok(!corpseDecayState(5).flies && !corpseDecayState(200).flies, 'sem moscas fora da janela');
  const f = [0, 40, 100, 200].map((a) => corpseDecayState(a).flatten);
  assert.ok(f[0] === 1 && f[1] < f[0] && f[2] < f[1] && f[3] < f[2] && f[3] > .35,
    'perde volume monotonicamente até o vestígio achatado');
  const d = [0, 40, 100, 200].map((a) => corpseDecayState(a).dark);
  assert.ok(d[0] === 0 && d[3] >= .99, 'escurece até o tom final');
});

test('decomposição: tinta materiais CLONADOS (vivos intactos) e restore devolve', () => {
  const shared = new THREE.MeshStandardMaterial({ color: 0x886644 });
  const g = new THREE.Group();
  const m1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), shared);
  const m2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), shared);
  g.add(m1, m2);
  const before = shared.color.clone();
  applyCorpseDecay(g, 160);
  assert.ok(shared.color.equals(before), 'material compartilhado NÃO é tintado');
  assert.notEqual(m1.material, shared, 'cadáver usa clone');
  assert.ok(m1.material.color.r < before.r, 'escureceu');
  assert.ok(g.scale.z < .6, 'achatou (perda de volume)');
  restoreCorpse(g);
  assert.equal(m1.material, shared, 'restore devolve o material original');
  assert.deepEqual([g.scale.x, g.scale.y, g.scale.z], [1, 1, 1], 'escala restaurada');
});

test('teto de cadáveres: acima do cap, antigos avançam ao vestígio (não somem)', () => {
  assert.equal(corpseCapFor('low'), 8);
  const fx = new Map();
  for (let i = 0; i < 11; i++) fx.set('b' + i, { age: i * 10, seed: i });
  const advanced = enforceCorpseCap(fx, corpseCapFor('low'));
  assert.equal(advanced, 3, '3 mais antigos avançados');
  assert.equal(fx.size, 11, 'nenhum corpo removido');
  const ages = [...fx.values()].map((d) => d.age).sort((a, b) => b - a);
  assert.ok(ages.slice(0, 3).every((a) => a >= CORPSE_DECAY.vestigeAge), 'antigos em vestígio');
  assert.ok(ages[3] < CORPSE_DECAY.vestigeAge, 'recentes seguem o ciclo normal');
  assert.equal(enforceCorpseCap(fx, 20), 0, 'abaixo do teto nada muda');
});

test('moscas: spawns no pool compartilhado na taxa declarada', () => {
  const spawned = [];
  const pool = { spawn: (c) => spawned.push(c) };
  const dfx = { seed: 3 };
  const n = corpseFlies(pool, dfx, 10, 0, 20, 1, 0);
  assert.equal(n, CORPSE_DECAY.fliesRate, '5 moscas/s por cadáver');
  assert.ok(spawned.every((c) => Math.hypot(c.x - 10, c.z - 20) < 1), 'orbitam o corpo');
  assert.equal(corpseFlies(null, dfx, 0, 0, 0, 1, 0), 0, 'sem pool, sem crash');
});
