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

## Hierarquia e economia (design de Lucas, 2026-12-23 09:12 BRT)
Cânone completo em `Docs/Guildas_Hierarquia_Economia.md`, em inteiro
teor: Alto Líder com sucessão pelo Gestor (morte, abandono/troca ou
inatividade de mais de 3 dias); Alto Comando nomeado (Gestor,
Estrategista, Executor, Analista, Head Hunter); Coordenação de Guerra
de 10 por maior XP (3 Espiões, 3 Armeiros, 4 Especialistas); Cabeças
de Prego até o limite da guilda; Loja da Guilda exclusiva com preços
especiais conforme a soma do XP Acumulado; baús diários do Armeiro por
faixa de membros com expiração de 24h e abertura só pelo líder; taxa
de filiação e Cofre da Guilda; Baús de Guilda a 500/1000/2000 KRC com
distribuição por posição; Suborno do Armeiro contra guilda adversária
ou a favor da própria. Nada disso está implementado como backend ou
economia real nesta página: segue gated, sem cobrança nem saldo.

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
(frente própria). Hierarquia, loja, baús, taxa, Cofre e Suborno do
Armeiro são cânone registrado e gated até backend + compliance; a
página não inventa membro, número, posição, saldo ou cobrança.

## Prova
- Unit: `game-runtime/test/qg-guildas.test.js`.
- E2E: `tests/e2e/qg-wari-oficial.spec.ts` (abrir pela barra inferior,
  estandarte carregado, fundar com perfil, screenshot, sair em 2 toques).
- Veredito final: Lucas no G100 após merge + deploy + BUILD novo no F3.

## Atualização — hierarquia e economia gated (Lucas 2026-12-23 09:14 BRT)
Lucas pediu incluir as especificações de 09:12 no próximo PR de
atualização da Guilda. Entra como frente visual honesta, empilhada
sobre a página das Guildas:
- Quadro **Hierarquia da Guilda**: Alto Líder (sucessão pelo Gestor),
  Alto Comando nomeado (Gestor, Estrategista, Executor, Analista,
  Head Hunter), Coordenação de Guerra de 10 por maior XP (3 Espiões,
  3 Armeiros, 4 Especialistas) e Cabeças de Prego até 84 — todas as
  vagas declaradas aguardando servidor/nomeação, sem nome inventado.
- Cartões **Loja da Guilda**, **Baús Diários do Armeiro** (faixas
  mais de 10/20/30, 24h, só o líder abre), **Taxa, Cofre e Baús de
  Guilda** (500/1000/2000 KRC como desenho canônico) e **Suborno do
  Armeiro** — botões desabilitados, gated até servidor + compliance.
  Nenhuma cobrança, saldo, compra ou backend fingido.
- Guardas: unit `qg-guildas` (hierarquia, valores, 4 botões gated) e
  e2e `qg-wari-oficial` (8 postos no quadro, economia gated, retrato
  sem overflow).

## Atualização — Trincheiras (Lucas 2026-12-23 09:23 BRT)
Lucas especificou: as Guildas poderão abrir ou fechar as
"Trincheiras" — abrir quando estiverem aceitando novos membros e
fechar quando não — e poderão especificar os critérios de aceite,
considerando o XP. Cânone em `Docs/Guildas_Hierarquia_Economia.md`.
Entra na página como seção visual gated: Trincheiras Abertas
(aceitando novos membros), Trincheiras Fechadas (recrutamento
fechado) e Critérios de Aceite por XP, com controles desabilitados
aguardando o servidor de guildas — nenhum estado real, critério
salvo, candidato aceito ou recusado nesta tela.

## Atualização — Chat da Guilda (Lucas 2026-12-23 09:24 BRT)
Lucas especificou: chat das Guildas exclusivo para membros, com
guildas aliadas permitidas. Cânone em
`Docs/Guildas_Hierarquia_Economia.md`. Entra na página como seção
visual gated: Chat da Guilda exclusivo para membros, aliadas
permitidas, campo e botão desabilitados aguardando o servidor de
guildas — nenhuma mensagem enviada, recebida ou fingida nesta tela.

## Atualização — Mural de Guerra (Lucas 2026-12-23)
Lucas aprovou o Mural de Guerra das Guildas. Cânone em
`Docs/Guildas_Hierarquia_Economia.md`. Entra na página como seção
visual gated: Mural de Guerra aprovado, aguardando servidor e
definição de conteúdo/publicação, botão desabilitado — nenhum aviso
publicado ou fingido nesta tela.

