// Khaaos Run — auditoria da playlist dos mundos (Lucas, 2026-12-18:
// "confirma se o playlist dos mundos está correto ... eu não identifiquei a
// sequência correta em alguns mundos").
//
// Veredito da auditoria: a TABELA canônica (worldMusic.js) e os arquivos
// .mp3 estavam corretos — nenhum mundo com faixa trocada. As quebras de
// sequência estavam na FIAÇÃO:
//   1. Online: syncTrainWithServer nunca tocava a faixa do trem — o lobby
//      atravessava a viagem do Zu inteira; late join após o protocolo
//      ficava com o lobby dentro da partida.
//   2. Primeiro gesto DEPOIS do startMatch (Espaço/Enter como primeiro
//      gesto, ou entrada enfileirada no boot): o desbloqueio tocava o
//      lobby por cima da faixa do trem/mundo já escolhida.
//   3. Online: zuEarlyJump de OUTRO operativo trocava a faixa de quem
//      ainda estava a bordo para a do mundo.
// Contrato travado aqui: sequência lobby → trem/Zu → mundo → ring final →
// vitória para os 5 mundos (Priadus: Single 1 → 2 → 3 → reinicia), mais
// os três guards acima.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameAudio, createFirstGestureAudioUnlock } from '../src/game3d/audio3d.js';
import {
  MusicEngine,
  WORLD_MUSIC_WORLDS,
  musicSlotForWorld,
} from '../src/game3d/worldMusic.js';

class FakePlayer {
  constructor() {
    this._src = '';
    this.volume = 1;
    this.loop = false;
    this.paused = true;
    this._listeners = {};
  }
  set src(v) { this._src = v; }
  get src() { return this._src; }
  play() { this.paused = false; this._emit('playing'); return Promise.resolve(); }
  pause() { this.paused = true; }
  addEventListener(type, fn) { (this._listeners[type] ??= []).push(fn); }
  _emit(type, ev = {}) { for (const fn of this._listeners[type] ?? []) fn(ev); }
}

function engine() {
  const players = [];
  const e = new MusicEngine({
    fadeMs: 0,
    createPlayer: () => { const p = new FakePlayer(); players.push(p); return p; },
  });
  e.unlock();
  return { e, players };
}

// Sequência de cada mundo (canon Docs/Musica_Por_Mundo_KTD.md): abertura
// sincronizada em 2026-12-24 → Single 2 (Priadus intacto: Single 1 → 2 →
// 3), reiniciando na abertura. Lucas, 2026-12-24: "apenas Priadus está
// correto" + "Todos os áudios estão prontos só precisam ser sincronizados".
const WORLD_SEQUENCE = {
  CIGKV: ['assets/music/cigkv-pressure-forged.mp3', 'assets/music/cigkv-pressure-speaks.mp3'],
  Barburhen: ['assets/music/barburhen-fireline-oath.mp3', 'assets/music/barburhen-fire-in-the-flood.mp3'],
  Priadus: ['assets/music/priadus-single-01-violet-trace.mp3', 'assets/music/priadus-roots-in-the-dark.mp3', 'assets/music/priadus-single-03-violet-trace.mp3'],
  Ckesalth: ['assets/music/ckesalth-golden-dust-and-steel.mp3', 'assets/music/ckesalth-golden-scars.mp3'],
  Arukheea: ['assets/music/arukheea-voices-through-stone.mp3', 'assets/music/arukheea-no-more-quiet-cries.mp3'],
};

test('sequência completa por mundo: lobby → trem do Zu → mundo → ring final → vitória', () => {
  for (const world of WORLD_MUSIC_WORLDS) {
    const { e, players } = engine();
    const seq = [];
    const snap = () => seq.push([e.snapshot().slot, players.at(-1).src]);

    e.play('lobby'); snap();
    e.play('train'); snap();
    e.play(musicSlotForWorld(world)); snap();
    // Sequência de singles do mundo até reiniciar no Single 1 (Lucas,
    // 2026-12-18: nenhum mundo com o Single 2 como faixa única).
    for (let i = 0; i < WORLD_SEQUENCE[world].length; i++) {
      players.at(-1)._emit('ended'); snap();
    }
    e.play('final'); snap();
    e.play('victory'); snap();

    const expected = [
      ['lobby', 'assets/music/lobby-six-names-rebuilt-soul.mp3'],
      ['train', 'assets/music/train-no-one-saved-me-a-seat.mp3'],
      // Singles do mundo na ordem + reinício no Single 1.
      ...[...WORLD_SEQUENCE[world], WORLD_SEQUENCE[world][0]].map((src) => [world, src]),
      ['final', 'assets/music/final-the-dragon-remembers.mp3'],
      ['victory', 'assets/music/victory-you-came-back-when-i-won.mp3'],
    ];
    assert.deepEqual(seq, expected, `sequência de ${world}`);
    assert.equal(e.snapshot().status, 'playing', world);
  }
});

