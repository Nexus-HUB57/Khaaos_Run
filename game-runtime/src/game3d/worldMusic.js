// Khaaos Run — música por mundo (KTD — "Kháirus the Dragon").
// Trilha do jogo: um slot por mundo, cada mundo com sua sequência de singles
// (Priadus: três singles; CIGKV, Barburhen, Ckesalth e Arukheea: faixa de
// abertura do mundo → Single 2 sincronizado) + lobby, trem do Zu, ring final e
// vitória — mapa-base aprovado em 2026-12-09; sequência de Priadus aprovada
// em 2026-12-14; playlists oficiais por mundo aprovadas em 2026-12-16
// (branch feat/playlist-oficial-por-mundo-v2, portadas em 2026-12-18 após o
// veredito do Lucas: "a única que está correta é Priadus, as outras estão
// com o Single 2 como único"). Em 2026-12-24 o Lucas repetiu o veredito
// ("apenas Priadus está correto") e completou: "Todos os áudios estão
// prontos só precisam ser sincronizados". Auditoria desse dia: os 4 arquivos
// Single 1 demo v1 nunca pousaram no repo (main, branches de playlist e
// workspace conferidos), mas o instrumental de cada mundo já estava no repo
// sem sincronização (pacote de nove candidatos, 2026-12-14). Sincronização:
// esse instrumental abre a sequência dos 4 mundos e o Single 2 segue; quando
// o demo v1 oficial pousar, ele assume a abertura no lugar do instrumental.
// As faixas são arquivos LOCAIS do Lucas (subidos no Spotify como /local/...),
// não faixas do catálogo — os .mp3 devem ser colocados em
// public/assets/music/ (ver Docs/Musica_Por_Mundo_KTD.md e
// public/assets/music/README.md). Sem os arquivos, o slot fica 'unavailable'
// em silêncio — a música nunca quebra o jogo nem o lobby.
// Módulo PURO (sem DOM/AudioContext no estado): o player é um
// HTMLAudioElement criado sob demanda — o navegador só permite áudio após
// gesto do usuário, por isso play() antes do unlock fica pendente.
import { clampVolume, memoryStorage } from './audiomix.js';

// Base RELATIVA (mesma origem do jogo): funciona no dev (vite serve
// public/ na raiz), no build (--base=/) e sob subpath (/Khaaos_Run/).
export const MUSIC_BASE_URL = 'assets/music/';

// Volume da música (KR_AUDIO_MUSIC): canal próprio, fora dos 4 canais
// canônicos da mixagem (master/sfx/world/ui) — o painel MIX ganha um slider
// dedicado e um botão de mudo, sem tocar no contrato da Fase 19.
export const MUSIC_VOLUME_KEY = 'KR_AUDIO_MUSIC';
export const DEFAULT_MUSIC_VOLUME = 0.7;

// Imersão (Lucas, 2026-12-18): "música mais baixo para o jogador sentir o
// jogo" — em partida (trem/mundos/ring final) a trilha recua para 45% do
// volume escolhido (−6,9 dB), abrindo frente para tiros/passos/ambiente.
// Lobby e vitória mantêm o volume cheio (celebração/menu). O slider do
// jogador continua mandando: o duck é multiplicador, não teto novo.
export const MATCH_MUSIC_DUCK = 0.45;
export const PANEL_MUSIC_SLOTS = Object.freeze(['qg', 'bankhaaos', 'guildas']);
export function musicDuckForSlot(slot) {
  return (slot === 'lobby' || slot === 'victory' || PANEL_MUSIC_SLOTS.includes(slot) || !slot)
    ? 1 : MATCH_MUSIC_DUCK;
}

