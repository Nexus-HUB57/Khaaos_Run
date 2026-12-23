# QG — Página das Guildas

Pedido de Lucas em 2026-12-23 08:41 BRT, após julgar que o War'I
"evoluiu muito" no BUILD ac56b66: criar a página das Guildas no mesmo
palco oficial do QG-War'I.

## Semântica oficial (PDF War'I)
- Guildas são comunidades de aquartelados; ingresso opcional nos dois
  primeiros ciclos.
- Até 100 membros por guilda.
- Membros da mesma guilda não se atacam (sem fogo amigo interno).
- Ranking da guilda = soma exclusiva do Accur/XP dos membros.
- Guildas tendem a se formar por perfil/especialidade (ex.: Snipers).

## Entrega
- Página no painel `guild` do QG: estandarte de guerra renderizado
  (`game-runtime/public/assets/qg-wari/guild-banner.webp`), cabeçalho com
  guilda atual/perfil/posição local, cartões Fundar (nome + perfil),
  Entrar (nome) e Ranking.
- Criar e entrar são ações separadas; sair exige dois toques.
- Perfil gravado na conta local (`guildProfile`).

## Honestidade (sem alucinações)
Não há servidor de guildas nesta fase: membros reais, soma de Accur/XP,
ranking e sem-fogo-amigo no ring entram com o backend de guildas
(frente própria). A página declara isso e não inventa membro, número
ou posição.

## Prova
- Unit: `game-runtime/test/qg-guildas.test.js`.
- E2E: `tests/e2e/qg-wari-oficial.spec.ts` (abrir pela barra inferior,
  estandarte carregado, fundar com perfil, screenshot, sair em 2 toques).
- Veredito final: Lucas no G100 após merge + deploy + BUILD novo no F3.
