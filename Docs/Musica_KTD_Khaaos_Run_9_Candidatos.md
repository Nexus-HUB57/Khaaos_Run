# Khaaos Run — nove singles instrumentais candidatos de KTD

**Status editorial:** candidato, aguardando revisão e aprovação humana. Produzidos como instrumentais originais, inspirados pela essência de KTD — perseverança, legado, boom-bap/old school, swing humano, bateria seca e baixo encorpado — sem intenção de reproduzir composições existentes.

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

Todos os arquivos foram verificados como MP3 estéreo, 44,1 kHz, com duração aproximada de 87–93 segundos. Os hashes e durações exatos estão no `manifest.json` do pacote candidato.

## Não integrado aos slots atuais

Este pacote é independente do mapa anterior em `Docs/Musica_Por_Mundo_KTD.md` e não substitui seus nomes ou faixas. O código `game-runtime/src/game3d/worldMusic.js` ainda aponta para os nove nomes antigos (lobby, cinco mundos, trem, final e vitória). Os novos MP3s ficam disponíveis no diretório público, mas não serão selecionados pelo runtime até decisão editorial, mapeamento explícito dos slots e testes de jogo. Não houve commit, push nem deploy.

Antes da integração: ouvir e aprovar os nove candidatos; decidir quais quatro extras (plataforma, War’I/Bankhaaos, Zu e marketing) terão uso no jogo versus campanha externa; aprovar o pareamento final de cada mundo; validar loop/volume/transições; então atualizar a tabela de slots, os testes e os registros editoriais de KTD sem sobrescrever masters aprovados.
