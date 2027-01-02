// Khaaos Run — entrada live action por mundo (Lucas, 2026-12-19).
//
// Decisão: o Zu atual, com bonecos amadores sem realismo, estraga a
// entrada. A vitrine de chegada passa a ser uma cena padrão em live
// action por mundo, sem o jogador em cena como protagonista (grupo
// genérico de Zheers de costas/silhueta entra no refinamento de Lucas
// 2026-12-20: acidente do Zu + desembarque/salto) — cenas repetidas não são
// problema: ingressa uma vez por mundo, morreu Game Over. O que importa
// é da chegada para frente (Docs/Entrada_Live_Action_CIGKV.md).
//
// O que NÃO muda: o evento do Zu por ring e o transporte de cada mundo
// (trem CIGKV/Barburhen/Priadus; comboio Ckesalth; desembarque naval
// Arukheea — master aprovado integrado). A cena é
// ritual de chegada por cima da apresentação do transporte; a mecânica
// do ring começa no desembarque e nunca é bloqueada pela cena.
//
// Honestidade de fase: a primeira cena é a do CIGKV (cartão de visita).
// Lucas aprovou gerar 1 vídeo em 2026-12-19 22:36 BRT e refazê-lo em
// 2026-12-20 (acidente + Zheers desembarcando/saltando); o asset pousou
// em public/assets/video/cigkv-entry-live-action.mp4 (960×540, ~1,3 MB,
// sem áudio — a voz é a do Marechal por cima) com poster, e o manifesto
// declara `videoApproved: true`. Mundo sem asset aprovado segue no
// fallback oficial (cartão cinematográfico + Voz do Caos em inglês),
// nunca boneco provisório.
//
// Sem imports: mora no chunk leve game-bootstrap (como platformEntry3d)
// e é chamado pelo main3d no startMatch — mesmo padrão do boot3d, sem
// ciclo de packs novo.

export const LIVE_ACTION_SEEN_KEY = 'KR_LIVE_ACTION_SEEN_V1';

