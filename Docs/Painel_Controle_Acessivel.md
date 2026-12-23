# Painel de Controle acessível (Lucas, 2026-12-22) — SUPERADO

> Reprovado por Lucas no G100 em 2026-12-23 ("amador e diferente do
> War'I oficial ... tudo genérico"). Substituído pelo QG-War'I
> oficial: ver `Docs/QG_WarI_Oficial_Mochila_Fantasma.md`. Este
> documento fica como registro da etapa, não como especificação vigente.

## Veredito
No G100, os cards do QG eram estáticos: nenhum acessava comando,
Guilda não existia como botão e Especialização tinha botão exclusivo.

## Correção
- Guilda: card próprio, criar/entrar/sair neste aparelho (local-first).
- WarBag: painel de loadout do ring (Armorypack/Safepack/Lifepack),
  salvo em `KR_WARBAG_V1`.
- War'I: configurações do jogador com a Especialização dentro dele,
  conquistada após alistamento EP555 e escolhida ali; sem botão exclusivo.
- Bankhaaos: card abre o cofre KRC real no QG (total, Conta
  Principal, Conta Bônus, FBM, extrato e transferência entre cofres),
  lendo o ledger do servidor em `/api/bank`. Sem sessão do servidor,
  estado honesto sem saldo inventado. Moeda interna do jogo, sem
  saque nem promessa de dinheiro real (veredito Lucas 2026-12-23:
  placeholder "Em breve" reprovado).
- Configurações: áudio/qualidade salvos em `KR_QG_SETTINGS_V1`.
- Forja do Armeiro: em construção, como aprovado.
- Cada painel tem voltar ao QG; nenhum card morto.

## Honestidade de fase
Conta, guilda, WarBag e configurações são locais neste aparelho.
Nada finge servidor de identidade, guilda online ou dinheiro real.

## Prova
Guarda em `cadastro-alistamento-plataforma.test.js` (vermelha antes,
verde depois) + lote afetado + build de produção no CI da PR.

## Roteiro G100
Após merge + deploy + BUILD novo no F3: abrir cada card, criar guilda,
salvar WarBag, escolher especialização no War'I (alistado), ver
Bankhaaos real, salvar configurações, voltar de cada painel.
