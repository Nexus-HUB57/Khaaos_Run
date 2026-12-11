# Música por mundo (KTD — "Kháirus the Dragon")

Mapa aprovado pelo Lucas em 2026-12-09: uma música por mundo, tocando
durante os Rings. A trilha é a playlist "Kháirus 'KTD'" (rapper KTD):
https://open.spotify.com/playlist/4uJOozWH4B6ADXr0D5qwPU

## O mapa

| Momento | Faixa | Slot |
|---|---|---|
| Lobby | Six Names, Rebuilt Soul | `lobby` |
| CIGKV (treino, pressão) | Pressure Speaks | `CIGKV` |
| Barburhen (destruição, fogo) | Fire in the Flood | `Barburhen` |
| Priadus (floresta escura) | The Dragon Sleeps | `Priadus` |
| Ckesalth (deserto dourado) | Golden Scars | `Ckesalth` |
| Arukheea (gritos calados) | No More Quiet Cries | `Arukheea` |
| Trem do Zu | No One Saved Me a Seat | `train` |
| Ring final (pulso 5/5) | The Dragon Remembers | `final` |
| Vitória | You Came Back When I Won | `victory` |

## Os arquivos (o Lucas precisa enviar)

As faixas são **arquivos locais** do Lucas (subidos no Spotify como
`/local/...`), não faixas do catálogo — o jogo não transmite o Spotify. Os
9 `.mp3` devem ser colocados em `game-runtime/public/assets/music/` com
exatamente estes nomes:

```
lobby-six-names-rebuilt-soul.mp3
cigkv-pressure-speaks.mp3
barburhen-fire-in-the-flood.mp3
priadus-the-dragon-sleeps.mp3
ckesalth-golden-scars.mp3
arukheea-no-more-quiet-cries.mp3
train-no-one-saved-me-a-seat.mp3
final-the-dragon-remembers.mp3
victory-you-came-back-when-i-won.mp3
```

Formato: `.mp3` estéreo, 44,1 kHz. O loop é contínuo — prefira masters com
início/fim limpos para o loop não estalar. Os arquivos são do próprio Lucas
(playlist dele), sem problema de licença de terceiros.

**Sem os arquivos, nada quebra:** o slot sem arquivo fica em silêncio
(`unavailable`, sem retentativa em loop) e o jogo segue normal. A validação
ao vivo da música só é possível depois que os áudios chegarem.

## Como funciona (código)

- `src/game3d/worldMusic.js` (módulo puro): tabela canônica slot → arquivo
  (`WORLD_MUSIC_SLOTS`), `musicSlotForWorld()` (mundo → slot, desconhecido
  cai no CIGKV), volume persistido `KR_AUDIO_MUSIC` (default 0.7) e o
  `MusicEngine` — máquina de estados headless-safe (`idle → loading →
  playing`; erro de arquivo → `unavailable`; sem gesto → pendente até
  `unlock()`). O player é um `HTMLAudioElement` com `loop` e fade de 400 ms
  na troca de faixa; o volume efetivo é `música × GERAL × (mudo ? 0 : 1)`.
- `src/game3d/audio3d.js`: `GameAudio` possui o motor (`this.music`) e
  delega `playMusic/stopMusic/toggleMusicMute/setMusicVolume`; `init()`
  desbloqueia (startMatch é gesto do usuário) e `setMix()` repassa o GERAL
  para a música.
- `src/game3d/main3d.js`: o primeiro clique/tecla desbloqueia a faixa do
  lobby; `startMatch` troca p/ `train` (trem) ou a faixa do mundo (portal);
  o salto controlado (`zuEarlyJump`) e a chegada — do trem (`#endTrainRide`)
  e do comboio (`#endConvoyRide`) — trocam p/ a faixa do mundo; o pulso 5/5
  troca p/ `final`; `#endMatch` toca `victory` na vitória e silencia na
  derrota. A troca é idempotente (o mesmo slot não reinicia a faixa).
- `src/game3d/hud3d.js` + `index.html` + `styles3d.css`: "tocando agora"
  discreto (`#nowPlaying`, `♪ <título> — KTD`, some quando vazio) e, no
  painel MIX, slider próprio de música + botão `♪ MÚSICA: ON/MUDO`
  (`KR_AUDIO_MUSIC`). Sem tecla de mudo: **M já é o mapa tático**
  (`TACTICAL_HOTKEY`).

## Reteste ao vivo (quando os áudios chegarem)

1. Lobby: a faixa do lobby toca após o primeiro toque/clique.
2. Cada mundo: a faixa do mundo toca após o salto/chegada (sem reiniciar ao
   trocar de pulso 1–4).
3. Trem: a faixa do trem toca a bordo.
4. Pulso 5/5: troca p/ a faixa do ring final.
5. Vitória: toca a faixa de vitória; derrota: silêncio.
6. Painel MIX: slider de música e botão de mudo funcionam e persistem
   (recarregar a página mantém o volume).
7. Sem os áudios: silêncio, sem erro visível e sem travar o jogo.
