#!/usr/bin/env node
/**
 * Adds conservative facial morph targets to the runtime avatar GLBs.
 * The targets are intentionally neutral at load time (all weights = 0).
 * Geometry is classified from the Head skin weights when available and from
 * the upper-head bounds for static models; front +X was visually verified
 * across the runtime catalog.
 *
 * Run from game-runtime: node scripts/add-avatar-facial-morphs.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const avatarsDir = join(here, '..', 'public', 'assets', 'avatars');
const files = [
  'animated-avatar-m-01.glb',
  'rigged-avatar-m-01.glb',
  'rigged-avatar-m-02.glb',
  'rigged-avatar-m-04.glb',
  'rigged-avatar-f-01.glb',
  'rigged-avatar-f-03.glb',
  'avatar-m-01.glb',
  'avatar-m-02.glb',
  'avatar-m-04.glb',
  'avatar-f-03.glb',
];
const morphNames = ['blink_left', 'blink_right', 'smile', 'jaw_open', 'brow_raise'];
const componentBytes = new Map([[5120, 1], [5121, 1], [5122, 2], [5123, 2], [5125, 4], [5126, 4]]);
const componentCounts = new Map([['SCALAR', 1], ['VEC2', 2], ['VEC3', 3], ['VEC4', 4], ['MAT2', 4], ['MAT3', 9], ['MAT4', 16]]);

function parseGlb(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2) {
    throw new Error('Expected a binary glTF 2.0 file');
  }
  const declaredLength = bytes.readUInt32LE(8);
  if (declaredLength !== bytes.length) throw new Error('GLB header length does not match file length');
  const chunks = [];
  let offset = 12;
  while (offset < bytes.length) {
    const length = bytes.readUInt32LE(offset);
    const type = bytes.readUInt32LE(offset + 4);
    offset += 8;
    chunks.push({ type, data: bytes.subarray(offset, offset + length) });
    offset += length;
  }
  const jsonChunk = chunks.find((chunk) => chunk.type === 0x4e4f534a);
  const binChunk = chunks.find((chunk) => chunk.type === 0x004e4942);
  if (!jsonChunk || !binChunk) throw new Error('GLB must contain JSON and BIN chunks');
  const json = JSON.parse(jsonChunk.data.toString('utf8').trimEnd());
  const logicalBinLength = json.buffers?.[0]?.byteLength;
  if (!Number.isInteger(logicalBinLength) || logicalBinLength > binChunk.data.length) {
    throw new Error('Invalid binary buffer byteLength');
  }
  return { json, chunks, bin: Buffer.from(binChunk.data.subarray(0, logicalBinLength)) };
}

function decodeAccessor(json, bin, index) {
  const accessor = json.accessors[index];
  const view = json.bufferViews[accessor.bufferView];
  if (!accessor || !view || view.buffer !== 0) throw new Error(`Unsupported accessor ${index}`);
  const components = componentCounts.get(accessor.type);
  const bytesPerComponent = componentBytes.get(accessor.componentType);
  if (!components || !bytesPerComponent || accessor.sparse) throw new Error(`Unsupported accessor layout ${index}`);
  const itemBytes = components * bytesPerComponent;
  const stride = view.byteStride ?? itemBytes;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const result = Array.from({ length: accessor.count }, () => new Array(components));
  const read = {
    5120: (offset) => bin.readInt8(offset),
    5121: (offset) => bin.readUInt8(offset),
    5122: (offset) => bin.readInt16LE(offset),
    5123: (offset) => bin.readUInt16LE(offset),
    5125: (offset) => bin.readUInt32LE(offset),
    5126: (offset) => bin.readFloatLE(offset),
  }[accessor.componentType];
  for (let i = 0; i < accessor.count; i += 1) {
    for (let c = 0; c < components; c += 1) {
      const offset = start + i * stride + c * bytesPerComponent;
      let value = read(offset);
      if (accessor.normalized && accessor.componentType !== 5126) {
        if (accessor.componentType === 5120) value = Math.max(value / 127, -1);
        else if (accessor.componentType === 5121) value /= 255;
        else if (accessor.componentType === 5122) value = Math.max(value / 32767, -1);
        else if (accessor.componentType === 5123) value /= 65535;
      }
      result[i][c] = value;
    }
  }
  return result;
}

function percentile(values, ratio) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * ratio;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function median(values) {
  return percentile(values, 0.5);
}

function smoothstep(a, b, value) {
  if (a === b) return value >= b ? 1 : 0;
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function gaussian(delta, radius) {
  const normalized = delta / Math.max(radius, 1e-6);
  return Math.exp(-0.5 * normalized * normalized);
}

function getHeadWeights(json, primitive, positions, bin) {
  const jointAccessor = primitive.attributes.JOINTS_0;
  const weightAccessor = primitive.attributes.WEIGHTS_0;
  if (jointAccessor == null || weightAccessor == null) return null;
  const meshIndex = json.meshes.indexOf(json.meshes.find((mesh) => mesh.primitives.includes(primitive)));
  const node = json.nodes.find((entry) => entry.mesh === meshIndex && Number.isInteger(entry.skin));
  if (!node) return null;
  const skin = json.skins?.[node.skin];
  if (!skin) return null;
  const headSlot = skin.joints.findIndex((jointIndex) => /head/i.test(json.nodes[jointIndex]?.name ?? ''));
  if (headSlot < 0) return null;
  const joints = decodeAccessor(json, bin, jointAccessor);
  const weights = decodeAccessor(json, bin, weightAccessor);
  return positions.map((_, vertex) => joints[vertex].reduce((sum, jointIndex, slot) => (
    sum + (jointIndex === headSlot ? weights[vertex][slot] : 0)
  ), 0));
}

function makeFacialTargets(positions, headWeights) {
  const minY = Math.min(...positions.map((point) => point[1]));
  const maxY = Math.max(...positions.map((point) => point[1]));
  const height = maxY - minY;
  if (!(height > 1e-4)) throw new Error('Degenerate avatar height');

  const headVertices = positions.map((point, i) => {
    const headCut = headWeights ? 0.22 : 0.15;
    const skinGate = headWeights ? headWeights[i] > 0.25 : true;
    return skinGate && point[1] > maxY - headCut * height;
  });
  const headPoints = positions.filter((_, i) => headVertices[i]);
  if (headPoints.length < 20) throw new Error('Could not identify enough head vertices');
  const centerZ = median(headPoints.map((point) => point[2]));
  const width = percentile(headPoints.map((point) => point[2]), 0.95)
    - percentile(headPoints.map((point) => point[2]), 0.05);
  if (!(width > height * 0.03)) throw new Error('Could not estimate head width');

  // Chromium previews of rigged/static male and female assets confirm +X front.
  const frontSign = 1;
  const signedHeadDepth = headPoints.map((point) => point[0]);
  const depthLow = percentile(signedHeadDepth, 0.12);
  const depthHigh = percentile(signedHeadDepth, 0.90);
  const frontStart = depthLow + (depthHigh - depthLow) * 0.48;
  const frontWidth = Math.max(height * 0.018, (depthHigh - depthLow) * 0.20);
  const eyeY = maxY - 0.075 * height;
  const mouthY = maxY - 0.135 * height;
  const eyeOffset = width * 0.20;
  const eyeRadiusX = width * 0.20;
  const eyeRadiusY = height * 0.014;
  const mouthRadiusX = width * 0.44;
  const mouthRadiusY = height * 0.032;

  const targets = morphNames.map(() => new Float32Array(positions.length * 3));
  const changed = morphNames.map(() => 0);
  for (let i = 0; i < positions.length; i += 1) {
    const [x, y, z] = positions[i];
    const skinWeight = headWeights?.[i] ?? 1;
    const skinGate = headWeights ? Math.min(1, skinWeight / 0.55) : 1;
    const isInHead = headVertices[i];
    const frontGate = smoothstep(frontStart, frontStart + frontWidth, x * frontSign);
    const faceGate = isInHead ? skinGate * frontGate : 0;
    if (faceGate < 1e-5) continue;
    const dyEye = y - eyeY;
    const eyeCenters = [centerZ - eyeOffset, centerZ + eyeOffset];
    for (let side = 0; side < 2; side += 1) {
      const weight = faceGate * gaussian(z - eyeCenters[side], eyeRadiusX)
        * gaussian(dyEye, eyeRadiusY);
      const deltaY = (dyEye >= 0 ? -1 : 1) * height * 0.010 * weight;
      const index = side;
      targets[index][i * 3 + 1] = deltaY;
      if (Math.abs(deltaY) > 1e-6) changed[index] += 1;
    }

    const mouthWeight = faceGate * gaussian(z - centerZ, mouthRadiusX)
      * gaussian(y - mouthY, mouthRadiusY);
    const corner = Math.min(1, Math.abs(z - centerZ) / (width * 0.44));
    const smileY = height * 0.012 * corner * mouthWeight;
    const smileX = frontSign * height * 0.0015 * mouthWeight;
    const smileZ = Math.sign(z - centerZ) * height * 0.0025 * corner * mouthWeight;
    targets[2][i * 3] = smileX;
    targets[2][i * 3 + 1] = smileY;
    targets[2][i * 3 + 2] = smileZ;
    if (Math.max(Math.abs(smileX), Math.abs(smileY), Math.abs(smileZ)) > 1e-6) changed[2] += 1;

    const jawWeight = faceGate * gaussian(z - centerZ, width * 0.46)
      * gaussian(y - (mouthY - height * 0.030), height * 0.045);
    const jawY = -height * 0.012 * jawWeight;
    targets[3][i * 3 + 1] = jawY;
    if (Math.abs(jawY) > 1e-6) changed[3] += 1;

    const browY = eyeY + height * 0.024;
    const browWeight = eyeCenters.reduce((sum, eyeZ) => sum + faceGate
      * gaussian(z - eyeZ, width * 0.19) * gaussian(y - browY, height * 0.018), 0);
    const browDelta = height * 0.009 * Math.min(1, browWeight);
    targets[4][i * 3 + 1] = browDelta;
    if (Math.abs(browDelta) > 1e-6) changed[4] += 1;
  }

  if (changed.some((count) => count < 4)) {
    throw new Error(`Facial target region too sparse: ${changed.join(',')}`);
  }
  return { targets, changed, diagnostics: { centerZ, width, frontAxis: 'X+', eyeY, mouthY } };
}

function encodeGlb(json, chunks, bin) {
  json.buffers[0].byteLength = bin.length;
  const jsonText = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPadding = (4 - (jsonText.length % 4)) % 4;
  const paddedJson = Buffer.concat([jsonText, Buffer.alloc(jsonPadding, 0x20)]);
  const encodedChunks = chunks.map((chunk) => {
    let data = chunk.type === 0x4e4f534a ? paddedJson : chunk.type === 0x004e4942 ? bin : Buffer.from(chunk.data);
    const padding = (4 - (data.length % 4)) % 4;
    if (padding) data = Buffer.concat([data, Buffer.alloc(padding)]);
    const header = Buffer.alloc(8);
    header.writeUInt32LE(data.length, 0);
    header.writeUInt32LE(chunk.type, 4);
    return Buffer.concat([header, data]);
  });
  const body = Buffer.concat(encodedChunks);
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(header.length + body.length, 8);
  return Buffer.concat([header, body]);
}

async function addTargets(file) {
  const path = join(avatarsDir, file);
  const { json, chunks, bin: initialBin } = parseGlb(await readFile(path));
  if (json.meshes?.length !== 1 || json.meshes[0].primitives?.length !== 1) {
    throw new Error(`${file}: expected exactly one mesh and one primitive`);
  }
  const mesh = json.meshes[0];
  if (morphNames.every((name) => mesh.extras?.targetNames?.includes(name))) {
    throw new Error(`${file}: facial morph targets already exist`);
  }
  const primitive = mesh.primitives[0];
  const positionAccessor = primitive.attributes.POSITION;
  if (!Number.isInteger(positionAccessor)) throw new Error(`${file}: POSITION accessor missing`);
  const positions = decodeAccessor(json, initialBin, positionAccessor);
  const headWeights = getHeadWeights(json, primitive, positions, initialBin);
  const { targets, changed, diagnostics } = makeFacialTargets(positions, headWeights);
  let bin = initialBin;
  primitive.targets = [];
  for (const target of targets) {
    while (bin.length % 4) bin = Buffer.concat([bin, Buffer.alloc(1)]);
    const byteOffset = bin.length;
    const data = Buffer.from(target.buffer, target.byteOffset, target.byteLength);
    bin = Buffer.concat([bin, data]);
    const bufferView = json.bufferViews.length;
    json.bufferViews.push({ buffer: 0, byteOffset, byteLength: data.length, target: 34962 });
    const accessor = json.accessors.length;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < target.length; i += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        min[axis] = Math.min(min[axis], target[i + axis]);
        max[axis] = Math.max(max[axis], target[i + axis]);
      }
    }
    json.accessors.push({ bufferView, componentType: 5126, count: positions.length, type: 'VEC3', min, max });
    primitive.targets.push({ POSITION: accessor });
  }
  mesh.weights = morphNames.map(() => 0);
  mesh.extras = { ...(mesh.extras ?? {}), targetNames: morphNames };
  const output = encodeGlb(json, chunks, bin);
  await writeFile(path, output);
  return { file, vertices: positions.length, changed, diagnostics, addedBytes: output.length - initialBin.length };
}

for (const file of files) {
  const result = await addTargets(file);
  console.log(`${result.file}: ${result.vertices} vertices; changed=${result.changed.join('/')}; face=${JSON.stringify(result.diagnostics)}; +${result.addedBytes} bytes`);
}
