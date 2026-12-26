# Música por mundo — arquivos de áudio (KTD)

Os 12 slots musicais usam 16 arquivos `.mp3` (Ledger of Fire serve Bankhaaos e Guildas): lobby, QG, Bankhaaos, Guildas, Zu, ring final e vitória têm uma faixa cada; cada mundo tem sua sequência (Priadus com três singles; CIGKV e Ckesalth com abertura sincronizada em 2026-12-24 → Single 2; Barburhen e Arukheea abrem direto no Single 2 desde 2026-12-25, quando Fireline/Voices viraram Zu/QG). Os arquivos ativos e a ordem das playlists são:

| Slot | Arquivo(s) esperado(s) | Faixa(s) |
|---|---|---|
| Lobby | `lobby-six-names-rebuilt-soul.mp3` | Six Names, Rebuilt Soul |
| QG (painel) | `arukheea-voices-through-stone.mp3` | Voices Through Stone — Single 9 aprovado #526 |
| Bankhaaos / Guildas | `wari-bankhaaos-ledger-of-fire.mp3` | Ledger of Fire — Single 2 aprovado #526 |
| CIGKV | `cigkv-pressure-forged.mp3` → `cigkv-pressure-speaks.mp3` | Pressure Forged → Pressure Speaks — Single 2 |
| Barburhen | `barburhen-fire-in-the-flood.mp3` | Fire in the Flood — Single 2 (demo v1 pendente) |
| Priadus | `priadus-single-01-violet-trace.mp3` → `priadus-roots-in-the-dark.mp3` → `priadus-single-03-violet-trace.mp3` | Violet Trace — Single 1 → Roots in the Dark — Single 2 → Violet Trace — Single 3 |
| Ckesalth | `ckesalth-golden-dust-and-steel.mp3` → `ckesalth-golden-scars.mp3` | Golden Dust and Steel → Golden Scars — Single 2 |
| Arukheea | `arukheea-no-more-quiet-cries.mp3` | No More Quiet Cries — Single 2 (demo v1 pendente) |
| Zu (trem/comboio, toda entrada) | `barburhen-fireline-oath.mp3` | Fireline Oath — Single 6 aprovado #526 |
| Ring final | `final-the-dragon-remembers.mp3` | The Dragon Remembers |
| Vitória | `victory-you-came-back-when-i-won.mp3` | You Came Back When I Won |

Formato: MP3 estéreo, 44,1 kHz. As faixas de slots simples repetem em loop. Nos mundos, o player reproduz a sequência em ordem e recomeça da abertura enquanto o slot estiver ativo. As passagens completas duram de 4:00,300 (Ckesalth) a 7:30,638 (Priadus), dentro dos 9 minutos de ring de 7 min + resgate de 2 min (Priadus atravessa o fecho do ring).

Se uma faixa da sequência estiver ausente ou falhar ao carregar, o motor pula para a próxima (sem silêncio e sem retentativa na sessão); o slot só fica `unavailable` se todas as faixas falharem, e o jogo segue normalmente. **Pendente:** pousar os quatro arquivos Single 1 demo v1 — hashes, tamanhos e durações registrados nos manifestos `*-official-single-sequence.json` deste diretório; ao pousarem, cada um assume a abertura do seu mundo (troca de uma linha na tabela de `worldMusic.js`). As faixas legadas `priadus-the-dragon-sleeps.mp3` e `train-no-one-saved-me-a-seat.mp3` (Zu até 2026-12-25) são preservadas, mas não fazem parte da playlist ativa.

Detalhes de seleção/runtime: [`../../../../Docs/Musica_Por_Mundo_KTD.md`](../../../../Docs/Musica_Por_Mundo_KTD.md). Aprovação, sequência, durações e hashes: manifestos `*-official-single-sequence.json` (um por mundo).

## Outros instrumentais candidatos KTD (2026-12-14)

O pacote histórico de nove instrumentais está catalogado em [`../../../../Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md`](../../../../Docs/Musica_KTD_Khaaos_Run_9_Candidatos.md). `Roots in the Dark` é o Single 2 de Priadus; em 2026-12-25 Lucas aprovou Ledger of Fire (Bankhaaos/Guildas), Fireline Oath (Zu) e Voices Through Stone (QG) desse pacote; Pressure Forged/Golden Dust and Steel seguem aberturas sincronizadas e os demais (site, Zu candidato, marketing) seguem fora dos slots.

## Estado dos singles oficiais: 7/11 (2026-12-25)

A playlist ativa está íntegra (16/16 arquivos presentes, hashes conferidos),
mas os singles oficiais **não estão 100% sincronizados**: 7 de 11 pousados.
Priadus é o único mundo com a sequência oficial completa (3/3). Nos outros
quatro mundos o Single 2 está pousado; CIGKV/Ckesalth abrem com o
instrumental sincronizado em 2026-12-24 (#660, `synchronized_world_opening`
— sincronizado não é single oficial aprovado) e Barburhen/Arukheea abrem
direto no Single 2 desde 2026-12-25 (Fireline/Voices viraram Zu/QG).
Veredito de ouvido do Lucas no G100 segue pendente. Faltam os quatro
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
