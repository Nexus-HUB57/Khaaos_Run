# Khaaos Run — estratégia oficial de desenvolvimento

**Versão:** 1.0  
**Data:** 8 de dezembro de 2026  
**Status:** proposta oficial para revisão no PR  
**Fonte analisada:** documento executivo anexado à tarefa em 8 de dezembro de 2026

## Decisão executiva

O Khaaos Run deve evoluir como um Battle Royale multi-mundo com cliente web funcional, núcleo UE5.8 preparado para validação licenciada e backend autoritativo compartilhado. A estratégia de baixo custo, partidas curtas, eventos recorrentes e operação regional é compatível com o produto. As metas de mercado, receita, downloads, CCU, custos de nuvem e retorno financeiro do documento analisado são hipóteses de planejamento, não requisitos de engenharia nem resultados garantidos.

A prioridade técnica é reduzir a distância entre código versionado e aceite operacional. Isso significa compilar e cozinhar uma build real do UE5.8, validar assets binários, medir GPU em runner licenciado, fechar o anti-cheat, testar a economia com compliance e só depois ampliar plataforma, monetização e aquisição.

## Linha de base aceita

O repositório registra 136.848 linhas em `Unreal/**` e 41.540 linhas no runtime de produção em `game-runtime/src` e `game-runtime/server`. O total documentado de código de produção é 178.388 linhas. O runtime possui cinco mundos canônicos, operativos catalogados, protocolo Zu, DBNO, matchmaking, salas, ranking EP555, economia KRC e uma suíte Node extensa.

A validação local atual do runtime executou 1.486 testes, com 1.473 aprovações, zero falhas e 13 skips de infraestrutura. A cobertura instrumentada do runtime registrou 42.601 linhas, 84,77% de linhas cobertas, 84,03% de branches e 89,27% de funções. Esse número mede o runtime JavaScript instrumentado. Ele não mede o C++ do Unreal, o frame time da GPU nem a experiência visual no browser.

A sandbox não possui GPU física nem Unreal Engine 5.8 licenciado. Screenshots de aceite, cook, shader compilation, Render Thread, GPU p95, VRAM e servidor dedicado continuam condicionados ao runner apropriado.

## Compatibilidade das propostas analisadas

| Proposta | Decisão | Compatibilidade | Condição de adoção |
|---|---|---|---|
| Otimização para dispositivos de baixo custo | Adotar como objetivo | Compatível | Criar matriz real de dispositivos, memória, resolução, temperatura e bateria antes de prometer números |
| Partidas mais curtas e menor população | Experimentar | Compatível com ressalvas | Testar como fila ou modo separado; a capacidade do Zu precisa ser reconciliada entre README e DOCX antes de alterar o balanceamento canônico |
| Hiper-localização e eventos regionais | Adotar depois do core | Compatível | Usar o sistema existente de mundos, temporadas e eventos; conteúdo deve passar por revisão de marca, direitos e localização |
| Loja de cosméticos, passes e memberships | Adotar como trilha de produto | Compatível com ressalvas | Cosméticos não podem gerar vantagem competitiva; pagamentos, impostos, chargeback, idade e compliance precisam de aceite |
| Guildas, amigos, presentes e torneios | Planejar | Compatível | Implementar primeiro identidade, privacidade, moderação, rate limit e auditoria de recompensas |
| Creator economy, mapas customizados e mods | Adiar | Parcialmente compatível | Exige sandbox de conteúdo, validação de assets, moderação, versionamento e isolamento de servidor |
| Mobile nativo iOS/Android | Investigar separadamente | Não é entrega imediata do runtime web | Definir cliente, engine, pipeline de assets, controles e certificação; não chamar o web runtime de build mobile |
| AWS GameLift, PlayFab, Azure, Cloudflare e BigQuery | Opções, não decisões | Parcialmente compatível | Comparar custo, residência de dados, latência, lock-in, operação e compatibilidade com o backend existente |
| EAC ou outro anti-cheat | Adotar após validação | Compatível com ressalvas | Usar SDK e contrato oficiais; manter validação autoritativa server-side e não prometer proteção kernel-level |
| Vantagens pagas de 20–40% | Rejeitar | Incompatível | O jogo não deve vender poder competitivo, dano, resistência ou progressão que altere o resultado da partida |
| NFT, staking e governança por token | Não adotar no roadmap base | Incompatível com os gates atuais | Só poderia voltar após análise jurídica, econômica, regulatória e de segurança independente |
| Meta de receita, downloads, DAU e CCU | Não usar como critério técnico | Hipótese comercial | Transformar em metas condicionais após soft launch, telemetria e orçamento aprovados |
| “Free Fire da próxima geração” e “Garena do futuro” | Não usar como especificação | Linguagem de posicionamento | Substituir por requisitos mensuráveis de desempenho, retenção, acessibilidade, segurança e conteúdo |

## Arquitetura alvo

A autoridade de partida continua no backend e no servidor de jogo. O cliente não decide dano, loot, economia, movimento válido, progressão, eventos autoritativos ou recompensas. A camada web permanece responsável por autenticação, lobby, matchmaking, perfil, operações sociais e APIs. A camada UE5 continua responsável pelo build de produção, renderização, input, animação, replicação e servidor dedicado quando o runner licenciado estiver disponível.

O runtime JavaScript continua sendo uma camada executável e testável para gameplay, simulação, protótipos 3D, smoke tests e integração web. Ele não substitui o cook UE5 nem deve ser usado para declarar FPS de GPU.

O design mobile-first deve começar por orçamento de CPU, GPU, memória, download, rede e bateria. A equipe deve escolher explicitamente entre adaptar o cliente web, criar um cliente nativo ou usar uma camada compartilhada. Não haverá promessa de paridade cross-platform antes de existir uma matriz de dispositivos e uma trilha de certificação.

Os números de 900 MB ou 1 GB de RAM, 50 jogadores, 60 FPS e p95 abaixo de 16 ms aparecem como alvos no documento analisado. Eles continuam hipóteses de teste. Só podem virar gates depois de medições reproduzíveis em dispositivos e runners identificados, com preset, resolução, temperatura, duração e carga documentados.

## Guardrails de produto e segurança

A economia deve permanecer cosmética ou funcionalmente ortogonal ao resultado competitivo até existir auditoria independente. O ledger KRC, pagamentos, reembolsos, chargebacks, idade, tributação e prevenção a fraude precisam de trilhas de auditoria e estados idempotentes.

O sistema social deve aplicar consentimento, privacidade, bloqueio, denúncia, moderação, rate limit e retenção mínima de dados. Conteúdo de criadores deve ser validado antes de chegar ao cliente ou ao servidor. Nenhum marketplace, programa de afiliados ou evento com prêmio deve ser ativado por código versionado sem revisão operacional e jurídica.

## Critérios de aceite da estratégia

A estratégia será considerada pronta para execução quando houver um build UE5.8 reproduzível no runner licenciado, um pacote de assets cozido e validado, uma matriz de desempenho com hardware real, uma política de anti-cheat aceita, uma economia auditada em ambiente de teste e um plano de operação com rollback, observabilidade e suporte.

Cada milestone deve publicar evidência versionada: commit, workflow, relatório, logs, hashes de assets, métricas, ambiente e limitações. Números estimados do documento executivo não entram como evidência até serem medidos.