test('primeiro gesto depois do startMatch não sequestra a faixa da partida pro lobby', () => {
  // Caso A: entrada enfileirada no boot — slot do trem pendente (sem gesto),
  // o primeiro gesto desbloqueia e retoma o TREM, não o lobby.
  const audioA = new GameAudio();
  const playersA = [];
  audioA.music = new MusicEngine({
    fadeMs: 0,
    createPlayer: () => { const p = new FakePlayer(); playersA.push(p); return p; },
  });
  audioA.init = () => {}; audioA.resume = () => {};
  audioA.playMusic('train'); // startMatch antes de qualquer gesto: pendente
  assert.equal(audioA.music.snapshot().status, 'idle');
  assert.equal(createFirstGestureAudioUnlock(audioA)(), true);
  assert.equal(audioA.music.snapshot().slot, 'train', 'trem retoma, lobby não sequestra');
  assert.equal(audioA.music.snapshot().status, 'playing');
  assert.equal(playersA.at(-1).src, 'assets/music/train-no-one-saved-me-a-seat.mp3');

  // Caso B: Espaço/Enter como primeiro gesto — o handler de input (registrado
  // antes) já rodou startMatch e a faixa do mundo está tocando; o desbloqueio
  // que vem em seguida no mesmo evento não pode voltar pro lobby.
  const audioB = new GameAudio();
  const playersB = [];
  audioB.music = new MusicEngine({
    fadeMs: 0,
    createPlayer: () => { const p = new FakePlayer(); playersB.push(p); return p; },
  });
  audioB.init = () => {}; audioB.resume = () => {};
  audioB.music.unlock();
  audioB.playMusic(musicSlotForWorld('Arukheea'));
  assert.equal(createFirstGestureAudioUnlock(audioB)(), true);
  assert.equal(audioB.music.snapshot().slot, 'Arukheea', 'mundo segue, lobby não sequestra');
  assert.equal(playersB.at(-1).src, 'assets/music/arukheea-voices-through-stone.mp3');

  // Caso C: nenhum slot ainda (lobby de verdade) — o lobby assume, como antes.
  const audioC = new GameAudio();
  audioC.music = new MusicEngine({ fadeMs: 0, createPlayer: () => new FakePlayer() });
  audioC.init = () => {}; audioC.resume = () => {};
  assert.equal(createFirstGestureAudioUnlock(audioC)(), true);
  assert.equal(audioC.music.snapshot().slot, 'lobby');
});

test('fiação online: syncTrainWithServer toca trem a bordo e mundo no late join', () => {
  const src = readFileSync(new URL('../src/game3d/online3d.js', import.meta.url), 'utf8');
  const start = src.indexOf('syncTrainWithServer(train) {');
  assert.ok(start >= 0, 'online3d.js deve conter syncTrainWithServer');
  const block = src.slice(start, src.indexOf('\n  }\n', start));
  assert.ok(
    block.includes("this.audio.playMusic((this.trainRide ?? this.convoyRide) ? 'train' : musicSlotForWorld(this.scenario?.id))"),
    'a bordo do Zu online toca a faixa do trem (mesma sequência do offline)',
  );
  assert.ok(
    block.includes('this.audio.playMusic(musicSlotForWorld(this.scenario?.id))'),
    'late join após o protocolo: faixa do mundo assume direto',
  );
  assert.ok(
    src.includes("import { musicSlotForWorld } from './worldMusic.js'"),
    'online3d importa o mapeamento mundo→slot da SSOT (worldMusic.js)',
  );
});

test('fiação: zuEarlyJump só troca a faixa no salto do próprio jogador', () => {
  const src = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  const start = src.indexOf("case 'zuEarlyJump':");
  assert.ok(start >= 0, 'main3d.js deve conter o case zuEarlyJump');
  const block = src.slice(start, src.indexOf("case 'trainArrived':", start));
  assert.ok(
    block.includes("if (e.id === undefined || e.id === 'player') this.audio.playMusic(musicSlotForWorld(this.scenario?.id))"),
    'salto de outro operativo não tira quem está a bordo da faixa do Zu',
  );
});
