// Forge3D — primeiro asset do motor descentralizado exclusivo KR:
// barril de combustível enferrujado do CIGKV (repo KR_In-Gamers-3D,
// receita determinística seed 57, gerado por `forge_barrel`).
// Este teste é o contrato de orçamento G100 do asset que entra no jogo:
// LOD0 <= 2.000 tris, 1 material, textura 512² embutida, cadeia LOD
// monotônica, pivô na base e só o LOD0 na cena.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const glbPath = join(here, '..', 'public', 'assets', 'models', 'barrel.glb');
const loaderPath = join(here, '..', 'src', 'game3d', 'assets3d.js');

function parseGlb(bytes) {
  assert.equal(bytes.readUInt32LE(0), 0x46546c67, 'magic glTF');
  assert.equal(bytes.readUInt32LE(4), 2, 'versão glTF 2');
  assert.equal(bytes.readUInt32LE(8), bytes.length, 'tamanho total confere');
  const jsonLen = bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(16), 0x4e4f534a, 'chunk JSON');
  const doc = JSON.parse(bytes.subarray(20, 20 + jsonLen).toString('utf8'));
  const binHeader = 20 + jsonLen;
  assert.equal(bytes.readUInt32LE(binHeader + 4), 0x004e4942, 'chunk BIN');
  const bin = bytes.subarray(binHeader + 8, binHeader + 8 + bytes.readUInt32LE(binHeader));
  return { doc, bin };
}

test('Forge3D barril: orçamento G100 (tris, material, textura, LOD)', () => {
  const bytes = readFileSync(glbPath);
  const { doc, bin } = parseGlb(bytes);

  assert.equal(doc.asset.generator, 'forge3d-glb-export');
  assert.equal(doc.materials.length, 1, '1 material PBR (1 draw call por instância)');
  assert.equal(doc.images.length, 1);
  assert.equal(doc.images[0].mimeType, 'image/png', 'textura embutida no .glb');

  // PNG embutido é 512x512 (IHDR logo após a assinatura de 8 bytes).
  const imgView = doc.bufferViews[doc.images[0].bufferView];
  const png = bin.subarray(imgView.byteOffset, imgView.byteOffset + imgView.byteLength);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'assinatura PNG');
  assert.equal(png.readUInt32BE(16), 512, 'textura 512 de largura');
  assert.equal(png.readUInt32BE(20), 512, 'textura 512 de altura');

  // Cadeia LOD0..LOD3 monotônica, LOD0 dentro do teto.
  assert.equal(doc.meshes.length, 4, 'cadeia LOD0..LOD3');
  const tris = doc.meshes.map((mesh) => {
    const prim = mesh.primitives[0];
    assert.equal(prim.material, 0, 'todas as LODs no mesmo material');
    return doc.accessors[prim.indices].count / 3;
  });
  assert.ok(tris[0] <= 2000, `LOD0 ${tris[0]} tris <= 2000`);
  for (let i = 1; i < tris.length; i += 1) {
    assert.ok(tris[i] <= tris[i - 1], `LOD monotônica: ${tris.join(' > ')}`);
  }

  // Só o LOD0 entra na cena; os demais LODs são meshes nomeadas p/ distância.
  assert.deepEqual(doc.scenes[0].nodes, [0], 'cena só com LOD0');

  // Pivô na base, altura real de tambor de 200 L (0,88 m + bujão).
  const pos = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
  assert.ok(Math.abs(pos.min[1]) < 0.001, 'pivô na base (y=0)');
  assert.ok(pos.max[1] > 0.86 && pos.max[1] < 0.90, `altura ${pos.max[1].toFixed(3)} m`);
  assert.ok(pos.max[0] <= 0.32 && pos.min[0] >= -0.32, 'raio dentro do colisor do prop');
});

test('Forge3D barril: loader tenta o .glb forjado antes do .gltf legado', () => {
  const src = readFileSync(loaderPath, 'utf8');
  // Inclusão, não texto exato (Validate 9 testes, 2026-12-25): o set cresce
  // com assets forjados novos (ossadas EVA da Forge #69) sem quebrar o
  // contrato do barril — o que importa é 'barrel' estar registrado.
  const glbSet = src.match(/GLB_MODELS = new Set\(\[([^\]]*)\]\)/)?.[1] ?? '';
  assert.ok(glbSet.includes("'barrel'"), 'barrel registrado como asset Forge3D');
  const glbIdx = src.indexOf('`${base}.glb`');
  const gltfIdx = src.indexOf('`${base}.gltf`');
  assert.ok(glbIdx > -1 && gltfIdx > glbIdx, '.glb primeiro, .gltf legado de fallback');
});
