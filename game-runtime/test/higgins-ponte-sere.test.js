// Khaaos Run — HIGGINS ATRAVESSA A PONTE SERE (Lucas autorizou a frente
// do primeiro artefato Forge3D→jogo em 2026-12-29: SM_LanchaDesembarque_
// Arukheea, nome oficial EVA RUGEBALEPOKABIMIPA, índice 36). Este guarda
// trava:
//   1. o GLB pousado em public/assets/models com nome curto higgins.glb,
//      bytes idênticos aos medidos na Forge (534.908 B, SHA-256
//      b4c636bc…7bca86), registrado no loader como modelo .glb;
//   2. o contrato do asset: cena só com o grupo LOD0 (LOD1–3 fora da
//      cena), tris 2066/1430/1250/454, 1 material, textura 512²
//      embutida, rampa em nó separado com pivô [0, 0.18, −5.32] e
//      animação rampa_abre_15s_protocolo de 98°;
//   3. a extração LOD0 (extractHigginsLod0) pegando só Casco+Rampa do
//      LOD0 e devolvendo null honesto em qualquer desvio;
//   4. o consumo no LandingRide: load ao construir, 2 InstancedMesh nas
//      mesmas poses SSOT, frame −Z→+X, rampa limitada a 98°, fallback
//      procedural preservado e SSOT (zuLanding) intocada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  HIGGINS_MODEL, HIGGINS_EVA_NAME, HIGGINS_SHA256, HIGGINS_RAMP_MAX_RAD,
  extractHigginsLod0,
} from '../src/game3d/assets3d.js';

const glbBuf = readFileSync(new URL('../public/assets/models/higgins.glb', import.meta.url));

function parseGlb(buf) {
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', 'higgins.glb é GLB binário');
  const jsonLen = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binOff = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binOff);
  const bin = buf.subarray(binOff + 8, binOff + 8 + binLen);
  return { doc, bin };
}

function accessorValues(doc, bin, index) {
  const acc = doc.accessors[index];
  const bv = doc.bufferViews[acc.bufferView];
  const ncomp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
  const fmt = { 5126: 'Float', 5123: 'UInt16', 5125: 'UInt32' }[acc.componentType];
  const size = { Float: 4, UInt16: 2, UInt32: 4 }[fmt];
  const stride = bv.byteStride ?? size * ncomp;
  const base = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const out = [];
  for (let i = 0; i < acc.count; i++) {
    const v = [];
    for (let c = 0; c < ncomp; c++) v.push(bin[`read${fmt}LE`](base + i * stride + c * size));
    out.push(v);
  }
  return out;
}

const trisOfMesh = (doc, meshIndex) => doc.meshes[meshIndex].primitives
  .reduce((sum, p) => sum + doc.accessors[p.indices].count / 3, 0);

test('Higgins · GLB pousado byte a byte (Ponte SERE) e registrado no loader', () => {
  assert.equal(HIGGINS_MODEL, 'higgins');
  assert.equal(HIGGINS_EVA_NAME, 'RUGEBALEPOKABIMIPA');
  assert.equal(glbBuf.length, 534908, 'bytes medidos na Forge');
  assert.equal(
    createHash('sha256').update(glbBuf).digest('hex'),
    'b4c636bcf539df50ba9208ae571c410f0b793fbd18022872fe4b1b66ec7bca86',
    'SHA-256 idêntico ao asset forjado (sem substituto inventado)',
  );
  assert.equal(HIGGINS_SHA256, createHash('sha256').update(glbBuf).digest('hex'));
  const assetsSrc = readFileSync(new URL('../src/game3d/assets3d.js', import.meta.url), 'utf8');
  assert.match(assetsSrc, /GLB_MODELS = new Set\(\[[^\]]*HIGGINS_MODEL\]\)/,
    'higgins registrado como modelo .glb no loader');
  assert.match(assetsSrc, /RUGEBALEPOKABIMIPA/, 'nome oficial EVA documentado');
  assert.doesNotMatch(assetsSrc, /descentraliz/i,
    'nenhuma alegação de descentralização (ForgeNet não é descentralizada hoje)');
});

