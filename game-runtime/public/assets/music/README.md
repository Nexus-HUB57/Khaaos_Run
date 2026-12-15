# Música por mundo — arquivos de áudio (KTD)

Os 9 slots musicais usam 11 arquivos `.mp3`: os outros oito slots têm uma faixa cada, e Priadus tem uma playlist oficial com três singles. Os arquivos ativos e a ordem da playlist são:

| Slot | Arquivo(s) esperado(s) | Faixa(s) |
|---|---|---|
| Lobby | `lobby-six-names-rebuilt-soul.mp3` | Six Names, Rebuilt Soul |
| CIGKV | `cigkv-pressure-speaks.mp3` | Pressure Speaks |
| Barburhen | `barburhen-fire-in-the-flood.mp3` | Fire in the Flood |
| Priadus | `priadus-single-01-violet-trace.mp3` → `priadus-roots-in-the-dark.mp3` → `priadus-single-03-violet-trace.mp3` | Violet Trace — Single 1 → Roots in the Dark — Single 2 → Violet Trace — Single 3 |
| Ckesalth | `ckesalth-golden-scars.mp3` | Golden Scars |
| Arukheea | `arukheea-no-more-quiet-cries.mp3` | No More Quiet Cries |
| Trem do Zu | `train-no-one-saved-me-a-seat.mp3` | No One Saved Me a Seat |
| Ring final | `final-the-dragon-remembers.mp3` | The Dragon Remembers |
| Vitória | `victory-you-came-back-when-i-won.mp3` | You Came Back When I Won |

Formato: MP3 estéreo, 44,1 kHz. As faixas de slots simples repetem em loop. Em Priadus, o player reproduz Single 1 → Single 2 → Single 3 e recomeça do Single 1 enquanto o slot estiver ativo. A passagem completa dura 7:30,638, abaixo do limite de 10 minutos informado para o Ring.

Se um arquivo ativo estiver ausente ou falhar ao carregar, o slot correspondente fica em silêncio (`unavailable`) e o jogo segue normalmente. A faixa legada `priadus-the-dragon-sleeps.mp3` é preservada, mas não faz parte da playlist ativa.

Detalhes de seleção/runtime: [`../../../../Docs/Musica_Por_Mundo_KTD.md`](../../../../Docs/Musica_Por_Mundo_KTD.md). Aprovação, sequência, durações e hashes: [`priadus-official-single-sequence.json`](priadus-official-single-sequence.json).

## Outros instrumentais candidatos KTD (2026-12-14)

O pacote histórico de nove instrumentais está catalogado em [`../../../../Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md`](../../../../Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md). `Roots in the Dark` foi aprovado como Single 2 de Priadus; os outros oito candidatos continuam separados e não substituem os slots do jogo. A sequência oficial de Priadus está no manifesto JSON acima.