export const LIVE_ACTION_SCENES = {
  CIGKV: {
    worldId: 'CIGKV',
    enabled: true,
    title: 'CIGKV',
    subtitle: 'Khaaos Ville — the ring is open. Advance. Survive.',
    videoSrc: 'assets/video/cigkv-entry-live-action.mp4',
    posterSrc: 'assets/video/cigkv-entry-poster.jpg',
    videoApproved: true,
    voiceSrc: 'assets/voices/marshal-official-en.mp3',
    // Lucas, 2026-12-30 17:23 BRT: só a entrada live action COMPLETA
    // de 15 s no CIGKV — sem vagão depois dela, o jogo já nasce na
    // estação de desembarque. O asset aprovado tem 10 s; o player
    // estica o filme inteiro para os 15 s (playbackRate medido dos
    // metadados), sem congelar quadro nem inventar cena nova.
    durationMs: 15000,
    skipAfterMs: 15000,
  },
  // Barburhen 15 s: filme Zu existente (montagem 2026-12-28) aplicado
  // por ordem de Lucas 2027-01-02 ATRÁS de flag de preview
  // (?liveaction=preview): enabled/videoApproved seguem falsos até o
  // veredito dele no G100 — masters 720p abaixo do portão Full HD,
  // sem upscale, exceção de Arukheea não estendida. Renditions Rota D
  // (960x540/540x960/640x360, loudnorm -16 LUFS medido, faststart).
  Barburhen: {
    worldId: 'Barburhen', enabled: false, preview: true, title: 'BARBURHEN',
    subtitle: 'The ghost town is listening.',
    videoSrc: 'assets/video/barburhen-entry-live-action.mp4',
    posterSrc: 'assets/video/barburhen-entry-poster.jpg',
    videoApproved: false, voiceSrc: 'assets/voices/marshal-official-en.mp3',
    durationMs: 15000, skipAfterMs: 2000, audioInVideo: true,
    renditions: {
      landscape: 'assets/video/barburhen-entry-live-action.mp4',
      portrait: 'assets/video/barburhen-entry-live-action-portrait.mp4',
      low: 'assets/video/barburhen-entry-live-action-low.mp4',
    },
  },
  // Priadus 15 s: filme Zu existente (montagem 2026-12-28) aplicado
  // por ordem de Lucas 2027-01-02 ATRÁS de flag de preview
  // (?liveaction=preview): enabled/videoApproved seguem falsos até o
  // veredito dele no G100 — masters 720p abaixo do portão Full HD,
  // sem upscale, exceção de Arukheea não estendida. Renditions Rota D
  // (960x540/540x960/640x360, loudnorm -16 LUFS medido, faststart).
  Priadus: {
    worldId: 'Priadus', enabled: false, preview: true, title: 'PRIADUS',
    subtitle: 'The forest remembers every name.',
    videoSrc: 'assets/video/priadus-entry-live-action.mp4',
    posterSrc: 'assets/video/priadus-entry-poster.jpg',
    videoApproved: false, voiceSrc: 'assets/voices/ambassador-uryan-horks-official-en.mp3',
    durationMs: 15000, skipAfterMs: 2000, audioInVideo: true,
    renditions: {
      landscape: 'assets/video/priadus-entry-live-action.mp4',
      portrait: 'assets/video/priadus-entry-live-action-portrait.mp4',
      low: 'assets/video/priadus-entry-live-action-low.mp4',
    },
  },
  // Ckesalth 15 s: filme Zu existente (montagem 2026-12-28) aplicado
  // por ordem de Lucas 2027-01-02 ATRÁS de flag de preview
  // (?liveaction=preview): enabled/videoApproved seguem falsos até o
  // veredito dele no G100 — masters 720p abaixo do portão Full HD,
  // sem upscale, exceção de Arukheea não estendida. Renditions Rota D
  // (960x540/540x960/640x360, loudnorm -16 LUFS medido, faststart).
  Ckesalth: {
    worldId: 'Ckesalth', enabled: false, preview: true, title: 'CKESALTH',
    subtitle: 'The desert keeps what it takes.',
    videoSrc: 'assets/video/ckesalth-entry-live-action.mp4',
    posterSrc: 'assets/video/ckesalth-entry-poster.jpg',
    videoApproved: false, voiceSrc: 'assets/voices/marshal-official-en.mp3',
    durationMs: 15000, skipAfterMs: 2000, audioInVideo: true,
    renditions: {
      landscape: 'assets/video/ckesalth-entry-live-action.mp4',
      portrait: 'assets/video/ckesalth-entry-live-action-portrait.mp4',
      low: 'assets/video/ckesalth-entry-live-action-low.mp4',
    },
  },
  // Arukheea 15 s: master aprovado por Lucas em 2026-12-27
  // ("Extraordinário", paisagem favorita pelo close do Apache;
  // retrato v2 corrigido). Renditions codificadas sem upscale do
  // master 1248x704/720x1280, com dispensa nomeada do portão Full
  // HD só neste mundo. Veredito final no G100 após deploy.
  Arukheea: {
    worldId: 'Arukheea', enabled: true, title: 'ARUKHEEA', subtitle: 'No one leaves the island unheard.',
    videoSrc: 'assets/video/arukheea-entry-live-action.mp4',
    posterSrc: 'assets/video/arukheea-entry-poster.jpg',
    videoApproved: true, voiceSrc: 'assets/voices/king-krapulla-official-en.mp3',
    durationMs: 15000, skipAfterMs: 2000, specOnly: false,
    masterWaiver: 'arukheea-approved-master-1248x704-no-upscale',
    specDoc: 'Docs/ZU_ARUKHEEA_DESEMBARQUE_NAVAL.md',
    audioInVideo: true,
    captionsSrc: 'assets/video/arukheea-entry-captions.pt-BR.vtt',
    renditions: {
      landscape: 'assets/video/arukheea-entry-live-action.mp4',
      portrait: 'assets/video/arukheea-entry-live-action-portrait.mp4',
      low: 'assets/video/arukheea-entry-live-action-low.mp4',
    },
  },
};

