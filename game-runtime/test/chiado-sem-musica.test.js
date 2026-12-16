// Khaaos Run — achado 3 do reteste ao vivo no celular do Lucas (2026-12-10):
// "Sem música... Apenas chiado". Sem os 9 .mp3 (ainda não enviados pelo
// Lucas), o jogo deveria ficar em SILÊNCIO na música — e ficou provado que
// a música é inocente: o MusicEngine marca o slot 'unavailable' sem
// retentativa e sem som (world-music.test.js). O chiado era o áudio
// PROCEDURAL: o loop legado de vento/chuva em ruído branco de
// GameAudio.#startAmbient (pré-F43) rodava EMPILHADO com o vento do
// AmbienceEngine (Task 67) no mesmo barramento 'world' desde o startMatch —
// ruído branco duplicado, lowpass 900 Hz, ganho .26 no CIGKV, sem corpo
// grave no falante do celular: estática, não vento.
// Contrato travado aqui:
//   1. sem .mp3 → música 'unavailable', sem retentativa (silêncio);
//   2. init() NÃO cria loop legado (ambientNodes não existe mais) — o
//      AmbienceEngine é a ÚNICA fonte de vento/chuva contínuos;
//   3. o vento do mundo usa loop LONGO (≥3 s): o loop curto (0,6–1,5 s) de
//      ruído branco se repetia audível como estática cíclica;
//   4. trocar de mundo não ressuscita o loop legado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameAudio } from '../src/game3d/audio3d.js';
import { MusicEngine } from '../src/game3d/worldMusic.js';

// ---------- FakePlayer (mesmo mínimo de world-music.test.js) ----------
class FakePlayer {
  constructor() {
    this._src = '';
    this.volume = 1;
    this.loop = false;
    this.paused = true;
    this.playCalls = 0;
    this._listeners = {};
  }
  set src(v) { this._src = v; }
  get src() { return this._src; }
  play() {
    this.playCalls++;
    this.paused = false;
    this._emit('playing');
    return Promise.resolve();
  }
  pause() { this.paused = true; }
  addEventListener(type, fn) { (this._listeners[type] ??= []).push(fn); }
  _emit(type, ev = {}) { for (const fn of this._listeners[type] ?? []) fn(ev); }
  fail() { this._emit('error'); }
}

// ---------- FakeAudioContext com gravação dos buffers de ruído ----------
// Registra o comprimento de cada buffer entregue a um BufferSource (o vento
// contínuo nasce assim). O convolver (IR) não é registrado: não é ruído
// contínuo audível.
class FakeParam {
  constructor(v = 0) { this.value = v; }
  setValueAtTime() {} setTargetAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {}
}
class FakeNode {
  constructor() {
    this.gain = new FakeParam(1); this.frequency = new FakeParam(440); this.Q = new FakeParam(1);
    this.type = ''; this.loop = false;
    this.positionX = new FakeParam(); this.positionY = new FakeParam(); this.positionZ = new FakeParam();
    this.forwardX = new FakeParam(); this.forwardY = new FakeParam(); this.forwardZ = new FakeParam(-1);
    this.upX = new FakeParam(); this.upY = new FakeParam(1); this.upZ = new FakeParam();
  }
  connect() { return arguments[0]; }
  disconnect() {}
  start() {} stop() {}
}
class RecNode extends FakeNode {
  constructor(record) { super(); this._record = record; this._buf = null; }
  set buffer(v) { this._buf = v; if (v) this._record.push(v.length); }
  get buffer() { return this._buf; }
}
function spyAudioContext() {
  const record = [];
  class SpyCtx {
    constructor() {
      this.sampleRate = 48000; this.currentTime = 0;
      this.destination = new FakeNode(); this.listener = new FakeNode();
    }
    createGain() { return new FakeNode(); }
    createBufferSource() { return new RecNode(record); }
    createBiquadFilter() { return new FakeNode(); }
    createOscillator() { return new FakeNode(); }
    createPanner() { return new FakeNode(); }
    createConvolver() { return new FakeNode(); }
    createBuffer(ch, len) {
      const chans = [new Float32Array(len), new Float32Array(len)];
      return { length: len, getChannelData: (c) => chans[c] ?? chans[0] };
    }
    resume() {}
  }
  return { SpyCtx, record };
}

function withWindow(SpyCtx, fn) {
  globalThis.window = { AudioContext: SpyCtx };
  try { return fn(); } finally { delete globalThis.window; }
}

test('sem .mp3 a música fica unavailable em silêncio, sem retentativa', () => {
  const players = [];
  const e = new MusicEngine({
    fadeMs: 0,
    createPlayer: () => { const p = new FakePlayer(); players.push(p); return p; },
  });
  e.unlock();
  e.play('lobby');
  assert.equal(players.length, 1, 'um player p/ tentar o arquivo');
  assert.equal(players[0].playCalls, 1);
  players[0].fail(); // 404 do .mp3 ausente
  assert.equal(e.snapshot().status, 'unavailable');
  assert.equal(e.nowPlayingLabel, null, 'nada no "tocando agora" — silêncio');
  e.play('lobby');
  assert.equal(players.length, 1, 'sem retentativa: sem spam de 404, sem novo player');
  assert.equal(players[0].playCalls, 1, 'sem nova tentativa de play');
  assert.equal(e.snapshot().status, 'unavailable');
});

test('init não cria loop legado de vento: só o AmbienceEngine soa', () => {
  const { SpyCtx } = spyAudioContext();
  withWindow(SpyCtx, () => {
    const a = new GameAudio();
    a.init();
    assert.equal(a.ambientNodes, undefined, 'loop legado removido — sem segundo ruído branco contínuo');
    assert.equal(a.ambience.state.attached, true, 'Task 67 é a única fonte de vento/chuva');
    assert.equal(a.ambience.state.world, 'CIGKV');
  });
});

test('troca de mundo não ressuscita o loop legado', () => {
  const { SpyCtx } = spyAudioContext();
  withWindow(SpyCtx, () => {
    const a = new GameAudio();
    a.init();
    a.setWorldAmbience('Ckesalth', { weather: 'clear', interior: false });
    assert.equal(a.ambience.state.world, 'Ckesalth');
    assert.equal(a.ambientNodes, undefined, 'setWorldAmbience não recria o loop legado');
    a.setWorldAmbience('Barburhen', { weather: 'acid-rain', interior: false });
    assert.equal(a.ambientNodes, undefined);
  });
});

test('vento do mundo usa loop longo (≥3 s), não estática cíclica de loop curto', () => {
  const { SpyCtx, record } = spyAudioContext();
  withWindow(SpyCtx, () => {
    const a = new GameAudio();
    a.init(); // CIGKV, clima limpo
    const sr = 48000;
    const long = record.filter((len) => len >= 3 * sr);
    // CIGKV: corpo do vento (4 s) + uivo do vento (4 s) + leito urbano (3 s).
    // Antes do fix o vento usava 0,6–1,5 s e só o urbano chegava a 3 s.
    assert.ok(long.length >= 3, `loops longos contínuos: ${long.length} (esperado ≥3: vento corpo+uivo+urbano)`);
    assert.ok(long.includes(4 * sr), 'corpo do vento em loop de 4 s');
  });
});
