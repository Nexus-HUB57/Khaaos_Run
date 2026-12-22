/**
 * War'I — política de abandono por desconexão.
 *
 * Auditoria War'I/PackBack (docs/AUDITORIA_WARI, revisão 2026-10-30):
 * `lastSeenAt` era atualizado, mas nenhum reaper retirava o jogador
 * desconectado — ele ocupava vaga no lobby, travava o all-ready e, vivo
 * na partida, bloqueava a condição de vitória para sempre.
 *
 * Contrato:
 * - Desconexão abre uma janela de graça de 60 s para reconexão (`resume`
 *   restaura socket, PackBack e estado; ver RoomManager.resumeRoom).
 * - Vencida a graça, o abandono é definitivo: no lobby/countdown o
 *   operativo sai da sala (vaga e host são liberados); na partida ele é
 *   eliminado por ABANDONO e sai da conta de vivos/vitória.
 * - Salas de campanha ficam fora: a inscrição é irrevogável, o avatar
 *   permanece no Ring e o cutoff de avaliação encerra o ring no prazo.
 *
 * A decisão é pura e testável; o RoomManager apenas aplica o efeito.
 * `lastSeenAt` aqui é o instante da desconexão (onDisconnect o carimba),
 * nunca o último movimento — jogador conectado e parado não abandona.
 */

export const DISCONNECT_GRACE_MS = 60_000;

export interface AbandonmentCandidate {
  isConnected: boolean;
  /** Instante da desconexão (ms epoch), carimbado em onDisconnect. */
  lastSeenAt: number;
}

export function isAbandoned(
  player: AbandonmentCandidate,
  now: number,
  graceMs: number = DISCONNECT_GRACE_MS,
): boolean {
  if (player.isConnected) return false;
  if (!Number.isFinite(player.lastSeenAt) || !Number.isFinite(now)) return false;
  return now - player.lastSeenAt >= graceMs;
}
