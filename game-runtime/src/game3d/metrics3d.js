// Khaaos Run — métricas 3D engine-less.
// Mede a composição submetida à cena; não substitui renderer.info nem GPU Visualizer.
// A estimativa de memória considera atributos index/vertex e texturas carregadas.

function trianglesOf(geometry) {
  if (!geometry?.attributes?.position) return 0;
  return geometry.index
    ? Math.floor(geometry.index.count / 3)
    : Math.floor(geometry.attributes.position.count / 3);
}

function bytesOfAttribute(attribute) {
  return Number(attribute?.array?.byteLength ?? 0);
}

function bytesOfGeometry(geometry) {
  if (!geometry) return 0;
  let bytes = 0;
  for (const attribute of Object.values(geometry.attributes ?? {})) bytes += bytesOfAttribute(attribute);
  bytes += bytesOfAttribute(geometry.index);
  return bytes;
}

function bytesOfTexture(texture) {
  const image = texture?.image;
  const w = Number(image?.width ?? 0), h = Number(image?.height ?? 0);
  return w > 0 && h > 0 ? w * h * 4 : 0;
}

function effectivelyVisible(node) {
  for (let current = node; current; current = current.parent) {
    if (current.visible === false) return false;
  }
  return true;
}

function categoryOf(node) {
  for (let current = node; current; current = current.parent) {
    const category = current.userData?.perfCategory;
    if (category) return String(category);
  }
  return 'other';
}

export function collect3dMetrics(root, { includeHidden = false, breakdown = false } = {}) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const stats = {
    drawCalls: 0,
    visibleMeshes: 0,
    meshes: 0,
    instancedMeshes: 0,
    instances: 0,
    triangles: 0,
    geometryCount: 0,
    materialCount: 0,
    textureCount: 0,
    estimatedGeometryBytes: 0,
    estimatedTextureBytes: 0,
  };
  if (breakdown) {
    stats.drawCallsByCategory = {};
    stats.trianglesByCategory = {};
    stats.visibleMeshesByCategory = {};
    stats.instancesByCategory = {};
    stats.materialGroupsByCategory = {};
  }
  root?.traverse?.((node) => {
    if (!node.isMesh && !node.isSkinnedMesh) return;
    stats.meshes += 1;
    if (!includeHidden && !effectivelyVisible(node)) return;
    stats.visibleMeshes += 1;
    stats.drawCalls += 1;
    const count = node.isInstancedMesh ? Math.max(0, node.count) : 1;
    const category = breakdown ? categoryOf(node) : null;
    const triangles = trianglesOf(node.geometry) * count;
    const materialGroups = Math.max(1, node.geometry?.groups?.length ?? 0);
    if (node.isInstancedMesh) {
      stats.instancedMeshes += 1;
      stats.instances += count;
    }
    stats.triangles += triangles;
    if (breakdown) {
      stats.drawCallsByCategory[category] = (stats.drawCallsByCategory[category] ?? 0) + 1;
      stats.trianglesByCategory[category] = (stats.trianglesByCategory[category] ?? 0) + triangles;
      stats.visibleMeshesByCategory[category] = (stats.visibleMeshesByCategory[category] ?? 0) + 1;
      stats.instancesByCategory[category] = (stats.instancesByCategory[category] ?? 0) + (node.isInstancedMesh ? count : 0);
      stats.materialGroupsByCategory[category] = (stats.materialGroupsByCategory[category] ?? 0) + materialGroups;
    }
    if (node.geometry && !geometries.has(node.geometry)) {
      geometries.add(node.geometry);
      stats.estimatedGeometryBytes += bytesOfGeometry(node.geometry);
    }
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of mats) {
      if (!material) continue;
      materials.add(material);
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
        const texture = material[key];
        if (texture) textures.add(texture);
      }
    }
  });
  stats.geometryCount = geometries.size;
  stats.materialCount = materials.size;
  stats.textureCount = textures.size;
  for (const texture of textures) stats.estimatedTextureBytes += bytesOfTexture(texture);
  stats.estimatedBytes = stats.estimatedGeometryBytes + stats.estimatedTextureBytes;
  return stats;
}

export function collectRunnerMetrics(runner, options) {
  return collect3dMetrics(runner?.group ?? runner, options);
}
