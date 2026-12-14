# Khaaos Run — roadmap de implementação Devs PhD

**Versão:** 1.0  
**Data:** 8 de dezembro de 2026  
**Base:** [estratégia oficial](KHAAOS_RUN_OFFICIAL_DEVELOPMENT_STRATEGY.md)  
**Horizonte:** execução por gates, em semanas relativas; não é promessa de prazo ou orçamento

## Regra de execução

Cada fase só avança quando seu gate de saída estiver verde. Código versionado não é considerado recurso operacional até existir build, teste, artefato ou medição reproduzível. Merge, deploy, provisionamento de GPU, ativação de pagamento e publicação de eventos exigem revisão própria.

Vale também a exigência de **melhora constante** (diretriz do Lucas, 2026-12-13): cada frente registra o aprendizado e a régua de excelência sobe a cada entrega — ver [Orquestração do Desenvolvimento](../Docs/Orquestracao_Desenvolvimento.md#melhora-constante-diretriz-do-lucas-2026-12-13).

## Fase 0 — evidência e congelamento de contratos

**Janela:** semanas 0–2  
**Objetivo:** transformar o estado atual em uma baseline auditável.

Entregas:

- congelar a SSOT de mundos, Zu, armas, avatares, economia e contratos de rede;
- registrar SHA, versões de Node, Three.js, Vite, C++ e ferramentas;
- separar testes portáteis, testes que exigem serviços e testes que exigem UE5;
- publicar o resumo de cobertura atual do runtime;
- catalogar assets ausentes, fontes incompletas e dependências de runner;
- fechar o inventário de métricas que ainda são estimadas.

Gate de saída:

- `npm test` verde com skips explicitamente classificados;
- build web reproduzível;
- manifesto de assets e relatório de lacunas versionados;
- nenhum contrato canônico alterado sem teste de regressão.

## Fase 1 — build UE5.8 e vertical slice operacional

**Janela:** semanas 2–6  
**Objetivo:** provar que o código UE5 e os assets podem produzir uma execução real.

Entregas:

- runner com Unreal Engine 5.8 licenciado, Linux SDK e GPU adequada;
- compilação do C++ e servidor dedicado em modo controlado;
- importação, cook e empacotamento do slice CIGKV;
- materiais, iluminação, LOD, animações e sockets validados no Editor;
- smoke test de login, lobby, entrada Zu, combate, DBNO, fim de partida e retorno ao lobby;
- artefatos com hashes, logs de cook e configuração do runner.

Gate de saída:

- build e cook verdes no mesmo ambiente duas vezes consecutivas;
- servidor dedicado inicia e encerra sem erro não classificado;
- slice jogável com uma rota de entrada e uma partida completa;
- screenshots Low/Medium/High/Ultra identificadas por hardware e preset.

## Fase 2 — desempenho low-end e rede competitiva

**Janela:** semanas 6–10  
**Objetivo:** medir e otimizar o jogo em hardware real antes de definir promessa mobile.

Entregas:

- matriz de dispositivos com CPU, GPU, RAM, resolução, sistema e temperatura;
- orçamento de frame para Game Thread, Render Thread, RHI e GPU;
- perfil de memória, shader hitch, carregamento, download e consumo de bateria;
- validação de 30/60 FPS conforme capacidade do dispositivo;
- testes de latência, perda, reconexão, relevância Iris e autoridade server-side;
- decisão documentada entre cliente web otimizado, cliente nativo ou camada híbrida.

Gate de saída:

- p50/p95 de frame time medidos no hardware alvo;
- p95 de latência e perda dentro do orçamento definido;
- ausência de regressão em tiro, mira, recarga, sprint, impacto e estados de dano;
- matriz de suporte publicada, sem chamar SwiftShader de GPU real.

## Fase 3 — segurança, anti-cheat e operação

**Janela:** semanas 8–14, parcialmente paralela à Fase 2  
**Objetivo:** proteger partidas e preparar operação controlada.

Entregas:

- integração oficial do SDK anti-cheat escolhido;
- validação server-side de movimento, tiro, inventário, cooldowns e recompensas;
- telemetria de suspeita com retenção mínima e acesso controlado;
- rate limits, proteção DDoS, rotação de credenciais e runbooks;
- testes de replay, reconexão, duplicação, fraude e falhas de dependência;
- plano de resposta, banimento, recurso e auditoria.

Gate de saída:

- casos de abuso reproduzíveis são detectados ou bloqueados;
- nenhum segredo aparece no bundle ou nos logs públicos;
- incidentes possuem owner, severidade, alerta e procedimento de rollback;
- aceite operacional separado do simples status “código implementado”.

## Fase 4 — economia e pagamentos em ambiente controlado

**Janela:** semanas 10–16  
**Objetivo:** validar a economia sem expor valor real prematuramente.

Entregas:

- auditoria do AtomicLedger e das invariantes de saldo;
- catálogo de cosméticos, passes e memberships sem vantagem competitiva;
- idempotência para compra, entrega, reembolso, chargeback e retry;
- integração de sandbox de pagamento e reconciliação financeira;
- políticas de idade, tributação, privacidade e suporte;
- dashboards de fraude, conversão, saldo e anomalias.

Gate de saída:

- nenhuma compra sandbox duplica ou perde item;
- rollback e reconciliação são demonstrados;
- compliance e termos são aprovados pelos responsáveis;
- ativação de valor real ocorre somente por decisão separada.

## Fase 5 — conteúdo, temporadas e social

**Janela:** semanas 14–24  
**Objetivo:** aumentar retenção sem alterar a autoridade do combate.

Entregas:

- temporadas e eventos com configuração versionada;
- missões, recompensas, conquistas e progressão EP555;
- amigos, party, guildas, convites, bloqueio, denúncia e moderação;
- replay, espectador e compartilhamento com limites de privacidade;
- localização por região com revisão cultural e de direitos;
- painéis de funil e retenção D1/D7/D30.

Gate de saída:

- eventos podem ser ativados e revertidos sem deploy de código quando o desenho permitir;
- recompensas são determinísticas, auditáveis e não pay-to-win;
- ações sociais respeitam bloqueio, privacidade e rate limits;
- métricas são coletadas com consentimento e retenção definida.

## Fase 6 — soft launch e decisão cross-platform

**Janela:** semanas 20–32  
**Objetivo:** testar o produto com população limitada e escolher a expansão.

Entregas:

- soft launch por região e plataforma aprovada;
- suporte, analytics, crash reporting e rollback;
- teste de onboarding, matchmaking, estabilidade e economia;
- comparação entre web, PC e eventual cliente mobile;
- revisão de acessibilidade, controles, conectividade e consumo de dados;
- decisão go/no-go para mobile nativo, cloud provider adicional e creator economy.

Gate de saída:

- operação limitada sem incidentes críticos abertos;
- retenção, estabilidade, latência e custo medidos por coorte;
- backlog priorizado por dados de uso real;
- nenhuma expansão de plataforma baseada apenas em benchmark de mercado.

## Fase 7 — escala e creator economy condicional

**Janela:** após o soft launch  
**Objetivo:** escalar apenas os caminhos que provaram estabilidade e conformidade.

Entregas possíveis:

- autoscaling regional com testes de capacidade;
- CDN e observabilidade multi-região;
- ferramentas de criação com sandbox e pipeline de aprovação;
- mapas customizados com limites de memória, geometria, script e rede;
- programa de criadores com regras de direitos, remuneração e remoção;
- torneios e eventos com auditoria de premiação.

Gate de saída:

- capacidade, custo e recuperação testados em carga realista;
- conteúdo de terceiros não pode executar código não autorizado;
- moderação, direitos e retirada de conteúdo possuem SLA;
- expansão comercial aprovada pelos responsáveis de produto, segurança e compliance.

## Indicadores de acompanhamento

A engenharia deve acompanhar build success rate, tempo de cook, crash-free sessions, p50/p95 de frame time, p50/p95 de latência, taxa de reconexão, erros de autoridade, memória, tamanho de download, cobertura, tempo de recuperação e custo por sessão. Produto deve acompanhar ativação, retenção, partidas concluídas, abandono, denúncias, conversão e satisfação. Nenhum indicador sozinho aprova o lançamento.

## Riscos e respostas

A ausência de runner UE5 e GPU é tratada com preflight e simulação local, nunca com declaração de aceite visual. A expansão mobile é tratada com uma matriz de dispositivos, nunca com extrapolação de um navegador desktop. A economia é mantida em sandbox até auditoria. A creator economy é adiada até existir isolamento de conteúdo e moderação. A nuvem é escolhida por teste de latência, custo e operação, não por uma lista fixa de fornecedores.

## Primeiros 10 itens executáveis

1. Aprovar a baseline de contratos e artefatos.
2. Reservar runner licenciado UE5.8 com GPU física.
3. Compilar o servidor e o slice CIGKV.
4. Cozinhar o pacote mínimo dos cinco mundos.
5. Capturar a matriz gráfica com hardware identificado.
6. Medir Game Thread, Render Thread, RHI e GPU.
7. Integrar e testar o anti-cheat oficial.
8. Auditar AtomicLedger em sandbox.
9. Implementar o primeiro evento configurável com rollback.
10. Executar soft launch interno antes de qualquer campanha pública.