## Correção — acesso à Guilda no retrato (Lucas 2026-12-23 18:35 BRT)
Lucas julgou no G100, retrato: "Botões estáticos ... sem acesso a
Guilda". Causa demonstrada: `openPanel` só alternava `hidden` — o
painel da Guilda abria acima, fora do campo de visão, e para o dedo
nada mudava na tela. A prova anterior clicava via DOM sintético
(`domClick`), que não enxerga posição de rolagem nem hit-test.
Correção: abrir qualquer painel do QG rola até ele
(`scrollIntoView`, topo do painel na tela), em retrato e paisagem.
Guarda nova no e2e `qg-wari-oficial`: toque real
(`touchscreen.tap` com hit-test no centro do botão) na barra
inferior em retrato 360×800, exigindo o painel da Guilda dentro da
tela — vermelha antes, verde depois. Veredito final continua sendo
o dedo do Lucas no G100 com BUILD novo confirmado no F3.

## Correção — fundador no posto mais alto, comandos só fora de guilda (Lucas 2026-12-24 09:37 BRT)
Lucas julgou no G100, com screenshots: "Quando eu crio uma Guilda
automaticamente eu ocupo o posto mais alto ... ao estar em uma Guilda
não deve aparecer a opção 'Fundar Guilda' ou 'Entrar em Guilda' ...
apenas se eu sou expulso ou saio da Guilda volto a acessar estes
comandos". Causa: fundar e entrar usavam a mesma função sem posto
gravado, a tela exibia sempre "membro (local)" e os cartões
Fundar/Entrar ficavam sempre visíveis — inclusive era possível trocar
de guilda direto, sem sair. Correção: fundar grava
`guildRole: 'alto-lider'` e a tela mostra "Alto Líder — posto mais
alto (fundador)", inclusive no quadro da hierarquia; entrar grava
`guildRole: 'membro'`; estando em guilda os cartões Fundar/Entrar
somem e fundar/entrar não trocam a guilda; sair (2 toques) ou ser
expulso limpa guilda/perfil/posto e os comandos voltam. Guilda legada
sem posto gravado não ganha posto inventado: segue "membro" e os
comandos somem até sair. Expulsão real depende do servidor de
guildas; o estado local já trata sair/expulso igual. Guardas: unit
`qg-guildas` (fundador/membro/sair/expulso/legado) e e2e
`qg-wari-oficial` (cartões visíveis → fundar → somem com Alto Líder →
sair → voltam). Veredito final: Lucas no G100 após merge + deploy.

## Bandeiras das Guildas — 17 estandartes (Lucas, 2026-12-25 01:22 BRT)

A primeira bandeira, o **Estandarte do Fundador** (`guild-banner.webp`,
estandarte forjado com fuzis cruzados e louros), é o padrão oficial.
Outras **16 bandeiras de guerra** no fundo aprovado (Lucas,
2026-12-25 22:55 BRT: fundo aprovado, "arminhas" da frente
reprovadas; nada de desenho jogado, objetos harmonizados como na
bandeira um) — estandarte vertical na anatomia da primeira: mastro
de ferro com lança ornamental, travessão com correntes, tecido
pendurado e rasgado com caudas, carga central dominante bordada em
ouro e aço dentro dos louros, estrela acima e losango abaixo. Cada
legião tem corte de tecido, campo heráldico e ambiente próprios —
nenhuma combinação repetida, sem medalhão-ícone e sem o mesmo
fundo. Cargas na ordem do Lucas: Fuzis Cruzados, Pistolas
Cruzadas, Rifle e Pistola, Facas Cruzadas, Espadas Cruzadas, Faca
e Espada, Caveira Humana, Caveira de Cachorro, Caveira de Touro,
Granada, Avião de Guerra, Tanque de Guerra, Munição, Navio de
Guerra, Pirata e Arco-Íris de Guerra (com raio, a surpresa), arte
procedural própria em SVG em camadas, sem asset externo. IDs do
catálogo inalterados: escolha salva de qualquer guilda continua
válida.

Regra: **o Alto Líder escolhe uma entre as 17** bandeiras da guilda.
A escolha é salva no servidor de guildas (`POST /guilds/me/banner`,
guarda `leader_only` + catálogo fechado `invalid_banner`), exibida no
hero da página, no ranking e para todos os membros; sem sessão do
servidor, a escolha fica neste aparelho como pendente e sincroniza no
próximo login. Guilda nova nasce com o Estandarte do Fundador.

## Cânone 2026-12-26 (Lucas)
- Bandeira da Guilda se escolhe uma única vez, na criação, junto do nome; nome e bandeira imutáveis depois. Painel de quem já tem guilda não exibe opção de Estandartes nem descrição textual da bandeira — só o brasão.
- Membro aparece com nome na respectiva posição e imagem do avatar do perfil em toda a hierarquia.
- Sessão financeira atrás do botão "Contribuição da Guilda", como Loja Virtual gated: vitrine de baús com imagem, nome e preço canônico (500/1000/2000 KRC), taxa/Cofre/Suborno no mesmo padrão, sem descrições textuais. Compra real desligada até compliance KRC.
- Sincronização com o servidor automática após a primeira confirmação do aparelho, sem pular o freeze de login e sem salvar senha.
