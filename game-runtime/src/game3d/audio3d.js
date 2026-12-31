// Khaaos Run — Áudio procedural (WebAudio): tiros, impacto, recarga, zona, UI.
// Passos usam samples específicos por superfície; os demais SFX seguem sintetizados.
// Fase 19 — mixagem: master + barramentos sfx/world/ui (KR_AUDIO_*, audiomix.js).
// Task 67 — identidade sonora dos mundos: camadas contínuas, fauna audível,
// mar/fogo/vida urbana com ECO (reverb) e mix por fase do anel (ambience3d.js).
import { DEFAULT_AUDIO_MIX, normalizeAudioMix } from './audiomix.js';
import { worldAudioProfile } from './worldAudioProfiles.js';
import { stepVoice } from './footsteps3d.js'; // Task 69 — foley de passos (voz pura)
import { AmbienceEngine } from './ambience3d.js';
import { MusicEngine } from './worldMusic.js'; // Música por mundo (KTD)
import { audibleRangeFor } from './combat3d.js'; // Combate: alcance audível por arma (SSOT)
import { rotorProfileFor } from './extraction3d.js'; // rotor do resgate por veículo (perfil puro)

const FOOTSTEP_SAMPLE_ASSETS = Object.freeze({
  grass: Object.freeze(['/assets/sfx/footstep-grass-01.mp3', '/assets/sfx/footstep-grass-02.mp3']),
  dirt: Object.freeze(['/assets/sfx/footstep-dirt-01.mp3', '/assets/sfx/footstep-dirt-02.mp3']),
  gravel: Object.freeze(['/assets/sfx/footstep-gravel-01.mp3', '/assets/sfx/footstep-gravel-02.mp3']),
  puddle: Object.freeze(['/assets/sfx/footstep-puddle-01.mp3', '/assets/sfx/footstep-puddle-02.mp3']),
});

// Timbre procedural por arma (síntese própria, zero arquivo externo):
// dur/freq/peak do corpo de ruído + crack inicial próprio por arma.
// AR-47: corpo mais grave e longo que o M4 (7.62 vs 5.56) — antes caía no
// default genérico justamente no fuzil do airdrop.
// Veredito 2026-12-14 ("tiros muito baixos, não consegui ver se o som dos
// disparos está compatível"): o pico próprio era .5 × master .5 = .25 por
// 0,12 s com lowpass fechando em 140 Hz — enterrado sob a música KTD
// (.7 × master) e inaudível no falante do celular, que não reproduz o
// corpo grave. Makeup: picos ~×1,8 (teto .98) e corpo mais alto
// (freq do lowpass sobe) p/ o estalo ler no falante pequeno; a hierarquia
// por calibre se mantém (barrett/shotgun > fuzil > pistola > sucata).
export const SHOT_PROFILES = Object.freeze({
  g19: Object.freeze({ dur: .13, freq: 2600, peak: .92, crackHz: 240, crackEndHz: 70 }),
  mp5: Object.freeze({ dur: .1, freq: 3000, peak: .8, crackHz: 280, crackEndHz: 90 }),
  m4: Object.freeze({ dur: .15, freq: 2100, peak: .98, crackHz: 240, crackEndHz: 70 }),
  ar47: Object.freeze({ dur: .18, freq: 1700, peak: .98, crackHz: 190, crackEndHz: 55 }),
  barrett: Object.freeze({ dur: .32, freq: 1300, peak: .98, crackHz: 150, crackEndHz: 45 }),
  pulse: Object.freeze({ dur: .18, freq: 3400, peak: .88, crackHz: 520, crackEndHz: 180 }),
  sucata: Object.freeze({ dur: .11, freq: 1600, peak: .76, crackHz: 320, crackEndHz: 130 }),
  shotgun: Object.freeze({ dur: .28, freq: 1100, peak: .98, crackHz: 175, crackEndHz: 50 }),
  lmg: Object.freeze({ dur: .13, freq: 1800, peak: .95, crackHz: 220, crackEndHz: 62 }),
});
export { audibleRangeFor };

/** Ganho da camada contínua do pulso ácido (equalizado — veredito #518). */
export const ACID_SURVIVAL_GAIN = .10;
// Volume do tiro pela distância: 1 na boca do cano → 0 no audibleRange,
// SEM piso audível infinito (além do alcance, silêncio de verdade).
export function shotVolumeFor(weapon = 'g19', distance = 0, silenced = false) {
  const audible = audibleRangeFor(weapon, silenced);
  const d = Math.max(0, Number(distance) || 0);
  if (d >= audible) return 0;
  return Math.pow(1 - d / audible, 1.35);
}

/**
 * Handler do PRIMEIRO gesto (pointerdown OU keydown) — follow-up do #538.
 *
 * `once: true` é por tipo de evento: sem um guard compartilhado, o handler
 * rodava no primeiro clique E na primeira tecla. Clicar SALTAR e depois
 * apertar WASD chamava playMusic('lobby') por cima da faixa do trem.
 * Aqui o desbloqueio acontece uma única vez, no primeiro gesto de qualquer
 * tipo; gestos seguintes são no-op e nunca sequestram a música da partida.
 *
 * A música do lobby também é independente do grafo WebAudio: se init()
 * lançar (ex.: limite de AudioContexts), o finally ainda desbloqueia e toca
 * o lobby. O erro não é propagado ao listener — startMatch chama init() de
 * novo e pode recuperar o grafo na entrada da partida.
 *
 * O aquecimento usa init({ ambience: false }): cria/retoma o AudioContext
 * sem anexar as camadas do mundo sob a música do lobby (vento/chuva +
 * convolver antes de existir partida). A ambiência entra no init() padrão
 * do startMatch/online.
 */
