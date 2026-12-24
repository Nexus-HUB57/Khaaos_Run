# Khaaos Run — pacote de nove instrumentais KTD (cinco sincronizados, quatro candidatos)

**Status editorial:** Lucas Thomaz aprovou **Roots in the Dark** em 2026-12-14 como **Single 2** da sequência oficial de Priadus. Em 2026-12-24, com o veredito "apenas Priadus está correto" e "Todos os áudios estão prontos só precisam ser sincronizados", os 4 instrumentais de mundo (Pressure Forged, Fireline Oath, Golden Dust and Steel, Voices Through Stone) foram sincronizados como faixa de abertura dos seus mundos, seguidos do Single 2. Os outros quatro (site, War’I/Bankhaaos, Zu candidato, marketing) seguem aguardando revisão. Os instrumentais foram produzidos como composições originais inspiradas pela essência de KTD — perseverança, legado, boom-bap/old school, swing humano, bateria seca e baixo encorpado — sem intenção de reproduzir composições existentes.

## Faixas

| Uso | Título candidato | Arquivo em `game-runtime/public/assets/music/` |
|---|---|---|
| gcodegames.top | Run the World | `gcodegames-top-run-the-world.mp3` |
| War’I + Bankhaaos | Ledger of Fire | `wari-bankhaaos-ledger-of-fire.mp3` |
| Zu / trem | The Last Train Out | `zu-the-last-train-out.mp3` |
| Divulgação / marketing | One Chance, One Legacy | `khaaos-run-one-chance-one-legacy.mp3` |
| CIGKV | Pressure Forged | `cigkv-pressure-forged.mp3` |
| Barburhen | Fireline Oath | `barburhen-fireline-oath.mp3` |
| Priadus | Roots in the Dark | `priadus-roots-in-the-dark.mp3` |
| Ckesalth | Golden Dust and Steel | `ckesalth-golden-dust-and-steel.mp3` |
| Arukheea | Voices Through Stone | `arukheea-voices-through-stone.mp3` |

Todos os arquivos foram verificados como MP3 estéreo, 44,1 kHz, com duração aproximada de 87–93 segundos. O manifesto `game-runtime/public/assets/music/khaaos-run-nine-candidate-manifest.json` registra hashes/durações e parâmetros pedidos versus estimativas extraídas do áudio. O [relatório da análise automatizada](KTD_Khaaos_Run_Audio_Analysis_2026-12-14.md) descreve método, alternativas e ambiguidades. BPM/tom ainda requerem confirmação musical; loops não passaram por audição/validação de jogo. `Roots in the Dark` está agora integrado como faixa 2 da playlist de Priadus; o registro editorial está no [manifesto da sequência oficial](../game-runtime/public/assets/music/priadus-official-single-sequence.json).

## Situação de integração

O pacote de nove candidatos é independente dos demais masters KTD. A playlist aprovada de Priadus substitui apenas a seleção ativa desse mundo: Single 1 `Violet Trace` (Prova 2) → Single 2 `Roots in the Dark` → Single 3 `Violet Trace` (Prova 1). Os 4 instrumentais de mundo foram promovidos à abertura dos slots em 2026-12-24; os demais continuam no diretório público como candidatos. A implementação e os testes da sequência estão descritos em `Docs/Priadus_Official_Singles_Sequence_2026-12-14.md`; a branch de integração ainda depende de revisão/merge da PR.

Os outros quatro candidatos permanecem pendentes de aprovação. A playlist de Priadus requer audição humana das transições e validação de reprodução no navegador/runtime antes de mesclar. Não sobrescrever masters aprovados nem presumir autorização para distribuição fora do jogo.
