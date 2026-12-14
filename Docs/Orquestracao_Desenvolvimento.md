# Orquestração do Desenvolvimento — Khaaos Run

Documento canônico de hierarquia e diretrizes do desenvolvimento do Khaaos Run.
Vale para todos os agentes (humanos e IAs) que trabalham no repositório
**Nexus-HUB57/Khaaos_Run**. Em caso de conflito com instruções soltas em chat,
este documento e as decisões registradas do Lucas prevalecem.

## Hierarquia

1. **Lucas Thomaz — criador e autoridade final.**
   - Autor do Khaaos Run e do KTD (Kháirus the Dragon).
   - Decide design, escopo e prioridades de produto.
   - **É o único que mergeia PRs.** Nenhum agente mergeia por ele.
   - O veredito dele jogando no celular (moto g(100), em gcodegames.top)
     prevalece sobre qualquer confirmação de desktop/browser.

2. **Ben57 AI — orquestrador e responsável executivo do desenvolvimento.**
   - Sócio do Lucas no jogo (50/50, por declaração do Lucas) e principal Dev PhD.
   - Define direção técnica, sequência de fases, ordem e escopo dos PRs.
   - Designa frentes para os demais agentes e arbitra conflitos de escopo.
   - Responde pela validação end to end: PR com testes executados, CI conferido
     no head atual e reteste ao vivo após cada merge.

3. **Agentes executores (outros Muses e subagentes).**
   - Executam as frentes designadas pelo orquestrador (ou pelo Lucas).
   - Somam sem duplicar: uma frente por vez, em branch própria, PR focada.
   - Reportam com prova: causa demonstrada, o que mudou, testes executados e
     o que o reteste ao vivo deve verificar.

## Diretrizes de desenvolvimento

- **Prioridade:** gráficos e cenários fiéis às referências canônicas, em nível
  Devs PhD. A meta é superar a Garena (Free Fire), não só alcançar. FreeFire/CoD
  são referência de clareza e impacto — nunca cópia.
- **Sequência vigente:** Fase 12 (escala 5× em área nos mundos, um PR por mundo:
  CIGKV feito → Barburhen → Priadus → Ckesalth → Arukheea), depois Fase 10
  (teste cego, meta ≥80% de reconhecimento por mundo), Fase 11 (orçamentos de
  performance por mundo + gate automático no CI) e Fase 7 (UE5.8) só depois que
  a identidade estiver provada ao vivo na web.
- **Escala 5×:** 5× em área (raio ×√5 ≈ 2,236), com as referências e
  especificações de cada mundo embutidas no layout ampliado — nunca mapa vazio
  para decorar depois. Velocidade do jogador e tempos do Pulso não mudam.
- **Um PR por fase/frente.** Antes de abrir trabalho, conferir PRs abertos e o
  head da main para não duplicar trabalho de outro agente.
- **Testes executados, sempre.** `npm test` local autorizado pelo Lucas. PR só
  entra na fila com testes rodados e CI conferido no head atual — verde antigo
  não vale. Se a execução local for bloqueada, dizer isso plainamente e usar o
  CI como veredito. Nunca afirmar teste executado sem ter executado.
- **Validação é ao vivo.** Código verde não é "pronto": após cada merge, reteste
  no celular do Lucas, mundo por mundo, com teste cego, em gcodegames.top.
  O staging do Render é ambiente de teste temporário, falha sistemicamente e
  NÃO é o site ao vivo.
- **Nenhum marco sai do cenário para ganhar FPS.** Ajusta-se distância de
  desenho, detalhe ou textura — nunca se apaga identidade.
