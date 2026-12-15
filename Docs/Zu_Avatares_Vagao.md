# Upgrade visual de avatares e vagão do Zu (2026-12-14)

> Decisão do Lucas: upgrade visual mantendo o Zu **jogável** — sem vídeo de
> entrada. O evento do ring a bordo (acidente/incêndio/bomba, regra de
> design dele) e o salto para escapar seguem gameplay; cinema entra dentro
> do 3D real (câmera, luz, som), sem tirar controle nem mudar tempos.

## Veredito que originou a frente

Print do interior do trem em Barburhen (BUILD 9cfac2c): "o vagão ainda
deixa a desejar, os avatares estão muito amadores, personagens de início
de desenvolvimento 3D".

## Causa demonstrada

- Passageiro sentado = cilindro liso com material **metálico** (metal .82,
  rough .34) pintado na cor do colete — um tubo brilhante sem colete,
  ombros, gola, cinto ou equipamento; braços/mãos de pele nua em cápsula/
  esfera; pernas pretas sem cor de uniforme; pé = caixa lisa.
- Interior do vagão 0 = caixas lisas (piso, teto, anteparas, bancos de
  chapa) com luz de cabine fraca — cenário de papelão.
- A construção do passageiro vivia **duplicada** em `trainRide3d.js` e
  `convoyRide3d.js` (cada correção anterior precisou ser feita duas vezes).
- Corpo GLB do operativo no mundo: materiais do asset com brilho de
  plástico (roughness baixo/metalness alto p/ tecido e pele).

## O que mudou

- **`passenger3d.js`** (novo, chunk `game-pack-01` registrado): gramática
  única do passageiro — tronco fundido de operativo (peito V-taper, placa
  de colete com bolsos MOLLE, mochila, ombreiras, gola, pescoço, cinto,
  coldre), capacete militar, cabeça esculpida, bota com cano/biqueira/
  sola, luva; materiais foscos de tecido/pele; paletas determinísticas
  por lugar (colete, pele, uniforme — sem aleatoriedade).
- **Trem e comboio** consomem a mesma gramática nos mesmos coletores
  instanciados: **zero draw call nova** (trem 147/147, comboio 31).
  O tronco agora **gira com a face do lugar** (a placa do colete é
  direcional — mesma lição da viseira na nuca do reteste 10-12).
- **Interior do vagão 0**: piso com corredor antiderrapante e juntas,
  teto com nervuras e calhas de luz, anteparas com porta de
  intercomunicação emoldurada, bancos de **ripas fundidas**, piers no
  painel do tema, luz de cabine mais presente (mesmas 2 PointLights).
- **Corpo GLB**: materiais clonados por corpo e presos em faixa fosca
  (roughness ≥ .58, metalness ≤ .32, envMapIntensity .55) — fim do
  boneco de vinil, sem mutar o asset em cache.

## Orçamento (sonda headless, mesmos parâmetros)

| Cena | Meshes | Tris instanciados (100 lugares) |
|---|---:|---:|
| Trem antes | 147 | 272.344 |
| Trem depois | 147 | 323.384 |
| Comboio antes | 31 | 261.728 |
| Comboio depois | 31 | 311.448 |

O delta conta os 100 lugares do protocolo (90 ocultos em escala 0 na
partida default de 10 — custo de vértice degenerado). Com 10 ocupados, o
custo visível novo é ~7 mil tris. Nenhum marco removido.

## Aprendizado (lei da melhora constante)

**Material errado lê como modelo errado.** O passageiro já tinha anatomia
sentada, respiração e capacete militar — mas o tronco metálico brilhante
apagava tudo e lia "boneco de início de 3D". Antes de modelar mais,
conferir se o material conta a mesma história que a geometria. E gramática
duplicada cobra a correção duas vezes: passageiro agora é um módulo só.

## Ficou para depois (honesto)

- Animação sentada segue respiração/olhar da SSOT (sem gesto de braço
  novo); rosto segue viseira + perfil esculpido (sem textura facial nova).
- Textura de tecido/camuflagem no tronco do passageiro (cor fosca por
  instância nesta frente).
- O veredito final é o reteste no moto g(100) do Lucas.
