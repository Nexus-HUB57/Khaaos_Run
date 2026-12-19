# Falha ao carregar o runtime 3D — ciclo TDZ dos chunks do Three (2026-12-19)

## Sintoma

BUILD `a714d1a` (merges #613 + #614): gcodegames.top abria o shell leve
(abertura/modal) e caía no overlay "Falha ao carregar o runtime 3D.
Recarregue a página ou verifique a conexão." Reproduzido no G100 do
Lucas e em desktop limpo (2/2, inclusive após reload) — não era cache
nem conexão do aparelho.

## Causa demonstrada

O overlay é o `.catch()` do `import('./main3d.js')` em
`game-runtime/src/game3d/bootstrap.js`. Reproduzindo o bundle de
produção fora do navegador, o import dinâmico rejeitava com:

```
ReferenceError: Cannot access 'Jt' before initialization
    at .../dist/assets/three-math-<hash>.js
```

`manualChunks` (game-runtime/vite.config.js) fatiava `three/src` por
diretório (`three-root`, `three-math`, `three-scenes`, ...), gerando
chunks mutuamente cíclicos — o build avisava "Circular chunk:
three-root -> three-scenes -> three-math -> three-root" (e 7 outros).
Com ciclos entre chunks, a ordem de avaliação pode acessar uma
constante antes da inicialização (TDZ) conforme o grafo do jogo muda;
o dev server não reproduz (ESM nativo, sem manualChunks) e a suíte
verde não pegava. Mesma classe dos incidentes de 2026-12-11
(worldMusic/game-other) e 2026-12-14 (#530, entities3d→gait).

## Correção

`three/src` inteiro num chunk só (`three-runtime-cycle`); os
`three-examples-*` seguem separados (importam do Three, o Three não
importa deles). Resultado no build de produção: **zero avisos
"Circular chunk"** e boot do bundle com `runtime 3D async:ready`.
Bytes totais equivalentes (mesmo código, um arquivo em vez de oito).

## Guarda

`game-runtime/test/build-chunks.test.js` — "three/src inteiro num
chunk só (ciclo TDZ 2026-12-19, BUILD a714d1a)": vermelho no
`manualChunks` antigo, verde no novo. Fatiar `three/src` por
diretório não volta.

## Reteste (Lucas, G100)

Após merge + deploy success, conferir o BUILD novo no F3 e rodar:
abertura pulável → cadastro → QG → juramento EP555 → ponte ao CIGKV,
retrato e paisagem, sem overlay de falha; solo sem grade nos quatro
mundos (#613). #615/#616 seguem em paralelo — não mergear antes desta
correção pousar e o runtime voltar.
