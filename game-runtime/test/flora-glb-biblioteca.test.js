// Flora GLB — biblioteca de árvores-herói por mundo (missão 2027-01-01).
// Trava: manifesto × arquivos (bytes/tris/sha), orçamentos LOD, contrato
// LOD nomeado que extractGltfLods consome, origem no chão e flag da vitrine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const modelsDir = path.join(here, '..', 'public', 'assets', 'models');
const manifest = JSON.parse(
  readFileSync(path.join(modelsDir, 'flora-glb-manifest.json'), 'utf8'));

function parseGlb(buf) {
  assert.equal(buf.readUInt32LE(0), 0x46546c67, 'magic glTF');
  assert.equal(buf.readUInt32LE(4), 2, 'versão 2');
  assert.equal(buf.readUInt32LE(8), buf.length, 'comprimento total');
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.readUInt32LE(16), 0x4e4f534a, 'chunk JSON');
  return JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
}

// Ciclo 5: decodifica o PNG do atlas (paleta 256 cores, alpha binário via
// tRNS) sem dependência — a cobertura alpha é medida do arquivo, não do
// manifesto. Suporta o formato que o gerador emite (color type 3, 8 bits).
function decodePngAlpha(png) {
  assert.equal(png.readUInt32BE(0), 0x89504e47, 'magic PNG');
  let off = 8, width = 0, height = 0, trns = null;
  const idat = [];
  while (off < png.length) {
    const len = png.readUInt32BE(off);
    const type = png.toString('ascii', off + 4, off + 8);
    const data = png.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      assert.equal(data[8], 8, 'PNG 8 bits');
      assert.equal(data[9], 3, 'PNG em paleta (ciclo 5)');
    } else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width + 1; // 1 byte de filtro + 1 byte/pixel (paleta)
  const px = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * stride];
    for (let x = 0; x < width; x++) {
      const v = raw[y * stride + 1 + x];
      const a = x > 0 ? px[y * width + x - 1] : 0;
      const b = y > 0 ? px[(y - 1) * width + x] : 0;
      const c = x > 0 && y > 0 ? px[(y - 1) * width + x - 1] : 0;
      let p;
      if (filter === 0) p = v;
      else if (filter === 1) p = v + a;
      else if (filter === 2) p = v + b;
      else if (filter === 3) p = v + ((a + b) >> 1);
      else { // Paeth
        const pa = Math.abs(b - c), pb = Math.abs(a - c),
          pc = Math.abs(a + b - 2 * c);
        p = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      px[y * width + x] = p & 0xff;
    }
  }
  // cobertura opaca da faixa do cluster de folhas (u >= 0,40 do atlas)
  const x0 = Math.floor(width * 0.40);
  let opaque = 0;
  for (let y = 0; y < height; y++) {
    for (let x = x0; x < width; x++) {
      const idx = px[y * width + x];
      const alpha = trns && idx < trns.length ? trns[idx] : 255;
      if (alpha >= 128) opaque++;
    }
  }
  return opaque / ((width - x0) * height);
}

function glbBin(buf) {
  const jsonLen = buf.readUInt32LE(12);
  const off = 20 + jsonLen;
  return buf.subarray(off + 8, off + 8 + buf.readUInt32LE(off));
}

function readAccessor(doc, bin, idx) {
  const acc = doc.accessors[idx];
  const view = doc.bufferViews[acc.bufferView];
  const start = (view.byteOffset || 0) + (acc.byteOffset || 0);
  const ncomp = { SCALAR: 1, VEC2: 2, VEC3: 3 }[acc.type];
  const out = [];
  for (let i = 0; i < acc.count; i++) {
    const row = [];
    for (let k = 0; k < ncomp; k++) {
      row.push(acc.componentType === 5126
        ? bin.readFloatLE(start + (i * ncomp + k) * 4)
        : bin.readUInt16LE(start + (i * ncomp + k) * 2));
    }
    out.push(ncomp === 1 ? row[0] : row);
  }
  return out;
}

