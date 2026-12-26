# Música por mundo (KTD — “Kháirus the Dragon”)

O mapa musical original foi aprovado por Lucas em 2026-12-09. Em 2026-12-14, Priadus foi atualizado para uma sequência de três singles durante o Ring: **Violet Trace (Single 1) → Roots in the Dark (Single 2) → Violet Trace (Single 3)**. Em 2026-12-16, Lucas aprovou a playlist oficial dos demais mundos na mesma lógica: **1º single oficial (arquivo demo v1 enviado por ele) → 2º faixa já sincronizada ao jogo**, reiniciando do Single 1 se o Ring continuar. Essa decisão ficou na branch `feat/playlist-oficial-por-mundo-v2` sem merge (os MP3 demo v1 não pousaram no repositório) e foi portada para a main em 2026-12-18, após o veredito do Lucas ouvindo: *"a única que está correta é Priadus, as outras estão com o Single 2 como único"*.

A trilha do jogo usa arquivos locais; não transmite músicas do Spotify.

## O mapa

| Momento | Sequência ativa | Slot |
|---|---|---|
| Lobby | Six Names, Rebuilt Soul | `lobby` |
| QG (painel) | Voices Through Stone — Single 9 aprovado #526 | `qg` |
| Bankhaaos / Guildas | Ledger of Fire — Single 2 aprovado #526 | `bankhaaos` / `guildas` |
| CIGKV (treino, pressão) | Pressure Forged → Pressure Speaks — Single 2 | `CIGKV` |
| Barburhen (destruição, fogo) | Fire in the Flood — Single 2 (demo v1 pendente) | `Barburhen` |
| Priadus (floresta escura) | Violet Trace — Single 1 → Roots in the Dark — Single 2 → Violet Trace — Single 3 | `Priadus` |
| Ckesalth (deserto dourado) | Golden Dust and Steel → Golden Scars — Single 2 | `Ckesalth` |
| Arukheea (gritos calados) | No More Quiet Cries — Single 2 (demo v1 pendente) | `Arukheea` |
| Zu (trem/comboio, toda entrada dos Rings) | Fireline Oath — Single 6 aprovado #526 | `train` |
| Ring final (pulso 5/5) | The Dragon Remembers | `final` |
| Vitória | You Came Back When I Won | `victory` |

Durações das sequências completas (manifestos oficiais): CIGKV 5:29,665 · Barburhen 5:42,595 · Priadus 7:30,638 · Ckesalth 4:00,300 · Arukheea 4:55,314 — todas dentro dos 9 minutos de ring de 7 min + resgate de 2 min.

## Arquivos ativos no runtime

Todos os arquivos ativos ficam em `game-runtime/public/assets/music/`. São `.mp3` estéreo, 44,1 kHz.

```text
lobby-six-names-rebuilt-soul.mp3
arukheea-voices-through-stone.mp3
wari-bankhaaos-ledger-of-fire.mp3
cigkv-pressure-forged.mp3
cigkv-pressure-speaks.mp3
barburhen-fire-in-the-flood.mp3
priadus-single-01-violet-trace.mp3
priadus-roots-in-the-dark.mp3
priadus-single-03-violet-trace.mp3
ckesalth-golden-dust-and-steel.mp3
ckesalth-golden-scars.mp3
arukheea-no-more-quiet-cries.mp3
barburhen-fireline-oath.mp3
final-the-dragon-remembers.mp3
victory-you-came-back-when-i-won.mp3
```

**Sincronização de 2026-12-24** (Lucas: "apenas Priadus está correto" + "Todos os áudios estão prontos só precisam ser sincronizados"): os 4 arquivos Single 1 demo v1 (`cigkv-built-for-the-pressure-demo-v1.mp3`, `barburhen-legacy-in-the-ruins-demo-v1.mp3`, `ckesalth-buried-not-broken-demo-v1.mp3`, `arukheea-only-one-left-standing-demo-v1.mp3`) nunca pousaram no repo — main, branches de playlist e workspace conferidos nesse dia — e era isso que deixava os 4 mundos só no Single 2. O instrumental de cada mundo, já presente no repo desde o pacote de nove candidatos (2026-12-14), foi sincronizado como faixa de abertura: Pressure Forged (CIGKV), Fireline Oath (Barburhen), Golden Dust and Steel (Ckesalth), Voices Through Stone (Arukheea), cada um seguido do Single 2 do mundo, em loop. Priadus não foi tocado. Os demo v1 seguem com hashes SHA-256, tamanhos e durações registrados nos manifestos `*-official-single-sequence.json`; quando um arquivo pousar em `game-runtime/public/assets/music/`, ele assume a abertura do mundo no lugar do instrumental (troca de uma linha na tabela). Guarda em teste: todo arquivo de `requiredMusicFiles()` existe no repo.