test('Higgins · contrato do asset: cena só LOD0, tris, material, textura, rampa', () => {
  const { doc, bin } = parseGlb(glbBuf);
  // Cena só com o grupo LOD0 (receita corrigida na Forge, reforja
  // byte-idêntica em dupla forja); LOD1–3 ficam no documento, fora da
  // cena — a extração LOD0 existe p/ instanciar casco+rampa separados.
  assert.match(doc.asset?.generator ?? '', /Studio-Forge3D/);
  const sceneNodes = doc.scenes[doc.scene ?? 0].nodes.map((i) => doc.nodes[i].name);
  assert.deepEqual(sceneNodes, ['SM_LanchaDesembarque_LOD0']);
  const lodTris = [0, 1, 2, 3].map((lod) => {
    const group = doc.nodes.find((n) => n.name === `SM_LanchaDesembarque_LOD${lod}`);
    assert.ok(group, `grupo LOD${lod} presente`);
    return group.children.reduce((sum, ci) => sum + trisOfMesh(doc, doc.nodes[ci].mesh), 0);
  });
  assert.deepEqual(lodTris, [2066, 1430, 1250, 454], 'tris por LOD medidos na Forge');
  assert.equal(doc.materials.length, 1, 'material único');
  assert.equal(doc.images.length, 1, 'textura embutida única');
  const imgBv = doc.bufferViews[doc.images[0].bufferView];
  const img = bin.subarray(imgBv.byteOffset ?? 0, (imgBv.byteOffset ?? 0) + imgBv.byteLength);
  assert.equal(img.subarray(1, 4).toString('ascii'), 'PNG');
  assert.equal(img.readUInt32BE(16), 512, 'textura 512 de largura');
  assert.equal(img.readUInt32BE(20), 512, 'textura 512 de altura');
  // Casco LOD0: dims medidas e base y=0, proa em −Z.
  const hullNode = doc.nodes.find((n) => n.name === 'SM_LanchaDesembarque_Casco_LOD0');
  const hullPos = doc.accessors[doc.meshes[hullNode.mesh].primitives[0].attributes.POSITION];
  const dims = hullPos.max.map((v, i) => v - hullPos.min[i]);
  assert.ok(Math.abs(dims[0] - 3.56) < 0.01, `boca 3,56 m (medido ${dims[0].toFixed(3)})`);
  assert.ok(Math.abs(dims[1] - 2.46) < 0.01, `altura 2,46 m (medido ${dims[1].toFixed(3)})`);
  assert.ok(Math.abs(dims[2] - 11.05) < 0.01, `comprimento 11,05 m (medido ${dims[2].toFixed(3)})`);
  assert.ok(Math.abs(hullPos.min[1]) < 0.02, 'pivô do casco na base y=0');
  assert.equal(doc.extras?.linha_dagua_y, 0.45, 'linha d’água y=0,45');
  // Rampa LOD0: nó separado articulado + animação do protocolo.
  const rampNode = doc.nodes.find((n) => n.name === 'SM_LanchaDesembarque_Rampa_LOD0');
  assert.deepEqual(rampNode.translation, [0, 0.18, -5.32], 'pivô da rampa na proa −Z');
  assert.equal(rampNode.extras?.abertura_max_graus, 98);
  const anim = doc.animations.find((a) => a.name === 'rampa_abre_15s_protocolo');
  assert.ok(anim, 'animação rampa_abre_15s_protocolo presente');
  const rampIndex = doc.nodes.indexOf(rampNode);
  assert.equal(anim.channels[0].target.node, rampIndex, 'animação mira a rampa LOD0');
  assert.equal(anim.channels[0].target.path, 'rotation');
  const quats = accessorValues(doc, bin, anim.samplers[0].output);
  const endQ = quats[quats.length - 1];
  const angleDeg = 2 * Math.asin(Math.min(1, Math.abs(endQ[0]))) * 180 / Math.PI;
  assert.ok(Math.abs(angleDeg - 98) < 0.5, `abertura final 98° (medido ${angleDeg.toFixed(2)}°)`);
  assert.ok(Math.abs(HIGGINS_RAMP_MAX_RAD - 98 * Math.PI / 180) < 1e-12);
  assert.ok(HIGGINS_RAMP_MAX_RAD < 1.92, 'limite do asset abaixo dos 110° da SSOT procedural');
});