test('manifesto cobre os cinco mundos, herói + sub-bosque + solo por mundo', () => {
  assert.equal(manifest.species.length, 15);
  for (const tier of ['hero', 'understory', 'ground']) {
    assert.deepEqual(
      manifest.species.filter((s) => s.tier === tier).map((s) => s.world).sort(),
      ['Arukheea', 'Barburhen', 'CIGKV', 'Ckesalth', 'Priadus'], tier);
  }
  // Orçamento do sub-bosque é mais apertado que o do herói (plantio em
  // número maior quando a troca vier) — nunca afrouxar p/ caber espécie.
  assert.deepEqual(manifest.understory_budgets,
    { tris: [1800, 700, 260], bytes: 220000 });
  assert.deepEqual(manifest.budgets, { tris: [4500, 1600, 550], bytes: 500000 });
  // Solo é o estrato mais numeroso do plantio futuro: teto mais apertado.
  assert.deepEqual(manifest.ground_budgets,
    { tris: [1100, 480, 200], bytes: 200000 });
});

for (const entry of manifest.species) {
  test(`${entry.file}: bytes/tris/sha do manifesto e orçamentos LOD`, () => {
    const file = path.join(modelsDir, entry.file);
    assert.ok(existsSync(file), 'arquivo versionado');
    const buf = readFileSync(file);
    assert.equal(buf.length, entry.bytes, 'bytes do manifesto');
    const budget = entry.tier === 'understory'
      ? manifest.understory_budgets
      : entry.tier === 'ground' ? manifest.ground_budgets : manifest.budgets;
    assert.ok(buf.length <= budget.bytes, 'teto de bytes do tier');
    assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256,
      'sha256 do manifesto (regenerar exige atualizar o manifesto)');

    const doc = parseGlb(buf);
    // Contrato extractGltfLods: nodes *_LOD0..2 sem transform, cena só LOD0.
    assert.deepEqual(doc.scenes[0].nodes, [0], 'cena só com LOD0');
    assert.equal(doc.nodes.length, 3, 'cadeia de 3 LODs');
    doc.nodes.forEach((node, lod) => {
      assert.ok(node.name.endsWith(`_LOD${lod}`), `node LOD${lod} nomeado`);
      assert.equal(node.translation, undefined);
      assert.equal(node.rotation, undefined);
      assert.equal(node.scale, undefined);
      const prim = doc.meshes[node.mesh].primitives[0];
      const tris = doc.accessors[prim.indices].count / 3;
      assert.equal(tris, entry.tris[lod], `tris LOD${lod} do manifesto`);
      assert.ok(tris <= budget.tris[lod], `teto tris LOD${lod} do tier`);
      assert.ok(prim.attributes.POSITION !== undefined);
      assert.ok(prim.attributes.NORMAL !== undefined);
      assert.ok(prim.attributes.TEXCOORD_0 !== undefined);
    });
    // Origem no chão: min.y do LOD0 ~0 (pivô da base, Y-up, metros).
    const posAcc = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
    assert.ok(Math.abs(posAcc.min[1]) < 0.05, `min.y=${posAcc.min[1]}`);
    if (entry.tier === 'understory') {
      assert.ok(posAcc.max[1] > 0.8 && posAcc.max[1] < 3.2,
        `sub-bosque 1–2 m, altura=${posAcc.max[1]}`);
    } else if (entry.tier === 'ground') {
      assert.ok(posAcc.max[1] > 0.3 && posAcc.max[1] < 1.3,
        `solo aos pés do jogador, altura=${posAcc.max[1]}`);
    } else {
      assert.ok(posAcc.max[1] > 5, 'porte adulto, não arbusto de jardim');
    }
    // 1 material alpha-MASK double-sided com atlas embutido.
    assert.equal(doc.materials.length, 1);
    assert.equal(doc.materials[0].alphaMode, 'MASK');
    assert.equal(doc.materials[0].doubleSided, true);
    assert.equal(doc.images[0].mimeType, 'image/png');
    assert.ok(Number.isInteger(doc.images[0].bufferView), 'atlas embutido');
    assert.equal(doc.extras.world, entry.world);
    assert.equal(doc.extras.tier, entry.tier);
    // Ciclo 5: cobertura alpha do cluster medida do PNG embutido —
    // >=70% p/ o alpha-MASK sobreviver ao mip (ciclo 4 media 33–75%),
    // e o manifesto não pode divergir do arquivo.
    const bin = glbBin(buf);
    const imgView = doc.bufferViews[doc.images[0].bufferView];
    const png = bin.subarray(imgView.byteOffset || 0,
      (imgView.byteOffset || 0) + imgView.byteLength);
    const coverage = decodePngAlpha(png);
    assert.ok(coverage >= 0.70,
      `cobertura alpha ${(coverage * 100).toFixed(1)}% < 70%`);
    assert.ok(Math.abs(coverage - entry.alpha_coverage) < 0.002,
      'alpha_coverage do manifesto diverge do PNG');
    // Ciclo 5: normais unitárias e zero tri degenerado em todos os LODs
    // (o envelope de folíolo do ciclo 4 gerava 554 degenerados).
    for (const mesh of doc.meshes) {
      const prim = mesh.primitives[0];
      const pos = readAccessor(doc, bin, prim.attributes.POSITION);
      const nor = readAccessor(doc, bin, prim.attributes.NORMAL);
      const idx = readAccessor(doc, bin, prim.indices);
      for (const n of nor) {
        const len = Math.hypot(n[0], n[1], n[2]);
        assert.ok(Math.abs(len - 1) < 1e-3, `normal não unitária ${len}`);
      }
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [pos[idx[i]], pos[idx[i + 1]], pos[idx[i + 2]]];
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const area = Math.hypot(
          e1[1] * e2[2] - e1[2] * e2[1],
          e1[2] * e2[0] - e1[0] * e2[2],
          e1[0] * e2[1] - e1[1] * e2[0]) / 2;
        assert.ok(area > 1e-9, `tri degenerado em ${mesh.name}`);
      }
    }
  });
}