// Tabela canônica slot → faixa/playlist: 12 slots e 16 arquivos MP3 ativos
// (Ledger of Fire serve Bankhaaos e Guildas — slots distintos, arquivo só)
// em public/assets/music/ — TODOS presentes no repo (guarda em teste:
// requiredMusicFiles() ⊆ arquivos reais; playlist apontando p/ arquivo
// ausente foi a causa do "Single 2 como único"). Ordem por mundo: abertura
// sincronizada em 2026-12-24 (instrumental do mundo) → Single 2; Priadus
// intacto com os 3 singles. Barburhen/Arukheea: abertura saiu p/ Zu/QG em
// 2026-12-25 — Single 2 direto até o demo v1 pousar. O Single 1 demo v1 oficial (2026-12-16) segue
// registrado nos manifestos *-official-single-sequence.json aguardando o
// arquivo pousar — ao pousar, substitui a abertura.
// Faixa da playlist que falhar ao carregar (arquivo ausente) é pulada para a
// próxima — o slot só fica 'unavailable' se TODAS falharem.
export const WORLD_MUSIC_SLOTS = Object.freeze({
  lobby: Object.freeze({
    file: 'lobby-six-names-rebuilt-soul.mp3', title: 'Six Names, Rebuilt Soul', label: 'LOBBY',
  }),
  qg: Object.freeze({
    file: 'arukheea-voices-through-stone.mp3', title: 'Voices Through Stone', label: 'QG',
  }),
  bankhaaos: Object.freeze({
    file: 'wari-bankhaaos-ledger-of-fire.mp3', title: 'Ledger of Fire', label: 'BANKHAAOS',
  }),
  guildas: Object.freeze({
    file: 'wari-bankhaaos-ledger-of-fire.mp3', title: 'Ledger of Fire', label: 'GUILDAS',
  }),
  CIGKV: Object.freeze({
    file: 'cigkv-pressure-forged.mp3', title: 'Pressure Forged', label: 'CIGKV',
    tracks: Object.freeze([
      Object.freeze({ file: 'cigkv-pressure-forged.mp3', title: 'Pressure Forged' }),
      Object.freeze({ file: 'cigkv-pressure-speaks.mp3', title: 'Pressure Speaks — Single 2' }),
    ]),
  }),
  Barburhen: Object.freeze({
    file: 'barburhen-fire-in-the-flood.mp3', title: 'Fire in the Flood — Single 2', label: 'BARBURHEN',
    tracks: Object.freeze([
      Object.freeze({ file: 'barburhen-fire-in-the-flood.mp3', title: 'Fire in the Flood — Single 2' }),
    ]),
  }),
  Priadus: Object.freeze({
    file: 'priadus-single-01-violet-trace.mp3', title: 'Violet Trace — Single 1', label: 'PRIADUS',
    tracks: Object.freeze([
      Object.freeze({ file: 'priadus-single-01-violet-trace.mp3', title: 'Violet Trace — Single 1' }),
      Object.freeze({ file: 'priadus-roots-in-the-dark.mp3', title: 'Roots in the Dark — Single 2' }),
      Object.freeze({ file: 'priadus-single-03-violet-trace.mp3', title: 'Violet Trace — Single 3' }),
    ]),
  }),
  Ckesalth: Object.freeze({
    file: 'ckesalth-golden-dust-and-steel.mp3', title: 'Golden Dust and Steel', label: 'CKESALTH',
    tracks: Object.freeze([
      Object.freeze({ file: 'ckesalth-golden-dust-and-steel.mp3', title: 'Golden Dust and Steel' }),
      Object.freeze({ file: 'ckesalth-golden-scars.mp3', title: 'Golden Scars — Single 2' }),
    ]),
  }),
  Arukheea: Object.freeze({
    file: 'arukheea-no-more-quiet-cries.mp3', title: 'No More Quiet Cries — Single 2', label: 'ARUKHEEA',
    tracks: Object.freeze([
      Object.freeze({ file: 'arukheea-no-more-quiet-cries.mp3', title: 'No More Quiet Cries — Single 2' }),
    ]),
  }),
  train: Object.freeze({
    file: 'barburhen-fireline-oath.mp3', title: 'Fireline Oath', label: 'ZU',
  }),
  final: Object.freeze({
    file: 'final-the-dragon-remembers.mp3', title: 'The Dragon Remembers', label: 'RING FINAL',
  }),
  victory: Object.freeze({
    file: 'victory-you-came-back-when-i-won.mp3', title: 'You Came Back When I Won', label: 'VITÓRIA',
  }),
});

// Slots de MUNDO (um por mundo jogável) — o resto é de momento do jogo.
export const WORLD_MUSIC_WORLDS = Object.freeze(['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']);

/** Mundo → slot de música; desconhecido cai no CIGKV (mesmo fallback de worldAudioProfile). */
export function musicSlotForWorld(worldId = 'CIGKV') {
  return WORLD_MUSIC_WORLDS.includes(worldId) ? worldId : 'CIGKV';
}