O arquivo legado `priadus-the-dragon-sleeps.mp3` continua preservado no repositório, mas não é selecionado pelo slot ativo de Priadus. Dos instrumentais candidatos de 2026-12-14, `Roots in the Dark` é o Single 2 de Priadus. **Painéis/Zu aprovados em 2026-12-25 (Lucas):** Single 2 `Ledger of Fire` no Bankhaaos e nas Guildas, Single 6 `Fireline Oath` (era abertura de Barburhen) como áudio do Zu em toda entrada dos Rings substituindo o slot `train` inteiro, e Single 9 `Voices Through Stone` (era abertura de Arukheea) como single oficial do QG ao acessar o painel. Fireline/Voices saíram das aberturas: Barburhen/Arukheea abrem direto no Single 2 até o demo v1 pousar. Precedência: painel específico (Bankhaaos/Guildas) vence o QG geral; voltar ao QG retoma Voices; Bankhaaos ↔ Guildas não reinicia a faixa (mesmo arquivo). Painéis em volume cheio; Zu com duck de partida. `train-no-one-saved-me-a-seat.mp3` fica preservado fora da playlist ativa; site, Zu candidato e marketing seguem fora dos slots.

## Como funciona (código)

- `game-runtime/src/game3d/worldMusic.js`: tabela canônica de 12 slots (16 arquivos; Ledger serve dois slots); cada mundo possui sua playlist ordenada de singles. `musicSlotForWorld()` mapeia mundo → slot (mundo desconhecido cai no CIGKV); `MusicEngine` avança as faixas pelo evento `ended` e reinicia a sequência após o último single. Faixa que falha ao carregar é pulada para a próxima da sequência; o slot só fica em silêncio (`unavailable`) se todas as faixas falharem. O player usa `HTMLAudioElement`; a música só começa após gesto do usuário, o volume é persistido em `KR_AUDIO_MUSIC`, em partida a trilha recua (duck ×0,45) e a troca faz fade de 400 ms.
- `game-runtime/src/game3d/audio3d.js`: `GameAudio` possui o motor e delega `playMusic/stopMusic/toggleMusicMute/setMusicVolume`; `setMix()` repassa o volume geral.
- `game-runtime/src/game3d/main3d.js`: o primeiro clique/tecla desbloqueia a música (lobby ou slot de painel pendente); a troca de painel do QG anuncia `kr:qg-panel-music` (platformEntry, chunk leve) e o main toca QG/Bankhaaos/Guildas sem sequestrar partida iniciada; o início/chegada do transporte alterna entre Zu (Fireline) e sequência do mundo; o pulso 5/5 toca o Ring final; vitória toca sua faixa e derrota silencia a música.
- `hud3d.js`, `index.html` e `styles3d.css`: “tocando agora” (nomeia cada single) e controles de música no painel MIX.

## Reteste

1. Lobby/QG: música começa após o primeiro toque/clique; QG toca Voices, Bankhaaos/Guildas tocam Ledger sem reinício entre si, voltar ao QG retoma Voices.
2. Cada mundo: abertura → Single 2 (Priadus: Single 1 → 2 → 3; Barburhen/Arukheea: Single 2 direto até o demo v1) nessa ordem; Zu (trem e comboio) toca Fireline em toda entrada; após o último, a playlist recomeça enquanto o slot permanece ativo. O HUD "♪ tocando agora" nomeia cada faixa.
3. Troca de mundo, trem, Ring final, vitória e derrota interrompem ou trocam a playlist sem faixas sobrepostas.
4. Painel MIX: slider e mudo funcionam e persistem após recarregar.
5. Faixa que falhar ao carregar é pulada sem silêncio; slot com todas as faixas ausentes fica em silêncio sem travar o jogo.
6. Fazer audição humana das transições e teste no navegador/runtime antes de mesclar a PR.

Registros editoriais e técnicos: [`Priadus_Official_Singles_Sequence_2026-12-14.md`](Priadus_Official_Singles_Sequence_2026-12-14.md) e os manifestos `*-official-single-sequence.json` em `game-runtime/public/assets/music/`.
