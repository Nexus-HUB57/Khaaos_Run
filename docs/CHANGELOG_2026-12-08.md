# Changelog — 8 de dezembro de 2026

## Avatares e animação de braços

- Adicionado `game-runtime/src/game3d/arm-motion3d.js`, um controlador determinístico de mola criticamente amortecida para ombros e cotovelos.
- Cada avatar mantém seu próprio estado de movimento. Não há estado global compartilhado entre operadores.
- O braço direito responde mais rapidamente para continuar pilotando o grip da arma.
- O braço esquerdo usa uma resposta mais lenta para criar atraso natural no apoio da arma.
- Os três eixos de cada junta possuem velocidade angular própria e limites internos.
- A transição sprint/low-ready para ADS agora consome a inércia de forma gradual.
- A entrada de ADS descarta a velocidade negativa herdada do low-ready para evitar que a mira permaneça baixa no primeiro frame.
- Proxies e LODs que não possuem `userData` continuam compatíveis com `animateOperative`.
- A solda grip↔luva continua sendo recalculada após a pose final do braço direito.
- A IK da mão esquerda continua limitada a 0,35 m e sem drift.
- Reações de impacto permanecem aditivas. O flinch não altera o eixo X do ombro usado para a mira.
- DBNO, morte, crouch, troca de arma e poses especiais permanecem nos caminhos existentes.

## Testes adicionados e regressões

- Criado `game-runtime/test/arm-motion3d.test.js`.
- O novo teste verifica convergência, limite de salto, assimetria entre os braços, transição de sinais, reset, ausência de drift e isolamento entre avatares.
- Os testes de locomoção, sprint, ADS, impacto, solda da arma, IK, LOD, proxy orgânico e realismo F41 continuam verdes.
- A suíte completa do runtime executou 1.486 testes: 1.473 passaram, nenhum falhou e 13 foram ignorados por dependências de infraestrutura.

## Performance e materiais de avatar

- Mantido o pool de materiais estáticos dos proxies low-poly.
- Corpo/colete, pele, equipamento e botas continuam compartilhando materiais por paleta.
- O material da sombra continua independente por instância, pois sua opacidade muda durante salto, queda e DBNO.
- As geometrias compartilhadas, thresholds de LOD, histerese, sockets e orçamento do proxy foram preservados.
- Nenhum ganho de FPS, VRAM ou GPU p95 foi declarado a partir do ambiente SwiftShader.

## Mundos e runtime de gameplay

- As otimizações anteriores de `InstancedMesh` em Priadus/W2 e Ckesalth/W3 permanecem na linha de desenvolvimento.
- Os contratos de contagem, posições, bounds, hazards, fumaça, esporos, partículas pooled e determinismo continuam cobertos pela suíte do projeto.
- A implementação do trem do Zu mantém passageiros sentados, câmera interna, anatomia procedural, viagem escalonada e regras autoritativas de embarque e desembarque.

## CI/CD e qualidade

- O Pull Request #463 foi aberto contra `main` com a implementação de braços assíncronos e a atualização documental.
- O novo SHA da branch passou pelos workflows principais de CI, incluindo testes unitários, validação econômica, preflight UE5.8, testes C++, build Docker e verificações do PR.
- A contagem documentada no README foi corrigida para 136.848 linhas em `Unreal/**` e 41.540 linhas no runtime de produção.
- O total atual de código de produção documentado é 178.388 linhas. Os testes do runtime são contabilizados separadamente, com 30.617 linhas.
- Build Vite validado com 106 módulos transformados. O bundle principal gerado ficou em aproximadamente 1,37 MB bruto e 396 KB gzip.

## Cobertura

Foi gerado um relatório novo com `npm run coverage` em 8 de dezembro de 2026. O runtime passou por 1.486 testes durante a execução instrumentada, com 1.473 aprovações e 13 skips de infraestrutura.

O resumo c8 atual do runtime contém 42.601 linhas instrumentadas, das quais 36.115 foram executadas, para 84,77% de cobertura de linhas. A cobertura de branches ficou em 84,03%, e a de funções em 89,27%.

O novo controlador `arm-motion3d.js` ficou com 100% de linhas e funções cobertas. `entities3d.js` ficou com 92,13% de linhas. `humanoid3d.js` ficou com 87,96%, e `trainRide3d.js` ficou com 99,70%.

Os módulos de entrada do browser continuam fora da execução Node. `main3d.js`, `online3d.js`, `pojstrip.js` e `postfx3d.js` aparecem com 0% porque dependem do ciclo de inicialização visual. Isso não mede cobertura C++ ou UE5.

## Estado dos Pull Requests

O PR #463 foi mergeado automaticamente em `main` depois que seus workflows concluíram. Os checks principais de runtime, TypeScript, C++, Docker, economia, segurança e preflight UE5.8 passaram.

O PR #462 estava atrás de `main` e falhava em `trainRide3d.js` com `Cannot read properties of undefined (reading 'body')`. A branch recebeu a integração de `main` e a correção que inicializa `this.theme` antes da construção do trem. Os 15 testes F9a passaram localmente após a correção. O PR permanece aberto e com checks pendentes no GitHub.

O PR #452 está mergeável no GitHub, sem conflito textual detectado, mas bloqueado enquanto os checks obrigatórios permanecem pendentes. Ele não foi mergeado.
