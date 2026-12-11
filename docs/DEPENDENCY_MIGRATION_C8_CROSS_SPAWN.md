# Plano de migração de c8, cross-spawn e cobertura

## Decisão para o PR atual

Não atualizar `c8`, `cross-spawn` ou a árvore transitiva neste PR. A falha bloqueante do PR #475 pertence ao checkout sem Git LFS no job `Verify app before image delivery`. A correção do workflow é independente das vulnerabilidades de desenvolvimento.

A auditoria de dependências deve entrar em um PR separado. Isso mantém a correção do pipeline pequena e permite avaliar a compatibilidade da cobertura sem misturá-la com a correção dos gates UE5/CIGKV.

## Estado medido

A auditoria foi executada no branch `docs/khaaos-run-official-roadmap` com o lockfile atual.

| Item | Estado | Escopo |
| --- | --- | --- |
| `cross-spawn` | `7.0.6`, transitivo | Ferramenta de desenvolvimento via `c8` → `foreground-child` |
| `c8` | `12.0.0`, dependência direta de desenvolvimento | Scripts de cobertura do app e do `game-runtime` |
| `test-exclude` | `8.0.0`, transitivo | Seleção de arquivos instrumentados pelo `c8` |
| `glob` | `13.0.6`, transitivo | Exclusão e descoberta de arquivos |
| `minimatch` | `10.2.6`, transitivo | Padrões usados por `glob` e `test-exclude` |
| Auditoria de produção | `0` vulnerabilidades | Dependências instaladas com `--omit=dev` |
| Auditoria completa | `5` entradas | Somente dependências de desenvolvimento |

As cinco entradas são uma crítica em `cross-spawn` e quatro moderadas envolvendo `c8`, `glob`, `minimatch` e `test-exclude`. O relatório salvo durante a auditoria identificou como correção automática sugerida para parte da árvore uma troca major de `c8` para `9.1.0`. Essa sugestão não deve ser aplicada sem validar a compatibilidade, pois ela não é uma atualização conservadora da versão direta atual `12.0.0`.

## Cadeia de dependências

A cadeia observada no lockfile é:

```text
c8@12.0.0
├─ foreground-child@3.3.0
│  └─ cross-spawn@7.0.6
└─ test-exclude@8.0.0
   ├─ glob@13.0.6
   │  └─ minimatch@10.2.6
   └─ minimatch@10.2.6
```

`cross-spawn` não é dependência de runtime do servidor. O caminho de produção continua limpo na auditoria `npm audit --omit=dev`. O risco atual está nos comandos executados durante desenvolvimento e CI, especialmente em runners Windows ou em ferramentas que formem comandos a partir de entradas não confiáveis.

## Estratégia de atualização

### Etapa 1 — estabelecer a linha de base

Criar uma branch exclusiva para a dependência e registrar:

- `node --version` com Node.js 22;
- `npm --version`;
- `npm ls c8 foreground-child cross-spawn test-exclude glob minimatch --all`;
- `npm audit --omit=dev --json`;
- `npm audit --json`;
- resultados de `npm run coverage:official`, `npm run coverage:gate` e `npm --prefix game-runtime run coverage`;
- tamanho e existência dos relatórios LCOV e JSON.

A atualização deve começar com um lockfile limpo e sem executar `npm audit fix` diretamente.

### Etapa 2 — resolver primeiro o risco de cross-spawn

Identificar, na data da implementação, a versão corrigida publicada para a faixa usada por `foreground-child`. Atualizar o pai transitivo (`foreground-child` ou `c8`) quando houver uma combinação compatível. Usar `overrides` apenas como medida temporária e documentada, depois de confirmar que:

- o pacote consumidor aceita a versão selecionada;
- a instalação com `npm ci` reproduz exatamente o lockfile;
- os scripts de cobertura continuam iniciando processos normalmente;
- a árvore não cria uma segunda versão vulnerável de `cross-spawn`.

O teste deve incluir os caminhos de execução de processos usados no Linux do CI. Se houver suporte Windows no projeto, executar também a matriz Windows antes de fechar o PR, porque os avisos de `cross-spawn` são específicos da forma de criação de processos nesse sistema.

