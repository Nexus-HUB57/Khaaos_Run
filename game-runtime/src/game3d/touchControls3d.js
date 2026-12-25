// Khaaos Run — comandos mobile estilo FreeFire (Lucas, 2026-12-15).
//
// Veredito no moto g(100): "no celular os comandos estão difíceis e a
// jogabilidade prejudicada... alguns comandos implicam no teclado?! Como
// acessar o F, O e E para usar os recursos???" Recurso preso a tecla é
// recurso INEXISTENTE no celular. Este módulo é a gramática pura (sem DOM,
// sem THREE) dos comandos de toque — testável headless e compartilhada por
// HUD (botões) e main3d (input da sim/rede):
//
//   · trocar de arma = tocar no painel da arma (alterna slot 1↔2);
//   · pegar/interagir = botão contextual grande que aparece junto do
//     objeto (o prompt vira botão; segurar revive/canaliza);
//   · saltar = botão dedicado grande; correr = joystick no limite
//     (HUD Packbag 2026-12-18: botão CORRER saiu da tela de combate);
//   · UM botão de postura: 1 toque agacha, 2 toques deita, toque de novo
//     levanta; deitado + movimento = rastejar (sim3d: input.prone);
//   · arrastar a câmera NUNCA atira: o lookPad só gira yaw/pitch e não
//     toca em fire (o disparo touch é só o botão de fogo; no desktop a
//     guarda é o dragFireGuard).
//
// O teclado continua funcionando no desktop — toque é equivalente, não
// substituto: cada tecla de ação tem um alvo de toque nomeado abaixo.

// Auditoria tecla → toque. `key` é a tecla do desktop (main3d.initInput);
// `touch` é o data-key do botão (index.html) ou o alvo tocável do HUD.
// Toda ação de gameplay precisa de uma linha aqui — teste trava a lista.
export const TOUCH_ACTIONS = Object.freeze([
  { action: 'move', key: 'WASD', touch: 'joystick', label: 'MOVER' },
  { action: 'look', key: 'MOUSE', touch: 'lookPad', label: 'OLHAR' },
  { action: 'fire', key: 'MOUSE', touch: 'fire', label: 'ATIRAR' },
  { action: 'ads', key: 'RMB', touch: 'ads', label: 'MIRA' },
  { action: 'sprint', key: 'SHIFT', touch: 'joystick', label: 'CORRER (joystick no limite)' },
  { action: 'jump', key: 'ESPAÇO', touch: 'jump', label: 'SALTAR' },
  { action: 'posture', key: 'C', touch: 'posture', label: 'POSTURA' },
  { action: 'reload', key: 'R', touch: 'reload', label: 'RECARREGAR' },
  { action: 'interact', key: 'E', touch: 'interact', label: 'PEGAR' },
  { action: 'ability', key: 'Q', touch: 'ability', label: 'HABILIDADE' },
  { action: 'medkit', key: 'H', touch: 'medkit', label: 'KIT' },
  { action: 'eat', key: 'N', touch: 'eat', label: 'COMER' },
  { action: 'drink', key: 'B', touch: 'drink', label: 'BEBER' },
  { action: 'throw', key: 'G', touch: 'throw', label: 'GRANADA' },
  { action: 'gloo', key: 'F', touch: 'gloo', label: 'GLOO' },
  { action: 'weapon', key: '1/2', touch: 'weaponPanel', label: 'ARMA' },
  { action: 'map', key: 'M', touch: 'mapBtn', label: 'MAPA' },
  { action: 'view', key: 'V', touch: 'viewBtn', label: 'VISTA' },
]);

export const POSTURES = Object.freeze(['stand', 'crouch', 'prone']);
export const POSTURE_LABEL = Object.freeze({
  stand: 'EM PÉ', crouch: 'AGACHADO', prone: 'DEITADO · RASTEJAR',
});
// Janela do toque duplo: 900 ms (decisão do Lucas, 2026-12-16 — a
// janela de 380 ms fazia o 2º toque em escala humana virar "levantar"
// em vez de "deitar" no G100). Toque parado (>900 ms) levanta.
export const POSTURE_DOUBLE_TAP_MS = 900;

// Botão único de postura (pedido literal do Lucas): um clique agacha,
// dois deita, deitado se movimentar é rastejar; toque de novo levanta.
// O primeiro toque responde NA HORA (agacha já) — nada de esperar a
// janela do duplo para o comando existir; o segundo toque rápido só
// aprofunda p/ deitado. Agachado há mais que a janela, o próximo toque
// levanta (e um segundo toque rápido a partir daí agacha→deita de novo,
// pela mesma regra). Determinístico: o tempo entra por parâmetro.
export function createPostureButton({ doubleTapMs = POSTURE_DOUBLE_TAP_MS } = {}) {
  let posture = 'stand';
  let lastTapAt = -Infinity;
  return {
    get posture() { return posture; },
    tap(now = 0) {
      const quick = now - lastTapAt <= doubleTapMs;
      if (posture === 'stand') posture = 'crouch';
      else if (posture === 'crouch') posture = quick ? 'prone' : 'stand';
      else posture = 'stand'; // deitado: toque levanta
      lastTapAt = now;
      return posture;
    },
    // Teclado (C) e estados forçados (queda, nocaute) sincronizam aqui
    // para o botão nunca mentir sobre a postura real do ator.
    set(next) {
      if (POSTURES.includes(next)) posture = next;
      return posture;
    },
    reset() { posture = 'stand'; lastTapAt = -Infinity; return posture; },
  };
}

// Postura → flags do input da sim/rede (mesma gramática jogador/bots/
// servidor: stepActorMovement lê crouch/prone; predição e sala idem).
export function postureInput(posture) {
  return { crouch: posture === 'crouch', prone: posture === 'prone' };
}

// Tocar no painel da arma alterna o slot (1↔2). Sem segunda arma, o
// toque não faz nada (null) — o HUD sinaliza "sem arma secundária".
export function weaponSlotForTap(activeSlot, slots = {}) {
  const order = [1, 2, 3, 4].filter((slot) => slots[slot]);
  if (order.length < 2) return null;
  return order[(order.indexOf(activeSlot) + 1) % order.length];
}

// Texto do botão contextual de coleta/interação. No toque o prompt É o
// botão: verbo grande e óbvio, sem "[E]" de teclado. No desktop o
// contrato antigo ([E] ...) permanece bit a bit.
export function interactPromptText(verb, detail = '', { touch = false, hold = false } = {}) {
  const tail = detail ? ` ${detail}` : '';
  if (!touch) return `[E] ${hold ? 'SEGURE para ' : ''}${verb.charAt(0).toUpperCase()}${verb.slice(1)}${tail}`;
  return `${hold ? 'SEGURE' : 'TOQUE'} · ${verb.toUpperCase()}${tail}`;
}
