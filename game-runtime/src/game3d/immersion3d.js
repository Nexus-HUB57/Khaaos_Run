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

// Voz do Marechal: grave (pitch no piso confiável do speechSynthesis),
// cadência lenta e pesada, volume máximo — autoridade, não entusiasmo.
// O "RUN!" final desce ainda mais: é a ordem que fecha o desembarque.
export const MARSHAL_VOICE = Object.freeze({
  lang: 'en-US',
  volume: 1,
  lines: Object.freeze([
    Object.freeze({ text: 'GO! GO! GO!', pitch: 0.3, rate: 0.78 }),
    Object.freeze({ text: 'RUN!', pitch: 0.2, rate: 0.68 }),
  ]),
});

// Preferência de voz do sistema: inglesa e grave/masculina quando o aparelho
// oferece; sem candidata, a voz padrão do aparelho com pitch/rate do Marechal.
const DEEP_VOICE_HINTS = ['david', 'daniel', 'george', 'james', 'male', 'deep', 'bass', 'christopher', 'eric', 'guy'];
const LIGHT_VOICE_HINTS = ['female', 'zira', 'samantha', 'victoria', 'karen', 'moira', 'fiona', 'veena'];

export function pickMarshalVoice(voices = []) {
  const list = [...voices].filter(Boolean);
  if (!list.length) return null;
  const score = (v) => {
    const name = String(v.name ?? '').toLowerCase();
    let s = 0;
    if (String(v.lang ?? '').toLowerCase().startsWith('en')) s += 4;
    if (DEEP_VOICE_HINTS.some((h) => name.includes(h))) s += 3;
    if (LIGHT_VOICE_HINTS.some((h) => name.includes(h))) s -= 3;
    if (v.default) s += 1;
    return s;
  };
  return list.sort((a, b) => score(b) - score(a))[0];
}

export function createMarshalVoice({
  synth = (typeof speechSynthesis !== 'undefined' ? speechSynthesis : null),
  Utterance = (typeof SpeechSynthesisUtterance !== 'undefined' ? SpeechSynthesisUtterance : null),
} = {}) {
  let spoken = false; // uma vez por partida — reset() na partida nova
  return Object.freeze({
    get spoken() { return spoken; },
    reset() { spoken = false; },
    /** Ordem de desembarque. Retorna true só se a voz realmente saiu. */
    go() {
      if (spoken || !synth || !Utterance) return false;
      try {
        const voice = pickMarshalVoice(synth.getVoices?.() ?? []);
        for (const line of MARSHAL_VOICE.lines) {
          const u = new Utterance(line.text);
          u.lang = MARSHAL_VOICE.lang;
          u.volume = MARSHAL_VOICE.volume;
          u.pitch = line.pitch;
          u.rate = line.rate;
          if (voice) u.voice = voice;
          synth.speak(u);
        }
        spoken = true;
        return true;
      } catch { return false; }
    },
  });
}
