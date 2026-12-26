import * as THREE from 'three';
import { createOperative, SKIN_TONES, VEST_COLORS_FALLBACK } from '../src/game3d/entities3d.js';
import { CANON } from '../src/game3d/heads3d.js';
import { applyOperativeGear } from '../src/game3d/gear3d.js';

const OPERATIVE_IDS = Object.keys(CANON).sort();
const LOADOUT = Object.freeze({ vest: 4, helmet: 3, pack: 3 });
const SAMPLE_COUNT = Math.max(8, Math.min(20, Number(new URLSearchParams(location.search).get('samples')) || 12));
const GPU_SAMPLE_COUNT = 5;
const W = 960;
const H = 560;

function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * Math.max(0, Math.min(1, p));
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const value = lower === upper
    ? sorted[lower]
    : sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
  return Number(value.toFixed(3));
}

function median(values) {
  return percentile(values, .5);
}

function inheritedVisible(node) {
  for (let current = node; current; current = current.parent) if (!current.visible) return false;
  return true;
}

function countGearMeshes(parts, name) {
  const group = parts.torso.getObjectByName(name) ?? parts.head.getObjectByName(name);
  let count = 0;
  group?.traverse((node) => { if (node.isMesh && inheritedVisible(node)) count += 1; });
  return count;
}

function baseVisibility(parts, tag) {
  const anchor = tag === 'baseHeadGear' ? parts.head : parts.torso;
  const found = [];
  anchor.traverse((node) => { if (node.userData?.[tag]) found.push(node.visible); });
  return { count: found.length, allVisible: found.length > 0 && found.every(Boolean) };
}

