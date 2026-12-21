# Mapa redondo — jogador no centro e perímetros legíveis

Veredito do Lucas no G100, 2026-12-21 (BUILD `781abb6`, após aprovar
primeira pessoa/strafe/ícones): *"o mapa não centraliza ... ele
precisa mostrar melhor os perímetros"*.

## Causa demonstrada

O jogador já era o centro matemático do radar (`translate(size/2)`
+ mundo deslizando), mas o canvas interno de 196 px é exibido a
72 px (paisagem) / 88 px (retrato) no celular: a seta do jogador
tinha ~4–5 px na tela e os traços dos anéis, <1 px visível. Além
disso o radar não desenhava o perímetro do mundo/arena, não
sombreava a área fora da zona segura, a grade de 50 m competia com
os perímetros e, quando a borda da zona saía da janela de 480 m,
nenhuma indicação de direção/distância existia.

## Correção (somente `hud3d.js`, sem custo de cena)

1. **Compensação canvas→tela** (`minimapUnit(size, clientWidth)`):
   toda espessura e marcador é dimensionado em px de tela e
   multiplicado pela razão canvas/tela (72/88/196 px).
2. **Jogador FIXO no centro** por construção (desenhado em 0,0 na
   camada fixa do radar): seta grande com halo, contorno escuro e
   ponto central — legível a 72 px, apontando a direção de mira.
3. **Perímetros com traço visível**: mundo/arena (quadrado do
   layout, `world.size`), zona segura atual, anel-alvo tracejado
   (quando difere do atual) e círculo final + pátio do Ponto de
   Resgate (emblema oficial KR).
4. **Fora da zona segura sombreado** (véu quente, `evenodd`): o
   perímetro se reconhece de relance.
5. **Chip de borda com direção + distância** quando um perímetro
   está fora da janela do radar: `ZONA 123m`, `ALVO 45m`,
   `MUNDO 210m`, `KR 300m` — colado na borda do mapa redondo na
   direção da borda mais próxima (`minimapCircleIndicator` /
   `minimapSquareIndicator`, decisões puras testáveis).
6. Grade do mundo de 100 m (a de 50 m competia com os perímetros),
   recorte circular do radar por construção; mapa redondo sem
   moldura quadrada no lado direito e mapa tático ao tocar,
   preservados. Janela do radar segue 480 m.

## Prova

- Guarda `game-runtime/test/mapa-perimetros.test.js` (vermelho
  antes, verde depois): compensação 72/88/196, indicador circular
  dentro/fora/visível, indicador quadrado do mundo, desenho com
  jogador no centro/perímetros/chips, mapa redondo à direita.
- Lote afetado de HUD/mapa verde; build de produção verde sem
  "Circular chunk".
- Reteste no G100 após merge+deploy (BUILD novo no F3): jogador
  inequivocamente no centro em retrato e paisagem; perímetros do
  mundo/zona/alvo/resgate legíveis; fora da zona sombreado; chips
  de direção/distância quando a borda sai da janela; FPS Low
  mantido. O veredito é do Lucas no aparelho.
