// Arrasto-disparo (desktop, pointer lock) — separa "arrastar para olhar"
// de "segurar para atirar" sem adicionar latência ao tiro intencional.
//
// Causa (gate visual 2026-12-13): mousedown esquerdo colocava fire=true
// imediatamente e segurar para arrastar a câmera virava rajada
// (munição 15→8 só girando a câmera em Barburhen).
//
// Decisão de sensação (documentada para revisão no merge): opção (c) —
// o tiro começa IMEDIATAMENTE no mousedown (latência zero para quem
// clica para atirar); se o movimento acumulado do mouse passar do
// limiar dentro da janela inicial, o gesto é reclassificado como
// arrasto de olhar: fire é cortado e suprimido até soltar o botão.
// Gasto máximo de um arrasto = tiros da janela inicial; arrasto de
// olhar nunca vira rajada. Passada a janela sem arrasto, segurar
// continua atirando enquanto mira (modelo desktop intencional).
// Touch não passa por aqui (lookPad/botões já são separados).

export const DRAG_FIRE_WINDOW_MS = 150;
export const DRAG_FIRE_THRESHOLD_PX = 90;

export function createDragFireGuard({
  windowMs = DRAG_FIRE_WINDOW_MS,
  thresholdPx = DRAG_FIRE_THRESHOLD_PX,
} = {}) {
  let downAt = null; // timestamp do mousedown (botão 0, pointer travado)
  let movedPx = 0; // movimento acumulado dentro da janela
  let suppressed = false; // gesto reclassificado como arrasto de olhar

  return {
    // mousedown botão 0 com pointer lock: tiro imediato, começa a vigiar.
    pointerDown(now) {
      downAt = now;
      movedPx = 0;
      suppressed = false;
      return true; // fire = true
    },
    // mousemove com botão segurado. Retorna true se o tiro deve ser
    // cortado agora (arrasto detectado); false nos demais casos.
    pointerMove(movementX, movementY, now) {
      if (downAt === null || suppressed) return false;
      if (now - downAt > windowMs) return false; // janela passou: é mira atirando
      movedPx += Math.hypot(movementX || 0, movementY || 0);
      if (movedPx > thresholdPx) {
        suppressed = true;
        return true; // cortar fire e suprimir até soltar
      }
      return false;
    },
    // mouseup botão 0: libera tudo; próximo clique começa do zero.
    pointerUp() {
      downAt = null;
      movedPx = 0;
      suppressed = false;
      return false; // fire = false
    },
    // Perda/relock do pointer: nenhum estado de tiro atravessa o lock.
    reset() {
      downAt = null;
      movedPx = 0;
      suppressed = false;
    },
    get suppressed() { return suppressed; },
    get tracking() { return downAt !== null; },
  };
}