test('Higgins · extractHigginsLod0 pega só Casco+Rampa LOD0 e falha honesto', async () => {
  const { doc } = parseGlb(glbBuf);
  const material = { name: 'M_AcoNaval_Atlas' };
  const requested = [];
  const gltf = {
    parser: {
      json: doc,
      getDependency: async (kind, index) => {
        requested.push([kind, index]);
        return { isMesh: true, geometry: { meshIndex: index }, material };
      },
    },
  };
  const parts = await extractHigginsLod0(gltf);
  assert.ok(parts, 'extração do GLB real parseado');
  assert.deepEqual(requested, [['mesh', 0], ['mesh', 1]],
    'só as meshes Casco/Rampa do LOD0 são materializadas (LOD1–3 nunca)');
  assert.equal(parts.hull.geometry.meshIndex, 0);
  assert.equal(parts.ramp.geometry.meshIndex, 1);
  assert.equal(parts.hull.material, parts.ramp.material, 'material único compartilhado');
  assert.deepEqual(parts.rampPivot, [0, 0.18, -5.32]);
  assert.equal(parts.waterlineY, 0.45);
  // Desvios do contrato → null (fallback procedural permanece).
  assert.equal(await extractHigginsLod0(null), null);
  assert.equal(await extractHigginsLod0({ parser: { json: { nodes: [], meshes: [] } } }), null);
  const semRampa = structuredClone(doc);
  semRampa.nodes = semRampa.nodes.filter((n) => !/_Rampa_LOD0$/.test(n.name));
  assert.equal(await extractHigginsLod0({
    parser: { json: semRampa, getDependency: gltf.parser.getDependency },
  }), null, 'sem node da rampa LOD0 → null');
  const cascoMovido = structuredClone(doc);
  cascoMovido.nodes.find((n) => /_Casco_LOD0$/.test(n.name)).translation = [0, 1, 0];
  assert.equal(await extractHigginsLod0({
    parser: { json: cascoMovido, getDependency: gltf.parser.getDependency },
  }), null, 'casco com transform → null');
  const materialDivergente = structuredClone(doc);
  materialDivergente.materials.push({ name: 'outro' });
  materialDivergente.meshes[1].primitives[0].material = 1;
  assert.equal(await extractHigginsLod0({
    parser: { json: materialDivergente, getDependency: gltf.parser.getDependency },
  }), null, 'material divergente casco/rampa → null');
});

test('Higgins · LandingRide consome nas poses SSOT, fallback preservado, SSOT intocada', () => {
  const rideSrc = readFileSync(new URL('../src/game3d/landingRide3d.js', import.meta.url), 'utf8');
  assert.match(rideSrc, /import \{ loadHigginsLod0, HIGGINS_RAMP_MAX_RAD \} from '\.\/assets3d\.js'/);
  assert.match(rideSrc, /this\.#loadHiggins\(\);/, 'load disparado ao construir');
  assert.match(rideSrc, /landing-higgins-hull/);
  assert.match(rideSrc, /landing-higgins-ramp/);
  assert.equal((rideSrc.match(/rotateY\(-Math\.PI \/ 2\)/g) ?? []).length, 2,
    'conversão de frame −Z→+X em casco e rampa');
  assert.match(rideSrc, /Math\.min\(rampAng, HIGGINS_RAMP_MAX_RAD\)/,
    'rampa do Higgins limitada a 98°');
  assert.match(rideSrc, /craftPoseAt\(el, this\.route, c\)/, 'pose da frota segue a SSOT');
  assert.match(rideSrc, /rampAngleAt\(el, c\)/, 'relógio da rampa segue a SSOT');
  assert.doesNotMatch(rideSrc, /RAMP_DOWN_RAD|GRACE_S\s*=/,
    'nenhum override do protocolo/SSOT na apresentação');
  assert.match(rideSrc, /if \(!parts \|\| this\._disposed\) return;/,
    'sem GLB (ou pós-dispose) o procedural permanece');
  assert.match(rideSrc, /im\.visible = false;/,
    'procedural some só com o Higgins pousado');
  assert.doesNotMatch(rideSrc, /descentraliz/i);
});