export function createFirstGestureAudioUnlock(audio) {
  let unlocked = false;
  return () => {
    if (unlocked) return false;
    unlocked = true;
    try {
      audio.init({ ambience: false });
      audio.resume();
    } catch {
      // Grafo indisponível neste gesto; a música abaixo não depende dele.
    } finally {
      // Auditoria playlist 2026-12-18: o primeiro gesto pode chegar DEPOIS
      // do startMatch (Espaço/Enter como primeiro gesto — o handler de
      // input foi registrado antes deste e já trocou p/ trem/mundo; ou
      // entrada enfileirada no boot, slot pendente). Nesse caso unlock()
      // retoma o slot da partida e o lobby NÃO pode sequestrar a sequência.
      // Lobby só assume quando nenhum slot de partida existe ainda.
      const slotAntes = audio.music.slot;
      audio.music.unlock();
      // Abertura na tela (Lucas, 2026-12-29: "com musica junto"): o toque
      // na abertura/PULAR é o primeiro gesto, mas o lobby não entra por
      // cima do filme. O desbloqueio fica feito; o main3d libera o lobby
      // no kr:opening-ended. Slot de partida/QG pendente segue intocado.
      const openingActive = (() => { try { return globalThis.__krOpeningActive === true; } catch { return false; } })();
      if (!openingActive && (!slotAntes || slotAntes === 'lobby')) audio.playMusic('lobby');
    }
    return true;
  };
}

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    // Fase 19 — mixagem persistida (KR_AUDIO_*): master + barramentos por
    // família. buses só existem após init(); setMix funciona antes (contrato
    // de estado headless) e é aplicado aos ganhos no init.
    this.mix = { ...DEFAULT_AUDIO_MIX };
    this.buses = null; // { sfx, world, ui } → master (criados no init)
    // Fase 18 — camadas contínuas de sobrevivência (contrato de estado
    // testável sem AudioContext: kind → { kind, intensity, startedAt }).
    this.survivalLayers = {};
    this.survivalNodes = {};   // kind → nós WebAudio p/ teardown com fade
    this.worldAmbience = { ...worldAudioProfile('CIGKV'), weather: 'clear', interior: false };
    // (sem loop legado aqui: o vento/chuva contínuos vivem SÓ no
    // AmbienceEngine — ver #startAmbient removido abaixo.)
    // Task 67 — motor de ambiência por mundo (headless-safe: estado funciona
    // sem AudioContext, grafo nasce no attach() durante o init).
    this.ambience = new AmbienceEngine(this.worldAmbience.world);
    // Música por mundo (KTD — "Kháirus the Dragon"): motor próprio
    // (HTMLAudioElement sob demanda, headless-safe — sem Audio no Node vira
    // só estado; os arquivos .mp3 vivem em assets/music/).
    this.music = new MusicEngine();
    this.zonePhase = { idx: 0, name: null };
    this._ambienceAttached = false;
    this._footstepSamples = new Map();
    this._footstepSampleCursor = new Map();
    this._footstepSamplesLoading = false;
  }
  #attachAmbience() {
    if (this._ambienceAttached || !this.ctx || !this.buses) return this._ambienceAttached;
    // Task 67 — ambiência viva entra no barramento 'world' (com envio wet de
    // SFX p/ o espaço do mundo — passos/tiros ecoam conforme o cenário).
    // É a ÚNICA fonte de vento/chuva contínuos: o loop legado de ruído
    // branco de #startAmbient (pré-F43) foi removido — ele duplicava o vento
    // do AmbienceEngine e, sem a música (.mp3 ausentes), era o "chiado"
    // ouvido ao vivo (ruído branco em loop, lowpass 900 Hz, ganho .26).
    this._ambienceAttached = this.ambience.attach(this.ctx, this.buses.world, this.buses.sfx) === true;
    return this._ambienceAttached;
  }
  /**
   * Inicializa o grafo WebAudio. Com `{ ambience: false }`, apenas aquece o
   * contexto/buses (primeiro gesto no lobby) sem ligar as camadas do mundo;
   * um init() padrão posterior (startMatch/online) anexa a ambiência no
   * mesmo contexto. A construção é transacional: se algo lançar no meio,
   * nenhum ctx parcial fica registrado e um init() futuro pode tentar de
   * novo, em vez de retornar cedo para sempre sobre um grafo quebrado.
   */
  init({ ambience = true } = {}) {
    if (this.ctx) {
      if (ambience) this.#attachAmbience();
      this.#loadFootstepSamples();
      this.music.unlock();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    let ctx = null;
    try {
      ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = this.mix.master;
      master.connect(ctx.destination);
      // Fase 19 — barramentos da mixagem: cada família de som desemboca num
      // canal com volume próprio (sliders do HUD) antes do master.
      const buses = {};
      for (const ch of ['sfx', 'world', 'ui']) {
        const g = ctx.createGain();
        g.gain.value = this.mix[ch];
        g.connect(master);
        buses[ch] = g;
      }
      this.ctx = ctx;
      this.master = master;
      this.buses = buses;
      this.#loadFootstepSamples();
      if (ambience) this.#attachAmbience();
      // Música por mundo (KTD): init() só roda a partir de um gesto do usuário
      // (startMatch) — o navegador já liberou áudio; retoma o slot pendente.
      this.music.unlock();
      return true;
    } catch (error) {
      this.ctx = null;
      this.master = null;
      this.buses = null;
      this._ambienceAttached = false;
      try { ctx?.close?.(); } catch { /* best-effort: contexto já inválido */ }
      throw error;
    }
  }
  resume() { this.ctx?.resume?.(); }

  // ---------- Música por mundo (KTD — "Kháirus the Dragon") ----------
  // Delegação fina p/ o MusicEngine (main3d não toca no motor direto).
  playMusic(slot) { return this.music.play(slot); }
  stopMusic() { return this.music.stop(); }
  toggleMusicMute() { return this.music.toggleMute(); }
  setMusicVolume(v) { return this.music.setVolume(v); }
  duckMusic(ms, factor) { return this.music.duckFor(ms, factor); } // voz do Marechal

  // ---------- Fase 19 — mixagem de volume (KR_AUDIO_*) ----------
  /**
   * Aplica mixagem parcial (0..1 por canal). Normaliza (clamp/defaults via
   * audiomix.js), funciona ANTES do init (contrato de estado headless) e AO
   * VIVO com ctx (ganhos aplicados direto — sliders já são contínuos).
   * @returns mixagem normalizada completa (cópia).
   */
  setMix(partial = {}) {
    this.mix = normalizeAudioMix(partial, this.mix);
    if (this.master) this.master.gain.value = this.mix.master;
    if (this.buses) for (const ch of Object.keys(this.buses)) this.buses[ch].gain.value = this.mix[ch];
    // Música por mundo (KTD): o slider GERAL também abaixa a música.
    this.music?.setMaster(this.mix.master);
    return { ...this.mix };
  }

  // barramento de saída de uma família de sons (fallback master p/ robustez)
  #bus(ch) { return this.buses?.[ch] ?? this.master; }

  // Samples são baixados/decodificados uma única vez e só usados para as quatro
  // superfícies com foley dedicado. Qualquer falha mantém o synth procedural.
  #loadFootstepSamples() {
    if (this._footstepSamplesLoading || !this.ctx
      || typeof this.ctx.decodeAudioData !== 'function' || typeof fetch !== 'function') return;
    this._footstepSamplesLoading = true;
    const context = this.ctx;
    for (const [surface, urls] of Object.entries(FOOTSTEP_SAMPLE_ASSETS)) {
      Promise.all(urls.map(async (url) => {
        try {
          const response = await fetch(url, { cache: 'force-cache' });
          if (!response.ok) return null;
          return await context.decodeAudioData(await response.arrayBuffer());
        } catch {
          return null;
        }
      })).then((buffers) => {
        if (this.ctx === context) this._footstepSamples.set(surface, buffers.filter(Boolean));
      }).catch(() => { /* fallback procedural já está disponível */ });
    }
  }

  #nextFootstepSample(surface) {
    const variants = this._footstepSamples.get(surface);
    if (!variants?.length) return null;
    const cursor = this._footstepSampleCursor.get(surface) ?? 0;
    this._footstepSampleCursor.set(surface, (cursor + 1) % variants.length);
    return variants[cursor % variants.length];
  }

  // Task 70 — cache por duração (ms): os 21 call sites usam poucas durações
  // constantes; sem cache cada passo recriava buffer + loop Math.random.
  #noiseCache = new Map();
  #noiseBuffer(dur = .5) {
    const key = Math.round(dur * 1000);
    let buf = this.#noiseCache.get(key);
    if (!buf) {
      if (this.#noiseCache.size > 24) this.#noiseCache.clear(); // durações são constantes — cap defensivo
      const sr = this.ctx.sampleRate;
      buf = this.ctx.createBuffer(1, sr * dur, sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.#noiseCache.set(key, buf);
    }
    return buf;
  }
  #env(gain, t0, attack, decay, peak = 1) {
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + attack + decay);
  }

  /** Troca a assinatura acústica do mundo sem reinicializar o AudioContext. */
  setWorldAmbience(worldId = 'CIGKV', { weather = 'clear', interior = false } = {}) {
    this.worldAmbience = { ...worldAudioProfile(worldId), weather, interior: !!interior };
    // Task 67 — o motor de ambiência (fauna/mar/fogo/urbano/reverb) segue a
    // troca de mundo; em headless (sem ctx) o estado já fica registrado.
    // O motor reconstrói as camadas sozinho quando há ctx (setWorld) — não
    // há mais loop legado p/ reiniciar aqui (ver #startAmbient removido).
    this.ambience?.setWorld(worldId, { weather, interior });
    return { ...this.worldAmbience };
  }

  // ---------- Task 67 — identidade sonora dos mundos (ambience3d.js) ----------
  /** Fase canônica do anel (0..4 — safeZone.js) → crossfade das camadas. */
  setZonePhase(idx = 0, name = null) {
    this.zonePhase = { idx: Math.max(0, Math.min(4, Math.floor(idx))), name };
    return this.ambience?.setPhase(this.zonePhase.idx);
  }

  /** Tick por frame: listener 3D, proximidade urbana e agenda de eventos. */
  ambienceTick(dt = 0, pos = {}) { return this.ambience?.tick(dt, pos); }

  // REMOVIDO (achado 3 do reteste ao vivo 2026-12-10 — "sem música, só
  // chiado"): #stopAmbient/#startAmbient — loop LEGADO (pré-F43) de vento +
  // chuva em ruído branco (2 s em loop, lowpass 900 Hz, ganho = perfil do
  // mundo, ex. .26 no CIGKV) ligado em init() e reiniciado a cada troca de
  // mundo. A Task 67 já entrega o MESMO vento/chuva no AmbienceEngine
  // (vento com corpo 320 Hz + uivo + chuva por clima, por mundo e por fase
  // do anel) — os dois loops rodavam EMPILHADOS no barramento 'world' desde
  // o startMatch. Sem os .mp3 da música p/ mascarar, o ruído branco
  // duplicado — sem corpo grave no falante do celular — era ouvido como
  // estática ("chiado"), não como vento. A música em si é inocente: o
  // MusicEngine marca o slot 'unavailable' em silêncio quando o arquivo
  // falta (worldMusic.js, sem retentativa) — ver teste chiado-sem-musica.
  // Não apagar o #noiseBuffer: os SFX de um tiro (bursts curtos) usam ele.

  // Saída do tiro: pan direcional (se o contexto tem StereoPanner) → bus sfx
  // (seco) + envio wet do mundo (eco por cenário — mesmo padrão dos passos).
  #shotOut(node, pan = 0) {
    const pn = (this.ctx.createStereoPanner && pan)
      ? this.ctx.createStereoPanner() : null;
    if (pn) {
      pn.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(pn);
      pn.connect(this.#bus('sfx'));
      if (this.ambience?.sfxWet) pn.connect(this.ambience.sfxWet);
    } else {
      node.connect(this.#bus('sfx'));
      if (this.ambience?.sfxWet) node.connect(this.ambience.sfxWet);
    }
  }

  // Tiro procedural por arma. Audível além do alcance de dano
  // (audibleRangeFor: pistola 70 m > 30, espingarda 95 > 40, fuzil 160 > 100),
  // com atenuação de volume E de brilho (lowpass fecha com a distância),
  // direção (pan −1..1) e eco do mundo via sfxWet. Retorna false fora do
  // alcance audível (corte real, sem piso de 8% eterno).
  shot(weapon = 'g19', distance = 0, pan = 0) {
    if (!this.ctx || !this.enabled) return false;
    const vol = shotVolumeFor(weapon, distance, false);
    if (vol <= 0) return false;
    const t = this.ctx.currentTime;
    const cfg = SHOT_PROFILES[weapon] ?? { dur: .13, freq: 2200, peak: .9, crackHz: 240, crackEndHz: 70 };
    const audible = audibleRangeFor(weapon, false);
    const dark = 1 - 0.55 * Math.min(1, Math.max(0, distance) / audible); // longe = abafado
    // corpo do tiro: burst de ruído filtrado
    const src = this.ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(cfg.dur * 2);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'lowpass'; bp.frequency.setValueAtTime(cfg.freq * dark, t);
    bp.frequency.exponentialRampToValueAtTime(140, t + cfg.dur);
    const g = this.ctx.createGain();
    this.#env(g, t, .002, cfg.dur, cfg.peak * vol);
    src.connect(bp); bp.connect(g); this.#shotOut(g, pan);
    src.start(t); src.stop(t + cfg.dur * 2 + .05);
    // crack inicial (timbre por arma)
    const osc = this.ctx.createOscillator();
    osc.type = 'square'; osc.frequency.setValueAtTime(cfg.crackHz, t);
    osc.frequency.exponentialRampToValueAtTime(cfg.crackEndHz, t + .06);
    const og = this.ctx.createGain();
    this.#env(og, t, .001, .06, .52 * vol); // crack legível no falante (veredito 2026-12-14)
    osc.connect(og); this.#shotOut(og, pan);
    osc.start(t); osc.stop(t + .1);
    return true;
  }

  // Fase 31 — tiro SILENCIADO (Silenciador no socket muzzle): "thump" abafado
  // dedicado — nada do crack/estalo do shot(). Camadas:
  //   1) thump grave (sine 120→48 Hz, decay curto) — o "pum" do supressor;
  //   2) sopro de gás (ruído lowpass 480→95 Hz) — sem conteúdo de agudos;
  //   3) ciclo da ação (2 cliques highpass curtos) — realismo mecânico.
  // Combate: alcance audível curto POR ARMA (silencedAudibleRange do
  // envelope: fuzil 55 m vs 160 m cru), corte real sem piso, pan + eco.
  shotSilenced(weapon = 'm4', distance = 0, pan = 0) {
    if (!this.ctx || !this.enabled) return false;
    const baseVol = shotVolumeFor(weapon, distance, true);
    if (baseVol <= 0) return false;
    const t = this.ctx.currentTime;
    const vol = baseVol * .85; // supressor abafa o timbre, não some do mix
    // 1) thump grave — assinatura do supressor
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + .1);
    const og = this.ctx.createGain();
    this.#env(og, t, .002, .11, .5 * vol);
    osc.connect(og); this.#shotOut(og, pan);
    osc.start(t); osc.stop(t + .18);
    // 2) sopro de gás abafado (lowpass agressivo — zero crack)
    const src = this.ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(.16);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = .5;
    lp.frequency.setValueAtTime(480, t);
    lp.frequency.exponentialRampToValueAtTime(95, t + .12);
    const g = this.ctx.createGain();
    this.#env(g, t, .003, .1, .42 * vol);
    src.connect(lp); lp.connect(g); this.#shotOut(g, pan);
    src.start(t); src.stop(t + .3);
    // 3) ação mecânica (bolt) — dois cliques curtos e secos
    [0.055, 0.095].forEach((off, i) => {
      const cl = this.ctx.createBufferSource();
      cl.buffer = this.#noiseBuffer(.03);
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 1800;
      const cg = this.ctx.createGain();
      this.#env(cg, t + off, .001, .022, (.16 - i * .05) * vol);
      cl.connect(hp); hp.connect(cg); this.#shotOut(cg, pan);
      cl.start(t + off); cl.stop(t + off + .08);
    });
    return true;
  }

  hit(head = false) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(head ? 1400 : 950, t);
    osc.frequency.exponentialRampToValueAtTime(head ? 900 : 650, t + .07);
    const g = this.ctx.createGain();
    this.#env(g, t, .001, .07, head ? .5 : .35);
    osc.connect(g); g.connect(this.#bus('sfx'));
    osc.start(t); osc.stop(t + .1);
  }

  hurt() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + .16);
    const g = this.ctx.createGain();
    this.#env(g, t, .004, .16, .4);
    osc.connect(g); g.connect(this.#bus('sfx'));
    osc.start(t); osc.stop(t + .2);
  }

  reload() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    [0, .12, .28].forEach((off, i) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.#noiseBuffer(.05);
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 2400;
      const g = this.ctx.createGain();
      this.#env(g, t + off, .002, .05, .25);
      src.connect(hp); hp.connect(g); g.connect(this.#bus('sfx'));
      src.start(t + off);
    });
  }

  pickup() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle'; osc.frequency.value = f;
      const g = this.ctx.createGain();
      this.#env(g, t + i * .07, .005, .1, .28);
      osc.connect(g); g.connect(this.#bus('sfx'));
      osc.start(t + i * .07); osc.stop(t + i * .07 + .15);
    });
  }

  ringWarn() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    [0, .25, .5].forEach(off => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = 520;
      const g = this.ctx.createGain();
      this.#env(g, t + off, .01, .2, .3);
      osc.connect(g); g.connect(this.#bus('ui'));
      osc.start(t + off); osc.stop(t + off + .3);
    });
  }

  heartbeat() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    [0, .18].forEach((off, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(70, t + off);
      osc.frequency.exponentialRampToValueAtTime(40, t + off + .1);
      const g = this.ctx.createGain();
      this.#env(g, t + off, .005, .12, i ? .35 : .5);
      osc.connect(g); g.connect(this.#bus('sfx'));
      osc.start(t + off); osc.stop(t + off + .2);
    });
  }

  stinger(win = false) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const notes = win ? [392, 494, 587, 784] : [330, 277, 220, 165];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = win ? 'triangle' : 'sawtooth';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      this.#env(g, t + i * .16, .01, .4, .3);
      osc.connect(g); g.connect(this.#bus('ui'));
      osc.start(t + i * .16); osc.stop(t + i * .16 + .5);
    });
  }

  ui() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square'; osc.frequency.value = 1200;
    const g = this.ctx.createGain();
    this.#env(g, t, .001, .04, .12);
    osc.connect(g); g.connect(this.#bus('ui'));
    osc.start(t); osc.stop(t + .06);
  }

  // ---------- Fase 4 — infiltração aérea + arremessáveis ----------

  // vento de queda: camada temporária intensificada (quanto mais perto do chão, mais forte)
  wind(on, intensity = .3) {
    if (!this.ctx) return;
    if (on && !this.windGain) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.#noiseBuffer(2); src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = .55;
      const g = this.ctx.createGain(); g.gain.value = 0;
      src.connect(bp); bp.connect(g); g.connect(this.#bus('world'));
      src.start();
      this.windGain = g;
    }
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(on ? intensity : 0, this.ctx.currentTime, .25);
      if (!on) { const old = this.windGain; setTimeout(() => old.disconnect?.(), 800); this.windGain = null; }
    }
  }

  // abertura do paraquedas (estalo + flap de tecido)
  chuteOpen() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(.25);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t);
    bp.frequency.exponentialRampToValueAtTime(300, t + .22);
    const g = this.ctx.createGain();
    this.#env(g, t, .01, .22, .5);
    src.connect(bp); bp.connect(g); g.connect(this.#bus('sfx'));
    src.start(t);
  }

  // aterrissagem (thud abafado)
  land() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + .12);
    const g = this.ctx.createGain();
    this.#env(g, t, .004, .14, .45);
    osc.connect(g); g.connect(this.#bus('sfx'));
    osc.start(t); osc.stop(t + .2);
  }

  // Fase 42 — PASSO (heel strike do gait.js): burst de ruído filtrado com
  // rolagem calcanhar→ponta. Disparado PELO cruzamento de fase da passada
  // (não por timer) → o áudio é cirúrgico em relação ao visual. Alternância
  // L/R via filtro sutil (calcanhar esquerdo ~780 Hz, direito ~660 Hz).
  // intensity 0..1 (velocidade do ator), distance em m (remotos: atenuação).
  // Task 69 — FOLEY de passos completo: a voz é calculada em footsteps3d.js
  // (pura/determinística); aqui só a renderização, defensiva camada a camada:
  // SCUFF (raspagem band-pass band→low) + THUMP (oscilador grave com pitch
  // drop — o corpo do impacto que faltava) + PAN estéreo (striques reais L/R
  // do jogador; bots espacializados). Mocks mínimos (F19) sem Oscillator/
  // StereoPanner degradam a camada ausente e seguem no-op seguros.
  step(intensity = .5, distance = 0, surface = this.worldAmbience.surface, { side = 'R', sprint = false, land = false, pan = null } = {}) {
    if (!this.ctx || !this.enabled) return;
    const v = stepVoice({ intensity, side, surface, sprint, land, distance, pan });
    const t = this.ctx.currentTime;
    // UM panner por passo — scuff e thump são o MESMO impacto (pan idêntico);
    // null quando o contexto não tem StereoPanner (mock F19 → bus direto).
    const pn = this.ctx.createStereoPanner
      ? this.ctx.createStereoPanner() : null;
    if (pn) pn.pan.value = v.pan;
    const out = (node) => {           // → pan (se houver) → barramento sfx + wet do mundo
      node.connect(pn ?? this.#bus('sfx'));
      if (pn) pn.connect(this.#bus('sfx'));
      // Task 67 — o passo entra no ESPAÇO do mundo (eco urbano/cânion, sala,
      // costa): envio wet calibrado por mundo no perfil de reverb do ambience3d.
      if (this.ambience?.sfxWet) (pn ?? node).connect(this.ambience.sfxWet);
      return pn;
    };
    this.#loadFootstepSamples();
    const sample = this.#nextFootstepSample(surface);
    if (sample) {
      const sampleSource = this.ctx.createBufferSource();
      sampleSource.buffer = sample;
      if (sampleSource.playbackRate) sampleSource.playbackRate.value = land ? .9 : sprint ? 1.04 : 1;
      const sampleGain = this.ctx.createGain();
      const sampleDuration = Math.max(.12, Math.min(.8, Number(sample.duration) || .6));
      this.#env(sampleGain, t, .003, sampleDuration - .003,
        Math.max(.006, Math.min(.85, v.peak * 1.65)));
      sampleSource.connect(sampleGain); out(sampleGain);
      sampleSource.start(t);
      return;
    }
    // SCUFF
    const src = this.ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(v.noiseAmt);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(v.bandHz, t);
    bp.frequency.exponentialRampToValueAtTime(v.bandEndHz, t + v.decay);
    const g = this.ctx.createGain();
    this.#env(g, t, .004, v.decay, Math.max(.015, v.peak));
    src.connect(bp); bp.connect(g); out(g);
    src.start(t);
    // THUMP — sem Oscillator no contexto (mock) o scuff sozinho segue tocando
    const osc = this.ctx.createOscillator?.();
    if (osc) {
      const og = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(v.lowHz, t);
      osc.frequency.exponentialRampToValueAtTime(v.lowEndHz, t + v.decay);
      this.#env(og, t, .003, v.decay * .9, Math.max(.012, v.thumpPeak));
      osc.connect(og); out(og);
      osc.start(t); osc.stop(t + v.decay + .05);
    }
  }

  // arremesso da granada (whoosh curto)
  fragThrow() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(.14);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(1400, t);
    bp.frequency.exponentialRampToValueAtTime(500, t + .12);
    const g = this.ctx.createGain();
    this.#env(g, t, .01, .12, .3);
    src.connect(bp); bp.connect(g); g.connect(this.#bus('sfx'));
    src.start(t);
  }

  // detonação: sub-bass + corpo de ruído + metálico de estilhaços
  explosion(distance = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(.12, 1 - distance / 90);
    // sub-bass
    const sub = this.ctx.createOscillator();
    sub.type = 'sine'; sub.frequency.setValueAtTime(80, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + .4);
    const sg = this.ctx.createGain();
    this.#env(sg, t, .005, .42, .8 * vol);
    sub.connect(sg); sg.connect(this.#bus('sfx'));
    sub.start(t); sub.stop(t + .5);
    // corpo
    const src = this.ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(.7);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(120, t + .5);
    const g = this.ctx.createGain();
    this.#env(g, t, .003, .55, .75 * vol);
    src.connect(lp); lp.connect(g); g.connect(this.#bus('sfx'));
    src.start(t);
    // estilhaços (curtos pings metálicos decrescentes)
    for (let i = 0; i < 5; i++) {
      const off = .06 + i * .05;
      const ping = this.ctx.createOscillator();
      ping.type = 'triangle'; ping.frequency.value = 1800 + Math.random() * 2200;
      const pg = this.ctx.createGain();
      this.#env(pg, t + off, .001, .05, .1 * vol);
      ping.connect(pg); pg.connect(this.#bus('sfx'));
      ping.start(t + off); ping.stop(t + off + .08);
    }
  }

  // deploy da Gloo Wall (cristalização ascendente)
  gloo() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    [0, .07, .14].forEach((off, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300 + i * 260, t + off);
      osc.frequency.exponentialRampToValueAtTime(760 + i * 260, t + off + .1);
      const g = this.ctx.createGain();
      this.#env(g, t + off, .008, .12, .22);
      osc.connect(g); g.connect(this.#bus('sfx'));
      osc.start(t + off); osc.stop(t + off + .18);
    });
  }

  // ---------- Fase 25 — portas funcionais/destrutíveis ----------
  // dobradiça: ranger de serra (abrir sobe, fechar desce) + estalo do trinco
  // Fase 25.1 — material: 'wood' (padrão) range grave; 'metal' (hangar) range
  // metálico mais agudo com clangor de trinco pesado
  door(open = true, distance = 0, material = 'wood') {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(.1, .85 - distance / 60);
    const metal = material === 'metal';
    // ranger: sawtooth com vibrato curto (a folha acelera na dobradiça)
    const creak = this.ctx.createOscillator();
    creak.type = 'sawtooth';
    if (open) creak.frequency.setValueAtTime(metal ? 210 : 150, t);
    else creak.frequency.setValueAtTime(metal ? 380 : 310, t);
    creak.frequency.exponentialRampToValueAtTime(open ? (metal ? 420 : 330) : (metal ? 200 : 145), t + .3);
    const wob = this.ctx.createOscillator(); wob.frequency.value = 11;
    const wobG = this.ctx.createGain(); wobG.gain.value = 24;
    wob.connect(wobG); wobG.connect(creak.frequency);
    const cg = this.ctx.createGain();
    this.#env(cg, t, .03, .3, .16 * vol);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = metal ? 1800 : 1100; lp.Q.value = 2.2;
    creak.connect(lp); lp.connect(cg); cg.connect(this.#bus('sfx'));
    creak.start(t); creak.stop(t + .4); wob.start(t); wob.stop(t + .4);
    // estalo do trinco no fim do curso (fechar: mais seco)
    const latch = this.ctx.createBufferSource();
    latch.buffer = this.#noiseBuffer(.05);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 1800;
    const lg = this.ctx.createGain();
    this.#env(lg, t + (open ? .3 : .26), .001, .04, (open ? .18 : .3) * vol);
    latch.connect(hp); hp.connect(lg); lg.connect(this.#bus('sfx'));
    latch.start(t + (open ? .3 : .26));
  }

  // madeira ESTILHAÇANDO (trinca grave + lascas) — Fase 25.1: 'metal' (hangar)
  // amassa em vez de estilhaçar: clangor metálico + ring de chapa + baque pesado
  doorDown(distance = 0, material = 'wood') {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(.12, .95 - distance / 70);
    if (material === 'metal') {
      // clangor inicial: impacto de chapa (ruído passa-alta + ring de 3 parciais)
      const bang = this.ctx.createBufferSource();
      bang.buffer = this.#noiseBuffer(.3);
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 900;
      const bg = this.ctx.createGain();
      this.#env(bg, t, .002, .22, .7 * vol);
      bang.connect(hp); hp.connect(bg); bg.connect(this.#bus('sfx'));
      bang.start(t);
      [420, 630, 880].forEach((f, i) => {
        const ring = this.ctx.createOscillator();
        ring.type = 'triangle';
        ring.frequency.value = f * (1 + (i % 2) * .012);
        const rg = this.ctx.createGain();
        this.#env(rg, t + .01, .002, .55 - i * .12, .22 * vol);
        ring.connect(rg); rg.connect(this.#bus('sfx'));
        ring.start(t + .01); ring.stop(t + .7);
      });
      // amassados: 4 golpes metálicos surdos (a folha dobra antes de cair)
      [0, .09, .17, .28].forEach((off, i) => {
        const dent = this.ctx.createOscillator();
        dent.type = 'square';
        dent.frequency.setValueAtTime(300 - i * 45, t + off);
        dent.frequency.exponentialRampToValueAtTime(60, t + off + .07);
        const dg = this.ctx.createGain();
        this.#env(dg, t + off, .001, .07, .3 * vol);
        dent.connect(dg); dg.connect(this.#bus('sfx'));
        dent.start(t + off); dent.stop(t + off + .1);
      });
      // baque da chapa no chão (mais grave e longo que a madeira)
      const thudM = this.ctx.createOscillator();
      thudM.type = 'sine';
      thudM.frequency.setValueAtTime(72, t + .18);
      thudM.frequency.exponentialRampToValueAtTime(28, t + .55);
      const tgM = this.ctx.createGain();
      this.#env(tgM, t + .18, .01, .4, .5 * vol);
      thudM.connect(tgM); tgM.connect(this.#bus('sfx'));
      thudM.start(t + .18); thudM.stop(t + .6);
      return;
    }
    // trinca inicial: corpo de ruído médio-grave caindo (a folha cede)
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.#noiseBuffer(.4);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(950, t);
    bp.frequency.exponentialRampToValueAtTime(240, t + .35);
    bp.Q.value = .8;
    const cg = this.ctx.createGain();
    this.#env(cg, t, .004, .38, .8 * vol);
    crack.connect(bp); bp.connect(cg); cg.connect(this.#bus('sfx'));
    crack.start(t);
    // estalos secos (fibras rompendo): 3 transientes quadrados descendentes
    [0, .07, .13].forEach((off, i) => {
      const snap = this.ctx.createOscillator();
      snap.type = 'square';
      snap.frequency.setValueAtTime(230 - i * 55, t + off);
      snap.frequency.exponentialRampToValueAtTime(70, t + off + .05);
      const sg = this.ctx.createGain();
      this.#env(sg, t + off, .001, .05, .34 * vol);
      snap.connect(sg); sg.connect(this.#bus('sfx'));
      snap.start(t + off); snap.stop(t + off + .08);
    });
    // lascas voando: pings de madeira (triangle, 600–1900 Hz, aleatórios)
    for (let i = 0; i < 6; i++) {
      const off = .04 + Math.random() * .3;
      const chip = this.ctx.createOscillator();
      chip.type = 'triangle';
      chip.frequency.value = 600 + Math.random() * 1300;
      const chg = this.ctx.createGain();
      this.#env(chg, t + off, .001, .06, .12 * vol);
      chip.connect(chg); chg.connect(this.#bus('sfx'));
      chip.start(t + off); chip.stop(t + off + .09);
    }
    // baque das tábuas no chão (sub grave amortecido)
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(95, t + .12);
    thud.frequency.exponentialRampToValueAtTime(38, t + .4);
    const tg = this.ctx.createGain();
    this.#env(tg, t + .12, .006, .3, .5 * vol);
    thud.connect(tg); tg.connect(this.#bus('sfx'));
    thud.start(t + .12); thud.stop(t + .5);
  }

  // Fase 26 — VIDRO ESTILHAÇANDO: estalo agudo inicial (o painel cede),
  // cascata de cacos (pings triangle/dessintonizados caindo) + sopro de ruído
  // passa-alta (o "chhh" das lascas varrendo o chão). Sem baque grave — vidro
  // não pesa: a assinatura é BRILHANTE e rápida, contrasta com madeira/metal.
  windowDown(distance = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(.1, .8 - distance / 55);
    // estalo do painel cedendo: transiente quadrado agudo curtíssimo
    const snap = this.ctx.createOscillator();
    snap.type = 'square';
    snap.frequency.setValueAtTime(1750, t);
    snap.frequency.exponentialRampToValueAtTime(520, t + .05);
    const sg = this.ctx.createGain();
    this.#env(sg, t, .001, .05, .5 * vol);
    snap.connect(sg); sg.connect(this.#bus('sfx'));
    snap.start(t); snap.stop(t + .08);
    // cascata de cacos: 9 pings brilhantes dessintonizados (queda ~0,5 s)
    for (let i = 0; i < 9; i++) {
      const off = .02 + Math.random() * .42;
      const shard = this.ctx.createOscillator();
      shard.type = 'triangle';
      shard.frequency.value = 1900 + Math.random() * 2600;
      const shg = this.ctx.createGain();
      this.#env(shg, t + off, .001, .07, .13 * vol);
      shard.connect(shg); shg.connect(this.#bus('sfx'));
      shard.start(t + off); shard.stop(t + off + .1);
    }
    // sopro das lascas no chão: ruído passa-alta com decay rápido
    const spray = this.ctx.createBufferSource();
    spray.buffer = this.#noiseBuffer(.45);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 3400;
    const spg = this.ctx.createGain();
    this.#env(spg, t + .02, .01, .42, .3 * vol);
    spray.connect(hp); hp.connect(spg); spg.connect(this.#bus('sfx'));
    spray.start(t + .02);
    // ring cristalino residual (a janela "assobia" meio segundo após quebrar)
    const ring = this.ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.value = 3150;
    const rg = this.ctx.createGain();
    this.#env(rg, t + .06, .01, .5, .06 * vol);
    ring.connect(rg); rg.connect(this.#bus('sfx'));
    ring.start(t + .06); ring.stop(t + .62);
  }

  // ---------- Fase 18 — sobrevivências imersivas + game feel de abate ----------
  // Camadas CONTÍNUAS de áudio por hazard do mundo (tsunami/esporos/fumaça/
  // gravidade/ácido): cada camada é um pequeno grafo WebAudio criado no start e
  // desvanecido no stop (setTargetAtTime) — identidade sonora POR MUNDO em
  // vez do ringWarn genérico. Sem ctx (headless/testes) tudo é no-op, mas o
  // CONTRATO de estado (survivalLayers) continua registrado p/ verificação.
  // Assinaturas curtas (hazardStinger/killConfirm/knockTick) fecham o game
  // feel: o jogador OUVE o que ameaça e CONFIRMA o que abate.

  // perfis de mixagem por hazard (ganho alvo da camada contínua) — Fase 42:
  // lava sai; esporos (W2) e fumaça (W3) entram com identidade própria.
  // Ácido equalizado no veredito Lucas #518: .24 → .10 (era highpass puro
  // em 3,6 kHz somando ao chiado da camada ambiente de chuva).
  #SURVIVAL_GAIN = { tsunami: .5, spore: .32, smoke: .44, gravity: .3, acid: ACID_SURVIVAL_GAIN };

  /**
   * Liga/desliga a camada contínua de um hazard.
   * @param {'tsunami'|'spore'|'smoke'|'gravity'|'acid'} kind
   * @param {boolean} on
   * @param {{ intensity?: number, duration?: number }} opts
   *   intensity escala o ganho (0..1+); duration (s) agenda auto-off (hazard
   *   curto como a chuva ácida) — só agenda com ctx real (sem timer headless).
   */
  survival(kind, on = true, { intensity = 1, duration = 0 } = {}) {
    if (on) this.survivalLayers[kind] = { kind, intensity, startedAt: Date.now() };
    else delete this.survivalLayers[kind];
    if (!this.ctx || !this.enabled) return;
    if (on && !this.survivalNodes[kind]) {
      const t = this.ctx.currentTime;
      const base = (this.#SURVIVAL_GAIN[kind] ?? .3) * Math.max(0, intensity);
      const mkGain = (target) => {
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.setTargetAtTime(target, t, .7); // fade-in ~2 s
        g.connect(this.#bus('world'));
        return g;
      };
      const mkNoise = () => {
        const src = this.ctx.createBufferSource();
        src.buffer = this.#noiseBuffer(3); src.loop = true;
        return src;
      };
      const nodes = [], gains = [];
      if (kind === 'tsunami') {
        // rumble grave + rush de água modulado (massa d'água se aproximando)
        const rSrc = mkNoise();
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 95; lp.Q.value = .5;
        const rG = mkGain(base * .8);
        rSrc.connect(lp); lp.connect(rG); rSrc.start();
        const wSrc = mkNoise();
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 560; bp.Q.value = .45;
        const wG = mkGain(base * .34);
        const lfo = this.ctx.createOscillator(); lfo.frequency.value = .18;
        const lfoG = this.ctx.createGain(); lfoG.gain.value = base * .18;
        lfo.connect(lfoG); lfoG.connect(wG.gain);
        wSrc.connect(bp); bp.connect(wG); wSrc.start(); lfo.start();
        nodes.push(rSrc, wSrc, lfo); gains.push(rG, wG);
      } else if (kind === 'spore') {
        // Fase 42 — W2 "Emboscada Verde": sopro de selva (ruído médio com LFO
        // lento) + zumbido orgânico de esporos (trêmulo agudo dissonante)
        const wSrc = mkNoise();
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = .55;
        const wG = mkGain(base * .6);
        const lfo = this.ctx.createOscillator(); lfo.frequency.value = .13;
        const lfoG = this.ctx.createGain(); lfoG.gain.value = base * .22;
        lfo.connect(lfoG); lfoG.connect(wG.gain);
        wSrc.connect(bp); bp.connect(wG); wSrc.start(); lfo.start();
        const hum = this.ctx.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 233.1;
        const hG = mkGain(base * .14);
        const tre = this.ctx.createOscillator(); tre.frequency.value = 3.1;
        const treG = this.ctx.createGain(); treG.gain.value = base * .1;
        tre.connect(treG); treG.connect(hG.gain);
        hum.connect(hG); hum.start(); tre.start();
        nodes.push(wSrc, lfo, hum, tre); gains.push(wG, hG);
      } else if (kind === 'smoke') {
        // Fase 42 — W3 "Assassino Silencioso": sub abafado (pressão da fumaça)
        // + crepitar grave (ruído lowpass com tremolo curto)
        const sub = this.ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(41, t);
        const sG = mkGain(base * .8);
        sub.connect(sG); sub.start();
        const cSrc = mkNoise();
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 210; lp.Q.value = .8;
        const cG = mkGain(base * .45);
        const trem = this.ctx.createOscillator(); trem.frequency.value = 5.3;
        const tremG = this.ctx.createGain(); tremG.gain.value = base * .2;
        trem.connect(tremG); tremG.connect(cG.gain);
        cSrc.connect(lp); lp.connect(cG); cSrc.start(); trem.start();
        nodes.push(sub, cSrc, trem); gains.push(sG, cG);
      } else if (kind === 'gravity') {
        // hum etéreo: par detunado (batimento) + shimmer alto em tremolo
        const o1 = this.ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 110;
        const o2 = this.ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 113.7;
        const hG = mkGain(base * .8);
        o1.connect(hG); o2.connect(hG); o1.start(); o2.start();
        const sh = this.ctx.createOscillator(); sh.type = 'sine'; sh.frequency.value = 660;
        const shG = mkGain(base * .12);
        const tre = this.ctx.createOscillator(); tre.frequency.value = 2.4;
        const treG = this.ctx.createGain(); treG.gain.value = base * .1;
        tre.connect(treG); treG.connect(shG.gain);
        sh.connect(shG); sh.start(); tre.start();
        nodes.push(o1, o2, sh, tre); gains.push(hG, shG);
      } else if (kind === 'acid') {
        // Pulso de chuva ácida EQUALIZADO (veredito Lucas #518): antes era
        // highpass puro em 3,6 kHz a .24 — chiado agudo por cima da camada
        // ambiente. Agora: corpo grave (lowpass 1,1 kHz) + patter estreito
        // baixo com respiro lento, no mesmo vocabulário do RAIN_EQ.
        const n = mkNoise();
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = .5;
        const nG = mkGain(base * .8);
        n.connect(lp); lp.connect(nG); n.start();
        const p = mkNoise();
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.4;
        const pG = mkGain(base * .25);
        const lfo = this.ctx.createOscillator(); lfo.frequency.value = .09;
        const lfoG = this.ctx.createGain(); lfoG.gain.value = base * .08;
        lfo.connect(lfoG); lfoG.connect(pG.gain);
        p.connect(bp); bp.connect(pG); p.start(); lfo.start();
        nodes.push(n, p, lfo); gains.push(nG, pG);
      }
      this.survivalNodes[kind] = { nodes, gains };
      if (duration > 0) {
        // hazard curto: auto-off programado (áudio real apenas)
        setTimeout(() => { if (this.survivalLayers[kind]) this.survival(kind, false); }, duration * 1000);
      }
    } else if (!on && this.survivalNodes[kind]) {
      // fade-out e teardown (nós param sozinhos; desconexão tardia segura)
      const t = this.ctx.currentTime;
      const { nodes, gains } = this.survivalNodes[kind];
      for (const g of gains) g.gain.setTargetAtTime(0, t, .45);
      setTimeout(() => {
        for (const n of nodes) { try { n.stop?.(); } catch { /* já parado */ } try { n.disconnect?.(); } catch { /* já solto */ } }
        for (const g of gains) { try { g.disconnect?.(); } catch { /* já solto */ } }
      }, 1600);
      delete this.survivalNodes[kind];
    }
  }

  /** Mata TODAS as camadas de sobrevivência (fim de partida/espectador sai). */
  stopAllSurvival() {
    for (const kind of Object.keys(this.survivalLayers)) this.survival(kind, false);
  }

  // ---------- Fase 26 — ZU derailment (rumble/crash/alarme/tinnitus) ----------
  // Estado testável headless (sem AudioContext): flags persistem mesmo sem ctx.

  // ---------- Fase 70 — REALISMO DA VIAGEM do ZU (FX puros de zuRideFx) ----------
  // Estado testável headless: flags persistem mesmo sem AudioContext.

  /** CLACK-DUPLO no junta do trilho (velocidade normalizada → volume). */
  railClack(intensity = .5) {
    this.lastRailClack = { intensity, at: Date.now() };
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    // duplo tick metálico (bogie dianteiro/traseiro sobre o mesmo junta)
    for (const [dt0, f0, f1, pk] of [[0, 1900, 700, .34], [.045, 1500, 520, .22]]) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.#noiseBuffer(.07);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(f0, t + dt0);
      bp.frequency.exponentialRampToValueAtTime(f1, t + dt0 + .06);
      const g = this.ctx.createGain();
      this.#env(g, t + dt0, .003, .06, Math.max(.02, pk * Math.max(.25, intensity)));
      src.connect(bp); bp.connect(g); g.connect(this.#bus('sfx'));
      src.start(t + dt0);
    }
  }

  /** Apito de partida do comboio (acorde de dois tons com vibrato curto). */
  trainWhistle() {
    this.lastTrainWhistle = { at: Date.now() };
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    for (const f of [622, 830]) { // acorde dó#/sol# — assinatura do ZU
      const osc = this.ctx.createOscillator?.();
      if (!osc) return;
      osc.type = 'sine'; osc.frequency.value = f;
      const g = this.ctx.createGain();
      this.#env(g, t, .06, .85, .11);
      const vib = this.ctx.createOscillator?.();
      if (vib) {
        vib.frequency.value = 5.5;
        const vg = this.ctx.createGain(); vg.gain.value = 4;
        vib.connect(vg); vg.connect(osc.frequency);
        vib.start(t); vib.stop(t + .95);
      }
      osc.connect(g); g.connect(this.#bus('sfx'));
      osc.start(t); osc.stop(t + .95);
    }
  }

  /** Hiss do freio pneumático na chegada (swell de ruído agudo ~0,9 s). */
  brakeHiss() {
    this.lastBrakeHiss = { at: Date.now() };
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(.9);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(.15, t + .12);
    g.gain.exponentialRampToValueAtTime(.0001, t + .85);
    src.connect(hp); hp.connect(g); g.connect(this.#bus('sfx'));
    src.start(t);
  }

  /**
   * Rotor do veículo de extração ancorado na posição real (Lucas
   * 2026-12-22 drone; 2026-12-26 Apache em Arukheea): loop contínuo
   * enquanto há veículo em canal — ruído de pá com batida (chop) + corpo
   * grave do motor, ganho/pan pela distância e direção do veículo mais
   * próximo, carga (lift) força o motor. Perfil puro por veículo em
   * extraction3d.rotorProfileFor (Apache: batida grave/lenta, alcance
   * maior); aqui só a síntese. Headless-safe: estado registrado mesmo
   * sem AudioContext.
   */
  droneRotor({ on = true, distance = 0, pan = 0, load = 1, vehicle = 'drone' } = {}) {
    const profile = on ? rotorProfileFor(vehicle, distance, load) : { gain: 0, chopHz: 0, bodyHz: 0, audible: false };
    this.droneRotorState = on && profile.audible
      ? { distance, pan, load, vehicle, ...profile }
      : null;
    if (!this.droneRotorState) {
      if (this.droneRotorNodes) {
        const n = this.droneRotorNodes;
        this.droneRotorNodes = null;
        try {
          n.g.gain.exponentialRampToValueAtTime(.0001, this.ctx.currentTime + .5);
          setTimeout(() => { try { n.src.stop(); n.lfo.stop(); n.body.stop(); } catch { /* já parado */ } }, 600);
        } catch { /* teardown best-effort */ }
      }
      return this.droneRotorState;
    }
    if (!this.ctx || !this.enabled) return this.droneRotorState;
    if (!this.droneRotorNodes) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.#noiseBuffer(1.7); src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 640; bp.Q.value = .55;
      const chop = this.ctx.createGain(); chop.gain.value = .65;
      const lfo = this.ctx.createOscillator(); lfo.type = 'sine';
      lfo.frequency.value = profile.chopHz;
      const lfoG = this.ctx.createGain(); lfoG.gain.value = .35;
      lfo.connect(lfoG); lfoG.connect(chop.gain);
      const body = this.ctx.createOscillator(); body.type = 'triangle';
      body.frequency.value = profile.bodyHz;
      const bodyG = this.ctx.createGain(); bodyG.gain.value = .5;
      const g = this.ctx.createGain(); g.gain.value = .0001;
      const pn = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      src.connect(bp); bp.connect(chop); chop.connect(g);
      body.connect(bodyG); bodyG.connect(g);
      if (pn) { g.connect(pn); pn.connect(this.#bus('world')); } else g.connect(this.#bus('world'));
      src.start(); lfo.start(); body.start();
      this.droneRotorNodes = { src, lfo, body, g, pn, bp };
    }
    const n = this.droneRotorNodes;
    const t = this.ctx.currentTime;
    n.g.gain.setTargetAtTime(Math.max(.0001, profile.gain * .5), t, .12);
    n.lfo.frequency.setTargetAtTime(profile.chopHz, t, .15);
    n.body.frequency.setTargetAtTime(profile.bodyHz, t, .15);
    // Apache: banda mais grave (aeronave pesada); drone: banda histórica.
    n.bp.frequency.setTargetAtTime(
      (vehicle === 'apache' ? 300 : 520) + (vehicle === 'apache' ? 150 : 260) * Math.min(1.3, load), t, .15);
    if (n.pn) n.pn.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, .1);
    return this.droneRotorState;
  }

  /** Rumble contínuo do trem em alta velocidade (ruído grave + LFO de trilho). */
  trainRumble(on = true, intensity = .5) {
    this.trainRumbleOn = on ? { intensity } : null;
    if (on) {
      if (this.trainRumbleNodes || !this.ctx || !this.enabled) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.#noiseBuffer(1.5); src.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 110; lp.Q.value = .7;
      const g = this.ctx.createGain(); g.gain.value = .0001;
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 5.2; // clack do trilho
      const lfoG = this.ctx.createGain(); lfoG.gain.value = .06 * intensity;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      src.connect(lp); lp.connect(g); g.connect(this.#bus('world'));
      g.gain.exponentialRampToValueAtTime(Math.max(.001, .24 * intensity), this.ctx.currentTime + .6);
      src.start(); lfo.start();
      this.trainRumbleNodes = { src, lfo, g };
    } else if (this.trainRumbleNodes) {
      const { src, lfo, g } = this.trainRumbleNodes;
      this.trainRumbleNodes = null;
      try {
        g.gain.exponentialRampToValueAtTime(.0001, this.ctx.currentTime + .8);
        setTimeout(() => { try { src.stop(); lfo.stop(); } catch { /* já parado */ } }, 900);
      } catch { /* teardown best-effort */ }
    }
  }

  /** Colisão metálica do descarrilo: burst de ruído + parciais inarmônicos. */
  metalCrash(distance = 0) {
    this.lastMetalCrash = { distance, at: Date.now() };
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const att = Math.max(.25, 1 - distance / 120); // atenuação por distância
    const src = this.ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(.9);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .8;
    const g = this.ctx.createGain();
    this.#env(g, t, .005, .85, .9 * att);
    src.connect(bp); bp.connect(g); g.connect(this.#bus('sfx'));
    src.start(t);
    // parciais metálicos (clamp de vagão + trilho estalando)
    for (const [f, dur] of [[196, .9], [311, .6], [523, .35], [1244, .18]]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f * (1 + (Math.random() - .5) * .02);
      const og = this.ctx.createGain();
      this.#env(og, t, .004, dur, .16 * att);
      o.connect(og); og.connect(this.#bus('sfx'));
      o.start(t); o.stop(t + dur + .1);
    }
  }

  /** Sirene de alarme pós-derail (loop dois-tons; ligar/desligar). */
  alarmSiren(on = true) {
    this.alarmSirenOn = on ? { startedAt: Date.now() } : null;
    if (on) {
      if (this.alarmNodes || !this.ctx || !this.enabled) return;
      const o = this.ctx.createOscillator();
      o.type = 'square'; o.frequency.value = 660;
      const lfo = this.ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = .9;
      const lfoG = this.ctx.createGain(); lfoG.gain.value = 190;
      lfo.connect(lfoG); lfoG.connect(o.frequency);
      const g = this.ctx.createGain(); g.gain.value = .0001;
      g.gain.exponentialRampToValueAtTime(.05, this.ctx.currentTime + .5);
      o.connect(g); g.connect(this.#bus('world'));
      o.start(); lfo.start();
      this.alarmNodes = { o, lfo, g };
    } else if (this.alarmNodes) {
      const { o, lfo, g } = this.alarmNodes;
      this.alarmNodes = null;
      try {
        g.gain.exponentialRampToValueAtTime(.0001, this.ctx.currentTime + .6);
        setTimeout(() => { try { o.stop(); lfo.stop(); } catch { /* já parado */ } }, 700);
      } catch { /* teardown best-effort */ }
    }
  }

  /** Sirene da contagem final do resgate (últimos 10 s; nós próprios). */
  rescueSiren(on = true) {
    this.rescueSirenOn = !!on;
    if (on) {
      if (this.rescueSirenNodes || !this.ctx || !this.enabled) return;
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = 740;
      const lfo = this.ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = .65;
      const lfoG = this.ctx.createGain(); lfoG.gain.value = 180;
      lfo.connect(lfoG); lfoG.connect(o.frequency);
      const g = this.ctx.createGain(); g.gain.value = .0001;
      g.gain.exponentialRampToValueAtTime(.035, this.ctx.currentTime + .25);
      o.connect(g); g.connect(this.#bus('ui'));
      o.start(); lfo.start();
      this.rescueSirenNodes = { o, lfo, g };
    } else if (this.rescueSirenNodes) {
      const { o, lfo, g } = this.rescueSirenNodes;
      this.rescueSirenNodes = null;
      try {
        g.gain.exponentialRampToValueAtTime(.0001, this.ctx.currentTime + .3);
        setTimeout(() => { try { o.stop(); lfo.stop(); } catch { /* já parado */ } }, 400);
      } catch { /* teardown best-effort */ }
    }
  }

  /** Tinnitus pós-explosão: seno agudo decrescente (dano auditivo temporário). */
  tinnitus(duration = 2.5) {
    this.lastTinnitus = { duration, at: Date.now() };
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = 3180;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(.055, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(.5, duration));
    o.connect(g); g.connect(this.#bus('sfx'));
    o.start(t); o.stop(t + Math.max(.5, duration) + .1);
  }

  /** Alerta de ENTRADA de hazard — assinatura curta distinta por mundo. */
  hazardStinger(kind = 'tsunami') {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const tone = (type, f0, f1, at, dur, peak, off = 0) => {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t + off);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + off + dur);
      const g = this.ctx.createGain();
      this.#env(g, t + off, at, dur, peak);
      osc.connect(g); g.connect(this.#bus('ui'));
      osc.start(t + off); osc.stop(t + off + dur + .1);
    };
    const noise = (f0, f1, dur, peak, type = 'bandpass', off = 0) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.#noiseBuffer(dur * 2);
      const bp = this.ctx.createBiquadFilter();
      bp.type = type;
      bp.frequency.setValueAtTime(f0, t + off);
      bp.frequency.exponentialRampToValueAtTime(f1, t + off + dur);
      const g = this.ctx.createGain();
      this.#env(g, t + off, .01, dur, peak);
      src.connect(bp); bp.connect(g); g.connect(this.#bus('ui'));
      src.start(t + off); src.stop(t + off + dur * 2 + .05);
    };
    switch (kind) {
      case 'tsunami': // sirene de maremoto: dois dias descendo
        tone('sawtooth', 196, 98, .02, .9, .3);
        tone('sawtooth', 199, 100, .02, .9, .18, .02); // detune — batimento
        break;
      case 'spore': // Fase 42 — W2: sopro verde descendo + zumbido orgânico curto
        noise(900, 260, .55, .26, 'bandpass');
        tone('triangle', 233.1, 180.2, .02, .5, .16);
        break;
      case 'smoke': // Fase 42 — W3: alarme abafado duplo (o assassino silencioso)
        tone('sine', 110, 84, .01, .45, .42);
        tone('sine', 110, 84, .01, .45, .32, .28);
        noise(400, 120, .6, .2, 'lowpass');
        break;
      case 'gravity': // glissando INVERTIDO — o mundo de cabeça pra baixo
        tone('sine', 220, 880, .01, .55, .26);
        tone('sine', 227, 908, .01, .55, .18, .03);
        break;
      case 'acid': // duplo patter corrosivo equalizado (sem highpass gritante — #518)
        noise(2400, 1600, .16, .14, 'bandpass');
        noise(2400, 1600, .16, .10, 'bandpass', .22);
        break;
      default: tone('sine', 520, 520, .01, .2, .3);
    }
  }

  /** Confirmação de abate (estilo battle royale: tick seco; headshot pinga). */
  killConfirm(head = false) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const notes = head ? [[1180, 0], [1760, .07]] : [[720, 0], [540, .05]];
    notes.forEach(([f, off], i) => {
      const osc = this.ctx.createOscillator();
      osc.type = head ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(f, t + off);
      osc.frequency.exponentialRampToValueAtTime(f * .82, t + off + .05);
      const g = this.ctx.createGain();
      this.#env(g, t + off, .001, .05, i ? .32 : .26);
      osc.connect(g); g.connect(this.#bus('sfx'));
      osc.start(t + off); osc.stop(t + off + .09);
    });
  }

  /** Tick de nocaute (alvo derrubado — finalização disponível). */
  knockTick() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + .09);
    const g = this.ctx.createGain();
    this.#env(g, t, .002, .09, .3);
    osc.connect(g); g.connect(this.#bus('sfx'));
    osc.start(t); osc.stop(t + .12);
  }

  // ---------- Fase 9 — SFX de habilidade p/ remotos (assinatura por família) ----------
  // Cada família de habilidade tem uma assinatura sonora curta e distinta, com
  // atenuação por distância (o cast de um remoto soa mais baixo longe do jogador).
  ability(effect = 'speed', distance = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(.07, .9 - distance / 90);
    const tone = (type, f0, f1, at, dur, peak, off = 0) => {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t + off);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + off + dur);
      const g = this.ctx.createGain();
      this.#env(g, t + off, at, dur, peak * vol);
      osc.connect(g); g.connect(this.#bus('sfx'));
      osc.start(t + off); osc.stop(t + off + dur + .1);
    };
    const noise = (f0, f1, dur, peak, type = 'bandpass', off = 0) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.#noiseBuffer(dur * 2);
      const bp = this.ctx.createBiquadFilter();
      bp.type = type;
      bp.frequency.setValueAtTime(f0, t + off);
      bp.frequency.exponentialRampToValueAtTime(f1, t + off + dur);
      const g = this.ctx.createGain();
      this.#env(g, t + off, .01, dur, peak * vol);
      src.connect(bp); bp.connect(g); g.connect(this.#bus('sfx'));
      src.start(t + off); src.stop(t + off + dur * 2 + .05);
    };
    switch (effect) {
      case 'heal': // brilho ascendente (dupla nota suave)
        tone('sine', 520, 660, .01, .16, .3); tone('sine', 660, 880, .01, .2, .3, .1);
        break;
      case 'speed': // whoosh crescente
        noise(420, 2400, .3, .4);
        break;
      case 'dash': // whoosh curto e grave
        noise(1800, 300, .22, .45);
        break;
      case 'precision': // ping agudo único
        tone('triangle', 1760, 1760, .002, .12, .3);
        break;
      case 'damageReduction': // clank metálico grave
      case 'temporaryArmor':
        tone('square', 180, 140, .004, .14, .26);
        tone('triangle', 320, 300, .004, .1, .2, .02);
        break;
      case 'recon': // sonar (ping + eco)
        tone('sine', 880, 880, .004, .14, .32);
        tone('sine', 880, 880, .004, .12, .14, .16);
        break;
      case 'stun': // zap descendente
        tone('sawtooth', 1400, 120, .003, .18, .34);
        break;
      case 'concealment': // sopro abafado
        noise(900, 220, .34, .3, 'lowpass');
        break;
      case 'ringRead': // pulso do anel (dois tons graves)
      case 'ringForecast':
        tone('sine', 392, 392, .006, .12, .3); tone('sine', 294, 294, .006, .14, .3, .13);
        break;
      case 'terminalScan': // chirp digital
        tone('square', 980, 1960, .004, .1, .2);
        break;
      case 'ringResistance': // shimmer com corpo
        tone('triangle', 440, 620, .01, .2, .26); noise(600, 1400, .2, .16);
        break;
      default: tone('sine', 660, 660, .005, .1, .22);
    }
  }
}
