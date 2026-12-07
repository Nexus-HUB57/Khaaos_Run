# Bundle do runtime: carregamento lazy do GLTFLoader

## Mudança

`src/game3d/assets3d.js` passou a importar `GLTFLoader` dinamicamente apenas quando `loadGltfModel()` é chamado pela primeira vez. A promessa do loader é memoizada e compartilhada entre chamadas concorrentes, evitando imports duplicados. A promessa por modelo continua em cache; falhas de importação são recuperáveis e modelos ausentes/falhos continuam retornando `null`, preservando o fallback procedural existente.

O efeito pretendido é retirar o loader do caminho eager de inicialização e baixá-lo somente quando a execução realmente solicita um modelo GLTF. O chunk não é removido: ele é adiado e ainda precisa ser baixado quando o caminho de GLTF é usado.

## Medição local do build

Comparação dos builds de produção antes/depois da mudança. Os tamanhos minificados antes/depois são os informados pelo Vite; a coluna gzip registra somente os valores disponíveis no build atual.

| Métrica | Antes (minificado) | Depois (minificado) | Depois (gzip) |
|---|---:|---:|---:|
| Bundle JavaScript principal | 1.368,48 kB | 1.324,75 kB | 382,95 kB |
| Chunk lazy do GLTFLoader | — | 44,94 kB | 13,31 kB |

O bundle principal diminuiu **43,73 kB (3,19%)**. Essa redução descreve o bundle principal, não uma economia equivalente no total de JavaScript transferido quando um GLTF é solicitado. O tamanho do chunk separado também depende do grafo de dependências e do agrupamento do Vite; não deve ser tratado como uma medição isolada do código-fonte de `GLTFLoader`.

A mudança removeu o aviso do Vite de importação mista (dinâmica e estática) do `GLTFLoader`, que antes impedia o split efetivo. O build atual ainda emite o aviso geral de chunks maiores que 500 kB, pois o bundle principal tem 1.324,75 kB minificados. Portanto, a alteração resolve a importação mista e adia parte do código; ela não elimina o aviso de tamanho nem reduz todo o JavaScript do jogo.

## Validação

- Build de produção do `game-runtime`: aprovado; chunk lazy gerado (44,94 kB minificado / 13,31 kB gzip).
- Suíte completa: 1.473 aprovados, 13 ignorados, 0 falhas.
- Smoke test no browser sandbox: o chunk dinâmico e os quatro modelos GLTF foram carregados. Uma verificação visual prolongada não foi conclusiva porque o contexto WebGL foi perdido; portanto, esse smoke test confirma o caminho de carregamento, mas não substitui uma revisão visual prolongada em browser estável.
- Testes de regressão em `test/assets3d-lazy-loader.test.js`: deduplicação, memoização, fallback e reset do cache.

## Reprodução

A partir de `game-runtime/`, execute `npm run build` e `npm test`. Compare o bundle principal e o chunk de `GLTFLoader` na saída do Vite. Para avaliar impacto de rede real, meça também a navegação que não solicita GLTF e a primeira solicitação de modelo, mantendo versão de browser, cache e compressão constantes; não some os tamanhos minificados e interprete essa soma como transferência inicial.
