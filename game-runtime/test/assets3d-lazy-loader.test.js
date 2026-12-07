import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadGltfModel, resetGltfCache } from '../src/game3d/assets3d.js';

test('GLTF props: chamadas concorrentes compartilham promise, loader e modelo em cache', async () => {
  resetGltfCache();
  const originalLoad = GLTFLoader.prototype.load;
  const instances = [];
  GLTFLoader.prototype.load = function load(_url, onLoad) {
    instances.push(this);
    queueMicrotask(() => onLoad({ scene: new THREE.Group() }));
    return this;
  };

  try {
    const barrel = loadGltfModel('barrel');
    const barrelAgain = loadGltfModel('barrel');
    const crate = loadGltfModel('crate');
    assert.strictEqual(barrelAgain, barrel, 'o mesmo nome compartilha a promise em voo');

    const [barrelModel, crateModel] = await Promise.all([barrel, crate]);
    assert.ok(barrelModel?.isGroup);
    assert.ok(crateModel?.isGroup);
    assert.equal(instances.length, 2, 'um load por nome distinto');
    assert.strictEqual(instances[0], instances[1], 'os nomes compartilham a instância do loader');
    assert.strictEqual(await loadGltfModel('barrel'), barrelModel, 'modelo concluído permanece em cache');
  } finally {
    GLTFLoader.prototype.load = originalLoad;
    resetGltfCache();
  }
});

test('GLTF props: falha do loader resolve null e o reset permite nova tentativa', async () => {
  resetGltfCache();
  const originalLoad = GLTFLoader.prototype.load;
  let calls = 0;
  GLTFLoader.prototype.load = function load() {
    calls += 1;
    throw new Error('falha simulada do GLTFLoader');
  };

  try {
    const first = loadGltfModel('broken');
    assert.strictEqual(loadGltfModel('broken'), first, 'falha em voo também é deduplicada');
    assert.equal(await first, null, 'falha permanece no contrato de fallback');
    assert.equal(calls, 1);

    resetGltfCache();
    assert.equal(await loadGltfModel('broken'), null, 'após reset, nova tentativa também falha sem rejeitar');
    assert.equal(calls, 2);
  } finally {
    GLTFLoader.prototype.load = originalLoad;
    resetGltfCache();
  }
});
