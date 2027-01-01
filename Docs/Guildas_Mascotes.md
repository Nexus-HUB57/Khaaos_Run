# Guildas — Mascotes de Ataque

Design de Lucas em 2026-12-31, registrado em inteiro teor. Este documento
é o cânone do desenho. A SSOT executável gated vive em
`game-runtime/src/game3d/guildMascot3d.js` com testes em
`game-runtime/test/guildas-mascotes.test.js`. **Nada está ligado à
sim/sala/UI vivas**: ligar exige veredito de Lucas no G100 (um animal
provado primeiro), backend de guilda autoritativo para AH/doações e
balanceamento. AH é ponto de cuidado — **não se compra, não é moeda,
sem dinheiro real**.

## Texto integral de Lucas (2026-12-31 13:39 BRT)

> Mestre olha no que eu pensei ... as Guildas terao a condição de escolher
> entre três animais de "Estimação" ... ou melhor de ataque, que serão os
> mascotes das Guildas. Desde Barburhen até Priadus ... são eles:.
>
> - Pastor Alemão
> - Águia Americana
> - Gorila das costas Branca
>
> Estes animais eles vão acompanhar os Jogadores da Guilda aleatoriamente,
> durante as batalhas. O papel deles, proteger os Membros da Guilda dos
> ataques dos outros animais, flora (inclusive dedos duros) e também dos
> mascotes das outras Guildas.
>
> Qual o papel dos jogadores com estes animais ... os jogadores terão a
> condição de otimizar estes animais em até 10 níveis ... tipo um upgrade
> de agressividade, resistência/defesa e poder de ataque, que aumentam a
> cada nível.
>
> Cada jogador por fazer a sua "doação de cuidados" aos animais, onde para
> liberar os animais e alcançar o primeiro nível, a Guilda deve alcançar
> 500 pontos de cuidado /AH ... sendo que cada jogador pode doar 50
> pontos por vez ... estes pontos são renovados a cada batalha que o
> jogador participa e também diariamente. Ou seja, o jogador poderá dar a
> sua contribuição ao Mascote, sempre que participar de um ring e
> sobreviver e também a cada 25 horas.
>
> Segundo Nível liberado com 1200 AH
> Terceiro Nível liberado com 2200 AH
> Quarto Nível liberado com 3500 AH
> Quinto Nível liberado com 5000 AH
> Sexto Nível liberado com 7000 AH
> Sétimo Nível liberado com 10.000 AH
> Oitavo Nível liberado com 15.000 AH
> Nono Nível liberado com 22.000 AH
> Décimo Nível liberado com 35.000 AH

## Complemento integral de Lucas (2026-12-31 13:40 BRT)

> Legal ... inclusive a Guilda pode escolher o nome do Mascote ...
> nomeado pelo Alto Líder ... e decisão pode ser tomada no próprio chat
> da Guilda.

## Complemento integral de Lucas (2026-12-31 13:43 BRT)

> Bora construir ... não esqueça de aumentar exponencialmente os poderes
> dos mascotes ... inclusive ... a cada nível teremos o upgrade
> transmitido também no perfil do Mascote ... que começa como um.animal
> normal sem detalhes e conforme avança o nível, vai recebendo
> acessórios, além de aparência mais poderosa para a Guilda e
> aterrorizante para os adversários rs ... em Arukheea os Mascotes são
> recolhidos pela embaixadora, sob comando do Marechal, afinal em
> Arukheea não existirá mais Guildas ...

## Leitura normalizada do cânone