/** Slot → primeira faixa canônica, ou null quando o slot não existe. */
export function musicTrackFor(slot) {
  const entry = WORLD_MUSIC_SLOTS[slot];
  return entry?.tracks?.[0] ?? entry ?? null;
}

/** Slot → playlist canônica (faixas simples viram playlists de uma faixa). */
export function musicPlaylistFor(slot) {
  const entry = WORLD_MUSIC_SLOTS[slot];
  return entry ? (entry.tracks ?? [entry]) : [];
}

/** URL do arquivo da faixa (relativa à raiz do jogo). */
export function musicUrl(track) {
  return track ? `${MUSIC_BASE_URL}${track.file}` : null;
}

/** Lista dos arquivos ativos do runtime (ordem dos slots e das playlists). */
export function requiredMusicFiles() {
  return [...new Set(Object.values(WORLD_MUSIC_SLOTS).flatMap((entry) =>
    (entry.tracks ?? [entry]).map((track) => `${MUSIC_BASE_URL}${track.file}`)))];
}

const fallbackStorage = () => (typeof localStorage !== 'undefined' ? localStorage : memoryStorage());

/** Lê o volume da música persistido (KR_AUDIO_MUSIC); ausente/inválido → default. */
export function loadMusicVolume(storage = null) {
  const s = storage ?? fallbackStorage();
  try { return clampVolume(s.getItem(MUSIC_VOLUME_KEY), DEFAULT_MUSIC_VOLUME); } catch { return DEFAULT_MUSIC_VOLUME; }
}

/** Persiste o volume da música (normalizado antes); fallback silencioso p/ modo privado. */
export function saveMusicVolume(volume, storage = null) {
  const s = storage ?? fallbackStorage();
  const v = clampVolume(volume, DEFAULT_MUSIC_VOLUME);
  try { s.setItem(MUSIC_VOLUME_KEY, String(v)); } catch { /* modo privado */ }
  return v;
}

// Player padrão: HTMLAudioElement (stream, loop nativo) — null fora do
// navegador (Node/testes), onde o motor vira só estado.
function defaultCreatePlayer() {
  if (typeof Audio === 'undefined') return null;
  const el = new Audio();
  el.preload = 'auto';
  el.loop = true;
  return el;
}

/**
 * Motor de música por mundo — máquina de estados headless-safe:
 *   idle → loading → playing; erro de arquivo → unavailable (sem retentativa
 *   em loop); sem gesto do usuário → fica pendente (idle) até unlock().
 * O player real só existe no navegador; em testes injeta-se createPlayer.
 */
export class MusicEngine {
  constructor({ createPlayer = defaultCreatePlayer, onNowPlaying = null, fadeMs = 400 } = {}) {
    this.createPlayer = createPlayer;
    this.onNowPlaying = onNowPlaying;
    this.fadeMs = fadeMs;
    this.slot = null;
    this.track = null;
    this.playlist = [];
    this.trackIndex = 0;
    this.status = 'idle'; // idle | loading | playing | unavailable
    this.volume = DEFAULT_MUSIC_VOLUME;
    this.muted = false;
    this.master = 1; // multiplicador do GERAL (GameAudio.setMix) — 0 silencia tudo
    this.unlocked = false;
    this._player = null;
    this._missing = new Set(); // slots com TODAS as faixas sem arquivo — não retenta (sem spam de 404)
    this._missingTracks = new Set(); // arquivos que falharam — pulados na playlist do slot
    this._fadeInTimer = null;
    this._voiceDuck = 1; // duck temporário (voz do Marechal) — 1 = sem duck
    this._voiceDuckTimer = null;
  }

  /** Rótulo discreto do "tocando agora" (null = nada tocando). */
  get nowPlayingLabel() {
    return (this.status === 'playing' || this.status === 'loading') && this.track
      ? `♪ ${this.track.title} — KTD`
      : null;
  }

  /** Estado público (cópia) — o que os testes e o HUD leem. */
  snapshot() {
    return {
      slot: this.slot,
      title: this.track?.title ?? null,
      status: this.status,
      volume: this.volume,
      muted: this.muted,
    };
  }

  /** Gesto do usuário aconteceu: o navegador libera áudio; retoma o slot pendente. */
  unlock() {
    this.unlocked = true;
    if (this.slot && this.status === 'idle') this.#start();
    return this.unlocked;
  }

