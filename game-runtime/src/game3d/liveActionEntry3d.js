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
// Arukheea — spec em Docs/ZU_ARUKHEEA_DESEMBARQUE_NAVAL.md, spec_only). A cena é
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
    durationMs: 10000,
    skipAfterMs: 2000,
  },
  Barburhen: { worldId: 'Barburhen', enabled: false, title: 'BARBURHEN', subtitle: 'The ghost town is listening.', videoSrc: 'assets/video/barburhen-entry-live-action.mp4', posterSrc: 'assets/video/barburhen-entry-poster.jpg', videoApproved: false, voiceSrc: 'assets/voices/marshal-official-en.mp3', durationMs: 9000, skipAfterMs: 2000 },
  Priadus: { worldId: 'Priadus', enabled: false, title: 'PRIADUS', subtitle: 'The forest remembers every name.', videoSrc: 'assets/video/priadus-entry-live-action.mp4', posterSrc: 'assets/video/priadus-entry-poster.jpg', videoApproved: false, voiceSrc: 'assets/voices/ambassador-uryan-horks-official-en.mp3', durationMs: 9000, skipAfterMs: 2000 },
  Ckesalth: { worldId: 'Ckesalth', enabled: false, title: 'CKESALTH', subtitle: 'The desert keeps what it takes.', videoSrc: 'assets/video/ckesalth-entry-live-action.mp4', posterSrc: 'assets/video/ckesalth-entry-poster.jpg', videoApproved: false, voiceSrc: 'assets/voices/marshal-official-en.mp3', durationMs: 9000, skipAfterMs: 2000 },
  Arukheea: { worldId: 'Arukheea', enabled: false, title: 'ARUKHEEA', subtitle: 'No one leaves the island unheard.', videoSrc: 'assets/video/arukheea-entry-live-action.mp4', posterSrc: 'assets/video/arukheea-entry-poster.jpg', videoApproved: false, voiceSrc: 'assets/voices/king-krapulla-official-en.mp3', durationMs: 13000, skipAfterMs: 2000, specOnly: true, specDoc: 'Docs/ZU_ARUKHEEA_DESEMBARQUE_NAVAL.md' },
};

export function liveActionSceneFor(scenarioId) {
  return LIVE_ACTION_SCENES[scenarioId] ?? null;
}

// Primeira entrada no mundo assiste inteira; nas seguintes, toque para
// pular após os primeiros segundos (proposta do orquestrador na spec;
// Lucas decide — a constante mora aqui para virar decisão de um lugar só).
export function liveActionSkipAfterMs(scene, seenCount) {
  if (!scene) return 0;
  return seenCount > 0 ? scene.skipAfterMs : scene.durationMs;
}

export function shouldShowLiveAction({ scenarioId, search = '' } = {}) {
  const scene = liveActionSceneFor(scenarioId);
  if (!scene?.enabled) return false;
  try {
    if (new URLSearchParams(search).get('liveaction') === 'off') return false;
  } catch { /* search inválida não bloqueia a cena */ }
  return true;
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
.kr-live-action .kr-la-skip{position:relative;margin-top:10px;min-height:48px;padding:10px 22px;border:1px solid rgba(140,220,255,.7);border-radius:999px;background:rgba(4,18,30,.72);color:#eaf6ff;font-size:16px}
.kr-live-action .kr-la-skip[hidden]{display:none}
`;

export function showLiveActionEntry({
  scenarioId,
  doc = document,
  storage = globalThis.localStorage,
  location = globalThis.location,
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
  AudioCtor = globalThis.Audio,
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
  root.dataset.mode = scene.videoApproved ? 'video' : 'fallback-voice';

  if (scene.videoApproved) {
    const video = doc.createElement('video');
    video.src = scene.videoSrc;
    video.poster = scene.posterSrc;
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.setAttribute?.('playsinline', '');
    root.appendChild(video);
    video.play?.()?.catch?.(() => { root.dataset.mode = 'fallback-voice'; });
  }

  for (const pos of ['top', 'bottom']) {
    const bar = doc.createElement('div');
    bar.className = `kr-la-bars ${pos}`;
    root.appendChild(bar);
  }
  const title = doc.createElement('h1');
  title.textContent = scene.title;
  root.appendChild(title);
  const subtitle = doc.createElement('p');
  subtitle.textContent = scene.subtitle;
  root.appendChild(subtitle);
  const skip = doc.createElement('button');
  skip.type = 'button';
  skip.className = 'kr-la-skip';
  skip.textContent = 'PULAR ▸';
  skip.hidden = true;
  root.appendChild(skip);
  doc.body.appendChild(root);

  // Voz do Caos (inglês oficial) por cima do cartão/cena. O startMatch
  // nasce de um gesto do jogador, então o play é permitido; qualquer
  // recusa do navegador é silenciosa — a cena nunca trava o boot.
  let voice = null;
  try {
    if (AudioCtor && scene.voiceSrc) {
      voice = new AudioCtor(scene.voiceSrc);
      voice.volume = 0.85;
      voice.play?.()?.catch?.(() => {});
    }
  } catch { voice = null; }

  let closed = false;
  let endTimer = null;
  let skipTimer = null;
  const close = () => {
    if (closed) return;
    closed = true;
    if (endTimer) clearTimeoutFn(endTimer);
    if (skipTimer) clearTimeoutFn(skipTimer);
    try { voice?.pause?.(); } catch { /* best-effort */ }
    root.remove?.();
    try {
      const next = readSeen(storage);
      next[scene.worldId] = (Number(next[scene.worldId] ?? 0) || 0) + 1;
      storage?.setItem(LIVE_ACTION_SEEN_KEY, JSON.stringify(next));
    } catch { /* storage cheio/indisponível não bloqueia o jogo */ }
  };

  const skipAfter = liveActionSkipAfterMs(scene, seenCount);
  if (skipAfter < scene.durationMs) {
    skipTimer = setTimeoutFn(() => { skip.hidden = false; }, skipAfter);
  }
  skip.addEventListener?.('click', close);
  root.addEventListener?.('click', () => { if (!skip.hidden) close(); });
  endTimer = setTimeoutFn(close, scene.durationMs);

  return { scene, seenCount, close, root };
}
