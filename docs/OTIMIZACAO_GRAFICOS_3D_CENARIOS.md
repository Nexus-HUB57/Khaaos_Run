# Otimização de gráficos 3D e cenários

Data: 2026-12-15

## Mudança

O HTML do cliente 3D agora carrega `src/game3d/bootstrap.js`. O bootstrap aplica os estilos e importa `main3d.js` de forma assíncrona. O runtime Three.js deixou de bloquear o parsing inicial da página.

O build preserva a separação já existente na main: `manualChunks` divide Three.js por diretórios (`three-runtime-cycle`, `three-*` e `three-examples-*`) e os módulos do jogo pelos packs de `vite.game-chunks.json`. Na resolução de conflitos com a main, essa função foi mantida em vez do objeto `manualChunks: { three: ['three'] }` da branch original, porque ela também sustenta a doutrina anti-TDZ dos packs. `bootstrap.js`, `webglFallback.js` e `styles3d.css` vivem no chunk dedicado `game-bootstrap`, distinto do pack do `main3d.js`, para não apagar a fronteira do import dinâmico nem arrastar o `game-pack-01` para o entry pelo CSS (o que gerava `Circular chunk: game-bootstrap -> game-pack-01 -> game-bootstrap` no build resolvido).

## Medição

Os números abaixo são a medição original da branch do PR #543, antes da resolução com a main atual; servem como registro da intenção e devem ser remedidos no build do head resolvido antes de qualquer claim novo de tamanho.

Build antes da mudança:

- entrypoint 3D: aproximadamente 1.416 kB minificados;
- runtime e vendor no mesmo chunk.

Build depois da mudança:

- bootstrap inicial: 1,91 kB minificados;
- runtime de cenários: 851,50 kB;
- vendor Three.js: 562,89 kB;
- `GLTFLoader`: 45,06 kB carregado separadamente.

O tamanho total transferido do runtime não é reduzido por esta mudança. O ganho está no primeiro carregamento: o shell visual pode aparecer antes, o parser não precisa processar o jogo inteiro como entrypoint e o vendor gráfico fica cacheável.

## Contratos preservados

- `main3d.js` continua sendo o runtime único do modo 3D;
- `classic.html` não muda;
- carregamento de GLB continua sob demanda;
- seed, cenários, física, loot e contratos de gameplay não mudam;
- os testes de cenários e dressing continuam determinísticos.

## Validação

- `npm run build`: aprovado;
- `entrypoint-split.test.js`: aprovado;
- `scenarios.test.js`: aprovado;
- `district-dressing.test.js`: aprovado;
- suíte combinada: 20 testes aprovados, 0 falhas.
