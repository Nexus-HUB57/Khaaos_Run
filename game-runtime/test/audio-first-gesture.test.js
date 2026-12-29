// Khaaos Run — follow-up do PR #538 (desbloquear GameAudio no primeiro gesto).
// Defeitos provados na análise de 15/12 e corrigidos aqui:
//   1. `once: true` é por tipo de evento: sem guard compartilhado, o handler
//      rodava no primeiro clique E na primeira tecla; clicar SALTAR e depois
//      apertar WASD sequestrava a faixa do trem de volta pro lobby.
//   2. Se audio.init() lançava, music.unlock()/playMusic('lobby') nunca
//      rodavam naquele gesto — a música morria acoplada ao grafo WebAudio.
//   3. init() no primeiro clique anexava a ambiência do mundo (vento/chuva +
//      convolver) sob a música do lobby, antes de existir partida.
// Contrato: um único desbloqueio no primeiro gesto de qualquer tipo; lobby
// independente de falha do grafo; ambiência só no init() da partida.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameAudio, createFirstGestureAudioUnlock } from '../src/game3d/audio3d.js';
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
  pause() { this.pauseCalls = (this.pauseCalls ?? 0) + 1; this.paused = true; }
  addEventListener(type, fn) { (this._listeners[type] ??= []).push(fn); }
  _emit(type, ev = {}) { for (const fn of this._listeners[type] ?? []) fn(ev); }
}

// GameAudio real + MusicEngine real (player injetado); init/resume espionados.
function audioComMusicaReal() {
  const audio = new GameAudio();
  const players = [];
  audio.music = new MusicEngine({
    fadeMs: 0,
    createPlayer: () => { const p = new FakePlayer(); players.push(p); return p; },
  });
  const calls = { init: [], resume: 0 };
  audio.init = (opts) => { calls.init.push(opts); };
  audio.resume = () => { calls.resume++; };
  return { audio, players, calls };
}

test('segundo gesto não sequestra a música: SALTAR (clique) -> trem -> WASD (tecla) segue trem', () => {
  const { audio, calls } = audioComMusicaReal();
  const unlockAudio = createFirstGestureAudioUnlock(audio);
  // Primeiro gesto: clique em SALTAR/APERTAR CINTO desbloqueia o lobby.
  assert.equal(unlockAudio(), true, 'primeiro gesto executa o desbloqueio');
  assert.equal(audio.music.snapshot().slot, 'lobby');
  assert.equal(audio.music.snapshot().status, 'playing');
  // startMatch troca para a faixa do trem.
  audio.playMusic('train');
  assert.equal(audio.music.snapshot().slot, 'train');
  // Segundo gesto de OUTRO tipo (primeira tecla, WASD na partida): no-op.
  assert.equal(unlockAudio(), false, 'segundo gesto é no-op pelo guard compartilhado');
  assert.equal(audio.music.snapshot().slot, 'train', 'trem NÃO é sequestrado de volta pro lobby');
  assert.equal(audio.music.nowPlayingLabel, '♪ Fireline Oath — KTD');
  assert.deepEqual(calls.init, [{ ambience: false }], 'init uma única vez, aquecendo sem ambiência');
  assert.equal(calls.resume, 1, 'resume uma única vez');
});

test('guard é simétrico: tecla primeiro, clique depois também não re-desbloqueia', () => {
  const { audio, calls } = audioComMusicaReal();
  const unlockAudio = createFirstGestureAudioUnlock(audio);
  assert.equal(unlockAudio(), true, 'primeira tecla desbloqueia');
  audio.playMusic('train');
  assert.equal(unlockAudio(), false, 'primeiro clique depois da tecla é no-op');
  assert.equal(audio.music.snapshot().slot, 'train');
  assert.equal(calls.init.length, 1);
  assert.equal(calls.resume, 1);
});

test('falha de audio.init() não mata a música do lobby (try/finally)', () => {
  const { audio } = audioComMusicaReal();
  audio.init = () => { throw new Error('limite de AudioContexts'); };
  const unlockAudio = createFirstGestureAudioUnlock(audio);
  assert.doesNotThrow(() => unlockAudio(), 'handler não propaga a falha do grafo');
  assert.equal(audio.music.unlocked, true, 'music.unlock() rodou no finally');
  assert.equal(audio.music.snapshot().slot, 'lobby', 'lobby tocando apesar do init falhar');
  assert.equal(audio.music.snapshot().status, 'playing');
  // E o guard continua valendo: gesto seguinte não tenta de novo nem sequestra.
  audio.playMusic('train');
  assert.equal(unlockAudio(), false);
  assert.equal(audio.music.snapshot().slot, 'train');
});

test('falha de audio.resume() também não mata a música do lobby', () => {
  const { audio } = audioComMusicaReal();
  audio.resume = () => { throw new Error('resume rejeitado'); };
  const unlockAudio = createFirstGestureAudioUnlock(audio);
  assert.doesNotThrow(() => unlockAudio());
  assert.equal(audio.music.snapshot().slot, 'lobby');
  assert.equal(audio.music.snapshot().status, 'playing');
});

