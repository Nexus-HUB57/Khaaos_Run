# Boot vivo do modal de inserção — "botões estáticos" (2026-12-15)

## Incidente

No moto g(100) do Lucas (BUILD ff756a3): modal de inserção visível,
teatro só com CIGKV/Barburhen (HTML estático), operativo em
"CARREGANDO…" e botões sem resposta — "parecia quebrado". Terceira vez
da família (2026-12-11 worldMusic/TDZ, 2026-12-14 #530 ciclo de
chunks): o sintoma é sempre o mesmo, a causa muda.

## Causa demonstrada

Seletores e handlers do modal só eram ligados no fim do construtor do
`Game3D`, depois da construção síncrona do mundo 5× inteiro
(`initRenderer/initWorld/initEntities/initCamera/initInput/HUD`), e o
bootstrap não tinha captura de erro nem superfície de falha. Qualquer
exceção, travamento ou demora na construção no aparelho deixava o
modal morto em silêncio. Os botões da #546 estavam corretos — o boot
nunca chegava a ligá-los.

## Correção (boot3d.js)

1. **Seletores e botões nascem vivos antes do mundo**: o bootstrap
   popula os 5 mundos + operativos, liga a troca de teatro e os
   botões APERTAR CINTO/SALTAR NO CAOS, mostra "Carregando o mundo…"
   e cede um frame para pintar antes da construção pesada.
2. **Clique durante o carregamento enfileira** (1×, com feedback) e é
   aplicado ao ficar pronto; depois o HUD assume sem duplicar.
3. **Falha aparece na tela** com botão RECARREGAR — inclusive nos
   imports dinâmicos online/espectador. Nunca silêncio.
4. Operativo trocado durante o carregamento é respeitado pelo
   construtor.

## Guarda

`test/boot-morto.test.js` (provada vermelha no estado antigo): ordem
do bootstrap (seletores/botões antes de `new Game3D`), fila de
entrada sem duplicar, erro com superfície, `boot3d.js` no mesmo pack
do `main3d.js` (sem aresta nova entre chunks; mapa total segue em
`build-chunks.test.js`).

## Aprendizado

Modal morto é sintoma, não causa: a defesa permanente é o boot nascer
vivo e falhar alto. Recurso que só existe depois da construção pesada
não existe para quem travou no caminho.