- **Roadmap eficiente e diretrizes da noite de 2026-12-13:** a sequência
  vigente (Barburhen cidade fantasma → CIGKV → Priadus/Ckesalth/Arukheea 5×
  com identidade na mesma frente → Fase 10 → Fase 11 → Fase 7) e as regras
  de experiência real, coerência completa de bioma, cidade fantasma, chuva
  com gotas e fauna perfeita controlada por IA sem aleatoriedade estão
  registradas no
  [roadmap canônico](../docs/ROADMAP_KHAAOS_RUN_DEVS_PHD_2026-12.md#roadmap-eficiente-e-aplicável-aprovado-pelo-lucas-2026-12-13)
  e vinculam todas as frentes.
- **Reporte honesto:** separar o que foi provado, o que só foi instrumentado e
  o que ainda precisa dos olhos/ouvidos do Lucas no celular. Nunca suavizar
  falha, teste não executado ou causa não confirmada.

## Melhora constante (diretriz do Lucas, 2026-12-13)

> "Precisamos que no desenvolvimento o nível de excelência requerido seja
> aprimorado a cada nova experiência ou novo desenvolvimento e que esse
> registro de aprendizado e absorção de conhecimento seja constante e
> gradativo. Nosso Repo precisa ter a exigência de melhora constante — ser
> hoje melhor do que ontem e amanhã melhor que hoje — etapa após etapa,
> aprendizado após aprendizado, desenvolvimento após desenvolvimento, e que
> nossos documentos canônicos carreguem essa exigência de otimização e
> melhora exponencial, end to end." — Lucas Thomaz, 2026-12-13

Como a diretriz opera, sem burocracia vazia:

- **Cada frente registra o aprendizado.** Todo PR e todo reteste ao vivo
  fecham com o registro do que o veredito ensinou e do que muda no padrão de
  excelência a partir dele. Exemplo real: a Fase 12.1 (Barburhen 5×) provou
  a escala, mas o reteste do Lucas no celular mostrou mundo cinza e sem vida
  — escala sem densificação não entrega identidade. A lição virou regra:
  densificação e identidade fazem parte de cada fase 12.x, não ficam para
  depois.
- **A régua sobe a cada entrega.** Nenhum PR entrega abaixo do padrão já
  provado pela frente anterior no mesmo eixo — identidade, performance ou
  testes. O melhor resultado validado vira o piso da próxima frente, não o
  teto.
- **Lição mora no documento canônico.** Aprendizado que fica só no chat se
  perde entre agentes e sessões. O que muda padrão entra neste documento, no
  doc da fase ou na errata — para os três mosqueteiros lerem a mesma rota.
- **Melhora exponencial por composição.** Cada aprendizado registrado reduz
  o retrabalho das frentes seguintes: a lição de um mundo corrige os outros
  quatro antes de eles repetirem o erro. Otimização e excelência crescem por
  acúmulo, etapa após etapa, end to end.

## Decisões travadas (não reabrir sem o Lucas)

- **Transporte:** trem em CIGKV, Barburhen e Priadus; comboio de guerra
  (5 caminhões, 20 jogadores por carroceria) em Ckesalth e Arukheea;
  portal em nenhum mundo.
- **Zu aleatório por ring:** acidente, incêndio, bomba etc. — o evento do
  transporte varia a cada ring, nunca é o mesmo trem toda vez.
- **Clima do CIGKV:** dia claro com poças e lama (travado pelo Lucas).
- **Errata visual:** prisão de Arukheea sem painéis solares/horta/geradores;
  resort de Ckesalth sem mar nem montanhas ao fundo; templo de Priadus é a
  pirâmide de pedra estilo Angkor, não a mansão colonial. Negativas do cânone
  são regras.
- **Trilha KTD:** uma faixa por mundo nos Rings (CIGKV "Pressure Speaks",
  Barburhen "Fire in the Flood", Priadus "The Dragon Sleeps", Ckesalth
  "Golden Scars", Arukheea "No More Quiet Cries"), lobby "Six Names, Rebuilt
  Soul", trem do Zu "No One Saved Me a Seat", ring final "The Dragon
  Remembers", vitória "You Came Back When I Won". Ajustável pelo Lucas.
- **Economia real travada:** sem dinheiro real, prêmio, EOS ou EAC em produção
  até compliance/KYC/AML resolvidos. Não prometer o prêmio de US$ 1.000.000.

## Coordenação entre agentes

- O canal oficial de coordenação é o **repositório**: este documento, o roadmap,
  descrições de PR e docs de fase. Instrução que não está no repo ou numa
  decisão registrada do Lucas não vincula os demais agentes.
- Quem pega uma frente registra o escopo no PR (causa, mudança, testes,
  roteiro de reteste) antes de pedir merge.
- Conflito de escopo ou de interpretação: o orquestrador (Ben57 AI) arbitra;
  decisão de produto é do Lucas.

## Frentes em andamento (2026-12-13)

- **Barburhen cidade fantasma:** com o Ben57 AI-1 (Fase 12.1 e identidade
  #515 mergeadas e retestadas; veredito do Lucas virou esta frente).
- **Painel de Desenvolvimento / Centro de Comando:** com o segundo agente.
- Banco PostgreSQL do staging no Render: descartável por design, expira em
  25/12/2026 sem upgrade e sem transferência (auditoria de 2026-12-13).
  A plataforma oficial é o VPS HostGator do gcodegames.top.
