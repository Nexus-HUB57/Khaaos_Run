// Khaaos Run — imersão sonora/tátil (pedido do Lucas, 2026-12-18):
// "a música mais baixo para o jogador sentir o jogo... tiros disparados e
// recebimento de tiros tremendo o celular... no Zu uma voz no desembarque
// GO GO GO... RUN" + direção da voz: forte, imponente, de marechal,
// autoritária, intimidadora — comando de guerra, não locutor animado.
// Módulo injetável/headless-safe: vibração e voz são best-effort e nunca
// quebram o jogo onde a API não existe (desktop, navegador sem suporte).

export const HAPTICS_KEY = 'KR_HAPTICS';

// Padrões contidos: tiro próprio é um pulso curto de recuo; receber tiro é
// um golpe duplo mais longo e inconfundível. Throttle evita rajada automática
// virar vibração contínua (bateria/irritação): no máximo ~11 pulsos/s de tiro
// e 4 golpes/s recebidos, coalescendo o excedente.
export const HAPTIC_PATTERNS = Object.freeze({
  shot: Object.freeze([18]),
  hurt: Object.freeze([70, 40, 90]),
});
export const HAPTIC_THROTTLE_MS = Object.freeze({ shot: 90, hurt: 250 });

/** Setting de vibração: ligado por padrão; só '0'/'false'/'off' desliga. */
export function loadHapticsEnabled(storage = null) {
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const v = s?.getItem(HAPTICS_KEY);
    return !(v === '0' || v === 'false' || v === 'off');
  } catch { return true; }
}

export function createHaptics({
  vibrate = (pattern) => globalThis.navigator?.vibrate?.(pattern),
  now = () => Date.now(),
  enabled = true,
} = {}) {
  const last = { shot: -Infinity, hurt: -Infinity };
  const fire = (kind) => {
    if (!enabled) return false;
    const t = now();
    if (t - last[kind] < HAPTIC_THROTTLE_MS[kind]) return false;
    last[kind] = t;
    try { return vibrate([...HAPTIC_PATTERNS[kind]]) !== false; }
    catch { return false; }
  };
  return Object.freeze({
    shot: () => fire('shot'),
    hurt: () => fire('hurt'),
    get enabled() { return !!enabled; },
  });
}

// Voz oficial do Marechal no desembarque: "GO! GO! GO! … RUN!" produzida no
// timbre aprovado em Docs/A_Voz_Do_Caos_Vozes_Oficiais.md (referência
// marshal-official-en.mp3, #600) — substitui o speechSynthesis mecanizado
// do #595, reprovado por Lucas ("mecanizada/artificial", "nada amador").
// Arquivo leve (mono) em public/assets/voices/, preload best-effort na
// criação (não trava boot/Low: download assíncrono, erro = silêncio).
export const MARSHAL_VOICE = Object.freeze({
  lang: 'en-US',
  text: 'GO! GO! GO! … RUN!',
  src: 'assets/voices/marshal-go-go-go-run-en.mp3',
  volume: 1,
});

function defaultCreateVoicePlayer(src) {
  if (typeof Audio === 'undefined') return null;
  const el = new Audio(src);
  el.preload = 'auto';
  return el;
}

export function createMarshalVoice({
  createPlayer = defaultCreateVoicePlayer,
  src = MARSHAL_VOICE.src,
} = {}) {
  let spoken = false; // uma vez por partida — reset() na partida nova
  let player = null;
  try {
    player = createPlayer(src) ?? null;
    if (player) {
      player.preload = 'auto';
      player.volume = MARSHAL_VOICE.volume;
      player.load?.();
    }
  } catch { player = null; }
  return Object.freeze({
    get spoken() { return spoken; },
    reset() { spoken = false; },
    /** Ordem de desembarque. Retorna true só se a voz realmente saiu. */
    go() {
      if (spoken || !player) return false;
      try {
        player.currentTime = 0;
        const p = player.play?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        spoken = true;
        return true;
      } catch { return false; }
    },
  });
}