test('vitrine ?floraGlb=1: flag exata, espécies e fileira determinística', async () => {
  const mod = await import('../src/game3d/floraGlbPreview3d.js');
  assert.equal(mod.floraGlbFlagEnabled('?floraGlb=1'), true);
  assert.equal(mod.floraGlbFlagEnabled('?floraGlb=0'), false);
  assert.equal(mod.floraGlbFlagEnabled(''), false);
  assert.equal(mod.floraGlbFlagEnabled(null), false);
  assert.equal(mod.FLORA_GLB_SPECIES.length, 15);
  // vitrine espelha o manifesto: mesmos arquivos, mundos e tiers
  assert.deepEqual(
    mod.FLORA_GLB_SPECIES.map((s) => `${s.model}.glb`).sort(),
    manifest.species.map((s) => s.file).sort());
  const poses = mod.floraGlbRowPoses({ x: 120, z: -40 }, 'Priadus');
  assert.equal(poses.length, 15, '5 trios herói+sub-bosque+solo');
  // trio do mundo atual no centro da fileira
  assert.equal(poses[6].world, 'Priadus');
  assert.equal(poses[6].tier, 'hero');
  assert.equal(poses[7].world, 'Priadus');
  assert.equal(poses[7].tier, 'understory');
  assert.equal(poses[8].world, 'Priadus');
  assert.equal(poses[8].tier, 'ground');
  // heróis vizinhos a 8 m; sub-bosque perto do seu herói (par legível)
  const heroes = poses.filter((p) => p.tier === 'hero');
  for (let i = 1; i < heroes.length; i++) {
    const d = Math.hypot(heroes[i].x - heroes[i - 1].x, heroes[i].z - heroes[i - 1].z);
    assert.ok(Math.abs(d - 8) < 1e-6, `heróis vizinhos a ${d} m`);
  }
  for (let i = 0; i < poses.length; i += 3) {
    const d = Math.hypot(poses[i + 1].x - poses[i].x, poses[i + 1].z - poses[i].z);
    assert.ok(d > 2 && d < 4, `sub-bosque a ${d} m do herói`);
    const g = Math.hypot(poses[i + 2].x - poses[i].x, poses[i + 2].z - poses[i].z);
    assert.ok(g > 2 && g < 4, `solo a ${g} m do herói`);
  }
});