| Regra | Valor |
|---|---|
| Espécies (guilda escolhe uma) | Pastor Alemão · Águia Americana · Gorila de Costas Brancas |
| Mundos em campo | Barburhen até Priadus |
| Papel | Acompanhar membros aleatoriamente e protegê-los de animais, flora (inclusive dedos-duros) e mascotes rivais |
| Níveis | 10, por AH acumulado da guilda |
| Limiares AH | 500 / 1.200 / 2.200 / 3.500 / 5.000 / 7.000 / 10.000 / 15.000 / 22.000 / 35.000 |
| Doação de cuidados | 50 AH por jogador por vez |
| Renovação da doação | Ao sobreviver a um ring **ou** a cada 25 horas |
| Poderes | Agressividade, resistência/defesa e ataque, crescimento **exponencial** por nível |
| Perfil visual | Nível 1 animal normal sem detalhes; acessórios e aparência mais poderosa/aterradora a cada nível |
| Nome | Escolhido pela guilda, nomeado pelo Alto Líder; decisão pode nascer no chat da guilda |
| Arukheea | Mascotes recolhidos pela Embaixadora sob comando do Marechal — lá não existem guildas |

Decisões de implementação registradas (não são cânone novo, são a régua
da SSOT gated): crescimento exponencial `base × growth^(nível−1)` por
espécie (pastor 1,42 · águia 1,45 · gorila 1,40); prioridade de
interceptação mascote rival > predador > dedo-duro > flora, com
dedo-duro interceptado sem denunciar a posição; tabela de acessórios
por nível na SSOT como única fonte do perfil.

Pendências honestas: presença em CIGKV/Ckesalth não foi ditada (só
"desde Barburhen até Priadus" e o recolhimento em Arukheea) — decisão
de Lucas; modelo 3D/animação dos três animais ainda não existe (Forge3D,
um provado primeiro no G100); sorteio do membro acompanhado e AH
autoritativo dependem do backend de guildas.

## Complementos integrais de Lucas (2026-12-31 13:48–18:36 BRT)

> o primeiro membro de cada Guilda que sobreviverem até Arukheea ... ao
> participarem primeuro do 7 Ring em Arukheea ... vão receber o Mascote
> de volta que ficará exclusivamente ao seu lado em combate ... se houver
> o empate e dois ou mais membros de uma mesma Guilda participarem ao
> mesmo tempo da 7 incursão ... aquele com maior XP ficará com o
> mascote ... até o ser derrotado ou até vencer a Guerra do Khaaos ...

> Escolhido uma vez ... não se troca mais ... Imutáveis ... assim como a
> bandeira e o nome da Guilda ...

> os mascotes do jogo ... seguem as características das imagens
> apresentadas nas Guildas ... primeiro comum no nível 1 ... com colete
> no nível 2 ... etc ... nível 10 dentes e bicos de ouro

> Otimizar realismo dos mascotes para o jogo ... Águia voa e ataca com
> rasantes, o Gorila é menos veloz porém ataques mais agressivos, o
> Pastor Alemão é veloz e ataques menos agressivos ...
>
> Águia e Gorila começa com o nível x poder de ataque:
> 1 -2 vitalidade por ataque / 2 -3 / 3 -4 / 4 -5 / 5 -6 / 6 -7 /
> 7 -8 / 8 -9 / 9 -10 / 10 -15 vitalidade por ataque
>
> Cachorro começa com o nível x poder de ataque:
> 1 -1 vitalidade por ataque / 2 -2 / 3 -3 / 4 -4 / 5 -5 / 6 -6 /
> 7 -7 / 8 -8 / 9 -9 / 10 -12 vitalidade por ataque

Referências visuais enviadas por Lucas em 2026-12-31 18:36 BRT (águia
americana em voo com primárias digitadas e garras amarelas; gorila
silverback em marcha com dorso prateado; pastor alemão em perfil com
manto preto/tan e orelhas eretas) são a régua de realismo do corpo do
Ring na Forge3D — princípios de proporção/pelagem, sem copiar asset.
Upgrade sincronizado: o que a imagem da guilda mostra por nível é o que
o Ring entrega (nível 1 comum, colete no 2, dentes/bico de ouro no 10),
lido da mesma tabela de perfil da SSOT.

## Tabelas Lucas 2026-12-31 18:41–18:58 BRT (inteiro teor normalizado)

