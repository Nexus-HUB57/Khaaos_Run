// Khaaos Run — música por mundo (KTD — "Kháirus the Dragon").
// Mapa aprovado pelo Lucas em 2026-12-09 e atualizado em 2026-12-14:
// sequência de singles por mundo (Priadus: três; demais: single oficial →
// faixa sincronizada), + lobby,
// trem, ring final e vitória. Os arquivos .mp3 ativos são resolvidos em
// public/assets/music/<arquivo>.mp3; arquivos ausentes deixam o slot em
// silêncio sem quebrar o jogo.
// Contrato testado aqui: tabela canônica, resolução de slots, volume
// persistido (KR_AUDIO_MUSIC), máquina de estados do MusicEngine (com
// FakePlayer — sem Audio real) e a integração no GameAudio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { GameAudio } from '../src/game3d/audio3d.js';
import { memoryStorage } from '../src/game3d/audiomix.js';
import {
  MUSIC_BASE_URL,
  WORLD_MUSIC_SLOTS,
  WORLD_MUSIC_WORLDS,
  musicSlotForWorld,
  musicTrackFor,
  musicPlaylistFor,
  musicUrl,
  requiredMusicFiles,
  loadMusicVolume,
  saveMusicVolume,
  MUSIC_VOLUME_KEY,
  DEFAULT_MUSIC_VOLUME,
  MusicEngine,
  PANEL_MUSIC_SLOTS,
  musicDuckForSlot,
} from '../src/game3d/worldMusic.js';
import { musicSlotForQgPanel, QG_PANEL_MUSIC_EVENT } from '../src/game3d/platformEntry3d.js';

