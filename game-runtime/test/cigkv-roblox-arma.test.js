// 2026-12-21 — veredito Lucas: "Muitos Roblox em CIGKV e arminha de brinquedo"
// Trava qualidade mínima: copa/arbusto lisos sem losango, arsenal esculpido
// (não só caixas), mochila com webbing e bedroll horizontal.
import test from 'node:test';
import assert from 'node:assert/strict';
const ctx2d = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 })
  : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4).fill(128) })
  : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {} });
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
}
const veg = await import('../src/game3d/vegetation3d.js');
const ent = await import('../src/game3d/entities3d.js');
const tris = (g) => { let t = 0; g.traverse?.((o) => { if (o.isMesh) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return t; };

test('arbusto redondo e alto, sem losango achatado, mais leve que antes', () => {
  const bush = veg.buildBushGeometry({ seed: 555, detail: 1 });
  bush.computeBoundingBox();
  const w = bush.boundingBox.max.x - bush.boundingBox.min.x;
  const h = bush.boundingBox.max.y - bush.boundingBox.min.y;
  assert.ok(h / w > .55, `altura/largura ${h / w} — losango achatado`);
  assert.ok(tris({ traverse: (f) => f({ isMesh: true, geometry: bush }) }) <= 200, 'arbusto ≤200 tris (era 400)');
  const field = veg.buildBushField({ seed: 1, spots: [{ x: 0, z: 0, s: 1 }] });
  assert.equal(field.material.flatShading, false, 'arbusto liso, sem faceta');
});

test('copa lisa com bump de folhagem em qualquer mundo', () => {
  const { canopies } = veg.buildTreeField({ archetype: 'temperate', seed: 555, spots: [{ x: 0, z: 0, s: 1 }] });
  assert.equal(canopies.material.flatShading, false);
  assert.ok(canopies.material.bumpMap, 'bump de folhagem presente');
});

test('arsenal esculpido: nenhuma arma é só caixas pretas', () => {
  for (const id of ['g19', 'mp5', 'm4', 'ar47', 'barrett', 'pulse', 'shotgun', 'lmg']) {
    const { group } = ent.createWeaponModel(id);
    let meshes = 0, cyls = 0;
    group.traverse((o) => { if (o.isMesh) { meshes++; if (o.geometry.type === 'CylinderGeometry') cyls++; } });
    assert.ok(meshes >= 16, `${id}: ${meshes} peças`);
    assert.ok(cyls >= (id === 'g19' ? 2 : 4), `${id}: ${cyls} cilindros (cano/handguard)`);
    assert.ok(tris(group) >= 240, `${id}: ${tris(group)} tris`);
    assert.ok(tris(group) <= 700, `${id}: ${tris(group)} tris acima do orçamento`);
  }
  const m4 = ent.createWeaponModel('m4').group;
  assert.ok(m4.userData.sockets?.muzzle && m4.userData.sockets?.optic, 'sockets M4 preservados');
});

test('mochila com webbing e bedroll horizontal (sem poste laranja)', () => {
  const { group } = ent.createOperative({ vest: '#F97316', secondary: '#F97316' });
  assert.ok(group.getObjectByName('pack_webbing_l'));
  assert.ok(group.getObjectByName('pack_compression_strap'));
  const bedroll = group.getObjectByName('pack_bedroll');
  assert.ok(Math.abs(Math.abs(bedroll.rotation.z) - Math.PI / 2) < .01, 'bedroll horizontal');
});
