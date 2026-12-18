# CIGKV — Vale + Mirante · F0 (medição e encaixe)

**Data:** 2026-12-18 · **Desenho aprovado por Lucas** (vale no meio do
CIGKV, base militar com mirante de franco-atirador, subidas exclusivas
pelo Sul e pelo Leste, Norte/Oeste em penhascos e abismos,
placa-bandeira com o logo oficial do KR no alto).

## Encaixe dimensional (coordenadas reais)

Convenção: norte = −Z, sul = +Z, leste = +X, oeste = −X. Spawn
canônico (0, 335) ao sul, olhando para o centro.

| Elemento | Posição | Altura |
|---|---|---|
| Vale (elipse 190 × 160 m) | centro (0, 10) | fundo −7 m |
| Platô da base (Armory Hub) | (0, 0), r = 36 m | y = 0 (intacto) |
| Mirante (ombro norte) | (0, −88), r = 16 m | +7 m (14 m sobre o fundo) |
| Placa-bandeira KR | (0, −96) | base +7 m, topo +15 m |
| Rota Sul (larga, militar) | corredor \|x\| ≤ 7, z 150 → −72 | inclinação máx. 19,3° |
| Rota Leste (estreita) | corredor \|z + 88\| ≤ 4, x 140 → 14 | inclinação máx. 4,8° |
| Penhascos Norte/Oeste | queda em ≤ 5 m | inclinação > 75° |

Plano puro em `game-runtime/src/game3d/valeMirantePlan.js`
(`valeHeightAt` = fonte única candidata da F1: render, colisão, bots e
previsão leem a mesma função). Prova executável em
`game-runtime/test/cigkv-vale-mirante-f0.test.js`: rotas ≤ 22°,
penhascos > 60°, bandeira no eixo do olhar do spawn a 431 m (destino
legível, sem ocluir tanque/Hummer/barris/Torre do pouso).

## Orçamento medido (main 21d98a9 + correção desta frente)

Cena Low do CIGKV, seed 555, cena inteira: **179.105 tris** +
2.440 dos GLBs forjados = **181.545 ≤ 182.000**. Margem real:
**455 tris** — a estrutura do mirante (meta ≤ 6.000 tris, ≤ 6 draws,
0 PointLight) **não cabe sem financiamento declarado** na F1/F2
(segmentos de horizonte e/ou instancing; nunca remoção de marco).

## Correção da main entregue junto (causa demonstrada)

A main `21d98a9` estava vermelha no Validate. Causas nomeadas rodando
a suíte: (1) os builders da estação de Barburhen e do templo de
Priadus voltaram às posições pré-Fase 10 no merge da #585, enquanto os
colisores ficaram nas posições novas da #583 — visual ≠ colisor,
teste cego 60/60; (2) a soma #582 + #584 + #585 estourou o teto Low
em 1.009 tris. Correção: builders de volta a `at(62,-4)`/`at(62,2)` e
financiamento por técnica (segmentos de horizonte do CIGKV Low
64 → 58, −1.464 tris, precedente de Barburhen; relevo só fora da área
jogável).

**Aprendizado (lei da melhora constante):** merge limpo não é merge
íntegro — frente que toca `worldmarks3d.js` precisa re-provar as
posições da Fase 10 no head resultante, não só no seu próprio head.

## Próxima fase

F1 — relevo, rotas e colisão sobre `valeHeightAt`, com financiamento
de tris declarado e prova de vault/mantle sem terceira rota. Só com
autorização específica de Lucas para o checkout da F1.
