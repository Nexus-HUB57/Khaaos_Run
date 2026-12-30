# Diretrizes — Cadastro e Acesso dos Gamers à Plataforma

**Status:** diretrizes aprovadas por Lucas em 2026-12-18 · orquestração de Ben57 AI
**Escopo:** entrada em `gcodegames.top`, cadastro, perfil/QG, Alistamento e primeira incursão.
**Fora de escopo até o gate jurídico:** cobrança, moeda, saldo, prêmio e mercado.

> **Trava inegociável [GATED]:** taxa de US$1, conversão em KRC, Bankhaaos com saldo real,
> prêmio US$1.000.000, Fundo Battle Million e mercado negro ficam fora de produção e de
> qualquer promessa ao jogador até compliance/KYC/AML, termos, privacidade, idade mínima,
> jurisdição, tributos, reembolso, antifraude e provedor de pagamento serem resolvidos com
> orientação jurídica/contábil. Nenhum código de cobrança nasce antes desse gate. A entrada
> nasce completa sem cobrar; quando o gate abrir legalmente, o passo de pagamento entra no
> mesmo lugar do fluxo, sem redesenhar a jornada.

## 1. Fluxo canônico de entrada

```text
gcodegames.top
  ├─ 1. ABERTURA (12 s) — direção visual aprovada; pôster no primeiro quadro
  │      botão de pular desde o início; sem som automático; reduced-motion/rede fraca usam pôster
  ├─ 2. CONGELA — tela preta, marca d'água do logo KR, neon azulado:
  │      "FAÇA SEU CADASTRO — OU GAME OVER" → clique leva ao cadastro
  ├─ 3. CADASTRO — simples: nome, e-mail, senha · ou login com Google
  ├─ 4. PERFIL / QG (Painel de Controle) — avatar, configurações, WarBag, guilda,
  │      posto/XP, especialização, War'I, Forja do Armeiro;
  │      Bankhaaos apenas como vitrine [GATED] "em breve", sem saldo fictício
  ├─ 5. ALISTAMENTO — EP555 + Juramento do Alistamento Zheers → torna-se Zheers
  ├─ 6. BANKHAAOS — taxa US$1 revertida em KRC [GATED — não nasce agora]
  └─ 7. PRIMEIRA INCURSÃO — CIGKV, à espera do início oficial da Guerra do Khaaos
```

Enquanto o gate estiver fechado, a proposta registrada é o passo 6 virar
"Alistamento confirmado — acesso de treinamento liberado": o jogador entra no CIGKV sem
pagar, sem saldo fictício e sem promessa de KRC/prêmio. A alternativa é lista de espera
fechada. **A escolha final é decisão de Lucas na Fase 0**; a recomendação do orquestrador é
treinamento aberto com cobrança gated, para não travar crescimento nem o teste cego.

## 2. Princípios de execução

1. **G100 é o teto.** Abertura e QG abrem rápido no moto g(100), em retrato e paisagem.
   Vídeo é enfeite; o jogo é o produto. Se a abertura atrasar o pouso, ela perde.
2. **Nativo e genuíno.** Logo KR oficial, Voz do Caos em inglês oficial (ver
   `Docs/A_Voz_Do_Caos_Vozes_Oficiais.md`), KTD, insígnias/especializações do pacote EP555.
   Referência externa só como princípio absorvido, nunca cópia.
3. **Clean também na entrada.** Poucos comandos, harmoniosos, visão protagonista. O QG entra
   em camadas (resumo primeiro, detalhe ao toque), nunca tudo de uma vez — mesma régua da
   HUD clean aprovada por Lucas em 2026-12-18.
4. **Um PR por frente, sem duplicar.** Ben2 e Ben3 executam frentes designadas; Ben57 AI
   orquestra e confere a soma das frentes (orçamento, chunks, contratos). Intervenção em PR
   de outro agente só com autorização de Lucas naquela PR. **Lucas mergeia.**
5. **Prova antes de promessa.** Cada fase fecha com teste executado, build de produção e
   reteste de Lucas no G100 com BUILD confirmado no F3. Número sem prova é narrativa.
6. **Segurança desde o desenho.** Senha nunca em texto puro, nunca em chat/repo/PR; segredos
   só no servidor; deny-by-default em painel administrativo; LGPD no cadastro
   (consentimento, finalidade, exclusão de conta).

## 3. Frentes do Team Builder

