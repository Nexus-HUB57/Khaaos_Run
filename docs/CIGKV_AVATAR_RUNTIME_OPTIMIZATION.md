# CIGKV — Otimização de runtime dos avatares

## Escopo

Esta etapa otimiza o proxy low-poly usado pelos avatares fora do nível detalhado. Ela não altera a silhueta, os limiares de LOD, os pivôs de animação, os sockets de arma ou o contrato visual do avatar hero.

## Implementação

`game-runtime/src/game3d/lod3d.js` já compartilhava as geometrias do proxy por uma chave determinística. O novo pool `_pmat` também compartilha os quatro materiais estáticos do proxy:

- corpo/colete, indexado pela cor de vestimenta;
- pele, indexada pela cor de pele;
- equipamento;
- botas.

A sombra continua usando um material próprio por instância. Isso é obrigatório porque `animateOperative` ajusta a opacidade individualmente durante salto, queda e DBNO; colocá-la no pool criaria vazamento visual entre jogadores.

O resultado reduz alocações de materiais e mantém combinações de material/shader estáveis quando o roster cria muitos proxies. Não é alegado um número de FPS de GPU: o aceite gráfico continua exigindo UE5.8 licenciado, captura e métricas de Render Thread/GPU.

## Movimento assíncrono dos braços

`game-runtime/src/game3d/arm-motion3d.js` adiciona um controlador puro de mola criticamente amortecida para os pivôs de ombro e cotovelo. O braço direito usa uma taxa de resposta maior para continuar pilotando o grip; o esquerdo usa uma taxa menor e chega ao apoio com atraso natural. Os três eixos são mantidos por avatar, sem estado global ou alocação por frame.

O filtro é aplicado principalmente nas transições de low-ready/sprint para ADS, onde um alvo absoluto produzia snap visível. A entrada de ADS descarta a velocidade angular negativa herdada do sprint, enquanto o envelope aditivo de impacto continua preservando o contrato histórico: o flinch torce z e recua o cotovelo, mas não arranca o ombro do eixo x da pose de tiro. A montagem da arma continua sendo recalculada depois da pose final, portanto a solda grip↔luva e a IK esquerda permanecem no mesmo caminho.

O gate puro `game-runtime/test/arm-motion3d.test.js` cobre convergência, limite de salto, assimetria controlada, transição de sinais, reset e isolamento entre dois avatares. A validação local também cobre locomoção, LOD/proxy, solda/IK e impacto.

Como parte do mesmo gate engine-less, as seis instâncias do manifesto `M_CIGKV_character_materials.json` agora apontam explicitamente para `human_skin`, `zheers_skin`, `cloth` ou `hair` em `cigkv_pbr_texture_sets.json`. Isso elimina a ambiguidade do importador e permite que o validador confirme os 16 mapas 2K e seus hashes antes da importação no Editor.

## Regressão

`game-runtime/test/character-lod.test.js` confirma que dois proxies com a mesma paleta compartilham exatamente os quatro materiais estáticos e mantêm sombras independentes. Os testes existentes continuam cobrindo:

- orçamento de até 1.200 triângulos do proxy;
- equivalência de pivôs e animação;
- histerese e thresholds dos tiers Low/Medium/High;
- transições full → proxy → silhouette → hidden;
- poses de corrida, crouch, DBNO, impacto e morte.

## Limitações honestas

A otimização é engine-less e não substitui a validação no Unreal. Permanecem pendentes a importação dos meshes hero, o retarget Manny/Gwen, a matriz visual de SSS/anisotropia, screenshots Low/Medium/High/Ultra e a medição real de VRAM, shader hitch, Render Thread e GPU p95.
