# Bundle do runtime: carregamento lazy do GLTFLoader

## Mudança

`src/game3d/assets3d.js` passou a importar `GLTFLoader` dinamicamente apenas quando `loadGltfModel()` é chamado pela primeira vez. A promessa do loader é memoizada e compartilhada entre chamadas concorrentes, evitando imports duplicados. A promessa por modelo continua em cache; falhas de importação são recuperáveis e modelos ausentes/falhos continuam retornando `null`, preservando o fallback procedural existente.

O efeito pretendido é retirar o loader do caminho eager de inicialização e baixá-lo somente quando a execução realmente solicita um modelo GLTF. O chunk não é removido: ele é adiado e ainda precisa ser baixado quando o caminho de GLTF é usado.

## Medição da mudança original (#443)

Comparação dos builds de produção antes/depois da mudança. Os tamanhos minificados antes/depois são os informados pelo Vite; a coluna gzip registra somente os valores disponíveis no build atual.

| Métrica | Antes (minificado) | Depois (minificado) | Depois (gzip) |
|---|---:|---:|---:|
| Bundle JavaScript principal | 1.368,48 kB | 1.324,75 kB | 382,95 kB |
| Chunk lazy do GLTFLoader | — | 44,94 kB | 13,31 kB |

Na medição original, o bundle principal diminuiu **43,73 kB (3,19%)**. Essa redução descreve o bundle principal, não uma economia equivalente no total de JavaScript transferido quando um GLTF é solicitado. O tamanho do chunk separado também depende do grafo de dependências e do agrupamento do Vite; não deve ser tratado como uma medição isolada do código-fonte de `GLTFLoader`.

A mudança removeu o aviso do Vite de importação mista (dinâmica e estática) do `GLTFLoader`, que antes impedia o split efetivo. Naquela medição, o build ainda emitia o aviso geral de chunks maiores que 500 kB. A revalidação do código atual está registrada abaixo.

## Revalidação local na main

Executada em 10/12/2026 no commit `ee9adc1` da `main`, em worktree limpa. A suíte completa passou com **1.693 testes aprovados, 13 ignorados e 0 falhas**. O build de produção com Vite 6.4.4 também passou, com 110 módulos transformados.

| Artefato no build atual | Minificado | Gzip |
|---|---:|---:|
| Bundle JavaScript principal | 1.415,83 kB | 407,24 kB |
| Chunk lazy do GLTFLoader | 44,94 kB | 13,31 kB |

O chunk do `GLTFLoader` continua separado e o build não emite mais o aviso de importação mista. O aviso geral para chunks acima de 500 kB permanece por causa do bundle principal. A `main` inclui funcionalidades mescladas depois da medição original; portanto, o tamanho atual não é uma comparação isolada do efeito da #443 com os números históricos.

## Validação original da PR #443

- Build de produção do `game-runtime`: aprovado; chunk lazy gerado (44,94 kB minificado / 13,31 kB gzip).
- Suíte completa: 1.473 aprovados, 13 ignorados, 0 falhas.
- Smoke test no browser sandbox: o chunk dinâmico e os quatro modelos GLTF foram carregados. Uma verificação visual prolongada não foi conclusiva porque o contexto WebGL foi perdido; portanto, esse smoke test confirma o caminho de carregamento, mas não substitui uma revisão visual prolongada em browser estável.
- Testes de regressão em `test/assets3d-lazy-loader.test.js`: deduplicação, memoização, fallback e reset do cache.

## Reprodução

A partir de `game-runtime/`, execute `npm run build` e `npm test`. Compare o bundle principal e o chunk de `GLTFLoader` na saída do Vite. Para avaliar impacto de rede real, meça também a navegação que não solicita GLTF e a primeira solicitação de modelo, mantendo versão de browser, cache e compressão constantes; não some os tamanhos minificados e interprete essa soma como transferência inicial.