// ---------- FakeAudioContext completo o bastante p/ ambiência anexar ----------
class FakeParam {
  constructor(v = 0) { this.value = v; }
  setValueAtTime() {} setTargetAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {}
}
class FakeNode {
  constructor() {
    this.gain = new FakeParam(1); this.frequency = new FakeParam(440); this.Q = new FakeParam(1);
    this.type = ''; this.buffer = null; this.loop = false;
    this.positionX = new FakeParam(); this.positionY = new FakeParam(); this.positionZ = new FakeParam();
    this.forwardX = new FakeParam(); this.forwardY = new FakeParam(); this.forwardZ = new FakeParam(-1);
    this.upX = new FakeParam(); this.upY = new FakeParam(1); this.upZ = new FakeParam();
  }
  connect() { return arguments[0]; }
  disconnect() {}
  start() {} stop() {}
}
class FakeAudioContext {
  constructor() {
    this.sampleRate = 48000; this.currentTime = 0;
    this.destination = new FakeNode(); this.listener = new FakeNode();
    this.resumeCalls = 0; this.closeCalls = 0;
  }
  createGain() { return new FakeNode(); }
  createBufferSource() { return new FakeNode(); }
  createBiquadFilter() { return new FakeNode(); }
  createOscillator() { return new FakeNode(); }
  createPanner() { return new FakeNode(); }
  createConvolver() { return new FakeNode(); }
  createBuffer(ch, len) {
    const chans = [new Float32Array(len), new Float32Array(len)];
    return { length: len, getChannelData: (c) => chans[c] ?? chans[0] };
  }
  resume() { this.resumeCalls++; return Promise.resolve(); }
  close() { this.closeCalls++; return Promise.resolve(); }
}
function comWindow(AudioContext, fn) {
  globalThis.window = { AudioContext };
  try { return fn(); } finally { delete globalThis.window; }
}

test('primeiro gesto aquece sem ambiência; init() da partida anexa no mesmo ctx', () => {
  comWindow(FakeAudioContext, () => {
    const audio = new GameAudio();
    const players = [];
    audio.music = new MusicEngine({
      fadeMs: 0,
      createPlayer: () => { const p = new FakePlayer(); players.push(p); return p; },
    });
    const unlockAudio = createFirstGestureAudioUnlock(audio);
    assert.equal(unlockAudio(), true);
    assert.ok(audio.ctx, 'AudioContext aquecido no primeiro gesto');
    assert.ok(audio.buses?.world && audio.buses?.sfx, 'buses criados');
    assert.equal(audio.ambience.state.attached, false, 'sem vento/chuva sob a música do lobby');
    assert.equal(audio.music.snapshot().slot, 'lobby');
    // startMatch/online chamam init() padrão: ambiência entra, mesmo ctx.
    const ctx = audio.ctx;
    assert.equal(audio.init(), true);
    assert.equal(audio.ctx, ctx, 'mesmo AudioContext, sem recriar');
    assert.equal(audio.ambience.state.attached, true, 'ambiência anexada na entrada da partida');
    // Repetir é idempotente.
    assert.equal(audio.init(), true);
    assert.equal(audio.ctx, ctx);
    assert.equal(audio.ambience.state.attached, true);
  });
});

test('init parcial que lança não deixa ctx quebrado: retry posterior recupera', () => {
  let gainCalls = 0;
  let fechados = 0;
  class FlakyAudioContext extends FakeAudioContext {
    createGain() {
      gainCalls++;
      if (gainCalls === 2) throw new Error('falha no meio da construção do grafo');
      return new FakeNode();
    }
    close() { fechados++; return Promise.resolve(); }
  }
  comWindow(FlakyAudioContext, () => {
    const audio = new GameAudio();
    assert.throws(() => audio.init(), /meio da construção/);
    assert.equal(audio.ctx, null, 'nenhum ctx parcial registrado');
    assert.equal(audio.master, null);
    assert.equal(audio.buses, null);
    assert.equal(fechados, 1, 'contexto parcial fechado (best-effort)');
    // Retry (ex.: startMatch) constrói o grafo inteiro em vez de retornar
    // cedo para sempre sobre o estado parcial.
    assert.equal(audio.init(), true);
    assert.ok(audio.ctx);
    assert.equal(audio.ambience.state.attached, true);
  });
});

test('fiação: main3d registra o MESMO handler guardado em pointerdown e keydown', () => {
  const src = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  assert.ok(
    src.includes('const unlockAudio = createFirstGestureAudioUnlock(this.audio);'),
    'handler nasce da fábrica com guard compartilhado (audio3d.js)',
  );
  assert.ok(src.includes("document.addEventListener('pointerdown', unlockAudio, { once: true });"));
  assert.ok(src.includes("document.addEventListener('keydown', unlockAudio, { once: true });"));
});

test('abertura na tela: primeiro gesto desbloqueia sem lobby junto do filme (Lucas, 2026-12-29)', () => {
  const { audio } = audioComMusicaReal();
  globalThis.__krOpeningActive = true;
  try {
    const unlockAudio = createFirstGestureAudioUnlock(audio);
    assert.equal(unlockAudio(), true, 'gesto em ATIVAR SOM desbloqueia o áudio');
    assert.equal(audio.music.unlocked, true);
    assert.equal(audio.music.snapshot().slot, null, 'lobby NÃO toca junto da abertura');
    assert.equal(audio.music.snapshot().status, 'idle');
  } finally { delete globalThis.__krOpeningActive; }
  // kr:opening-ended no main3d libera o lobby (fiação abaixo).
  const main = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  assert.ok(main.includes("window.addEventListener('kr:opening-ended'"), 'main3d libera a música ao sair da abertura');
  assert.ok(main.includes("this.audio.playMusic('lobby');"), 'lobby entra depois do filme, não junto');
});
