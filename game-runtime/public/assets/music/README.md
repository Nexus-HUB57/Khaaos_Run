# Música por mundo — arquivos de áudio (KTD)

Os 9 slots musicais usam 15 arquivos `.mp3`: lobby, trem do Zu, ring final e vitória têm uma faixa cada; cada mundo tem sua sequência (Priadus com três singles; CIGKV, Barburhen, Ckesalth e Arukheea com abertura sincronizada em 2026-12-24 → Single 2). Os arquivos ativos e a ordem das playlists são:

| Slot | Arquivo(s) esperado(s) | Faixa(s) |
|---|---|---|
| Lobby | `lobby-six-names-rebuilt-soul.mp3` | Six Names, Rebuilt Soul |
| CIGKV | `cigkv-pressure-forged.mp3` → `cigkv-pressure-speaks.mp3` | Pressure Forged → Pressure Speaks — Single 2 |
| Barburhen | `barburhen-fireline-oath.mp3` → `barburhen-fire-in-the-flood.mp3` | Fireline Oath → Fire in the Flood — Single 2 |
| Priadus | `priadus-single-01-violet-trace.mp3` → `priadus-roots-in-the-dark.mp3` → `priadus-single-03-violet-trace.mp3` | Violet Trace — Single 1 → Roots in the Dark — Single 2 → Violet Trace — Single 3 |
| Ckesalth | `ckesalth-golden-dust-and-steel.mp3` → `ckesalth-golden-scars.mp3` | Golden Dust and Steel → Golden Scars — Single 2 |
| Arukheea | `arukheea-voices-through-stone.mp3` → `arukheea-no-more-quiet-cries.mp3` | Voices Through Stone → No More Quiet Cries — Single 2 |
| Trem do Zu | `train-no-one-saved-me-a-seat.mp3` | No One Saved Me a Seat |
| Ring final | `final-the-dragon-remembers.mp3` | The Dragon Remembers |
| Vitória | `victory-you-came-back-when-i-won.mp3` | You Came Back When I Won |

Formato: MP3 estéreo, 44,1 kHz. As faixas de slots simples repetem em loop. Nos mundos, o player reproduz a sequência em ordem e recomeça da abertura enquanto o slot estiver ativo. As passagens completas duram de 4:00,300 (Ckesalth) a 7:30,638 (Priadus), abaixo do limite de 10 minutos informado para o Ring.

Se uma faixa da sequência estiver ausente ou falhar ao carregar, o motor pula para a próxima (sem silêncio e sem retentativa na sessão); o slot só fica `unavailable` se todas as faixas falharem, e o jogo segue normalmente. **Pendente:** pousar os quatro arquivos Single 1 demo v1 — hashes, tamanhos e durações registrados nos manifestos `*-official-single-sequence.json` deste diretório; ao pousarem, cada um assume a abertura do seu mundo no lugar do instrumental (troca de uma linha na tabela de `worldMusic.js`). A faixa legada `priadus-the-dragon-sleeps.mp3` é preservada, mas não faz parte da playlist ativa.

Detalhes de seleção/runtime: [`../../../../Docs/Musica_Por_Mundo_KTD.md`](../../../../Docs/Musica_Por_Mundo_KTD.md). Aprovação, sequência, durações e hashes: manifestos `*-official-single-sequence.json` (um por mundo).

## Outros instrumentais candidatos KTD (2026-12-14)

O pacote histórico de nove instrumentais está catalogado em [`../../../../Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md`](../../../../Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md). `Roots in the Dark` é o Single 2 de Priadus e os 4 instrumentais de mundo foram sincronizados como abertura em 2026-12-24; os demais (site, War’I/Bankhaaos, Zu candidato, marketing) seguem fora dos slots.

## Estado dos singles oficiais: 7/11 (2026-12-25)

A playlist ativa está íntegra (15/15 arquivos presentes, hashes conferidos),
mas os singles oficiais **não estão 100% sincronizados**: 7 de 11 pousados.
Priadus é o único mundo com a sequência oficial completa (3/3). Nos outros
quatro mundos o Single 2 está pousado e a abertura atual é o instrumental
sincronizado em 2026-12-24 (#660, status `synchronized_world_opening` no
manifesto de candidatos — sincronizado não é single oficial aprovado, e o
veredito de ouvido do Lucas no G100 segue pendente). Faltam os quatro
Single 1 demo v1, sem substituto inventado:

| Mundo | Arquivo pendente | Bytes | SHA-256 |
|---|---|---|---|
| CIGKV | `cigkv-built-for-the-pressure-demo-v1.mp3` | 3995726 | `4d13958abb5c019602ba03488bb25fa5d4ad066f77fcab1f512fb921740636b1` |
| Barburhen | `barburhen-legacy-in-the-ruins-demo-v1.mp3` | 4196974 | `7649c4423e347cffe508cc0e79eba6c129c3787f18f8fd285d016bf357ebcd5c` |
| Ckesalth | `ckesalth-buried-not-broken-demo-v1.mp3` | 2988862 | `85012e85f529b5a76c2b4284636c515111c52d873fcfae99081fec99d4eb9ea2` |
| Arukheea | `arukheea-only-one-left-standing-demo-v1.mp3` | 3082903 | `dc1cf255f2b780abadd92bfc2478bdf29d959487001d319535ea78d6c0b15bdb` |

Procedimento mecânico ao reenviar cada demo v1 (sem reauditoria manual):
conferir o SHA-256 contra a tabela acima → pousar o arquivo neste diretório
(`public/assets/music/`) → trocar uma linha da abertura do mundo em
`worldMusic.js` → remover a entrada de `PENDING_OFFICIAL_SINGLES` e atualizar
a contagem 11/7/4 em `game-runtime/test/world-music.test.js` (a guarda KTD
obriga, na mesma PR) → CI verde → merge do Lucas → veredito de ouvido no
G100. A guarda confere tamanho e SHA-256 byte a byte de todo oficial pousado
e reprova oficial ausente sem registro explícito de pendência.
