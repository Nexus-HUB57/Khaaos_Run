# Música por mundo — arquivos de áudio (KTD)

Esta pasta recebe os 9 arquivos `.mp3` da trilha do jogo (playlist
"Kháirus 'KTD'", rapper KTD). Os nove arquivos com os nomes esperados abaixo
já estão versionados no repositório. Os novos instrumentais candidatos,
listados no fim deste README, são assets separados e não substituem esses
arquivos nem alteram o contrato slot → arquivo:

| Slot | Arquivo esperado | Faixa |
|---|---|---|
| Lobby | `lobby-six-names-rebuilt-soul.mp3` | Six Names, Rebuilt Soul |
| CIGKV | `cigkv-pressure-speaks.mp3` | Pressure Speaks |
| Barburhen | `barburhen-fire-in-the-flood.mp3` | Fire in the Flood |
| Priadus | `priadus-the-dragon-sleeps.mp3` | The Dragon Sleeps |
| Ckesalth | `ckesalth-golden-scars.mp3` | Golden Scars |
| Arukheea | `arukheea-no-more-quiet-cries.mp3` | No More Quiet Cries |
| Trem do Zu | `train-no-one-saved-me-a-seat.mp3` | No One Saved Me a Seat |
| Ring final | `final-the-dragon-remembers.mp3` | The Dragon Remembers |
| Vitória | `victory-you-came-back-when-i-won.mp3` | You Came Back When I Won |

Formato dos arquivos esperados: `.mp3` estéreo, 44,1 kHz. O player aplica loop;
verifique início/fim e transições em escuta. Se algum arquivo de slot estiver
ausente ou falhar ao carregar, o slot correspondente fica em silêncio e o jogo
segue normal.

Detalhes do sistema: `Docs/Musica_Por_Mundo_KTD.md`.


## Novos instrumentais originais KTD — candidatos separados (2026-12-14)

Nove novos MP3s foram adicionados como candidatos de avaliação em `Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md`. Eles usam nomes próprios e **não substituem** os nove arquivos esperados na tabela acima; o runtime ainda não os seleciona. Não são masters aprovados nem lançamentos. Consulte `khaaos-run-nine-candidate-manifest.json` nesta pasta para hashes, duração e proveniência técnica. A integração requer aprovação editorial, mapeamento e testes.