function geometryPayload(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  scene.traverse((node) => {
    if (!node.isMesh) return;
    if (node.geometry) geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  let vertexIndexBytes = 0;
  let vertices = 0;
  for (const geometry of geometries) {
    for (const attribute of Object.values(geometry.attributes ?? {})) {
      vertexIndexBytes += attribute.array?.byteLength ?? 0;
    }
    if (geometry.index) vertexIndexBytes += geometry.index.array.byteLength;
    vertices += geometry.attributes?.position?.count ?? 0;
  }
  let textureRgba8BytesEstimate = 0;
  for (const texture of textures) {
    const image = texture.image ?? texture.source?.data;
    const width = image?.width ?? image?.videoWidth ?? 0;
    const height = image?.height ?? image?.videoHeight ?? 0;
    textureRgba8BytesEstimate += width * height * 4;
  }
  return {
    uniqueGeometryObjects: geometries.size,
    uniqueMaterials: materials.size,
    uniqueTextures: textures.size,
    verticesAcrossUniqueGeometries: vertices,
    geometryAttributeAndIndexBytes: vertexIndexBytes,
    textureRgba8BytesEstimate,
  };
}

function makeRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  renderer.info.autoReset = false;
  return renderer;
}

function makeCamera() {
  const camera = new THREE.OrthographicCamera(-11, 11, 6.42, -6.42, .1, 100);
  camera.position.set(0, 11, 26);
  camera.lookAt(0, 1, 0);
  camera.updateProjectionMatrix();
  return camera;
}

function makeLight(scene) {
  scene.add(new THREE.HemisphereLight(0xb8d4ff, 0x3c332c, 1.8));
  const sun = new THREE.DirectionalLight(0xfff0d6, 3.2);
  sun.position.set(-8, 18, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = .5;
  sun.shadow.camera.far = 55;
  sun.shadow.bias = -.00015;
  sun.shadow.normalBias = .025;
  scene.add(sun);
  scene.add(sun.target);
}

function makeScene(batchStatic, canvas) {
  if (OPERATIVE_IDS.length !== 33) throw new Error(`Esperadas 33 aparências de catálogo (32 jogáveis + TALON legado); recebido ${OPERATIVE_IDS.length}`);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#71808a');
  makeLight(scene);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: '#596158', roughness: .95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'benchmarkGround';
  scene.add(floor);

  const camera = makeCamera();
  const renderer = makeRenderer(canvas);
  const actors = [];
  for (let i = 0; i < OPERATIVE_IDS.length; i += 1) {
    const id = OPERATIVE_IDS[i];
    const operative = createOperative({
      variant: id,
      skin: SKIN_TONES[i % SKIN_TONES.length],
      vest: VEST_COLORS_FALLBACK[i % VEST_COLORS_FALLBACK.length],
    });
    const column = i % 11;
    const row = Math.floor(i / 11);
    operative.group.position.set((column - 5) * 1.92, 0, (row - 1) * 3.05);
    operative.group.rotation.y = ((i % 3) - 1) * .035;
    operative.group.userData.operativeId = id;
    scene.add(operative.group);
    applyOperativeGear(operative.parts, LOADOUT, { batchStatic });
    actors.push(operative);
  }
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  return { scene, camera, renderer, actors, canvas, batchStatic };
}

function renderCalls(ctx, shadows) {
  const { renderer, scene, camera } = ctx;
  renderer.shadowMap.enabled = shadows;
  renderer.info.reset();
  renderer.render(scene, camera);
  return {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
  };
}

function timerExtension(renderer) {
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  return ext ? { gl, ext } : null;
}

async function measureGpuFrame(ctx, timer) {
  const { gl, ext } = timer;
  const query = gl.createQuery();
  try {
    gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    ctx.renderer.render(ctx.scene, ctx.camera);
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    const available = await new Promise((resolve) => {
      let attempts = 0;
      const poll = () => {
        if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return resolve(true);
        attempts += 1;
        if (attempts >= 180) return resolve(false);
        requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    });
    if (!available || gl.getParameter(ext.GPU_DISJOINT_EXT)) return null;
    return gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
  } catch {
    return null;
  } finally {
    gl.deleteQuery(query);
  }
}

async function runTransitionChecks(ctx) {
  const parts = ctx.actors[0].parts;
  const beforeMeshes = {
    vest: countGearMeshes(parts, 'gear_vest'),
    helmet: countGearMeshes(parts, 'gear_helmet'),
    pack: countGearMeshes(parts, 'gear_pack'),
  };
  applyOperativeGear(parts, { vest: 0, helmet: 0, pack: 0 }, { batchStatic: ctx.batchStatic });
  const baseHelmetAtZero = baseVisibility(parts, 'baseHeadGear');
  const basePackAtZero = baseVisibility(parts, 'basePack');
  const removedAtZero = ['vest', 'helmet', 'pack'].every((kind) => countGearMeshes(parts, `gear_${kind}`) === 0);
  applyOperativeGear(parts, LOADOUT, { batchStatic: ctx.batchStatic });
  const afterRestoreMeshes = {
    vest: countGearMeshes(parts, 'gear_vest'),
    helmet: countGearMeshes(parts, 'gear_helmet'),
    pack: countGearMeshes(parts, 'gear_pack'),
  };
  ctx.scene.updateMatrixWorld(true);
  return {
    allThreeGearGroupsRemovedAtLevelZero: removedAtZero,
    baseHelmetRestoredAtLevelZero: baseHelmetAtZero,
    basePackRestoredAtLevelZero: basePackAtZero,
    fullGearRestored: Object.values(afterRestoreMeshes).every((value) => value > 0),
    representativeOperativeMeshesBeforeZero: beforeMeshes,
    representativeOperativeMeshesAfterRestore: afterRestoreMeshes,
  };
}

async function measureVariant(label, batchStatic) {
  console.info('GEAR_AB_STAGE', `${batchStatic ? 'B' : 'A'} build-start`);
  const figure = document.createElement('figure');
  const caption = document.createElement('figcaption');
  caption.textContent = label;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.id = batchStatic ? 'canvas-optimized' : 'canvas-baseline';
  figure.append(caption, canvas);
  document.querySelector('#gallery').append(figure);

  const buildStarted = performance.now();
  const ctx = makeScene(batchStatic, canvas);
  const buildMs = performance.now() - buildStarted;
  console.info('GEAR_AB_STAGE', `${batchStatic ? 'B' : 'A'} build-done`, `${ctx.actors.length} operatives`, `${buildMs.toFixed(1)}ms`);
  for (let i = 0; i < 3; i += 1) renderCalls(ctx, true);

  const colorOnly = renderCalls(ctx, false);
  const withShadows = renderCalls(ctx, true);
  const payload = geometryPayload(ctx.scene);
  const structural = {
    operativeCount: ctx.actors.length,
    gearDrawMeshesAcross33: ctx.actors.reduce((sum, actor) => sum +
      countGearMeshes(actor.parts, 'gear_vest') + countGearMeshes(actor.parts, 'gear_helmet') + countGearMeshes(actor.parts, 'gear_pack'), 0),
    colorPassDrawCalls: colorOnly.calls,
    callsIncludingShadowPass: withShadows.calls,
    shadowPassDrawCalls: Math.max(0, withShadows.calls - colorOnly.calls),
    colorPassTriangles: colorOnly.triangles,
    trianglesIncludingShadowPass: withShadows.triangles,
    gpuGeometriesAfterRender: withShadows.geometries,
    gpuTexturesAfterRender: withShadows.textures,
    geometryPayload: payload,
  };

  const frameTimes = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const start = performance.now();
    rendererRender(ctx);
    frameTimes.push(performance.now() - start);
  }
  console.info('GEAR_AB_STAGE', `${batchStatic ? 'B' : 'A'} cpu-samples-done`, frameTimes.length);

  const timer = timerExtension(ctx.renderer);
  const gpuTimes = [];
  if (timer) {
    for (let i = 0; i < GPU_SAMPLE_COUNT; i += 1) {
      const ms = await measureGpuFrame(ctx, timer);
      if (Number.isFinite(ms)) gpuTimes.push(ms);
    }
  }
  console.info('GEAR_AB_STAGE', `${batchStatic ? 'B' : 'A'} gpu-samples-done`, gpuTimes.length);

  const transitionChecks = await runTransitionChecks(ctx);
  renderCalls(ctx, true);

  const gl = ctx.renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuRenderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const gpuVendor = debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
  return {
    variant: label,
    batchingEnabled: batchStatic,
    buildMs: Number(buildMs.toFixed(2)),
    sampling: {
      frameCount: frameTimes.length,
      cpuSubmitFrameMs: { median: median(frameTimes), p95: percentile(frameTimes, .95) },
      gpuElapsedMs: gpuTimes.length ? { sampleCount: gpuTimes.length, median: median(gpuTimes), p95: percentile(gpuTimes, .95) } : null,
      gpuTimerSupported: !!timer,
      rawCpuSubmitFrameMs: frameTimes.map((value) => Number(value.toFixed(3))),
      rawGpuElapsedMs: gpuTimes.map((value) => Number(value.toFixed(3))),
    },
    render: structural,
    transitions: transitionChecks,
    renderer: { vendor: gpuVendor, device: gpuRenderer },
    context: { isWebGL2: gl instanceof WebGL2RenderingContext, maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) },
    _ctx: ctx,
  };
}

function rendererRender(ctx) {
  ctx.renderer.shadowMap.enabled = true;
  ctx.renderer.info.reset();
  ctx.renderer.render(ctx.scene, ctx.camera);
}

async function run() {
  const state = document.querySelector('#state');
  try {
    if (OPERATIVE_IDS.length !== 33) throw new Error(`Catálogo visual não tem 33 entradas (32 jogáveis + TALON legado): ${OPERATIVE_IDS.length}`);
    state.textContent = `Renderizando baseline e otimizado (${SAMPLE_COUNT} amostras por configuração)…`;
    console.info('GEAR_AB_STAGE', 'A start');
    const baseline = await measureVariant('A — baseline (malhas individuais)', false);
    state.textContent = `Baseline concluído; renderizando agrupamento por material…`;
    console.info('GEAR_AB_STAGE', 'B start');
    const optimized = await measureVariant('B — batching/caches por material', true);

    const baseCallReduction = 1 - optimized.render.colorPassDrawCalls / baseline.render.colorPassDrawCalls;
    const totalCallReduction = 1 - optimized.render.callsIncludingShadowPass / baseline.render.callsIncludingShadowPass;
    const shadowCallReduction = 1 - optimized.render.shadowPassDrawCalls / Math.max(1, baseline.render.shadowPassDrawCalls);
    const geometryByteReduction = 1 - optimized.render.geometryPayload.geometryAttributeAndIndexBytes
      / baseline.render.geometryPayload.geometryAttributeAndIndexBytes;
    const report = {
      schemaVersion: 1,
      title: 'A/B WebGL de batching estático de gear — 32 jogáveis + TALON legado (33 aparências)',
      capturedAt: new Date().toISOString(),
      method: {
        source: 'Factories reais createOperative(CANON), buildGearMesh e applyOperativeGear do runtime.',
        operativeIds: OPERATIVE_IDS,
        loadout: LOADOUT,
        variants: 'Mesmo catálogo e parâmetros; A usa batchStatic=false (caminho original mesh-a-mesh), B usa batchStatic=true (geometrias cacheadas por papel/material).',
        render: 'Three.WebGLRenderer no navegador Chromium; passes de cor e sombra medidos separadamente via renderer.info.render.calls. Cada sombra usa o directional light PCFSoftShadowMap e castShadow=true.',
        timing: 'CPU é tempo síncrono de submissão do render() após 3 frames de warm-up. GPU é EXT_disjoint_timer_query_webgl2 se fornecido pelo navegador; null significa indisponível, sem estimativa substituta.',
        memory: 'renderer.info.memory.geometries/textures são objetos GPU rastreados por contexto. geometryAttributeAndIndexBytes soma typed arrays/index de geometria única alcançável no grafo (payload de asset; não é leitura de VRAM pelo driver).',
        limits: 'Cena estática de laboratório, 33 aparências simultaneamente visíveis (32 operativos jogáveis + TALON legado), sem terreno/props do mapa ou pós-FX; não representa FPS de uma partida completa.',
        samplesPerVariant: SAMPLE_COUNT,
      },
      comparison: {
        colorDrawCallReductionFraction: Number(baseCallReduction.toFixed(6)),
        totalDrawCallReductionFraction: Number(totalCallReduction.toFixed(6)),
        shadowDrawCallReductionFraction: Number(shadowCallReduction.toFixed(6)),
        geometryPayloadByteReductionFraction: Number(geometryByteReduction.toFixed(6)),
        cpuSubmitFrameMedianReductionFraction: Number((1 - optimized.sampling.cpuSubmitFrameMs.median / baseline.sampling.cpuSubmitFrameMs.median).toFixed(6)),
        cpuSubmitFrameP95ReductionFraction: Number((1 - optimized.sampling.cpuSubmitFrameMs.p95 / baseline.sampling.cpuSubmitFrameMs.p95).toFixed(6)),
        gpuElapsedMedianReductionFraction: baseline.sampling.gpuElapsedMs && optimized.sampling.gpuElapsedMs
          ? Number((1 - optimized.sampling.gpuElapsedMs.median / baseline.sampling.gpuElapsedMs.median).toFixed(6)) : null,
      },
      baseline: { ...baseline, _ctx: undefined },
      optimized: { ...optimized, _ctx: undefined },
    };
    window.__gearBatchBenchmarkResults = report;
    document.querySelector('#results').textContent = JSON.stringify(report, null, 2);
    state.textContent = 'A/B concluído; confira resultados e canvases abaixo.';
    state.dataset.status = 'complete';
  } catch (error) {
    state.textContent = `ERRO no A/B: ${error?.stack ?? error}`;
    state.dataset.status = 'error';
    window.__gearBatchBenchmarkError = String(error?.stack ?? error);
    console.error(error);
  }
}

run();
