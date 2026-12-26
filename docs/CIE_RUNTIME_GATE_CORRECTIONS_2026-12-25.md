# Correções de gate e elegibilidade CIE — 2026-12-25

## Escopo desta alteração

Esta entrega corrige dois bloqueios de domínio encontrados na revisão do runtime:

1. Um sobrevivente classificado no Ring do dia `d` já foi promovido para `current_day = d + 1` antes da CIE do dia `d`. O quorum, a inscrição e o lock do roster passam a reconhecer essa semântica; no dia 6, sobreviventes no dia 7 continuam elegíveis à CIE de retorno do dia 6. Jogadores eliminados continuam limitados ao dia da eliminação ou anterior, e a janela de retorno não se estende ao dia 7.
2. O CIE não abre por um booleano isolado marcado após a conclusão de um Ring. O repository calcula a conclusão a partir dos intakes e Rings persistidos do mesmo campaign/day: deve existir pelo menos um intake e um Ring, não pode restar intake `OPEN`/`WAITING_FOR_POOL`, nem Ring `PREPARING`/`READY`/`IN_PROGRESS`. O scheduler revalida esses mesmos dados imediatamente antes de abrir o evento.

O gate persiste a decisão no evento CIE e é novamente conferido dentro da transação do scheduler. Isso fecha o caso em que um Ring termina enquanto outros Rings ou intakes do mesmo dia permanecem ativos.

## Validação

- `npm run check` — aprovado.
- Testes oficiais de campanha, CIE e scheduler — aprovados.
- `npm test` — 636 aprovados, 9 ignorados, 0 falhas. Para esta execução local, `DATABASE_URL` apontou para `127.0.0.1:1` (serviço deliberadamente indisponível), apenas para permitir módulos que exigem a variável no import; nenhum teste PostgreSQL de integração foi executado localmente.
- `npm run test:ue5:logic` — aprovado; são kernels/lógicas portáveis, não build da Unreal Editor.
- `npm run build` — aprovado.
- `npm audit`: a vulnerabilidade crítica do Vite foi corrigida com Vite 7.3.8. Permanecem cinco alertas moderados no conjunto de dependências de desenvolvimento; `npm audit --omit=dev` encontrou zero vulnerabilidades de produção.

## Limites e próximos gates — não declarar end-to-end ainda

- O intake regular e seu adapter PostgreSQL continuam em módulos `.example.ts`; não estão conectados ao ciclo de vida produtivo nem a rotas autenticadas de inscrição.
- A `cie_outbox` ainda não tem consumer de produção que notifique jogadores, provisiona uma sala CIE no RoomManager e finalize o evento com resultados autoritativos. O scheduler CIE permanece desligado por padrão.
- A partida continua sem snapshot durável/reconstrução após crash de processo.
- A campanha ainda precisa de um desenho operacional para tamanho/coortes do pool que forneça 90 sobreviventes online à CIE, considerando a promoção de até 10 por Ring de 100.
- BAIT não foi introduzido: a economia atual KRC permanece separada. Uma integração BAIT exige especificação de ativo, custódia/rails, reconciliação e controles próprios; este patch não cria nem promete valor financeiro.
- Build/cook e teste em hardware UE5.8/mobile dependem de editor licenciado, assets/mapas nativos e runners/toolchains apropriados. Os testes portáveis não substituem essa evidência.

O resultado deste PR é uma correção de regra e persistência do gate CIE, mais uma atualização de segurança de dependência; não representa conclusão do projeto end-to-end.