// ---------- FakePlayer (HTMLAudioElement mínimo p/ os testes) ----------
class FakePlayer {
  constructor() {
    this._src = '';
    this.volume = 1;
    this.loop = false;
    this.paused = true;
    this.playCalls = 0;
    this.pauseCalls = 0;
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
  pause() { this.pauseCalls++; this.paused = true; }
  addEventListener(type, fn) { (this._listeners[type] ??= []).push(fn); }
  _emit(type, ev = {}) { for (const fn of this._listeners[type] ?? []) fn(ev); }
  fail() { this._emit('error'); }
}

// Fábrica que registra todos os players criados (troca de faixa = novo player).
function playerFactory() {
  const players = [];
  return {
    players,
    createPlayer: () => { const p = new FakePlayer(); players.push(p); return p; },
  };
}

const engine = (opts = {}) => {
  const f = playerFactory();
  const labels = [];
  const e = new MusicEngine({
    ...f,
    fadeMs: 0, // determinístico: sem timers nos testes
    onNowPlaying: (label) => labels.push(label),
    ...opts,
  });
  return { e, players: f.players, labels };
};

// ---------- Tabela canônica (o contrato com o Lucas) ----------

test('tabela canônica: 12 slots, sequência de singles nos 5 mundos e arquivos em assets/music/', () => {
  assert.equal(Object.keys(WORLD_MUSIC_SLOTS).length, 12);
  assert.deepEqual(WORLD_MUSIC_WORLDS, ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']);
  const expected = {
    lobby: ['lobby-six-names-rebuilt-soul.mp3', 'Six Names, Rebuilt Soul'],
    qg: ['arukheea-voices-through-stone.mp3', 'Voices Through Stone'],
    bankhaaos: ['wari-bankhaaos-ledger-of-fire.mp3', 'Ledger of Fire'],
    guildas: ['wari-bankhaaos-ledger-of-fire.mp3', 'Ledger of Fire'],
    CIGKV: ['cigkv-pressure-forged.mp3', 'Pressure Forged'],
    Barburhen: ['barburhen-fire-in-the-flood.mp3', 'Fire in the Flood — Single 2'],
    Priadus: ['priadus-single-01-violet-trace.mp3', 'Violet Trace — Single 1'],
    Ckesalth: ['ckesalth-golden-dust-and-steel.mp3', 'Golden Dust and Steel'],
    Arukheea: ['arukheea-no-more-quiet-cries.mp3', 'No More Quiet Cries — Single 2'],
    train: ['barburhen-fireline-oath.mp3', 'Fireline Oath'],
    final: ['final-the-dragon-remembers.mp3', 'The Dragon Remembers'],
    victory: ['victory-you-came-back-when-i-won.mp3', 'You Came Back When I Won'],
  };
  for (const [slot, [file, title]] of Object.entries(expected)) {
    assert.equal(WORLD_MUSIC_SLOTS[slot].file, file, slot);
    assert.equal(WORLD_MUSIC_SLOTS[slot].title, title, slot);
  }
  assert.deepEqual(musicPlaylistFor('Priadus').map(({ file, title }) => [file, title]), [
    ['priadus-single-01-violet-trace.mp3', 'Violet Trace — Single 1'],
    ['priadus-roots-in-the-dark.mp3', 'Roots in the Dark — Single 2'],
    ['priadus-single-03-violet-trace.mp3', 'Violet Trace — Single 3'],
  ]);
  // Sequência de cada mundo: abertura sincronizada → Single 2 (Priadus
  // intacto, 3 singles). Exceção decidida por Lucas em 2026-12-25:
  // Fireline/Voices saíram das aberturas de Barburhen/Arukheea p/ Zu/QG —
  // esses dois abrem direto no Single 2 até o demo v1 pousar.
  const worldSequences = {
    CIGKV: [['cigkv-pressure-forged.mp3', 'Pressure Forged'],
            ['cigkv-pressure-speaks.mp3', 'Pressure Speaks — Single 2']],
    Barburhen: [['barburhen-fire-in-the-flood.mp3', 'Fire in the Flood — Single 2']],
    Ckesalth: [['ckesalth-golden-dust-and-steel.mp3', 'Golden Dust and Steel'],
               ['ckesalth-golden-scars.mp3', 'Golden Scars — Single 2']],
    Arukheea: [['arukheea-no-more-quiet-cries.mp3', 'No More Quiet Cries — Single 2']],
  };
  for (const [world, seq] of Object.entries(worldSequences)) {
    assert.deepEqual(musicPlaylistFor(world).map(({ file, title }) => [file, title]), seq, world);
  }
  assert.deepEqual(requiredMusicFiles(), [
    'lobby-six-names-rebuilt-soul.mp3',
    'arukheea-voices-through-stone.mp3',
    'wari-bankhaaos-ledger-of-fire.mp3',
    'cigkv-pressure-forged.mp3',
    'cigkv-pressure-speaks.mp3',
    'barburhen-fire-in-the-flood.mp3',
    'priadus-single-01-violet-trace.mp3',
    'priadus-roots-in-the-dark.mp3',
    'priadus-single-03-violet-trace.mp3',
    'ckesalth-golden-dust-and-steel.mp3',
    'ckesalth-golden-scars.mp3',
    'arukheea-no-more-quiet-cries.mp3',
    'barburhen-fireline-oath.mp3',
    'final-the-dragon-remembers.mp3',
    'victory-you-came-back-when-i-won.mp3',
  ].map((f) => `${MUSIC_BASE_URL}${f}`));
  assert.equal(MUSIC_BASE_URL, 'assets/music/');
});

test('playlist Priadus: Single 1 → Single 2 → Single 3 → reinicia Single 1 até a saída do mundo', () => {
  const { e, players } = engine();
  e.unlock();
  e.play('Priadus');
  assert.equal(players[0].src, 'assets/music/priadus-single-01-violet-trace.mp3');
  assert.equal(players[0].loop, false, 'faixas da playlist avançam por ended, não por loop individual');
  assert.equal(e.nowPlayingLabel, '♪ Violet Trace — Single 1 — KTD');

  players[0]._emit('ended');
  assert.equal(players[1].src, 'assets/music/priadus-roots-in-the-dark.mp3');
  assert.equal(e.nowPlayingLabel, '♪ Roots in the Dark — Single 2 — KTD');

  players[1]._emit('ended');
  assert.equal(players[2].src, 'assets/music/priadus-single-03-violet-trace.mp3');
  assert.equal(e.nowPlayingLabel, '♪ Violet Trace — Single 3 — KTD');

  players[2]._emit('ended');
  assert.equal(players[3].src, 'assets/music/priadus-single-01-violet-trace.mp3');
  assert.equal(e.nowPlayingLabel, '♪ Violet Trace — Single 1 — KTD');
});

test('manifesto Priadus corresponde à playlist, os três MP3s existem e cabem no ring de 7 min + resgate de 2 min', () => {
  const musicDirectory = new URL('../public/assets/music/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('../public/assets/music/priadus-official-single-sequence.json', import.meta.url), 'utf8'));
  const playlist = musicPlaylistFor('Priadus');
  assert.deepEqual(manifest.tracks.map(({ filename }) => filename), playlist.map(({ file }) => file));
  for (const { filename } of manifest.tracks) assert.ok(existsSync(new URL(filename, musicDirectory)), `${filename} exists`);
  const summedDuration = manifest.tracks.reduce((sum, { duration_seconds }) => sum + duration_seconds, 0);
  assert.ok(Math.abs(summedDuration - manifest.sequence_duration_seconds) < 0.000001);
  assert.ok(manifest.sequence_duration_seconds <= manifest.ring_duration_limit_seconds);
});

test('resolução: mundo → slot, desconhecido cai no CIGKV, slot inválido → null', () => {
  for (const w of WORLD_MUSIC_WORLDS) assert.equal(musicSlotForWorld(w), w);
  assert.equal(musicSlotForWorld('W99'), 'CIGKV');
  assert.equal(musicSlotForWorld(null), 'CIGKV');
  assert.equal(musicSlotForWorld(undefined), 'CIGKV');
  assert.equal(musicTrackFor('CIGKV').title, 'Pressure Forged');
  assert.equal(musicTrackFor('final').title, 'The Dragon Remembers');
  assert.equal(musicTrackFor('inexistente'), null);
  assert.equal(musicTrackFor(null), null);
  assert.equal(musicUrl(WORLD_MUSIC_SLOTS.Ckesalth), 'assets/music/ckesalth-golden-dust-and-steel.mp3');
  assert.equal(musicUrl(null), null);
});

// ---------- Volume persistido (KR_AUDIO_MUSIC) ----------

test('volume da música: default 0.7, clamp 0..1, persiste em KR_AUDIO_MUSIC', () => {
  const s = memoryStorage();
  assert.equal(loadMusicVolume(s), DEFAULT_MUSIC_VOLUME);
  assert.equal(loadMusicVolume(), DEFAULT_MUSIC_VOLUME, 'sem storage: default (sem localStorage no Node)');
  assert.equal(saveMusicVolume(0.5, s), 0.5);
  assert.equal(loadMusicVolume(s), 0.5);
  assert.equal(saveMusicVolume(7, s), 1, 'clamp no teto');
  assert.equal(saveMusicVolume(-2, s), 0, 'clamp no piso');
  assert.equal(s.getItem(MUSIC_VOLUME_KEY), '0');
  s.setItem(MUSIC_VOLUME_KEY, 'lixo');
  assert.equal(loadMusicVolume(s), DEFAULT_MUSIC_VOLUME, 'inválido → default');
});

// ---------- Motor: autoplay (sem gesto fica pendente, nunca quebra) ----------

test('motor headless (sem Audio no Node): play antes do unlock fica pendente; unlock sem player não quebra', () => {
  // Sem fábrica injetada: o defaultCreatePlayer retorna null fora do navegador.
  const labels = [];
  const e = new MusicEngine({ fadeMs: 0, onNowPlaying: (label) => labels.push(label) });
  const snap = e.play('CIGKV');
  assert.equal(snap.slot, 'CIGKV');
  assert.equal(snap.status, 'idle', 'pendente até o gesto');
  assert.equal(e.nowPlayingLabel, null);
  assert.equal(e.unlock(), true);
  assert.equal(e.snapshot().status, 'idle', 'sem Audio neste ambiente: segue pendente, sem erro');
  assert.deepEqual(labels, [null], 'só o play() notificou (unlock sem player não muda o estado)');
});

test('motor: unlock retoma o slot pendente; tocando mostra "♪ <título> — KTD"', async () => {
  const { e, players, labels } = engine();
  e.play('Barburhen');
  assert.equal(players.length, 0);
  e.unlock();
  assert.equal(players.length, 1, 'player criado no unlock');
  assert.equal(players[0].src, 'assets/music/barburhen-fire-in-the-flood.mp3',
    'Barburhen abre direto no Single 2 (Fireline virou Zu em 2026-12-25)');
  assert.equal(players[0].loop, true, 'faixa única restante repete em loop');
  assert.equal(e.snapshot().status, 'playing');
  assert.equal(e.nowPlayingLabel, '♪ Fire in the Flood — Single 2 — KTD');
  assert.ok(labels.includes('♪ Fire in the Flood — Single 2 — KTD'));
  await Promise.resolve();
  assert.equal(e.snapshot().status, 'playing', 'play() resolvido não muda o estado');
});

test('motor: mesmo slot não reinicia; trocar de slot pausa o antigo e toca o novo', () => {
  const { e, players } = engine();
  e.unlock();
  e.play('CIGKV');
  e.play('CIGKV');
  assert.equal(players.length, 1, 'mesmo slot = sem reinício');
  assert.equal(players[0].playCalls, 1);
  e.play('Priadus');
  assert.equal(players.length, 2, 'troca = novo player');
  assert.equal(players[0].paused, true, 'faixa antiga pausada');
  assert.equal(players[1].src, 'assets/music/priadus-single-01-violet-trace.mp3');
  assert.equal(e.snapshot().slot, 'Priadus');
  e.play('inexistente');
  assert.equal(e.snapshot().slot, 'Priadus', 'slot inválido é no-op (mantém a atual)');
  assert.equal(players.length, 2);
});

// ---------- Motor: arquivo ausente → silêncio, sem retentativa ----------

test('motor: erro de arquivo em slot de faixa única → unavailable, sem retentativa; outro slot ainda funciona', () => {
  const { e, players } = engine();
  e.unlock();
  e.play('final');
  players[0].fail();
  assert.equal(e.snapshot().status, 'unavailable');
  assert.equal(e.nowPlayingLabel, null);
  e.play('final');
  assert.equal(players.length, 1, 'slot sem arquivo não retenta (sem spam de 404)');
  assert.equal(e.snapshot().status, 'unavailable');
  e.play('Arukheea');
  assert.equal(players.length, 2, 'outro slot ainda tenta');
  assert.equal(e.snapshot().status, 'playing');
});

test('motor: abertura ausente pula para o Single 2 sem silenciar o mundo; todas ausentes → unavailable', () => {
  // Faixa que falha ao carregar não vira silêncio: a sequência segue na
  // próxima (rede de segurança; a guarda de existência abaixo impede a
  // playlist de apontar p/ arquivo que não está no repo).
  const { e, players } = engine();
  e.unlock();
  e.play('CIGKV');
  assert.equal(players[0].src, 'assets/music/cigkv-pressure-forged.mp3');
  players[0].fail();
  assert.equal(players[1].src, 'assets/music/cigkv-pressure-speaks.mp3', 'pula para o Single 2');
  assert.equal(e.snapshot().status, 'playing');
  assert.equal(e.nowPlayingLabel, '♪ Pressure Speaks — Single 2 — KTD');
  assert.equal(players[1].loop, true, 'restando uma faixa tocável, loop nativo nela');
  // Reentrar no mundo não retenta o arquivo ausente (sem spam de 404).
  e.play('lobby');
  e.play('CIGKV');
  assert.equal(players.at(-1).src, 'assets/music/cigkv-pressure-speaks.mp3');
  // Se o Single 2 também falhar, aí sim o slot fica unavailable.
  players.at(-1).fail();
  assert.equal(e.snapshot().status, 'unavailable');
  assert.equal(e.nowPlayingLabel, null);
});

test('sincronização: todo arquivo da playlist existe no repo (nenhum mundo só no Single 2)', () => {
  // Causa raiz do veredito de 2026-12-18/24: a playlist apontava p/ os
  // demo v1 que nunca pousaram e o motor pulava p/ o Single 2. Guarda:
  // requiredMusicFiles() inteiro presente em public/assets/music/.
  const musicDirectory = new URL('../public/assets/music/', import.meta.url);
  for (const f of requiredMusicFiles()) {
    assert.ok(existsSync(new URL(f.split('/').pop(), musicDirectory)), `${f} existe no repo`);
  }
});

test('manifestos oficiais dos 4 mundos: Single 2 sincronizado, demo v1 aguardando pouso, cabem no Ring', () => {
  const musicDirectory = new URL('../public/assets/music/', import.meta.url);
  for (const world of ['CIGKV', 'Barburhen', 'Ckesalth', 'Arukheea']) {
    const manifest = JSON.parse(readFileSync(
      new URL(`${world.toLowerCase()}-official-single-sequence.json`, musicDirectory), 'utf8'));
    assert.equal(manifest.world, world);
    // Single 2 do manifesto está na playlist (2ª faixa; em Barburhen/
    // Arukheea é a abertura direta desde 2026-12-25, quando Fireline/
    // Voices saíram p/ Zu/QG) enquanto o demo v1 não pousa no repo.
    assert.ok(musicPlaylistFor(world).some(({ file }) => file === manifest.tracks[1].filename),
      `${world}: Single 2 do manifesto sincronizado na playlist`);
    assert.notEqual(manifest.tracks[0].filename, musicPlaylistFor(world)[0].file,
      `${world}: abertura atual não finge ser o demo v1 ausente`);
    assert.deepEqual(manifest.tracks.map(({ tier }) => tier), [1, 2], `${world}: tiers 1 → 2`);
    const summed = manifest.tracks.reduce((sum, { duration_seconds }) => sum + duration_seconds, 0);
    assert.ok(Math.abs(summed - manifest.sequence_duration_seconds) < 0.000001, world);
    assert.ok(manifest.sequence_duration_seconds <= manifest.ring_duration_limit_seconds, world);
    // Abertura e Single 2 existem no repo; o demo v1 tem hash/duração
    // registrados no manifesto e assume a abertura ao pousar o arquivo.
    assert.ok(existsSync(new URL(musicPlaylistFor(world)[0].file, musicDirectory)), `${world} abertura existe`);
    assert.ok(existsSync(new URL(manifest.tracks[1].filename, musicDirectory)), `${world} Single 2 existe`);
    assert.match(manifest.tracks[0].sha256, /^[0-9a-f]{64}$/, `${world} Single 1 com hash registrado`);
  }
});

// Guarda KTD anti-retrabalho (2026-12-25): singles oficiais 7/11.
// Playlist íntegra não é single oficial no repo: os 4 Single 1 demo v1
// seguem ausentes, registrados abaixo com hash/tamanho do manifesto.
// Ausente sem registro explícito = CI vermelho; pousar um demo v1 obriga
// atualizar esta lista e a contagem na mesma PR (sem deriva silenciosa).
const PENDING_OFFICIAL_SINGLES = [
  { world: 'CIGKV', filename: 'cigkv-built-for-the-pressure-demo-v1.mp3', size_bytes: 3995726, sha256: '4d13958abb5c019602ba03488bb25fa5d4ad066f77fcab1f512fb921740636b1' },
  { world: 'Barburhen', filename: 'barburhen-legacy-in-the-ruins-demo-v1.mp3', size_bytes: 4196974, sha256: '7649c4423e347cffe508cc0e79eba6c129c3787f18f8fd285d016bf357ebcd5c' },
  { world: 'Ckesalth', filename: 'ckesalth-buried-not-broken-demo-v1.mp3', size_bytes: 2988862, sha256: '85012e85f529b5a76c2b4284636c515111c52d873fcfae99081fec99d4eb9ea2' },
  { world: 'Arukheea', filename: 'arukheea-only-one-left-standing-demo-v1.mp3', size_bytes: 3082903, sha256: 'dc1cf255f2b780abadd92bfc2478bdf29d959487001d319535ea78d6c0b15bdb' },
];

test('guarda KTD: playlist, hashes e pendências explícitas (7/11)', () => {
  const musicDirectory = new URL('../public/assets/music/', import.meta.url);
  const readJson = (name) => JSON.parse(readFileSync(new URL(name, musicDirectory), 'utf8'));

  // Toda faixa oficial dos 5 manifestos: presente confere tamanho e
  // SHA-256 byte a byte; ausente só passa registrada como pendente,
  // com hash/tamanho idênticos aos do manifesto oficial.
  const pendingByFile = new Map(PENDING_OFFICIAL_SINGLES.map((p) => [p.filename, p]));
  let official = 0; let landed = 0; let pending = 0;
  for (const world of WORLD_MUSIC_WORLDS) {
    const manifest = readJson(`${world.toLowerCase()}-official-single-sequence.json`);
    for (const track of manifest.tracks) {
      official += 1;
      const url = new URL(track.filename, musicDirectory);
      if (existsSync(url)) {
        landed += 1;
        const bytes = readFileSync(url);
        assert.equal(bytes.length, track.size_bytes, `${track.filename}: tamanho byte a byte`);
        assert.equal(createHash('sha256').update(bytes).digest('hex'), track.sha256,
          `${track.filename}: SHA-256 byte a byte`);
        assert.ok(!pendingByFile.has(track.filename),
          `${track.filename}: pousou — remover de PENDING_OFFICIAL_SINGLES na mesma PR`);
      } else {
        pending += 1;
        const reg = pendingByFile.get(track.filename);
        assert.ok(reg, `${track.filename}: oficial ausente sem registro explícito de pendência`);
        assert.equal(reg.world, world, `${track.filename}: mundo da pendência`);
        assert.equal(reg.size_bytes, track.size_bytes, `${track.filename}: tamanho registrado`);
        assert.equal(reg.sha256, track.sha256, `${track.filename}: hash registrado`);
      }
    }
  }
  // Contagem travada: 11 oficiais, 7 pousados, 4 pendentes.
  assert.deepEqual([official, landed, pending], [11, 7, 4],
    'singles oficiais 7/11 — atualizar contagem e lista ao pousar um demo v1');
  assert.equal(PENDING_OFFICIAL_SINGLES.length, pending, 'sem pendência fantasma na lista');

  // Nenhum arquivo da playlist ativa pode constar candidato não aprovado:
  // abertura sincronizada tem status próprio (synchronized_world_opening).
  const candidates = readJson('khaaos-run-nine-candidate-manifest.json');
  const statusByFile = new Map(candidates.tracks.map((t) => [t.filename, t.status]));
  for (const f of requiredMusicFiles()) {
    const file = f.split('/').pop();
    assert.notEqual(statusByFile.get(file), 'candidate_not_approved',
      `${file}: playlist ativa não aponta candidato não aprovado`);
  }
  for (const world of ['CIGKV', 'Ckesalth']) {
    assert.equal(statusByFile.get(musicPlaylistFor(world)[0].file), 'synchronized_world_opening',
      `${world}: abertura sincronizada declarada, sem fingir single oficial`);
  }
  // Singles aprovados #526 (Lucas, 2026-12-25): status e slot exclusivos.
  assert.equal(statusByFile.get('wari-bankhaaos-ledger-of-fire.mp3'), 'approved_panel_single');
  assert.equal(statusByFile.get('barburhen-fireline-oath.mp3'), 'approved_zu_entry_single');
  assert.equal(statusByFile.get('arukheea-voices-through-stone.mp3'), 'approved_qg_panel_single');
  assert.ok(!musicPlaylistFor('Barburhen').some(({ file }) => file === 'barburhen-fireline-oath.mp3'),
    'Fireline saiu da abertura de Barburhen');
  assert.ok(!musicPlaylistFor('Arukheea').some(({ file }) => file === 'arukheea-voices-through-stone.mp3'),
    'Voices saiu da abertura de Arukheea');
});

// ---------- Motor: volume, mudo, GERAL, stop ----------

test('motor: volume × GERAL × mudo; stop pausa e limpa o slot', () => {
  const { e, players } = engine();
  e.unlock();
  e.play('lobby');
  assert.equal(players[0].volume, 0.7, 'default 0.7 × master 1');
  assert.equal(e.setVolume(0.5), 0.5);
  assert.equal(players[0].volume, 0.5);
  assert.equal(e.setVolume(9), 1, 'clamp no teto');
  e.setMaster(0.5);
  assert.equal(players[0].volume, 0.5, '0.5 (música) × 0.5 (GERAL) — o GERAL abaixa a música');
  assert.equal(e.toggleMute(), true);
  assert.equal(players[0].volume, 0, 'mudo zera o volume do player');
  assert.equal(e.nowPlayingLabel, '♪ Six Names, Rebuilt Soul — KTD', 'mudo não muda o "tocando agora"');
  assert.equal(e.toggleMute(), false);
  assert.equal(players[0].volume, 0.5, 'desmutar restaura o volume');
  const snap = e.stop();
  assert.equal(snap.status, 'idle');
  assert.equal(snap.slot, null);
  assert.equal(players[0].paused, true);
  assert.equal(e.nowPlayingLabel, null);
});

// ---------- Integração no GameAudio ----------

test('GameAudio possui o motor de música; setMix repassa o GERAL; delegação funciona headless', () => {
  const a = new GameAudio();
  assert.ok(a.music instanceof MusicEngine, 'motor nasce no construtor');
  assert.equal(a.music.volume, DEFAULT_MUSIC_VOLUME);
  a.setMix({ master: 0.5 });
  assert.equal(a.music.master, 0.5, 'GERAL 0.5 chega ao motor da música');
  // headless (sem Audio): play fica pendente, sem throw
  assert.doesNotThrow(() => {
    a.playMusic('CIGKV');
    a.playMusic('final');
    a.toggleMusicMute();
    a.setMusicVolume(0.3);
    a.stopMusic();
  });
  assert.equal(a.music.snapshot().status, 'idle');
  assert.equal(a.music.volume, 0.3);
  assert.equal(a.music.muted, true);
});

// ---------- Pins de fiação (main3d / HUD / CSS) ----------

test('fiação: main3d troca a faixa no lobby, trem, salto, chegada, pulso final e vitória', () => {
  const src = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  for (const hook of [
    'createFirstGestureAudioUnlock(this.audio)', // primeiro gesto → lobby (guard compartilhado, follow-up #538)
    "? 'train' : musicSlotForWorld", // startMatch a bordo
    'musicSlotForWorld(this.scenario?.id)', // portal / salto / chegada
    "playMusic('final')", // pulso 5/5
    "playMusic('victory')", // vitória
    'stopMusic()', // derrota
    'loadMusicVolume()',
    'kr:qg-panel-music', // troca de painel do QG anuncia a música (2026-12-25)
    '__krQgMusicSlot', // slot pendente do painel antes do main carregar
    'saveMusicVolume(',
    'data-music="volume"',
    'musicMuteBtn',
  ]) assert.ok(src.includes(hook), `main3d.js deve conter: ${hook}`);
});

// ---------- Chegada do transporte: trem E comboio trocam p/ a faixa do mundo ----------

// Reteste ao vivo 10-12 (navegador desktop, 21:09–21:19): em Ckesalth a
// faixa do mundo ("Golden Scars") tocou após o pouso, mas em Arukheea a do
// mundo ("No More Quiet Cries") NUNCA apareceu — o HUD ficou na faixa do
// trem ("No One Saved Me a Seat") e depois na do lobby. Causa: #endTrainRide
// ('arrived') trocava p/ a faixa do mundo, mas #endConvoyRide ('arrived')
// só alimentava o feed — sem playMusic. No comboio (Ckesalth/Arukheea), a
// única rota p/ a faixa do mundo era o salto antecipado (zuEarlyJump): em
// Ckesalth o jogador saltou antes da parada; em Arukheea foi até o fim da
// viagem e ficou com a faixa do trem em loop. Regra travada aqui: a chegada
// do transporte — trem OU comboio — troca p/ a faixa do mundo do cenário.

test('chegada do comboio troca p/ a faixa do mundo (paridade com o trem) — reteste 10-12 Arukheea', () => {
  const src = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  // Extrai o corpo de cada handler (do cabeçalho até o fechamento do método).
  const blockOf = (method) => {
    const start = src.indexOf(`${method}(reason) {`);
    assert.ok(start >= 0, `main3d.js deve conter ${method}`);
    const end = src.indexOf('\n  }\n', start);
    assert.ok(end > start, `fechamento de ${method} não encontrado`);
    return src.slice(start, end);
  };
  for (const method of ['#endTrainRide', '#endConvoyRide']) {
    const block = blockOf(method);
    assert.ok(block.includes("if (reason === 'arrived')"), `${method}: só troca na chegada`);
    assert.ok(
      block.includes('this.audio.playMusic(musicSlotForWorld(this.scenario?.id))'),
      `${method}: na chegada, a faixa do mundo assume (slot do cenário)`,
    );
  }
});

test('motor: a bordo toca a faixa do trem; na chegada do comboio assume a do mundo (Arukheea)', () => {
  const { e, players } = engine();
  e.unlock();
  e.play('train');
  assert.equal(e.snapshot().slot, 'train');
  assert.equal(e.nowPlayingLabel, '♪ Fireline Oath — KTD', 'Zu toca Fireline em toda entrada (2026-12-25)');
  // A chegada do comboio chama playMusic(musicSlotForWorld('Arukheea')):
  // o motor troca p/ o slot do mundo sem reiniciar nada fora dele.
  e.play(musicSlotForWorld('Arukheea'));
  assert.equal(e.snapshot().slot, 'Arukheea');
  assert.equal(e.snapshot().status, 'playing');
  assert.equal(players.at(-1).src, 'assets/music/arukheea-no-more-quiet-cries.mp3');
  assert.equal(e.nowPlayingLabel, '♪ No More Quiet Cries — Single 2 — KTD');
});

test('fiação: HUD tem "tocando agora", index tem o slider/mudo e o CSS tem o estilo', () => {
  const hud = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');
  assert.ok(hud.includes('setNowPlaying(label)'), 'hud3d.js: setNowPlaying');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="nowPlaying"'), 'index.html: #nowPlaying');
  assert.ok(html.includes('data-music="volume"'), 'index.html: slider de música');
  assert.ok(html.includes('id="musicMuteBtn"'), 'index.html: botão de mudo');
  const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.now-playing'), 'styles3d.css: .now-playing');
  assert.ok(css.includes('.now-playing:empty'), 'styles3d.css: esconde quando vazio');
  const doc = readFileSync(new URL('../../Docs/Musica_Por_Mundo_KTD.md', import.meta.url), 'utf8');
  for (const f of requiredMusicFiles()) assert.ok(doc.includes(f.split('/').pop()), `doc lista o arquivo: ${f}`);
});

test('painéis #526: QG=Voices, Bankhaaos/Guildas=Ledger sem reinício, precedência e volume cheio', () => {
  assert.deepEqual(PANEL_MUSIC_SLOTS, ['qg', 'bankhaaos', 'guildas']);
  assert.equal(musicSlotForQgPanel('bank'), 'bankhaaos');
  assert.equal(musicSlotForQgPanel('guild'), 'guildas');
  for (const panel of ['dados', 'wari', 'warbag', 'mapa', 'config', null, undefined]) {
    assert.equal(musicSlotForQgPanel(panel), 'qg', `painel ${panel} cai no QG geral`);
  }
  assert.equal(QG_PANEL_MUSIC_EVENT, 'kr:qg-panel-music');
  for (const slot of PANEL_MUSIC_SLOTS) assert.equal(musicDuckForSlot(slot), 1, `${slot}: volume cheio`);
  assert.equal(musicDuckForSlot('train'), 0.45, 'Zu em partida recua (duck)');

  const { e, players } = engine();
  e.unlock();
  e.play(musicSlotForQgPanel('wari'));
  assert.equal(players.at(-1).src, 'assets/music/arukheea-voices-through-stone.mp3');
  assert.equal(e.nowPlayingLabel, '♪ Voices Through Stone — KTD');
  e.play(musicSlotForQgPanel('bank'));
  assert.equal(players.at(-1).src, 'assets/music/wari-bankhaaos-ledger-of-fire.mp3');
  const bankPlayer = players.at(-1);
  e.play(musicSlotForQgPanel('guild'));
  assert.equal(e.snapshot().slot, 'guildas');
  assert.equal(players.at(-1), bankPlayer, 'Bankhaaos ↔ Guildas: mesmo arquivo, sem reiniciar');
  assert.equal(bankPlayer.playCalls, 1);
  e.play(musicSlotForQgPanel('dados'));
  assert.equal(e.snapshot().slot, 'qg', 'voltar ao QG retoma Voices');
  assert.equal(players.at(-1).src, 'assets/music/arukheea-voices-through-stone.mp3');
  const platform = readFileSync(new URL('../src/game3d/platformEntry3d.js', import.meta.url), 'utf8');
  assert.ok(platform.includes('announcePanelMusic(target)'), 'openPanel anuncia a música do painel');
  assert.ok(platform.includes('__krQgMusicSlot'), 'slot pendente p/ o main que ainda carrega');
});
