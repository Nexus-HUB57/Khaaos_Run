import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createFootstepSurfaceResolver } from '../src/game3d/footstepSurface3d.js';
import { FOOTSTEP_PROFILES } from '../src/game3d/worldAudioProfiles.js';
import { GameAudio } from '../src/game3d/audio3d.js';

const runtimeRoot = new URL('../', import.meta.url);
const sfxRoot = new URL('public/assets/sfx/', runtimeRoot);

test('surface resolver · zonas molhadas vencem lama, via e superfícies naturais', () => {
  const resolveAt = createFootstepSurfaceResolver({
    worldId: 'Priadus',
    wetZones: [{ x: 0, z: 0, rx: 2, rz: 1, rot: Math.PI / 4 }],
    mudZones: [{ x: 0, z: 0, r: 5 }],
    roads: [{ x1: -10, z1: 0, x2: 10, z2: 0, width: 4 }],
    grassSpots: [{ x: 20, z: 0, s: 1 }],
    gravelSpots: [{ x: 30, z: 0, scale: 1 }],
  });
  assert.equal(resolveAt(0, 0), 'puddle', 'água visível cobre o barro e a via');
  assert.equal(resolveAt(0, 4), 'mud', 'lama tem prioridade sobre a via');
  assert.equal(resolveAt(0, 0.95), 'puddle', 'elipse rotacionada mantém sua área molhada');
  assert.equal(resolveAt(20, 0), 'grass');
  assert.equal(resolveAt(30, 0), 'gravel');
  assert.equal(resolveAt(100, 100), 'mud', 'base úmida de Priadus fora dos props');
});

test('surface resolver · ruas, estruturas e praça precedem pedra e grama', () => {
  const resolveAt = createFootstepSurfaceResolver({
    worldId: 'CIGKV',
    roads: [{ x1: -5, z1: 0, x2: 5, z2: 0, width: 3 }],
    structures: [{ kind: 'warehouse', x: 20, z: 0, w: 8, d: 6, rot: 0 }],
    gravelSpots: [{ x: 0, z: 0, scale: 1 }],
    grassSpots: [{ x: 0, z: 0, s: 1 }],
    plaza: { x: 50, z: 50, r: 5 },
  });
  assert.equal(resolveAt(0, 0), 'concrete', 'via vence pedra/grama');
  assert.equal(resolveAt(20, 0), 'metal', 'interior de depósito usa metal');
  assert.equal(resolveAt(50, 50), 'concrete', 'praça usa piso concreto');
  assert.equal(resolveAt(0, 10), 'dirt', 'piso-base do CIGKV');
  assert.equal(resolveAt(Number.NaN, 0), 'dirt', 'coordenada inválida retorna base segura');
});

test('surface profiles · os quatro materiais dedicados têm timbres distintos', () => {
  const materials = ['grass', 'dirt', 'gravel', 'puddle'];
  for (const material of materials) {
    assert.ok(FOOTSTEP_PROFILES[material], `perfil ausente: ${material}`);
    for (const key of ['band', 'low', 'decay', 'gain', 'noise']) {
      assert.ok(Number.isFinite(FOOTSTEP_PROFILES[material][key]), `${material}.${key} inválido`);
    }
  }
  assert.notEqual(FOOTSTEP_PROFILES.grass.band, FOOTSTEP_PROFILES.dirt.band);
  assert.ok(FOOTSTEP_PROFILES.gravel.band > FOOTSTEP_PROFILES.dirt.band);
  assert.ok(FOOTSTEP_PROFILES.puddle.noise > FOOTSTEP_PROFILES.dirt.noise);
});

test('foley assets · oito amostras MP3 estão presentes, não vazias e decodificáveis', async () => {
  for (const surface of ['grass', 'dirt', 'gravel', 'puddle']) {
    for (const variant of ['01', '02']) {
      const file = new URL(`footstep-${surface}-${variant}.mp3`, sfxRoot);
      const info = await stat(file);
      const bytes = await readFile(file);
      assert.ok(info.size > 5000, `${file.pathname} pequeno demais`);
      assert.ok(bytes.length === info.size);
      assert.ok(bytes.includes(Buffer.from('ID3')) || bytes[0] === 0xff,
        `${file.pathname} não parece um MP3`);
    }
  }
});

test('GameAudio · carrega alternância de samples por material e usa synth como fallback', async () => {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const loaded = [];
  const played = [];
  let sourceId = 0;
  const context = {
    currentTime: 0,
    sampleRate: 48000,
    destination: {},
    decodeAudioData: async (arrayBuffer) => ({ duration: .28, id: new Uint8Array(arrayBuffer)[0] }),
    createGain() {
      return { gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    },
    createStereoPanner() { return { pan: { value: 0 }, connect() {} }; },
    createBufferSource() {
      const node = { buffer: null, playbackRate: { value: 1 }, connect() {}, start() { played.push(this.buffer); } };
      sourceId++;
      return node;
    },
    createBuffer(_channels, length) {
      return { _noise: true, getChannelData: () => new Float32Array(length) };
    },
    createBiquadFilter() {
      return { type: '', Q: { value: 1 }, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    },
    createOscillator() {
      return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} };
    },
    close() {},
  };
  globalThis.window = { AudioContext: function AudioContext() { return context; } };
  globalThis.fetch = async (url) => {
    const id = loaded.length + 1;
    loaded.push(String(url));
    return { ok: true, arrayBuffer: async () => Uint8Array.of(id).buffer };
  };
  const audio = new GameAudio();
  audio.ambience = { attach: () => true, sfxWet: null };
  audio.music = { unlock() {} };
  try {
    audio.init();
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 0));
    assert.equal(audio._footstepSamples.get('grass')?.length, 2);
    audio.step(.6, 0, 'grass');
    audio.step(.6, 0, 'grass');
    audio.step(.6, 0, 'gravel');
    assert.equal(played.length, 3);
    assert.ok(played[0]?.id && played[1]?.id && played[0].id !== played[1].id,
      'variantes do mesmo material alternam');
    assert.ok(played[2]?.id, 'material distinto usa o seu sample carregado');

    audio._footstepSamples.delete('dirt');
    audio.step(.6, 0, 'dirt');
    assert.ok(played.at(-1)?._noise, 'material sem sample decodificado usa o synth procedural');
    assert.ok(sourceId >= 4, 'sources foram criados para os samples e fallback');
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    globalThis.fetch = originalFetch;
  }
});