// ---------- pipeline Rota D (vídeo/áudio, sem tocar cena/protocolo) ----------
// Codificação (scripts/encode-live-action.mjs): paisagem 960×540,
// retrato 540×960 (crop central seguro: rampa/praia no eixo), fraca
// 640×360; H.264 High@4.0, teto de bitrate G100, AAC 96k, loudnorm
// -16 LUFS/TP -1,5, moov na frente (+faststart) pra rede fraca.
export const LIVE_ACTION_PIPELINE = Object.freeze({
  cacheName: 'kr-live-action-v1',
  stallMs: Object.freeze({ fraca: 3500, media: 5000, boa: 6000 }),
  // Mix pensado pro alto-falante do G100: comando inteligível sobre o
  // coro (duck), grave da onda sem estourar, corte de som no
  // "algo errado" (13–15 s) preservado — nenhum fade inventado.
  mix: Object.freeze({
    master: 0.9, command: 1.0,
    ambience: 0.55, ambienceDucked: 0.18,
    music: 0.35, musicDucked: 0.12,
    wave: 0.5, wrongSilenceAmbience: 0.05,
    commandWindowMs: Object.freeze([10800, 12200]),
    wrongWindowMs: Object.freeze([13000, 15000]),
  }),
  // Legendas pt-BR alinhadas aos beats canônicos (zuLanding.js);
  // o arquivo .vtt servido carrega as mesmas cues.
  captions: Object.freeze({
    Barburhen: Object.freeze([
      Object.freeze({ fromMs: 500, toMs: 4000, text: '[war cries, acid rain on the train]' }),
      Object.freeze({ fromMs: 4500, toMs: 7500, text: '[brakes, sparks — the Zu]' }),
      Object.freeze({ fromMs: 8000, toMs: 11000, text: 'Go Go Go... Run!' }),
      Object.freeze({ fromMs: 11500, toMs: 15000, text: 'Welcome to Barburhen.' }),
    ]),
    Priadus: Object.freeze([
      Object.freeze({ fromMs: 500, toMs: 4000, text: '[war cries, fog in the jungle]' }),
      Object.freeze({ fromMs: 4500, toMs: 7500, text: '[gas leaking — masks on!]' }),
      Object.freeze({ fromMs: 8000, toMs: 11000, text: 'Go Go Go... Run!' }),
      Object.freeze({ fromMs: 11500, toMs: 15000, text: 'Welcome to Priadus.' }),
    ]),
    Ckesalth: Object.freeze([
      Object.freeze({ fromMs: 500, toMs: 4000, text: '[war cries, convoy in the desert]' }),
      Object.freeze({ fromMs: 4500, toMs: 7500, text: '[explosion — the Zu]' }),
      Object.freeze({ fromMs: 8000, toMs: 11000, text: 'Go Go Go... Run!' }),
      Object.freeze({ fromMs: 11500, toMs: 15000, text: 'Welcome to Ckesalth.' }),
    ]),
    Arukheea: Object.freeze([
      Object.freeze({ fromMs: 3000, toMs: 5000, text: '[gritos de guerra entre os barcos]' }),
      Object.freeze({ fromMs: 7000, toMs: 9000, text: '[colisão no recife — explosão]' }),
      Object.freeze({ fromMs: 11000, toMs: 12500, text: 'Go! Go! Go... Run!' }),
      Object.freeze({ fromMs: 13000, toMs: 15000, text: '[o som corta — algo errado]' }),
    ]),
  }),
});

