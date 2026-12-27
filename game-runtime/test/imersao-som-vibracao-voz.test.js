// Imersão sonora/tátil (Lucas, 2026-12-18): música mais baixa em partida,
// celular treme ao atirar/receber tiro, voz do Marechal no desembarque
// ("GO GO GO... RUN" — grave, imponente, autoritária, intimidadora).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HAPTIC_PATTERNS, HAPTIC_THROTTLE_MS, loadHapticsEnabled,
  createHaptics, MARSHAL_VOICE, createMarshalVoice,
} from '../src/game3d/immersion3d.js';
import { MusicEngine, MATCH_MUSIC_DUCK, musicDuckForSlot, DEFAULT_MUSIC_VOLUME } from '../src/game3d/worldMusic.js';
import { memoryStorage } from '../src/game3d/audiomix.js';

test('música: duck de partida −6,9 dB (×0,45); lobby/vitória cheios', () => {
  assert.equal(MATCH_MUSIC_DUCK, 0.45);
  assert.ok(Math.abs(20 * Math.log10(MATCH_MUSIC_DUCK) - -6.94) < 0.05);
  for (const slot of ['train', 'CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea', 'final']) {
    assert.equal(musicDuckForSlot(slot), 0.45, slot);
  }
  assert.equal(musicDuckForSlot('lobby'), 1);
  for (const slot of ['qg', 'bankhaaos', 'guildas']) assert.equal(musicDuckForSlot(slot), 1, slot);
  assert.equal(musicDuckForSlot('victory'), 1);
  assert.equal(musicDuckForSlot(null), 1);
});

test('música: motor aplica duck em partida e volume cheio no lobby (slider manda)', () => {
  const players = [];
  const e = new MusicEngine({
    fadeMs: 0,
    createPlayer: () => {
      const pl = { volume: 1, paused: false, addEventListener() {}, play() { return Promise.resolve(); }, pause() { this.paused = true; } };
      players.push(pl); return pl;
    },
  });
  e.unlock();
  e.play('lobby');
  assert.equal(players.at(-1).volume, DEFAULT_MUSIC_VOLUME, 'lobby: 0,7 cheio');
  e.play('CIGKV');
  assert.ok(Math.abs(players.at(-1).volume - DEFAULT_MUSIC_VOLUME * 0.45) < 1e-9, 'partida: 0,7×0,45=0,315');
  e.setVolume(1);
  assert.equal(players.at(-1).volume, 0.45, 'slider no máximo → 0,45 em partida');
  e.play('victory');
  assert.equal(players.at(-1).volume, 1, 'vitória celebra em volume cheio');
});

test('música: duck temporário da voz restaura sozinho', async () => {
  const players = [];
  const e = new MusicEngine({
    fadeMs: 0,
    createPlayer: () => {
      const pl = { volume: 1, addEventListener() {}, play() { return Promise.resolve(); }, pause() {} };
      players.push(pl); return pl;
    },
  });
  e.unlock(); e.play('CIGKV');
  const base = players.at(-1).volume;
  e.duckFor(20, 0.35);
  assert.ok(Math.abs(players.at(-1).volume - base * 0.35) < 1e-9);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(players.at(-1).volume, base, 'restaurado após a ordem');
});

test('vibração: tiro curto, dano forte/distinto, throttle coalesce rajada', () => {
  const calls = [];
  let t = 0;
  const h = createHaptics({ vibrate: (p) => { calls.push(p); return true; }, now: () => t });
  assert.deepEqual([...HAPTIC_PATTERNS.shot], [18]);
  assert.deepEqual([...HAPTIC_PATTERNS.hurt], [70, 40, 90]);
  assert.equal(h.shot(), true);
  t += 30; assert.equal(h.shot(), false, 'rajada dentro do throttle não vibra de novo');
  t += HAPTIC_THROTTLE_MS.shot; assert.equal(h.shot(), true);
  assert.equal(h.hurt(), true);
  t += 100; assert.equal(h.hurt(), false, 'dano coalescido em 250 ms');
  assert.deepEqual(calls, [[18], [18], [70, 40, 90]]);
});

test('vibração: sem suporte/desligada nunca quebra; setting KR_HAPTICS', () => {
  const semSuporte = createHaptics({ vibrate: () => { throw new Error('nope'); } });
  assert.equal(semSuporte.shot(), false);
  const desligada = createHaptics({ vibrate: () => true, enabled: false });
  assert.equal(desligada.hurt(), false);
  const s = memoryStorage();
  assert.equal(loadHapticsEnabled(s), true, 'ligado por padrão');
  s.setItem('KR_HAPTICS', '0');
  assert.equal(loadHapticsEnabled(s), false);
});

test('voz oficial do Marechal: arquivo no timbre aprovado, preload, 1× por partida', () => {
  assert.equal(MARSHAL_VOICE.text, 'GO! GO! GO! … RUN!');
  assert.equal(MARSHAL_VOICE.src, 'assets/voices/marshal-go-go-go-run-en.mp3');
  assert.equal(MARSHAL_VOICE.volume, 1);
  const srcCode = readFileSync(new URL('../src/game3d/immersion3d.js', import.meta.url), 'utf8');
  assert.ok(!srcCode.includes('SpeechSynthesisUtterance') && !srcCode.includes('synth.speak'), 'TTS mecanizado removido');
  const made = [];
  const v = createMarshalVoice({
    createPlayer: (src) => {
      const pl = { src, preload: '', volume: 0, currentTime: 9, loads: 0, plays: 0,
        load() { this.loads += 1; }, play() { this.plays += 1; return Promise.resolve(); } };
      made.push(pl); return pl;
    },
  });
  assert.equal(made.length, 1, 'player criado uma vez');
  assert.equal(made[0].src, MARSHAL_VOICE.src);
  assert.equal(made[0].preload, 'auto', 'preload sem travar o boot');
  assert.equal(made[0].loads, 1);
  assert.equal(v.go(), true);
  assert.equal(made[0].plays, 1);
  assert.equal(made[0].currentTime, 0, 'começa do início');
  assert.equal(v.go(), false, 'segunda chamada na mesma partida: silêncio');
  v.reset();
  assert.equal(v.go(), true, 'partida nova: ordena de novo');
  assert.equal(made[0].plays, 2);
});

test('voz: sem Audio/erro de play = fallback silencioso, nunca quebra', () => {
  assert.equal(createMarshalVoice({ createPlayer: () => null }).go(), false);
  assert.equal(createMarshalVoice({ createPlayer: () => { throw new Error('nope'); } }).go(), false);
  const rejeita = createMarshalVoice({
    createPlayer: () => ({ play: () => Promise.reject(new Error('autoplay')), load() {} }),
  });
  assert.equal(rejeita.go(), true, 'play tentado; rejeição async não quebra o jogo');
});

test('fiação main3d: tiro próprio, dano recebido e desembarque chamam imersão', () => {
  const src = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  assert.ok(src.includes('this.haptics.shot()'), 'tiro do jogador vibra');
  assert.ok(src.includes('this.haptics.hurt()'), 'receber tiro vibra');
  assert.ok((src.match(/#marshalGo\(\)/g) ?? []).length >= 4, 'salto offline/online + chegada chamam o Marechal');
  assert.ok(src.includes('this.audio.duckMusic(3600, 0.35)'), 'duck curto sob a ordem');
  const chunks = JSON.parse(readFileSync(new URL('../vite.game-chunks.json', import.meta.url), 'utf8'));
  assert.equal(chunks['immersion3d.js'], 'game-pack-00', 'módulo registrado no chunk');
});