### Etapa 3 — avaliar c8 sem downgrade cego

Comparar a versão atual `12.0.0` com a versão major indicada pelo relatório de auditoria. A decisão deve ser baseada no changelog e no comportamento observado, não apenas no campo `fixAvailable`.

Há duas rotas aceitáveis:

1. **Manter `c8@12` e atualizar transitivos compatíveis**, se a árvore corrigida puder ser resolvida sem alterar o contrato do c8.
2. **Migrar para outra major**, somente se os comandos de cobertura e os relatórios permanecerem compatíveis e a mudança for revisada como migração de ferramenta.

A segunda rota exige comparar opções de CLI, formato dos relatórios, suporte a Node.js 22, tratamento de `--all`, `--include`, `--exclude`, `--extension` e `--reports-dir`, além do comportamento de subcomandos iniciados pelo `c8`.

### Etapa 4 — revalidar o repositório inteiro

Depois da alteração do lockfile, executar:

```bash
npm ci --no-audit --no-fund
npm ci --prefix game-runtime --no-audit --no-fund
npm run coverage:official
npm run coverage:gate
npm --prefix game-runtime run coverage
npm run check
npm run build
npm run verify:all
npm audit --omit=dev
npm audit
```

Os testes de Playwright e os fluxos que usam a instalação raiz também devem ser executados. A cobertura deve ser comparada com a linha de base por arquivo e pelo limiar do projeto. Uma pequena diferença de instrumentação deve ser explicada no PR, não absorvida silenciosamente.

## Critérios de aceite

A migração pode ser aprovada quando todos os critérios abaixo forem verdadeiros:

- `npm ci` e `npm ci --prefix game-runtime` passam com o lockfile versionado;
- não existe `cross-spawn` vulnerável na árvore efetivamente instalada;
- `npm audit --omit=dev` continua com zero vulnerabilidades;
- a decisão sobre eventuais avisos restantes de desenvolvimento está registrada, com severidade e justificativa;
- `coverage:official`, `coverage:gate` e `game-runtime` geram os relatórios esperados;
- o limiar de cobertura não cai;
- `npm run check`, `npm run build`, testes unitários, integração, E2E e `verify:all` passam;
- Node.js 22 continua suportado;
- o pipeline de CI usa o mesmo lockfile e não depende de `npm audit fix` em tempo de execução;
- o diff contém apenas a atualização de dependências, lockfile, testes de compatibilidade e documentação associada.

## Riscos e mitigação

| Risco | Mitigação |
| --- | --- |
| Downgrade acidental de `c8` por sugestão automática | Revisar a major explicitamente e testar a CLI antes de aceitar o lockfile |
| Mudança no conjunto de arquivos instrumentados | Comparar `coverage-summary.json`, LCOV e lista de arquivos com a linha de base |
| Quebra em Node.js 22 | Rodar a matriz de cobertura no Node.js 22 antes do merge |
| Quebra do Playwright ou de scripts que geram subprocessos | Executar a suíte E2E e os scripts de CI em ambiente limpo |
| Override deixa outra cópia vulnerável | Conferir `npm ls ... --all` e a auditoria após `npm ci` |
| Diferença entre Linux e Windows | Adicionar um job Windows somente para a validação de subprocessos, se o suporte Windows for mantido |
| Atualização mistura-se com a correção UE5 | Manter a migração em PR separado do PR #475 |

## Rollback

O rollback consiste em reverter o commit que altera `package.json`, `package-lock.json` e os testes de compatibilidade. Em seguida, executar `npm ci` em ambos os projetos e repetir as verificações de cobertura e build.

Se a publicação do PR de dependências já tiver ocorrido, o rollback deve ser feito por um novo commit de reversão. Não se deve editar o lockfile manualmente para retornar a uma árvore anterior. O lockfile anterior deve ser restaurado pelo Git e validado com instalação limpa.

## Separação de responsabilidades

A correção do PR #475 habilita `lfs: true` somente no checkout do job `Verify app before image delivery`. Ela resolve a materialização dos PNG, GLB e OBJ necessários aos gates CIGKV. A atualização de `c8` e `cross-spawn` não é necessária para esse diagnóstico e permanece planejada para uma mudança independente.