test('vitrine monta LODs injetados e dispose remove da cena', async () => {
  const THREE = await import('three');
  const mod = await import('../src/game3d/floraGlbPreview3d.js');
  const scene = new THREE.Scene();
  const chain = [0, 1, 2].map(() => ({
    geometry: new THREE.BoxGeometry(1, 2, 1),
    material: new THREE.MeshBasicMaterial(),
  }));
  const loadCalls = [];
  const handle = mod.createFloraGlbPreview({
    scene, spawn: { x: 50, z: 50 }, worldId: 'CIGKV',
    loadLods: async (model) => { loadCalls.push(model); return chain; },
    groundY: 0, document: null,
  });
  await handle.ready;
  assert.equal(handle.status, 'ready');
  assert.equal(handle.group.children.length, 21, '15 espécies + 6 variantes');
  // custo zero provado: 15 modelos únicos carregados, variantes reusam
  assert.equal(loadCalls.length, 15, 'variantes não baixam nada extra');
  assert.equal(new Set(loadCalls).size, 15);
  const variantNodes = handle.group.children.filter(
    (c) => c.userData.floraGlbPreview.variant);
  assert.equal(variantNodes.length, 6, 'seis variantes anti-clone');
  const scales = new Set(variantNodes.map((c) => c.scale.y.toFixed(6)));
  assert.ok(scales.size > 1, 'variantes diferem em escala (não é clone)');
  for (const node of variantNodes) {
    const mat = node.levels[0].object.material;
    assert.notEqual(mat, chain[0].material, 'tint em material clonado');
  }
  for (const lod of handle.group.children) {
    assert.equal(lod.levels.length, 3, 'cadeia LOD 0/1/2 montada');
  }
  handle.dispose();
  assert.equal(handle.status, 'disposed');
  assert.equal(scene.children.length, 0, 'dispose remove a vitrine');
});

test('vitrine sem GLB falha honesta, sem substituto', async () => {
  const THREE = await import('three');
  const mod = await import('../src/game3d/floraGlbPreview3d.js');
  const scene = new THREE.Scene();
  const handle = mod.createFloraGlbPreview({
    scene, spawn: { x: 0, z: 10 }, worldId: 'Arukheea',
    loadLods: async () => null, groundY: 0, document: null,
  });
  await handle.ready;
  assert.equal(handle.status, 'failed');
  assert.equal(scene.children.length, 0);
});

test('variante anti-clone: pura, determinística, faixas sãs, seeds diferem', async () => {
  const mod = await import('../src/game3d/floraGlbPreview3d.js');
  assert.deepEqual(mod.floraGlbVariant(57001), mod.floraGlbVariant(57001),
    'mesmo seed = mesma variante');
  const seen = new Set();
  for (let seed = 0; seed < 500; seed++) {
    const v = mod.floraGlbVariant(seed * 7919 + 57001);
    assert.ok(v.yaw >= 0 && v.yaw < Math.PI * 2, `yaw=${v.yaw}`);
    assert.ok(v.scaleXZ >= 0.86 && v.scaleXZ <= 1.14, `scaleXZ=${v.scaleXZ}`);
    assert.ok(v.scaleY >= 0.90 && v.scaleY <= 1.12, `scaleY=${v.scaleY}`);
    for (const ch of ['r', 'g', 'b']) {
      assert.ok(v.tint[ch] >= 0.92 && v.tint[ch] <= 1.06, `tint.${ch}=${v.tint[ch]}`);
    }
    seen.add(`${v.yaw.toFixed(6)}/${v.scaleXZ.toFixed(6)}/${v.scaleY.toFixed(6)}`);
  }
  assert.equal(seen.size, 500, 'seeds distintos = variantes distintas');
  // fileira de variantes: mesmo modelo do herói do mundo (zero GLB novo)
  const poses = mod.floraGlbVariantPoses({ x: 120, z: -40 }, 'Arukheea');
  assert.equal(poses.length, mod.FLORA_GLB_VARIANT_COUNT);
  assert.ok(poses.every((p) => p.model === 'flora-arukheea-palmeira'));
  assert.ok(poses.every((p) => p.variant === true));
  assert.equal(new Set(poses.map((p) => p.seed)).size, poses.length);
  // manifesto não ganha espécie por variante: segue 15
  assert.equal(manifest.species.length, 15);
  assert.equal(mod.FLORA_GLB_SPECIES.length, 15);
});