Identificação de alvos = distância em **metros** (correção de Lucas:
"Esquece vitalidade de ataque que não se aplica na referencia de
distância"). Serve para atacar e para defender o tutor: "se ele ataca
um alvo, consequentemente está defendendo o seu tutor ... se ele
defende o tutor de um ataque, estará atacando o adversário".

| Nível | Águia/Pastor (m) | Gorila (m) |
|---|---|---|
|1|5|3| |2|10|5| |3|15|10| |4|20|15| |5|25|20|
|6|30|25| |7|35|30| |8|40|35| |9|45|40| |10|100|50|

Defesa = perda de vitalidade do mascote por ataque recebido.
Gorila e Pastor mais resistentes; Águia menos.

| Arma | Águia L1→L10 | Pastor/Gorila L1→L10 |
|---|---|---|
|9mm|15,10,9,8,7,6,5,4,3,2|12,9,8,7,6,5,4,3,2,1|
|Escopeta|12,11,10,9,8,7,6,5,4,3|11,10,9,8,7,6,5,4,3,2|
|Fuzil|13,12,11,10,9,8,7,6,5,4|12,11,10,9,8,7,6,5,4,3|

SSOT: `MASCOT_TARGET_RANGE_M_BY_LEVEL`,
`MASCOT_DEFENSE_LOSS_BY_LEVEL`, `mascotTargetRangeM`,
`mascotDefenseLoss`; interceptação respeita a distância quando
`distanceM` é informado. Blueprint/rig/animação/GLB: ver Forge3D
`docs/EVA_MISSAO_PHD_3D.md` e `assets/mascotes-guilda/blueprint.json`.


> **Repo end to end (Lucas, 2027-01-01):** as 30 imagens oficiais estão
> commitadas como binários em `Docs/referencias/mascotes/` (espécie/nível),
> com índice em `Docs/referencias/mascotes/README.md` e manifest em
> `Docs/referencias/mascotes/manifest.json`. Referência visual/régua oficial
> apenas — não são textura nem asset de jogo.

## Referências oficiais Gorila — Lucas, 2027-01-01 10:18 BRT (inteiro teor)

Lucas trouxe ele mesmo a sequência completa do Gorila das Costas Brancas,
níveis 1–10. **EVA não entregou** esta sequência; não creditar à EVA.
As imagens são **referência visual/régua oficial** de ascensão — não são
textura, não são asset copiado e não entram no jogo como imagem. Manifest
(arquivo original enviado por Lucas · SHA-256):

| Nível | Arquivo original | SHA-256 | Arquivo no repo |
|---|---|---|---|
| 1 | `1798809263990_0_ze00.jpg` | `98e3738cd1684811e2dc6b16b38b434abab8f28ab30c1f3ed123a65d27942dbb` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-01.jpg` |
| 2 | `image_66035d38-1b01-42bf-b942-6e1cfa983680_1_z35y.jpg` | `84fb02e1c5b2efe892f080f0b6e165e123fff0b6444afa825cb447c9205af10e` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-02.jpg` |
| 3 | `image_b088e51d-17b1-4355-b8b5-55a758fb019d_2_d1vf.jpg` | `80cf80bbaa2e4a634ee9caf1c253ee8f83bc33e0164e16ce431cd0ebc9518ea2` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-03.jpg` |
| 4 | `image_444c0691-efdd-4f30-997c-ce6a5d461210_3_h0la.jpg` | `f7709ba202a0c7eb9a34239f2b3c58c217a26f56d295da7748018136f3d07bbe` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-04.jpg` |
| 5 | `1798809358740_4_1n4d.jpg` | `df9b2b4572a47d05f9ce5d7d24dc2ded97afd639623997ea5c314cf22e4993bd` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-05.jpg` |
| 6 | `image_5f5e4b9a-e2f2-4cc2-ab7c-63777149ba51_5_yeh2.jpg` | `07baf9849fb4d9c511bd30eb4996762d4c777a921bb264516660108cacbf67d5` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-06.jpg` |
| 7 | `image_42787789-ffb8-4799-bf58-c01270fa9ad9_6_l7ij.jpg` | `edcee3aee43770a66f151cd1782083a1ee58cc1ff213b7d01e1fd0d38334da37` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-07.jpg` |
| 8 | `1798809452291_7_vums.jpg` | `dac469c0f7d234fef058600a063d8b762b9d50efdb64ede5343392e3f46683eb` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-08.jpg` |
| 9 | `image_b1b18901-47b4-442d-9b43-846b880b79d9_8_vkkq.jpg` | `c4cf5d93a80a74179d6a694ecabfe9c0472bc2d89261b2d1729335a9ebb0e3ba` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-09.jpg` |
| 10 | `1798809513989_9_lehd.jpg` | `973af54b64a758ca67fc3bd2ea13d051ae0066c2db57c8f91ed7b601e1f1f53e` | `Docs/referencias/mascotes/gorila-das-costas-brancas/nivel-10.jpg` |

Ficha ditada por Lucas junto às imagens (visual · Ataque/Defesa/Resistência
· função), inteiro teor:

| Nível | AH | Visual | A/D/R | Função |
|---|---|---|---|---|
| 1 | 500 | Totalmente natural, sem acessórios, pelagem original, imponente e selvagem | 15/20/150 | Linha de frente, bloqueando ataques leves |
| 2 | 1.200 | Faixa de força de couro no peito com as cores da guilda | 20/27/170 | Afasta mascotes inimigos dos membros da guilda |
| 3 | 2.200 | Pulseiras reforçadas de couro grosso em ambos os braços; faixa peitoral mais espessa | 26/36/200 | Bate no solo gerando pequenas ondas de distração |
| 4 | 3.500 | Peitoral reforçado com a insígnia da guilda gravada; detalhes metálicos nas pulseiras | 35/49/240 | Intercepta ataques médios, absorvendo o dano |
| 5 | 5.000 | Cabeçal leve na testa, joelheiras de proteção e revestimento reforçado nos punhos | 50/67/300 | Provocação (taunt), forçando o foco inimigo |
| 6 | 7.000 | Pelagem das costas com brilho prateado suave; peitoral totalmente revestido em prata | 75/95/390 | Impacto ao bater no solo atinge área maior e atordoa adversários |
| 7 | 10.000 | Armadura pesada parcial (ombros, peito e punhos); dentes mais afiados e destacados | 116/138/530 | Suporta múltiplos ataques pesados simultâneos |
| 8 | 15.000 | Armadura completa (torso, braços e pernas); aura escura e imponente | 185/206/750 | Agarra e imobiliza mascotes inimigos |
| 9 | 22.000 | Armadura ornamentada com gravuras complexas, aura mais intensa, dentes com tom prateado brilhante | 303/314/1100 | Provocação em larga escala, atraindo todos os inimigos próximos |
| 10 | 35.000 | LENDÁRIO: dentes de ouro puro, armadura completa em ouro com gravuras imperiais, aura dourada intensa | 515/488/1660 | **Pancada Terrestre** — impacto devastador no solo com onda de choque gigante |

## Referências oficiais Pastor — Lucas, 2027-01-01 10:25 BRT (inteiro teor)

Sequência nova do Pastor Alemão N1–N10, rotulada nível a nível, **sem** a
inversão 1/2 da sequência anterior: esta é a referência oficial vigente do
Pastor; a anterior fica como histórico. Também trazida por Lucas, não pela
EVA. Referência visual/régua, não textura/asset copiado. Manifest:

| Nível | Arquivo original | SHA-256 | Arquivo no repo |
|---|---|---|---|
| 1 | `image_f1060a8c-aa1b-4c3b-9692-432daab4012c_10_93y9.jpg` | `285cc9f601736a3a65cd249c8b6120974c6f5a1aa4c978a86f44a0a60950bc40` | `Docs/referencias/mascotes/pastor-alemao/nivel-01.jpg` |
| 2 | `image_6effe753-5b42-4571-bc15-98ac2585412e_11_rkxn.jpg` | `fa00d4db5b8a8cbb5e02a1de932e04720a2703f55195d305aff822daf8cd6da2` | `Docs/referencias/mascotes/pastor-alemao/nivel-02.jpg` |
| 3 | `1798809733692_12_u2yb.jpg` | `1adc04f344333b1a38ce938324b00fd5ade09a37911fded9c8b3041ba7241833` | `Docs/referencias/mascotes/pastor-alemao/nivel-03.jpg` |
| 4 | `1798809756181_13_sd11.jpg` | `bc601e59a3621e5e8d9af132ea86bb222cbe82136c317f90406a65a477544f7c` | `Docs/referencias/mascotes/pastor-alemao/nivel-04.jpg` |
| 5 | `image_181a132f-47b5-4123-a6c4-3eab7b3bba4f_14_wag3.jpg` | `bf73858ed42d91cecec706009c0b50307b2549bcd44c573de4972c4780f6ffba` | `Docs/referencias/mascotes/pastor-alemao/nivel-05.jpg` |
| 6 | `1798809837818_15_8ihv.jpg` | `a90e4bb236384ea8a4313a612c0bc4bbfa814e4e481cacc6e02a97914d40ad0e` | `Docs/referencias/mascotes/pastor-alemao/nivel-06.jpg` |
| 7 | `image_b4537a9b-64ec-4cc8-8b0b-9d637c0a02ac_16_yxg3.jpg` | `03e2afab6ecba0222e74f9eb4b4457cd38e0853e24b3940d9231cc0e6b14f050` | `Docs/referencias/mascotes/pastor-alemao/nivel-07.jpg` |
| 8 | `1798809892844_17_eakk.jpg` | `cb0a0479281673e2b5070a94053049cf58cf1dd153b8a49750850d3c743656f2` | `Docs/referencias/mascotes/pastor-alemao/nivel-08.jpg` |
| 9 | `1798809916095_18_g6n1.jpg` | `45b5b91954946ce25cc7dc36a03dc5c745358cd3471b33b19b13da3a6d122001` | `Docs/referencias/mascotes/pastor-alemao/nivel-09.jpg` |
| 10 | `1798809939961_19_ghmc.jpg` | `203b98e5680af9e1f8c1c9e4f58399fae714a13f561d8035ae70982555c39363` | `Docs/referencias/mascotes/pastor-alemao/nivel-10.jpg` |

Ficha ditada por Lucas (visual · Ataque/Defesa/Resistência · função):

| Nível | Visual | A/D/R | Função |
|---|---|---|---|
| 1 | Natural, alerta e ágil | 12/15/120 | Sentinela: avista e alerta |
| 2 | Faixa peitoral tática de couro nas cores da guilda | 18/22/145 | Batedor: intercepta patrulhas |
| 3 | Coleira reforçada com fivela pesada, caneleiras dianteiras | 24/32/175 | Agilidade; caneleiras amortecem investidas |
| 4 | Peitoral de couro com placa de metal e insígnia, braceletes metálicos | 32/45/215 | Absorve frontal, flanqueia, protege a retaguarda |
| 5 | Cabeçal metálico na testa, joelheiras em todas as patas, peitoral com cravos | 46/62/270 | Investida com derrubada |
| 6 | Pelagem com brilho prateado; peitoral, braçadeiras e protetor em prata ornamentada | 70/88/350 | Latido de intimidação desacelera em área |
| 7 | Armadura pesada parcial de aço escurecido com espinhos, dentes afiados | 110/130/480 | Contra-ataque repele múltiplos |
| 8 | Armadura completa, aura escura | 175/195/690 | Fúria: imobiliza alvo prioritário com mandíbula e aura |
| 9 | Armadura ornamentada com gravuras rúnicas, dentes prateados, aura intensa | 290/300/1020 | Rosnado de provocação em área rompe formações |
| 10 | LENDÁRIO: dentes/presas de ouro, armadura imperial dourada, aura elétrica | 500/470/1550 | **Impacto Celestial / Uivo Sísmico**: investida sônica com descarga dourada, atordoa e repele ao redor |

Águia Americana ainda **sem ficha completa equivalente** (visual por nível,
A/D/R e funções) — pendência registrada, sem substituto inventado.

## Conciliação — critério delegado por Lucas, escolha de Ben57 AI (2027-01-01)

Lucas delegou em 2027-01-01 10:27 BRT: "O que você decidir eu acompanho".
A conciliação abaixo é **escolha de Ben57 AI sob critério delegado**, não
ditado novo de Lucas, e não sobrescreve nenhuma tabela exata:

1. As fichas novas (Gorila e Pastor) valem como **cânone visual + funções
   por nível + atributos de painel**.
2. O gameplay real continua governado pelas **tabelas exatas ditadas**:
   dano em vitalidade/ataque (Águia/Gorila 2..10,15; Pastor 1..9,12),
   identificação em metros e defesa como perda de vitalidade por calibre.
   Ataque/Defesa/Resistência abstratos são **rating de painel/perfil**,
   derivado e exibido — não substituem dano/defesa exatos nem viram HP
   direto sem conversão testada.
3. Dinâmica em três papéis: **Gorila tanque provocador**
   (taunt/atordoar/imobilizar/Pancada Terrestre), **Pastor sentinela veloz**
   (alerta/flanco/derrubada/desacelerar/Uivo), **Águia rasante burst frágil**
   (ficha pendente). Funções de área/controle entram gated por
   cooldown/duração/raio a balancear em teste, respeitando
   atacar = defender o tutor e a identificação exata como gatilho.
4. **Pergunta/proposta de balanceamento (não cânone silencioso):** os
   atributos novos do Pastor (N10 500/470/1550) ficam perto demais do
   Gorila (515/488/1660) e apagam o papel; a tabela abstrata anterior
   diferenciava mais (Pastor ataque 10→330 — **divergência registrada,
   não sobrescrita**; a ficha nova diz 12→500). Proposta Ben57: manter as
   fichas, mas recalibrar o rating de painel por papel antes de ligar na
   sim — Gorila maior Defesa/Resistência, Pastor maior
   velocidade/identificação com Ataque menor, Águia maior pico de Ataque e
   menor Defesa/Resistência. Números finais só após simulação/teste e
   veredito de Lucas no G100.

Conflitos/perguntas abertas que precisam de decisão ou prova, sem resolver
por conta própria: taunt/atordoar/imobilizar/desacelerar vs cânone
atacar = defender o tutor (conciliado acima como controle gated, gatilho =
identificação exata; cooldown/duração/raio em aberto); postura bípede dos
níveis altos do Gorila nas referências vs animal quadrúpede no Ring;
cores da guilda na faixa N2 (Gorila e Pastor) — como a bandeira/cor da
guilda pinta a peça sem quebrar a leitura no G100; rating de painel final
por papel (item 4); ficha completa da Águia.

## Referências oficiais Águia — Lucas, 2027-01-01 10:42 BRT (inteiro teor)

Lucas trouxe a Águia completa N1–N10. Com isso os três mascotes têm ficha
completa trazida por Lucas, **nenhum pela EVA**. Nome nas imagens/ficha:
**ÁGUIA DE CABEÇA BRANCA**; cânone anterior dizia **Águia Americana** —
registrado como alias/divergência de nome, **sem renomear silencioso**
(decisão de Lucas qual nome fica oficial). Referência visual/régua, não
textura/asset copiado. Manifest:

| Nível | Arquivo original | SHA-256 | Arquivo no repo |
|---|---|---|---|
| 1 | `1798810462811_20_9bjh.jpg` | `f37b5ac646a8dde5adc2ce0860313ac429a6becf59e59eca48965105c485ab8d` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-01.jpg` |
| 2 | `1798810508710_21_0ypk.jpg` | `fa285de0f863763832a463e821a0e43066664c31d9c529d6990ba2771e476e2a` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-02.jpg` |
| 3 | `1798810538438_22_wbpp.jpg` | `0716b3c6049213f948a17ffa8e4ed1248f0962f38d92665b200e9e01eedefe08` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-03.jpg` |
| 4 | `1798810568764_23_pop4.jpg` | `8b531737dce8e347f6d780b7ec5eb3e63a399d0e8701147202ed4f3d1bfb5f86` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-04.jpg` |
| 5 | `1798810628816_24_r7bi.jpg` | `27cc472f649fe374cc1f1c9ef1675c98d2fe988d9eb82e9607ffa03ab88a9868` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-05.jpg` |
| 6 | `1798810657372_25_gdbq.jpg` | `c5656401e7ce4cdd50cf5cad67abfc5084c6fcac94ecd47a1f7fe255aa676546` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-06.jpg` |
| 7 | `1798810718161_26_zhzg.jpg` | `2a92604c16a1f2d2b87ab21496c0f12934cb7e46228341a9844c9c416c4e1421` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-07.jpg` |
| 8 | `1798810743997_27_1yit.jpg` | `607f649a8e3e15a2144f185bd7df44e632b982b4b6cd716f3f2abc49aff3d296` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-08.jpg` |
| 9 | `1798810877624_28_f1az.jpg` | `731c1aeff54b5da0f1e108184e4f0851825e4e9e0b65a8bbaff8146bb7b2b484` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-09.jpg` |
| 10 | `1798810934925_29_z9bn.jpg` | `a40cc51800490b97234a470c213d891fa5b037fefb2cf01609d891e4b91d8484` | `Docs/referencias/mascotes/aguia-de-cabeca-branca/nivel-10.jpg` |

Ficha ditada por Lucas (visual · Ataque/Defesa/Resistência · função):

| Nível | Visual | A/D/R | Função |
|---|---|---|---|
| 1 | Natural, plumagem impecável, olhar penetrante, garras afiadas, ruínas | 16/12/110 | Reconhecimento aéreo, rasante em alvos vulneráveis |
| 2 | Peitoral de couro tático nas cores da guilda | 22/16/130 | Batedor aéreo, investidas desestabilizam |
| 3 | Caneleiras de couro nas pernas, peitoral espesso | 28/24/160 | Rasantes de impacto desorientam, abrem brecha |
| 4 | Peitoral de couro com placas metálicas e insígnia, braceletes de aço | 38/35/200 | Mergulho em unidades médias, absorve contra-ataques |
| 5 | Cabeçal de metal na testa, reforço nas juntas das asas e patas/garras | 55/48/250 | Provocação aérea: mergulhos e gritos atraem adversários e mascotes |
| 6 | Plumagem com brilho prateado, peitoral e braçadeiras em prata entalhada | 80/68/320 | Impacto de asa: rajadas de vento atordoam em área |
| 7 | Armadura parcial pesada em peito/juntas/patas, bico e garras afiados | 122/98/430 | Suporta ataques aéreos, intercepta mascotes voadores |
| 8 | Armadura completa, aura escura | 192/154/610 | **Garra de ferro**: agarra, ergue e imobiliza mascotes e jogadores em pleno ar, soltando em queda livre |
| 9 | Armadura ornamentada com runas, bico prateado, aura de névoa | 315/250/920 | Grito em área provoca e desorienta até 80 m |
| 10 | LENDÁRIO: bico e garras de ouro, armadura imperial dourada, aura eletrizante | 525/410/1420 | **Impacto Sônico / Tempestade Celestial**: onda de choque e relâmpagos derrubam com dano massivo até 120 m |

Conciliação da Águia (mesma regra delegada): ficha = visual/funções/rating
de painel; gameplay nas tabelas exatas. Marcações abertas: **N6** imagem
com plumagem quase toda branca perde cabeça branca/corpo marrom da espécie
— desvio visual a corrigir na régua, não cânone de cor; **N8** agarrar
jogador e soltar em queda é controle potencialmente letal — precisa gate,
cooldown, contra-jogo e decisão de Lucas antes de qualquer sim; raios
**80 m (N9) e 120 m (N10)** vs identificação exata máxima de 100 m no N10,
e "dano massivo" vs tabela exata de dano 15 no N10 — área/controle gated
por balanceamento, dano segue a tabela exata até conversão testada.


**Nome oficial decidido por Lucas em 2027-01-01 10:43 BRT:** Águia de Cabeça Branca — "Vamos manter cabeça branca que é o nome verdadeiro". "Águia Americana" fica apenas como nome anterior/histórico para rastreio; SSOT usa o nome oficial, sem ambiguidade.