export function liveActionNetworkTier(connection = {}) {
  const type = String(connection?.effectiveType ?? '').toLowerCase();
  const downlink = Number(connection?.downlink);
  if (connection?.saveData || type === 'slow-2g' || type === '2g'
    || (Number.isFinite(downlink) && downlink > 0 && downlink < 0.8)) return 'fraca';
  if (type === '3g' || (Number.isFinite(downlink) && downlink > 0 && downlink < 2.5)) return 'media';
  return 'boa';
}

// Rede fraca manda na rendition (640×360 progressivo); senão a
// orientação manda (retrato não sofre crop do cover em paisagem).
export function selectLiveActionRendition(scene, { width = 0, height = 0, connection = {} } = {}) {
  const tier = liveActionNetworkTier(connection);
  const renditions = scene?.renditions ?? {};
  if (tier === 'fraca' && renditions.low) return { id: 'low', src: renditions.low, tier };
  if (height > width && renditions.portrait) return { id: 'portrait', src: renditions.portrait, tier };
  return { id: 'landscape', src: renditions.landscape ?? scene?.videoSrc ?? null, tier };
}

export function liveActionCaptionAt(scene, atMs) {
  const cues = LIVE_ACTION_PIPELINE.captions[scene?.worldId] ?? [];
  return cues.find((cue) => atMs >= cue.fromMs && atMs < cue.toMs) ?? null;
}

export function liveActionMixGainsAt(scene, atMs) {
  const mix = LIVE_ACTION_PIPELINE.mix;
  const inWindow = ([from, to]) => atMs >= from && atMs < to;
  const ducked = scene?.worldId === 'Arukheea' && inWindow(mix.commandWindowMs);
  const wrong = scene?.worldId === 'Arukheea' && inWindow(mix.wrongWindowMs);
  return {
    master: mix.master,
    command: ducked ? mix.command : 0,
    ambience: wrong ? mix.wrongSilenceAmbience : (ducked ? mix.ambienceDucked : mix.ambience),
    music: wrong ? 0 : (ducked ? mix.musicDucked : mix.music),
    wave: wrong ? 0 : mix.wave,
  };
}

export function liveActionCacheKey(renditionSrc) {
  return `${LIVE_ACTION_PIPELINE.cacheName}:${renditionSrc}`;
}

export function liveActionSceneFor(scenarioId) {
  return LIVE_ACTION_SCENES[scenarioId] ?? null;
}

// Primeira entrada no mundo assiste inteira; nas seguintes, toque para
// pular após os primeiros segundos (proposta do orquestrador na spec;
// Lucas decide — a constante mora aqui para virar decisão de um lugar só).
export function liveActionSkipAfterMs(scene, seenCount) {
  if (!scene) return 0;
  if (scene.preview) return scene.skipAfterMs;
  return seenCount > 0 ? scene.skipAfterMs : scene.durationMs;
}

export function isLiveActionPreview({ scenarioId, search = '' } = {}) {
  const scene = liveActionSceneFor(scenarioId);
  if (!scene?.preview || scene.enabled) return false;
  try {
    return new URLSearchParams(search).get('liveaction') === 'preview';
  } catch { return false; }
}

export function shouldShowLiveAction({ scenarioId, search = '' } = {}) {
  const scene = liveActionSceneFor(scenarioId);
  if (!scene) return false;
  try {
    if (new URLSearchParams(search).get('liveaction') === 'off') return false;
  } catch { /* search inválida não bloqueia a cena */ }
  if (scene.enabled) return true;
  // Preview de prova (Lucas julga no G100): só com a flag explícita;
  // sem flag a entrada atual segue intacta (controle negativo).
  return isLiveActionPreview({ scenarioId, search });
}

function readSeen(storage) {
  try { return JSON.parse(storage?.getItem(LIVE_ACTION_SEEN_KEY) || '{}') ?? {}; } catch { return {}; }
}

