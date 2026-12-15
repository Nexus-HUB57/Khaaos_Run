# Sequência oficial de singles — Priadus

**Aprovação de uso no mundo:** Lucas Thomaz, 14/12/2026. Esta decisão define a trilha de Priadus no runtime de Khaaos Run; não autoriza distribuição comercial ou lançamento em plataformas externas.

## Ordem aprovada

| Ordem | Single | Origem | Arquivo do runtime | Duração |
|---:|---|---|---|---:|
| 1 | **Violet Trace — Single 1** | Prova 2, direção rap gangster old-school | `priadus-single-01-violet-trace.mp3` | 184,372 s |
| 2 | **Roots in the Dark — Single 2** | Single já existente no repositório do jogo | `priadus-roots-in-the-dark.mp3` | 86,883 s |
| 3 | **Violet Trace — Single 3** | Prova 1, arranjo boom-bap cinematográfico | `priadus-single-03-violet-trace.mp3` | 179,383 s |

As faixas 1 e 3 mantêm a mesma letra original, com arranjos distintos, para formar a sequência aprovada. O nome do Single 2 e sua gravação existente foram preservados.

## Duração e reprodução

A passagem completa pelas três faixas dura **450,638 s (7 min 30,638 s)**, abaixo do limite de **600 s (10 min)** informado para o Ring. O slot `Priadus` toca Single 1 → Single 2 → Single 3 e reinicia em Single 1 se o Ring continuar ativo após a primeira passagem. Ao trocar de slot, a playlist para e o player segue o destino normal (trem, Ring final, vitória ou outro mundo).

O arquivo antigo `priadus-the-dragon-sleeps.mp3` permanece preservado, sem exclusão; ele deixa de ser a seleção ativa de Priadus. Os demais slots musicais não mudam.

## Validação e escopo

Os três arquivos são MP3 estéreo, 44,1 kHz e 192 kbps. `ffprobe` e decodificação completa por `ffmpeg` passaram. O manifesto técnico e os hashes estão em [`game-runtime/public/assets/music/priadus-official-single-sequence.json`](../game-runtime/public/assets/music/priadus-official-single-sequence.json).

A audição humana das transições e o teste de reprodução no navegador/runtime ainda são necessários antes de mesclar a PR. Esta PR não promove os outros oito instrumentais do pacote de nove candidatos.