  /**
   * Toca a faixa do slot (idempotente: mesmo slot em playing/loading não
   * reinicia). Slot desconhecido → no-op (mantém a faixa atual). Sem gesto,
   * registra o slot como pendente; sem arquivo, marca 'unavailable' e fica
   * em silêncio — nunca quebra o jogo.
   */
  play(slot) {
    const playlist = musicPlaylistFor(slot);
    if (!playlist[0]) return this.snapshot();
    if (slot === this.slot && (this.status === 'playing' || this.status === 'loading')) return this.snapshot();
    // Mesmo arquivo em slot distinto (Ledger of Fire: Bankhaaos ↔ Guildas):
    // troca só o rótulo do slot, sem reiniciar a faixa ao trocar de aba.
    if (playlist.length === 1 && this.track?.file === playlist[0].file
      && (this.status === 'playing' || this.status === 'loading')) {
      this.slot = slot;
      this.playlist = playlist;
      this.trackIndex = 0;
      this.track = playlist[0];
      this.#applyVolume();
      this.#notify();
      return this.snapshot();
    }
    this.slot = slot;
    this.playlist = playlist;
    // Começa na primeira faixa que ainda não falhou nesta sessão (arquivo
    // ausente não silencia o mundo: a sequência segue na próxima).
    this.trackIndex = Math.max(0, playlist.findIndex((t) => !this._missingTracks.has(t.file)));
    this.track = playlist[this.trackIndex];
    if (this._missing.has(slot)) { this.status = 'unavailable'; this.#notify(); return this.snapshot(); }
    if (!this.unlocked) { this.status = 'idle'; this.#notify(); return this.snapshot(); }
    this.#start();
    return this.snapshot();
  }

  /** Para a música (fade-out curto) e limpa o slot. */
  stop() {
    if (this._voiceDuckTimer) { clearTimeout(this._voiceDuckTimer); this._voiceDuckTimer = null; }
    this._voiceDuck = 1;
    if (this._fadeInTimer) { clearInterval(this._fadeInTimer); this._fadeInTimer = null; }
    const old = this._player;
    this._player = null;
    this.slot = null;
    this.track = null;
    this.playlist = [];
    this.trackIndex = 0;
    this.status = 'idle';
    if (old) {
      this.#ramp(old, old.volume ?? 0, 0, () => { try { old.pause(); } catch { /* best-effort */ } });
    }
    this.#notify();
    return this.snapshot();
  }

  /** Volume da música 0..1 (clamp + persiste fora daqui via saveMusicVolume). */
  setVolume(v) {
    this.volume = clampVolume(v, DEFAULT_MUSIC_VOLUME);
    this.#applyVolume();
    return this.volume;
  }

  /** Mudo liga/desliga (o volume volta intacto ao desmutar). */
  toggleMute() {
    this.muted = !this.muted;
    this.#applyVolume();
    return this.muted;
  }

  /** Multiplicador do GERAL (GameAudio.setMix): o slider GERAL também abaixa a música. */
  setMaster(v) {
    this.master = clampVolume(v, 1);
    this.#applyVolume();
    return this.master;
  }

  #effectiveVolume() {
    return this.muted ? 0 : this.volume * this.master * musicDuckForSlot(this.slot) * this._voiceDuck;
  }

  /** Duck temporário p/ a voz do Marechal abrir passagem; restaura sozinho. */
  duckFor(ms = 2600, factor = 0.35) {
    this._voiceDuck = Math.min(1, Math.max(0, Number(factor) || 0));
    this.#applyVolume();
    if (this._voiceDuckTimer) clearTimeout(this._voiceDuckTimer);
    this._voiceDuckTimer = setTimeout(() => {
      this._voiceDuck = 1;
      this._voiceDuckTimer = null;
      this.#applyVolume();
    }, Math.max(0, ms));
    return this._voiceDuck;
  }

  #applyVolume() {
    if (this._player) {
      try { this._player.volume = this.#effectiveVolume(); } catch { /* player descartado */ }
    }
  }

  #notify() {
    try { this.onNowPlaying?.(this.nowPlayingLabel); } catch { /* HUD best-effort */ }
  }