const STYLE = `
.kr-live-action{position:fixed;inset:0;z-index:90;background:#04070c;color:#eaf6ff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:24px;box-sizing:border-box;font-family:inherit}
.kr-live-action video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.kr-live-action .kr-la-bars{position:absolute;left:0;right:0;height:9vh;background:#000;pointer-events:none}
.kr-live-action .kr-la-bars.top{top:0}.kr-live-action .kr-la-bars.bottom{bottom:0}
.kr-live-action h1{position:relative;margin:0;font-size:clamp(40px,11vw,96px);letter-spacing:.18em;text-shadow:0 0 24px rgba(64,196,255,.85),0 2px 0 #000}
.kr-live-action p{position:relative;margin:0;font-size:clamp(15px,4vw,22px);color:#bfe9ff;text-shadow:0 1px 0 #000}
.kr-live-action .kr-la-skip{position:absolute;right:14px;bottom:12px;min-height:44px;padding:8px 6px;border:0;background:transparent;color:rgba(234,246,255,.92);font-size:13px;letter-spacing:.14em;text-shadow:0 1px 3px #000}
.kr-live-action .kr-la-skip[hidden]{display:none}
.kr-live-action .kr-la-caption{position:relative;margin:0;max-width:min(92vw,720px);padding:6px 14px;border-radius:6px;background:rgba(0,0,0,.62);color:#fff;font-size:clamp(16px,4.4vw,24px);font-weight:600;text-shadow:0 1px 0 #000}
.kr-live-action .kr-la-caption[hidden]{display:none}
@media (orientation:portrait){.kr-live-action{padding:16px}.kr-live-action .kr-la-bars{height:6vh}}
`;