| Frente | Dono proposto | Entrega | Depende de |
|---|---|---|---|
| A. Abertura cinematográfica (12 s + congela neon) | Ben3 | prova/pôster, tela preta KR, CTA, pular, reduced-motion | storyboard de direção aprovado por Lucas |
| B. Identidade visual da entrada | Ben57 AI + Lucas | guia visual curto, telas aprovadas | referências de Lucas (QG + logo) |
| C. Cadastro e login (e-mail/senha + Google) | Ben2 | conta, sessão segura, recuperação, LGPD | decisão de provedor (Fase 0) |
| D. Perfil / QG | um dono só | painel em camadas, posto/insígnia, especialização | C + pacote de insígnias aprovado |
| E. Alistamento EP555 + Juramento Zheers | Ben57 AI (cânone) + executor | tela do EP555, juramento, estado "Zheers" | texto do juramento aprovado |
| F. Bankhaaos / taxa / KRC | **ninguém — [GATED]** | só desenho em papel até compliance | gate jurídico/KYC/AML |
| G. Ponte QG → CIGKV | Ben3 | do perfil ao pouso sem boot morto | C + E; HUD clean |
| H. Console do Marechal no VPS | Ben57 AI | `console.gcodegames.top` isolado, deny-by-default | DNS + trigger manual de Lucas |
| I. Forja do Armeiro (no QG) | Ben57 AI + executor | oficina do jogador ligada à Forge; custo em KRC [GATED] | D + decisões de Lucas (Fase 0) |

**Forja do Armeiro ≠ Forge3D.** A Forge3D é o motor de modelagem exclusivo do KR
(desenvolvimento, só Lucas + Ben57 AI). A Forja do Armeiro é a face dela para o jogador,
dentro do QG: o jogador acessa a oficina, não o motor. O que se faz nela (montar, melhorar,
reparar, personalizar armamento) é decisão de Lucas na Fase 0; nada com moeda real/KRC nasce
antes do gate de compliance.

Regra de soma: A, D e G tocam a mesma superfície (entrada/HUD). Nunca duas dessas em paralelo
sem o orquestrador conferir contratos e orçamento.

## 4. Fases e gates de aceite

### Fase 0 — Decisões de Lucas (antes de codar a entrada)
- **Confirmado por Lucas:** treinamento aberto, sem cobrança enquanto KRC/compliance estiver [GATED].
- **Confirmado por Lucas:** Google OIDC + e-mail/senha próprios.
- **Confirmado por Lucas:** plataforma global e piso de produto 18+ global; elegibilidade por jurisdição continua sujeita à revisão legal antes do lançamento.
- **Confirmado por Lucas:** Forja do Armeiro como vitrine/showroom, com categorias de produtos, armas e acessórios e apresentação de nome, potencial, valor e requisitos; sem transações enquanto KRC estiver [GATED]. Não inventar catálogo, preços ou requisitos ainda sem fonte canônica.
- **Juramento:** autorizada a preparação da proposta; o texto final ainda depende de aprovação de Lucas.
- **Pendente:** as decisões de classificação do pacote de insígnias/especializações/Classe Especial; não inferir nomes ou associações a partir de imagens sem classificação aprovada.

### Fase 1 — Abertura + congela neon (Frentes A+B)
A prova de abertura implementada dura 12 s, é pulável e tem pôster como primeiro quadro;
tratamento visual segue o storyboard aprovado como direção, não como arte final; tela preta com
marca d'água KR e neon azulado "FAÇA SEU CADASTRO — OU GAME OVER".
**Gate:** Lucas assiste no G100; abertura não atrasa o acesso; funciona sem som e em rede fraca.

**Estado em 2026-12-28:** PR #711 foi mergeada em `main` (commit `2da615941ba9bbe8376627d75b1e55d60892895a`). A prova visual dura 12 s e segue o storyboard aprovado como direção, não arte final. Reteste de Lucas no G100 continua pendente.

### Fase 2 — Cadastro e login (Frente C)
Nome, e-mail, senha (hash forte no servidor) e login com Google; verificação de e-mail;
recuperação de senha; sessão com cookie seguro; termos + privacidade + exclusão de conta.
Banco e segredos no VPS, isolados do jogo ao vivo (processo próprio, limites, TLS, backup
antes de migração).
**Estado remoto reportado em 2026-12-28:** PR #712 foi mergeada em `main` (commit `1692b3ea42f581c6c1dbae4c2b2182606985cad8`); `Platform Auth Tests` e `PR Validation Gate` passaram. O serviço permanece sem provisionamento Google/SMTP/PostgreSQL, deploy, DNS/TLS, backups/restore, rate limiting e integração explícita com game-service.

**Integração de UI em validação local:** o branch `feat/team-builder-phase2-ui-20261228` conecta a interface ao cliente `platform-auth`, preserva contas locais em escolha explícita, exige 18+ no cadastro/login/retomada e aplica mínimo remoto de 12 caracteres. Suíte completa: 2.513 aprovados, 13 ignorados, zero falhas; teste focal: 11/11; build Vite passou. O código da UI e estes documentos compõem a entrega desta branch para revisão; merge e deploy permanecem pendentes. Sessão remota não cria perfil/QG/Guildas; consumo de verificação/reset, callback/retomada OIDC e testes em browser/ambiente real permanecem pendentes. A interface do serviço não está ligada ao game-service. O gate operacional continua aberto.
**Gate:** Lucas cria conta real no G100, sai, entra de novo, recupera a senha. Nenhum segredo
em chat/repo/PR.