  // Próximo índice da playlist que ainda não falhou (cíclico); -1 se todas falharam.
  #nextPlayableIndex(from) {
    for (let step = 1; step <= this.playlist.length; step++) {
      const i = (from + step) % this.playlist.length;
      if (!this._missingTracks.has(this.playlist[i].file)) return i;
    }
    return -1;
  }

  #advancePlaylist(player) {
    if (this._player !== player || this.playlist.length < 2) return;
    const next = this.#nextPlayableIndex(this.trackIndex);
    if (next < 0 || next === this.trackIndex) return; // só resta a atual (loop nativo cuida)
    this.trackIndex = next;
    this.track = this.playlist[this.trackIndex];
    this.#start();
  }

  // Faixa falhou ao carregar: marca o arquivo e pula para a próxima da
  // sequência; o slot só fica 'unavailable' se TODAS as faixas falharem.
  #failTrack(player, slot, track) {
    if (this._player !== player) return;
    this._missingTracks.add(track.file);
    const next = this.#nextPlayableIndex(this.trackIndex);
    if (next < 0) {
      this._missing.add(slot);
      this.status = 'unavailable';
      this._player = null;
      this.#notify();
      return;
    }
    this.trackIndex = next;
    this.track = this.playlist[next];
    this.#start();
  }

  #start() {
    const slot = this.slot;
    const track = this.track;
    if (!slot || !track) return;
    // Sai a faixa anterior (fade-out curto, sem briga de timers: o elemento
    // descartado leva o timer dele — nada mais o toca depois).
    const old = this._player;
    this._player = null;
    if (old) this.#ramp(old, old.volume ?? 0, 0, () => { try { old.pause(); } catch { /* best-effort */ } });
    if (this._fadeInTimer) { clearInterval(this._fadeInTimer); this._fadeInTimer = null; }
    let player = null;
    try { player = this.createPlayer(); } catch { player = null; }
    if (!player) { this.status = 'idle'; return; } // sem Audio neste ambiente — fica pendente
    this._player = player;
    this.status = 'loading';
    // Loop nativo só quando resta uma faixa tocável; com sequência, o
    // avanço é pelo evento 'ended' (Single 1 → Single 2 → … → reinicia).
    const playable = this.playlist.filter((t) => !this._missingTracks.has(t.file)).length;
    try { player.loop = playable < 2; } catch { /* player sem loop — segue sem repetir */ }
    player.addEventListener?.('error', () => this.#failTrack(player, slot, track));
    player.addEventListener?.('playing', () => {
      if (this._player !== player) return;
      this.status = 'playing';
      this.#notify();
    });
    player.addEventListener?.('ended', () => this.#advancePlaylist(player));
    try { player.src = musicUrl(track); } catch { /* src inválido → error event */ }
    try { player.volume = 0; } catch { /* best-effort */ }
    let p = null;
    try { p = player.play?.(); } catch { p = null; }
    // Fade-in até o volume efetivo (instantâneo com fadeMs 0 — testes).
    this.#ramp(player, 0, this.#effectiveVolume(), null);
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (this._player !== player) return;
        if (err?.name === 'NotAllowedError') {
          // Sem gesto (autoplay bloqueado): fica pendente — unlock() retoma.
          this.status = 'idle';
          this.#notify();
        } else {
          this.#failTrack(player, slot, track);
        }
      });
    }
    this.#notify();
  }

  // Rampa de volume (ms) com passos de 50 ms; fadeMs 0 = instantâneo.
  // O timer de fade-in vive em _fadeInTimer (cancelável); o de fade-out é
  // fire-and-forget sobre o elemento descartado.
  #ramp(player, from, to, done) {
    if (!player) { done?.(); return; }
    if (!this.fadeMs || this.fadeMs <= 0 || typeof setInterval === 'undefined') {
      try { player.volume = to; } catch { /* best-effort */ }
      done?.();
      return;
    }
    const steps = Math.max(1, Math.round(this.fadeMs / 50));
    let i = 0;
    const timer = setInterval(() => {
      i++;
      try { player.volume = from + (to - from) * (i / steps); } catch { /* descartado */ }
      if (i >= steps) {
        clearInterval(timer);
        if (this._fadeInTimer === timer) this._fadeInTimer = null;
        done?.();
      }
    }, 50);
    if (to > from) this._fadeInTimer = timer;
  }
}
