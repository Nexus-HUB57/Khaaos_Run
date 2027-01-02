# Pastor Alemão N1 — preview estática atrás de flag (2027-01-01)

Primeira travessia do mascote ao jogo: **presença estática julgável**, nada
além disso. Com `?mascotPastor=1` em **Barburhen**, o GLB real refinado do
Pastor N1 nasce parado a ~4,7 m do spawn (179, 280), virado 3/4 para quem
desembarca, em cadeia LOD por distância. Sem a flag — ou em qualquer outro
mundo — nenhum byte é baixado e nada entra em cena.

**Não é** o mascote de gameplay: sem rig, sem clipe, sem acompanhamento,
sem dano/defesa. A SSOT (`Docs/Guildas_Mascotes.md` +
`game-runtime/src/game3d/guildMascot3d.js`) segue gated e intocada. Se o
GLB falhar, um selo na tela declara a falha e mostra a ficha N1 de
referência — nenhum placeholder procedural é exibido.

## Asset (base aprovada por Lucas, refinada localmente)

Fonte: `SM_Mascote_PastorAlemao_N1_Oficial.glb` (5.507.256 B, SHA-256
`3162bdaa4bcc869d175fd9eff2f5b28cd167988ef3a1d8e8e0289fdf2fcfc64c`,
generator declarado `https://tripo3d.ai`). Refino técnico sem tocar
silhueta/albedo: transform bakeado nos vértices, pivô no chão entre as
patas (Ymin = 0), cabeça −Z, Y-up, 1u = 1m, 0,82 m de altura × 1,088 m de
comprimento, node/mesh `base_shepherd`, material `mat_shepherd`.

| LOD | Arquivo no jogo | Tris | Bytes | SHA-256 |
|---|---|---:|---:|---|
| 0 | `game-runtime/public/assets/models/mascot-pastor-n1-lod0.glb` | 4.955 | 1.637.128 | `62c037323c57bcdb16e284929640a994f152d27a1c0d49cbf5bdcda7093bb18f` |
| 1 | `game-runtime/public/assets/models/mascot-pastor-n1-lod1.glb` | 2.600 | 431.640 | `22c1e9d1a9aaa400fe309919d27dc298881904131f00fa4cbca8ae99130e412c` |
| 2 | `game-runtime/public/assets/models/mascot-pastor-n1-lod2.glb` | 1.300 | 209.308 | `2086ff3293c3261fdbc9472fbb501b79ffeae62f07f41d07c139d874967ef7fc` |

Troca de LOD a 0 / 28 / 65 m (`THREE.LOD`): 1 mesh visível por vez
(1 draw + passe de sombra), teto de 4.955 tris. Download da cadeia
(2.278.076 B) só com a flag ligada. LOD1 tem IoU de silhueta ≥ 0,99 vs
LOD0; LOD2 ~0,94 (só distância).

## Proveniência e gate de licença ⚠️

A base foi gerada no **Tripo**. Antes de qualquer uso **público ou
comercial** (loja, marketing, monetização, distribuição fora do time), é
obrigatório confirmar os termos de licença do plano Tripo da conta de
origem e registrar a confirmação aqui. A flag `?mascotPastor=1` é
**interna** (julgamento visual) e **não libera uso comercial**. Nota: o
repositório é público, então o arquivo fica visível a quem olhar o repo —
mais um motivo para fechar o gate de licença antes de divulgar.

## Rig — gate declarado (não fingido)

A malha de geração não tem edge loops de articulação (topologia soldada:
18 componentes, 101 arestas não-manifold, 83 de fronteira). Skinning
direto deformaria com colapso/rasgos. Sequência do gate: retopo
localizado mantendo silhueta/UV → skeleton quadrúpede + sockets → skin
weights julgados em poses extremas → idle → trote com foot lock medido →
veredito G100. Um clipe por vez. Até lá, o Pastor da preview fica parado
— e o selo na tela diz exatamente isso.

Ressalvas visuais da base (para o julgamento): seams de albedo duros
(bloco preto no ombro, patas dianteiras de cores distintas) e facetas
low-poly visíveis de perto são da textura/malha gerada, não do refino —
o refino não alterou silhueta nem albedo.

## Como julgar (G100)

1. Abrir o jogo com `?scenario=Barburhen&mascotPastor=1` (após merge +
   deploy; conferir o BUILD no F3 antes de julgar).
2. Desembarcar e olhar rumo ao centro: o Pastor está a ~4,7 m do spawn,
   3/4 para você, com selo "preview estática" na parte inferior.
3. Julgar: patas no chão sem flutuar/enterrar, escala ao lado do avatar,
   silhueta/orelhas/focinho/cauda, seams e facetas de perto (LOD0),
   troca de LOD ao afastar (28 m / 65 m) sem piscar.
4. Sem a flag, Barburhen deve estar idêntica ao normal (custo zero).
5. Se o selo disser que o GLB não carregou, é falha real de carga — a
   ficha N1 no selo é referência, não substituto visual.

## Código

- `game-runtime/src/game3d/mascotPastorPreview3d.js` — flag, pose
  determinística, cadeia LOD, selo honesto, `dispose()` idempotente
  (remove cena/selo e cancela carga tardia; geometria/material são do
  cache do loader e não são destruídos aqui).
- `game-runtime/src/game3d/assets3d.js` — `PASTOR_N1_MODELS` registrados
  no loader da casa (`.glb` primeiro, mesmo contrato dos demais forjados).
- `game-runtime/src/game3d/main3d.js` — ligação mínima no `initWorld`
  (flag + Barburhen), dispose no `pagehide`.
- `game-runtime/test/mascot-pastor-n1-preview.test.js` — guarda de
  bytes/SHA/tris/pivô, flag, pose, LOD, falha honesta e dispose.