### Fase 3 — Perfil / QG em camadas (Frente D)
Camada 1 (resumo): avatar, nome, posto + insígnia, XP, guilda, botão de incursão.
Camada 2 (ao toque): WarBag/inventário, descrição de item, configurações, War'I,
especialização, calendário de batalha, mapa do mundo e Forja do Armeiro.
Bankhaaos só como vitrine [GATED] "em breve", sem saldo fictício.
**Gate:** Lucas navega no G100 em retrato e paisagem; nada poluído; régua clean respeitada.

### Fase 4 — Alistamento EP555 + Juramento (Frente E)
Leitura do EP555 em tela própria (resumo legível + texto completo), Juramento Zheers e
confirmação explícita → a conta ganha o estado/posto **Zheers** e a insígnia correspondente.
A Voz do Caos em inglês oficial pode consagrar o momento: a Embaixadora anuncia, o Marechal
comanda.
**Gate:** Lucas faz o juramento no G100 e vê o posto mudar no QG e no HUD.

### Fase 5 — Primeira incursão no CIGKV (Frente G)
Do QG direto ao pouso no CIGKV (cartão de visita), com HUD clean e boot vivo — nunca tela
preta, nunca botões estáticos.
**Gate:** reteste completo de Lucas: abertura → cadastro → QG → juramento → CIGKV,
cronometrado, sem girar a câmera para achar o jogo.

### Fase 6 — Bankhaaos e taxa US$1/KRC [GATED — só após compliance]
Pré-requisitos fora do código: parecer jurídico, KYC/AML, provedor de pagamento, termos de
uso da moeda, reembolso, tributos, idade/jurisdição e antifraude. Só então: desenho técnico
próprio e PR próprio, mergeado por Lucas. Até lá, **zero código de cobrança e zero promessa
pública de prêmio/KRC**.

## 5. Decisões técnicas propostas (para Lucas aprovar)

- **Onde mora:** app completo no VPS HostGator, isolado do game-runtime que serve o jogo ao
  vivo — mesma arquitetura do plano do Console do Marechal. O jogo nunca compete por CPU
  com cadastro/QG.
- **Identidade (provedores aprovados por Lucas):** Google OIDC para "login com Google" e
  e-mail/senha com hash forte e sessão segura no servidor. O OIDC antigo (Replit), nunca
  validado fora do domínio dele, não é base para a entrada dos jogadores.
- **Estado mínimo do jogador:** conta → perfil (nome, avatar) → alistamento (Zheers ou não)
  → posto/XP/Morth → especialização → guilda. Bankhaaos/KRC não entram no esquema até o gate.
- **Abertura:** arquivo leve, cache agressivo, pôster instantâneo; se o vídeo não carregar,
  a tela neon aparece do mesmo jeito. A entrada nunca é refém do vídeo.

## 6. Riscos nomeados

| Risco | Mitigação |
|---|---|
| Cobrar ou prometer prêmio antes do compliance | [GATED] explícito; vitrine "em breve" sem saldo; zero código de cobrança |
| Abertura pesada travar G100/rede fraca | pôster primeiro, pular sempre, vídeo opcional e leve |
| QG poluído repetir o erro da HUD cheia | camadas, régua clean, gate no G100 retrato/paisagem |
| Cadastro virar vetor de abuso | verificação de e-mail, rate-limit, captcha só se necessário |
| Vazamento de dados pessoais (LGPD) | mínimo de dados, segredos no servidor, exclusão de conta, deny-by-default |
| Frentes A/D/G colidirem na mesma superfície | um dono por frente; orquestrador confere a soma antes do merge |

## 7. Ordem de execução proposta

1. Lucas decide a Fase 0. Ben57 AI propõe o texto do Juramento.
2. Ben3 abre a Fase 1 (abertura/neon), sem tocar conta nem jogo.
3. Ben2 abre a Fase 2 (cadastro/login) em paralelo, em superfície separada.
4. Com a Frente C verde, Fase 3 (QG) com um dono só; insígnias entram se o pacote for aprovado.
5. Fases 4 e 5 fecham o fluxo jogável sem cobrança.
6. Console do Marechal anda quando Lucas fizer DNS/trigger — não bloqueia a entrada.
7. Fase 6 só existe depois do gate de compliance. Sem data prometida.

**Nada é executado sem aprovação de Lucas. Merge e decisões finais seguem dele.**
