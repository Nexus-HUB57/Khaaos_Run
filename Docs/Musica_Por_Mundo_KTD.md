# Música por mundo (KTD — “Kháirus the Dragon”)

O mapa musical original foi aprovado por Lucas em 2026-12-09. Em 2026-12-14, Priadus foi atualizado para uma sequência de três singles durante o Ring: **Violet Trace (Single 1) → Roots in the Dark (Single 2) → Violet Trace (Single 3)**. A sequência completa dura 7:30,638, dentro do limite de até 10 minutos informado para o Ring; se o Ring continuar depois da sequência, ela reinicia a partir do Single 1.

A trilha do jogo usa arquivos locais; não transmite músicas do Spotify.

## O mapa

| Momento | Faixa ativa | Slot |
|---|---|---|
| Lobby | Six Names, Rebuilt Soul | `lobby` |
| CIGKV (treino, pressão) | Pressure Speaks | `CIGKV` |
| Barburhen (destruição, fogo) | Fire in the Flood | `Barburhen` |
| Priadus (floresta escura) | Violet Trace — Single 1 → Roots in the Dark — Single 2 → Violet Trace — Single 3 | `Priadus` |
| Ckesalth (deserto dourado) | Golden Scars | `Ckesalth` |
| Arukheea (gritos calados) | No More Quiet Cries | `Arukheea` |
| Trem do Zu | No One Saved Me a Seat | `train` |
| Ring final (pulso 5/5) | The Dragon Remembers | `final` |
| Vitória | You Came Back When I Won | `victory` |

## Arquivos ativos no runtime

Todos os arquivos ativos ficam em `game-runtime/public/assets/music/`. São `.mp3` estéreo, 44,1 kHz.

```text
lobby-six-names-rebuilt-soul.mp3
cigkv-pressure-speaks.mp3
barburhen-fire-in-the-flood.mp3
priadus-single-01-violet-trace.mp3
priadus-roots-in-the-dark.mp3
priadus-single-03-violet-trace.mp3
ckesalth-golden-scars.mp3
arukheea-no-more-quiet-cries.mp3
train-no-one-saved-me-a-seat.mp3
final-the-dragon-remembers.mp3
victory-you-came-back-when-i-won.mp3
```

O arquivo legado `priadus-the-dragon-sleeps.mp3` continua preservado no repositório, mas não é selecionado pelo slot ativo de Priadus. Os outros slots continuam com uma faixa cada.

## Como funciona (código)

- `game-runtime/src/game3d/worldMusic.js`: tabela canônica de 9 slots. `Priadus` possui três faixas ordenadas; os outros slots continuam simples. `musicSlotForWorld()` mapeia mundo → slot (mundo desconhecido cai no CIGKV); `MusicEngine` avança as faixas de Priadus pelo evento `ended` e reinicia a sequência após o Single 3. Os arquivos faltantes deixam o slot em silêncio (`unavailable`) sem quebrar o jogo. O player usa `HTMLAudioElement`; a música só começa após gesto do usuário, o volume é persistido em `KR_AUDIO_MUSIC` e a troca faz fade de 400 ms.
- `game-runtime/src/game3d/audio3d.js`: `GameAudio` possui o motor e delega `playMusic/stopMusic/toggleMusicMute/setMusicVolume`; `setMix()` repassa o volume geral.
- `game-runtime/src/game3d/main3d.js`: o primeiro clique/tecla desbloqueia a música do lobby; o início/chegada do transporte alterna entre trem e faixa do mundo; o pulso 5/5 toca o Ring final; vitória toca sua faixa e derrota silencia a música.
- `hud3d.js`, `index.html` e `styles3d.css`: “tocando agora” e controles de música no painel MIX.

## Reteste

1. Lobby: música começa após o primeiro toque/clique.
2. Priadus: Single 1, Single 2 e Single 3 tocam nessa ordem; após a faixa 3, a playlist recomeça enquanto o slot permanece ativo.
3. Troca de mundo, trem, Ring final, vitória e derrota interrompem ou trocam a playlist sem faixas sobrepostas.
4. Painel MIX: slider e mudo funcionam e persistem após recarregar.
5. Slots sem arquivo: silêncio sem erro visível e sem travar o jogo.
6. Fazer audição humana das transições e teste no navegador/runtime antes de mesclar a PR.

Registro editorial e técnico da nova sequência: [`Priadus_Official_Singles_Sequence_2026-12-14.md`](Priadus_Official_Singles_Sequence_2026-12-14.md) e [`priadus-official-single-sequence.json`](../game-runtime/public/assets/music/priadus-official-single-sequence.json).
