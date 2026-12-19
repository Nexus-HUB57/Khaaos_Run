# Música por mundo — arquivos de áudio (KTD)

Os 9 slots musicais usam 15 arquivos `.mp3`: lobby, trem do Zu, ring final e vitória têm uma faixa cada; cada mundo tem sua sequência oficial de singles (Priadus com três; CIGKV, Barburhen, Ckesalth e Arukheea com dois — 1º single oficial demo v1 → 2º faixa sincronizada, decisão do Lucas em 2026-12-16). Os arquivos ativos e a ordem das playlists são:

| Slot | Arquivo(s) esperado(s) | Faixa(s) |
|---|---|---|
| Lobby | `lobby-six-names-rebuilt-soul.mp3` | Six Names, Rebuilt Soul |
| CIGKV | `cigkv-built-for-the-pressure-demo-v1.mp3` → `cigkv-pressure-speaks.mp3` | Built for the Pressure — Single 1 → Pressure Speaks — Single 2 |
| Barburhen | `barburhen-legacy-in-the-ruins-demo-v1.mp3` → `barburhen-fire-in-the-flood.mp3` | Legacy in the Ruins — Single 1 → Fire in the Flood — Single 2 |
| Priadus | `priadus-single-01-violet-trace.mp3` → `priadus-roots-in-the-dark.mp3` → `priadus-single-03-violet-trace.mp3` | Violet Trace — Single 1 → Roots in the Dark — Single 2 → Violet Trace — Single 3 |
| Ckesalth | `ckesalth-buried-not-broken-demo-v1.mp3` → `ckesalth-golden-scars.mp3` | Buried Not Broken — Single 1 → Golden Scars — Single 2 |
| Arukheea | `arukheea-only-one-left-standing-demo-v1.mp3` → `arukheea-no-more-quiet-cries.mp3` | Only One Left Standing — Single 1 → No More Quiet Cries — Single 2 |
| Trem do Zu | `train-no-one-saved-me-a-seat.mp3` | No One Saved Me a Seat |
| Ring final | `final-the-dragon-remembers.mp3` | The Dragon Remembers |
| Vitória | `victory-you-came-back-when-i-won.mp3` | You Came Back When I Won |

Formato: MP3 estéreo, 44,1 kHz. As faixas de slots simples repetem em loop. Nos mundos, o player reproduz a sequência de singles em ordem e recomeça do Single 1 enquanto o slot estiver ativo. As passagens completas duram de 4:00,300 (Ckesalth) a 7:30,638 (Priadus), abaixo do limite de 10 minutos informado para o Ring.

Se uma faixa da sequência estiver ausente ou falhar ao carregar, o motor pula para a próxima (sem silêncio e sem retentativa na sessão); o slot só fica `unavailable` se todas as faixas falharem, e o jogo segue normalmente. **Pendente:** pousar os quatro arquivos Single 1 demo v1 — hashes, tamanhos e durações registrados nos manifestos `*-official-single-sequence.json` deste diretório; ao pousarem, a sequência completa assume sem mudança de código. A faixa legada `priadus-the-dragon-sleeps.mp3` é preservada, mas não faz parte da playlist ativa.

Detalhes de seleção/runtime: [`../../../../Docs/Musica_Por_Mundo_KTD.md`](../../../../Docs/Musica_Por_Mundo_KTD.md). Aprovação, sequência, durações e hashes: manifestos `*-official-single-sequence.json` (um por mundo).

## Outros instrumentais candidatos KTD (2026-12-14)

O pacote histórico de nove instrumentais está catalogado em [`../../../../Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md`](../../../../Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md). `Roots in the Dark` foi aprovado como Single 2 de Priadus; os outros oito candidatos continuam separados e não substituem os slots do jogo.
