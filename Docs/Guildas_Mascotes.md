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