test('cards de copa dobrados: diagonal com normais por triângulo (ciclo 5)', () => {
  // Card dobrado duplica os vértices da diagonal, um por tri, com normais
  // inclinadas em sentidos opostos. Conta pares mesmo-ponto/normal-difere
  // na biblioteca: card plano (ciclo 4) media 0; a dobra tem de aparecer
  // em milhares de cards, sem mudar o nº de tris (gate por espécie acima).
  let folded = 0;
  for (const entry of manifest.species) {
    const buf = readFileSync(path.join(modelsDir, entry.file));
    const doc = parseGlb(buf);
    const bin = glbBin(buf);
    for (const mesh of doc.meshes) {
      const prim = mesh.primitives[0];
      const pos = readAccessor(doc, bin, prim.attributes.POSITION);
      const nor = readAccessor(doc, bin, prim.attributes.NORMAL);
      const seen = new Map();
      pos.forEach((p, i) => {
        const key = p.map((c) => c.toFixed(5)).join(',');
        const prev = seen.get(key);
        if (prev) {
          const dot = prev[0] * nor[i][0] + prev[1] * nor[i][1]
            + prev[2] * nor[i][2];
          if (dot < 0.996) folded++; // >~5° entre as normais dos tris
        } else seen.set(key, nor[i]);
      });
    }
  }
  assert.ok(folded > 1000, `vértices de dobra encontrados: ${folded}`);
});

test('ciclo 6: copa densificada nas espécies esparsas, gates intactos', () => {
  // LOD0/LOD1 do ciclo 6 seguem travados; o LOD2 das 3 frondosas foi
  // refeito no ciclo 7 (teste abaixo) e o total da biblioteca idem.
  const byFile = Object.fromEntries(manifest.species.map((s) => [s.file, s]));
  const expected = {
    'flora-arukheea-palmeira.glb': [3396, 1384],
    'flora-arukheea-palmeira-ana.glb': [1626, 588],
    'flora-priadus-samambaia.glb': [1314, 488],
    'flora-ckesalth-acacia.glb': [3368, 1264],
  };
  for (const [file, tris01] of Object.entries(expected)) {
    assert.deepEqual(byFile[file].tris.slice(0, 2), tris01,
      `${file} tris LOD0/LOD1 ciclo 6`);
    assert.ok(byFile[file].alpha_coverage >= 0.70, `${file} alpha >= 70%`);
  }
  assert.deepEqual(byFile['flora-ckesalth-acacia.glb'].tris, [3368, 1264, 444]);
  assert.equal(byFile['flora-ckesalth-acacia.glb'].bytes, 378748);
  // Palmeira herói usa o orçamento sem estourar: faixa alvo do ciclo 6.
  const palm = byFile['flora-arukheea-palmeira.glb'].tris[0];
  assert.ok(palm >= 3200 && palm <= 3800, `palmeira LOD0=${palm}`);
});

test('ciclo 7: silhueta do LOD2 das frondosas, gates intactos', () => {
  // LOD2 era a dimensão mais fraca medida (IoU da máscara alpha
  // LOD2xLOD0 em 4 yaws: palmeira 0,398, palmeira-anã 0,384,
  // samambaia 0,441 — as piores da biblioteca). Depois: 0,473/0,470/
  // 0,499, área da silhueta 0,45->0,55 / 0,43->0,57 / 0,57->0,70 do
  // LOD0 (medição offline do gerador; aqui travam tris/bytes/total).
  // LOD0/LOD1 não mudam (teste do ciclo 6); as outras 12 espécies
  // seguem byte-idênticas ao ciclo 6 (sha no manifesto, acima).
  const byFile = Object.fromEntries(manifest.species.map((s) => [s.file, s]));
  const expected = {
    'flora-arukheea-palmeira.glb': { tris: [3396, 1384, 508], bytes: 346752 },
    'flora-arukheea-palmeira-ana.glb': { tris: [1626, 588, 252], bytes: 155104 },
    'flora-priadus-samambaia.glb': { tris: [1314, 488, 250], bytes: 159804 },
  };
  for (const [file, exp] of Object.entries(expected)) {
    assert.deepEqual(byFile[file].tris, exp.tris, `${file} tris ciclo 7`);
    assert.equal(byFile[file].bytes, exp.bytes, `${file} bytes ciclo 7`);
  }
  // Total da biblioteca ciclo 7 (ciclo 6: 3.254.528 B, +7.888 B).
  assert.equal(manifest.species.reduce((n, s) => n + s.bytes, 0), 3262416);
});
