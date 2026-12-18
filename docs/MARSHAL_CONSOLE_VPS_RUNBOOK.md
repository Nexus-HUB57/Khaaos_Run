# Console do Marechal no VPS — runbook

Status: artefatos preparados para revisão e merge do Lucas. Nenhum deploy é
disparado por push; o workflow é manual (`workflow_dispatch`) e exige
confirmação textual.

## Isolamento

- Jogo: `gcodegames.top`, workflow e vhost atuais intocados.
- Console: `console.gcodegames.top` (sugerido), nginx próprio, Node em
  `127.0.0.1:3107` atrás do proxy, systemd `khaaos-console.service`,
  usuário `khaaos-console`, releases em `/opt/khaaos-console/releases/`,
  symlink `/opt/khaaos-console/current`.
- PostgreSQL e Redis locais, banco/usuário próprios. Nada além de 80/443
  deve ficar exposto; o preflight reprova se a porta interna estiver pública
  sem regra de firewall conhecida.

## Antes do primeiro provisionamento (Lucas, canal seguro)

1. Criar DNS `console.gcodegames.top` apontando para o VPS e confirmar
   propagação. Sem DNS, certbot e validação pública param no ponto exato.
2. Confirmar que o secret SSH já usado pelos workflows do jogo continua
   rotacionado no GitHub Secrets. Valores nunca entram em chat, repo ou log.
3. Opcionalmente cadastrar no GitHub Secrets, pelos nomes abaixo, os valores
   que o workflow pode gravar no arquivo de ambiente do VPS sem imprimi-los:
   `CONSOLE_REPL_ID`, `CONSOLE_MARSHAL_OPERATOR_IDS`,
   `CONSOLE_ZONE_OPERATOR_IDS`. Se ausentes, o provisionamento preserva o
   arquivo existente e o deploy reprova até serem preenchidos no VPS.
4. Fazer o primeiro login OIDC no G100 quando o health local estiver verde.
   O subject obtido é o valor de `MARSHAL_CONSOLE_OPERATOR_IDS`; sem ele o
   console permanece deny-by-default.

## Variáveis (nomes apenas)

`NODE_ENV`, `PORT`, `DATABASE_URL`, `SESSION_SECRET`, `WS_TOKEN_SECRET`,
`REPL_ID`, `PUBLIC_ORIGIN`, `REDIS_URL`, `REDIS_REQUIRED`,
`REDIS_NAMESPACE`, `ZONE_OPERATOR_IDS`, `MARSHAL_CONSOLE_OPERATOR_IDS`,
`KRC_CHECKOUT_ENABLED=false`, `RUN_DB_MIGRATIONS`.

Segredos de sessão/WS e a senha do banco são gerados no VPS pelo script de
provisionamento e ficam em `/etc/khaaos-console.env` com permissão 600.
`RUN_DB_MIGRATIONS=true` só na janela do deploy; o script volta para `false`
após health verde.

## Ordem manual no GitHub Actions

Workflow: **Deploy Marshal Console VPS (manual)**.

1. `mode=preflight`, confirmação `PREFLIGHT_CONSOLE`: somente leitura
   (recursos, versões, serviços, portas, DNS público do subdomínio).
2. `mode=provision`, confirmação `PROVISION_CONSOLE`: cria usuário/diretórios,
   banco/usuário PostgreSQL, Redis local, env 600, systemd e vhost nginx
   HTTP inicial. Não altera o vhost do jogo. TLS é passo separado após DNS:
   `certbot --nginx -d console.gcodegames.top` no VPS.
3. `mode=deploy`, confirmação `DEPLOY_CONSOLE`: build no runner, pacote da
   release, backup `pg_dump`, migrações, troca atômica do symlink, restart,
   health local `/readyz` e verificação pública HTTPS. Falha de health faz
   rollback automático para a release anterior.
4. `mode=rollback`, confirmação `ROLLBACK_CONSOLE`: volta para a release
   anterior registrada ou para `release` informado, restart e health.

## Validação OIDC

Com health verde e TLS ativo, Lucas abre
`https://console.gcodegames.top/marshal-console`, faz login e confirma o
retorno do callback. Se o provedor recusar o domínio próprio, não declarar
pronto: abrir PR próprio de login alternativo (Google OIDC ou link mágico
restrito à lista), mantendo deny-by-default e API consultiva.

## Rollback e aposentadoria

- Rollback de app: symlink para release anterior + restart + `/readyz`.
- Banco: restaurar somente do `pg_dump` pré-migração, em janela combinada.
- Render staging só é aposentado depois de login validado no VPS.