export function showLiveActionEntry({
  scenarioId,
  doc = document,
  storage = globalThis.localStorage,
  location = globalThis.location,
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
  AudioCtor = globalThis.Audio,
  viewport = null,
  connection = globalThis.navigator?.connection ?? {},
  cachesLike = globalThis.caches ?? null,
  fetchFn = globalThis.fetch ?? null,
  urlLike = globalThis.URL ?? null,
  onDone = null,
} = {}) {
  if (!shouldShowLiveAction({ scenarioId, search: location?.search ?? '' })) return null;
  const scene = liveActionSceneFor(scenarioId);
  const seen = readSeen(storage);
  const seenCount = Number(seen[scene.worldId] ?? 0) || 0;

  if (!doc.querySelector('#krLiveActionStyle')) {
    const style = doc.createElement('style');
    style.id = 'krLiveActionStyle';
    style.textContent = STYLE;
    (doc.head ?? doc.body)?.appendChild?.(style);
  }

  const root = doc.createElement('section');
  root.id = 'krLiveAction';
  root.className = 'kr-live-action';
  root.dataset.world = scene.worldId;
  const preview = isLiveActionPreview({ scenarioId, search: location?.search ?? '' });
  root.dataset.preview = preview ? '1' : '0';
  root.dataset.mode = (scene.videoApproved || preview) ? 'video' : 'fallback-voice';

  const view = viewport ?? {
    width: doc.defaultView?.innerWidth ?? globalThis.innerWidth ?? 0,
    height: doc.defaultView?.innerHeight ?? globalThis.innerHeight ?? 0,
  };
  const rendition = selectLiveActionRendition(scene, { ...view, connection });
  root.dataset.rendition = rendition.id;
  root.dataset.network = rendition.tier;

  let video = null;
  let voice = null;
  let stallTimer = null;
  let downgraded = false;
  const playVoice = () => {
    if (voice || !AudioCtor || !scene.voiceSrc) return;
    try {
      voice = new AudioCtor(scene.voiceSrc);
      voice.volume = 0.85;
      voice.play?.()?.catch?.(() => {});
    } catch { voice = null; }
  };
  const fallbackVoice = () => {
    root.dataset.mode = 'fallback-voice';
    if (video) video.hidden = true;
    playVoice();
    armClock();
  };
  // Relógio da cena só arma quando o filme realmente toca (igual à
  // abertura da plataforma): som bloqueado segura o quadro inicial e
  // o primeiro toque toca do início com som — sem relay, sem perder
  // a primeira fala, sem mensagem de som.
  let clockArmed = false;
  let skipEl = null;
  let closeFn = () => {};
  let endTimer = null;
  let skipTimer = null;
  let closed = false;
  const armClock = () => {
    if (clockArmed || closed) return;
    clockArmed = true;
    root.dataset.clock = 'armed';
    const skipAfter = liveActionSkipAfterMs(scene, seenCount);
    if (skipAfter < scene.durationMs) {
      skipTimer = setTimeoutFn(() => { if (skipEl) skipEl.hidden = false; }, skipAfter);
    }
    endTimer = setTimeoutFn(() => closeFn(), scene.durationMs);
  };

  if (scene.videoApproved || preview) {
    video = doc.createElement('video');
    video.src = rendition.src;
    video.poster = scene.posterSrc;
    video.autoplay = true;
    // Áudio mixado no vídeo (Arukheea): tenta com som — o startMatch
    // nasce de gesto do jogador. Recusa do navegador cai pra mudo +
    // Voz do Caos, nunca trava a cena.
    video.muted = !scene.audioInVideo;
    video.volume = LIVE_ACTION_PIPELINE.mix.master;
    video.playsInline = true;
    video.preload = rendition.tier === 'fraca' ? 'metadata' : 'auto';
    video.setAttribute?.('playsinline', '');
    if (scene.captionsSrc) {
      const track = doc.createElement('track');
      track.kind = 'captions';
      track.srclang = 'pt-BR';
      track.label = 'Português';
      track.src = scene.captionsSrc;
      track.default = true;
      video.appendChild?.(track);
    }
    root.appendChild(video);

    const armStall = () => {
      if (stallTimer) clearTimeoutFn(stallTimer);
      stallTimer = setTimeoutFn(() => {
        // Rede fraca: um downgrade pra rendition leve; persistindo,
        // cartão + voz. A cena nunca segura o ring esperando buffer.
        if (!downgraded && scene.renditions?.low && rendition.id !== 'low') {
          downgraded = true;
          root.dataset.rendition = 'low';
          video.src = scene.renditions.low;
          video.load?.();
          video.play?.()?.catch?.(() => fallbackVoice());
          armStall();
        } else fallbackVoice();
      }, LIVE_ACTION_PIPELINE.stallMs[rendition.tier]);
    };
    video.addEventListener?.('canplay', () => { if (stallTimer) clearTimeoutFn(stallTimer); });
    // Filme completo na duração da cena: asset mais curto que a cena
    // (CIGKV 10 s -> 15 s) toca inteiro em ritmo cinematográfico
    // medido, nunca congela no último quadro nem corta a chegada.
    video.addEventListener?.('loadedmetadata', () => {
      const assetMs = (Number(video.duration) || 0) * 1000;
      if (assetMs > 0 && assetMs < scene.durationMs) {
        try { video.playbackRate = Math.max(0.5, assetMs / scene.durationMs); } catch { /* ritmo padrão segue */ }
      }
    });
    video.addEventListener?.('error', fallbackVoice);
    armStall();

    // Cache versionado: hit troca a fonte antes do buffer mandar;
    // miss só grava em rede boa, depois da cena — nunca compete com
    // o stream em rede fraca nem bloqueia a entrada.
    if (cachesLike?.open && rendition.src) {
      cachesLike.open(LIVE_ACTION_PIPELINE.cacheName).then(async (cache) => {
        const hit = await cache.match?.(liveActionCacheKey(rendition.src));
        if (hit && urlLike?.createObjectURL) {
          root.dataset.cache = 'hit';
          video.src = urlLike.createObjectURL(await hit.blob());
        } else root.dataset.cache = 'miss';
      }).catch(() => { root.dataset.cache = 'indisponivel'; });
    }

    video.addEventListener?.('playing', armClock);
    const playResult = video.play?.();
    if (playResult?.catch) {
      playResult.catch(() => {
        if (scene.audioInVideo && !video.muted) {
          // Segura no quadro inicial: primeiro toque toca com som.
          try { video.pause?.(); video.currentTime = 0; } catch { /* poster segura */ }
          root.dataset.awaitingTap = '1';
        } else fallbackVoice();
      });
    } else if (!scene.audioInVideo) armClock();
    if (!scene.audioInVideo) playVoice();
  } else {
    playVoice();
  }

  // Fullscreen sem barras pretas (Lucas, 2026-12-30): o vídeo cobre a
  // tela inteira em retrato e paisagem; nada de letterbox por cima.
  const title = doc.createElement('h1');
  title.textContent = preview ? '' : scene.title;
  title.hidden = preview;
  root.appendChild(title);
  const subtitle = doc.createElement('p');
  subtitle.textContent = preview ? `${scene.title} — PREVIEW` : scene.subtitle;
  root.appendChild(subtitle);
  const caption = doc.createElement('p');
  caption.className = 'kr-la-caption';
  caption.hidden = true;
  root.appendChild(caption);
  if (video) {
    video.addEventListener?.('timeupdate', () => {
      const cue = liveActionCaptionAt(scene, (video.currentTime ?? 0) * 1000);
      caption.textContent = cue?.text ?? '';
      caption.hidden = !cue;
    });
  }
  const skip = doc.createElement('button');
  skip.type = 'button';
  skip.className = 'kr-la-skip';
  skip.textContent = 'SKIP';
  skip.hidden = true;
  skipEl = skip;
  root.appendChild(skip);
  doc.body.appendChild(root);

  const close = () => {
    if (closed) return;
    closed = true;
    if (endTimer) clearTimeoutFn(endTimer);
    if (skipTimer) clearTimeoutFn(skipTimer);
    if (stallTimer) clearTimeoutFn(stallTimer);
    try { voice?.pause?.(); } catch { /* best-effort */ }
    try { video?.pause?.(); } catch { /* best-effort */ }
    if ((scene.videoApproved || preview) && rendition.tier === 'boa' && cachesLike?.open && fetchFn && rendition.src) {
      // Grava pra próxima entrada ser instantânea; purga versões
      // antigas do cache. Best-effort total, fora do caminho do ring.
      cachesLike.open(LIVE_ACTION_PIPELINE.cacheName).then(async (cache) => {
        const response = await fetchFn(rendition.src);
        if (response?.ok) await cache.put?.(liveActionCacheKey(rendition.src), response);
        const names = await cachesLike.keys?.() ?? [];
        await Promise.all(names
          .filter((name) => name.startsWith('kr-live-action-') && name !== LIVE_ACTION_PIPELINE.cacheName)
          .map((name) => cachesLike.delete?.(name)));
      }).catch(() => {});
    }
    root.remove?.();
    try { onDone?.(); } catch { /* handover best-effort */ }
    try {
      if (preview) throw new Error('preview nao queima seen');
      const next = readSeen(storage);
      next[scene.worldId] = (Number(next[scene.worldId] ?? 0) || 0) + 1;
      storage?.setItem(LIVE_ACTION_SEEN_KEY, JSON.stringify(next));
    } catch { /* storage cheio/indisponível não bloqueia o jogo */ }
  };

  closeFn = close;
  skip.addEventListener?.('click', close);
  root.addEventListener?.('click', () => {
    if (root.dataset.awaitingTap === '1' && video) {
      root.dataset.awaitingTap = '0';
      video.muted = false;
      const r = video.play?.();
      if (r?.catch) r.catch(() => fallbackVoice()); else armClock();
      return;
    }
    if (!skip.hidden) close();
  });
  root.addEventListener?.('keydown', (event) => {
    if (!skip.hidden && ['Escape', 'Enter', ' '].includes(event?.key)) close();
  });
  if (!video) armClock();

  return { scene, seenCount, close, root, rendition };
}
