# Validação de navegador — F66 CIGKV e F67 ZU

Data da validação: 2026-12-14

## Ambiente

- Runtime: `game-runtime`, servido por Vite em navegador Sandbox.
- Cenário: `CIGKV`.
- Seed: `CIGKV-3D-01`.
- Surface acústica do mundo: `concrete`.
- Commit inspecionado: `c8311173`.

## Solo, lama e poças

A cena real expôs os seguintes objetos e parâmetros PBR:

| Objeto | Instâncias | Cor/tint | Roughness | Metalness | Opacidade | Normal map |
|---|---:|---|---:|---:|---:|---|
| `terrain` | 1 | textura procedural | 0.95 | 0 | 1.00 | sim, repeat 34×34 |
| `patch-mudlane` | 2 | `#8b7657` | 0.68 | 0 | 1.00 | sim, repeat 1.35×1.35 |
| `patch-mudlane-puddles` | 4 | `#55777a` | 0.12 | 0.08 | 0.80 | sim, repeat 2×2 |

A quantidade de quatro poças corresponde a duas poças por cada um dos dois trechos `mudlane` presentes nesta seed. O conjunto usa uma única `InstancedMesh`, com `renderOrder = 3`, acima do patch de lama em `renderOrder = 2`.

A separação visual está coerente com o contrato da Fase 66:

- o terreno é fosco e recebe o detalhe procedural de terra, grama seca e marcas úmidas;
- a lama é mais escura e terrosa, com roughness intermediária e relevo mais forte;
- a água é azul-petróleo, translúcida e muito menos rugosa, com normal map de ripple;
- a água não reutiliza o material de lama.

Também existem objetos `cigkv-mud-patch` e `cigkv-puddle` vindos de `worldmarks3d.js`. Eles são os marcos canônicos distantes da rua do anel, com quatro manchas e cinco poças, e não substituem nem compartilham a instância de `districtDressing`. Seus parâmetros antigos são intencionais para a leitura de marco distante: lama em `#6E5138`, roughness `1`, e poça com roughness `.05`, metalness `.85` e opacity `.85`.

A captura inicial do navegador confirmou o carregamento do CIGKV e a cena com o protocolo de inserção. A inspeção direta da árvore Three.js confirmou os materiais acima no runtime efetivamente renderizado.

## Passos de jogador e bots

O caminho real usado pelo jogo foi exercitado com `GameAudio.step()` para jogador e bots. Os cinco casos controlados usaram a superfície `concrete`:

| Caso | Distância | Intensidade | Lado | Pan | Atenuação calculada |
|---|---:|---:|---|---:|---:|
| jogador | 0 m | 0.6 | L | implícito `-0.12` | `1.0000` |
| bot próximo | 5 m | 0.6 | R | `+0.75` | `0.7692` |
| bot médio | 15 m | 0.6 | L | `-0.42` | `0.2703` |
| bot limite | 21 m | 0.6 | R | `+0.20` | `0.1589` |
| bot fora do raio | 22 m | 0.6 | L | `0` | `0.1469` |

Os eventos do jogador usam strike real do gait, enquanto os bots usam strike real, distância ao listener e pan projetado pelo yaw do jogador. No fluxo de `main3d.js`, bots só chamam o áudio quando estão a menos de 22 m.

A voz do passo continua dividida em scuff e thump. O thump usa `thumpGain = .9`, `thumpDrop = .55` e `audibleFloor = .015`. O cálculo garante que o impacto grave não desapareça no passo mínimo, mas permaneça abaixo do corpo normal do scuff.

Na primeira execução, o navegador deixou o `AudioContext` em estado `suspended`. A correção do PR #538 inicializava e chamava `resume()` no primeiro `pointerdown` ou `keydown`, em paralelo ao desbloqueio da música do lobby. O fluxo de `startMatch` continua chamando `init()` e `resume()`, portanto a entrada direta na partida também é coberta.

Na segunda execução, um `AudioContext` criado no navegador Sandbox passou de `suspended` para `running` após um clique real. Em seguida, uma instância real de `GameAudio` foi inicializada e emitiu os quatro casos de passo da tabela com o contexto em `running`. O grafo criou o barramento SFX e executou `scuff + thump` sem exceção.

A escuta subjetiva por hardware não pode ser confirmada pela API do navegador. A sessão atual também não conseguiu criar o WebGL (`Error creating WebGL context` em `WebGLRenderer`), então a partida 3D não foi iniciada nesta segunda execução. O que foi exercitado no navegador foi a transição de autoplay de um `AudioContext` e o caminho de passos do `GameAudio` fora do renderizador — o handler de primeiro gesto em si não foi exercitado em navegador nesta validação, portanto não se afirma validação ponta a ponta do handler.

### Follow-up do #538 (2026-12-15)

A análise posterior provou dois defeitos no handler do #538 e um efeito não declarado, corrigidos no follow-up:

- `once: true` é por tipo de evento e não havia guard compartilhado: o handler rodava no primeiro clique **e** na primeira tecla. Clicar SALTAR e depois apertar WASD chamava `playMusic('lobby')` por cima da faixa do trem. Agora `createFirstGestureAudioUnlock` (`audio3d.js`) executa o desbloqueio uma única vez, no primeiro gesto de qualquer tipo; gestos seguintes são no-op.
- Se `audio.init()` lançasse (ex.: limite de `AudioContext`s), `music.unlock()` e `playMusic('lobby')` nunca rodavam naquele gesto. Agora o desbloqueio da música fica em `finally`, independente de falha do grafo, e a construção do grafo é transacional (falha no meio não deixa contexto parcial registrado; `startMatch` pode tentar de novo).
- O primeiro gesto também anexava a ambiência do mundo (vento/chuva + convolver) sob a música do lobby. Decisão: é defeito de escopo — o aquecimento usa `init({ ambience: false })` e a ambiência só é anexada no `init()` padrão de `startMatch`/online, quando a partida existe.

Cobertura: `game-runtime/test/audio-first-gesture.test.js` (segundo gesto clique→trem→tecla e tecla→clique, falha de `init`/`resume`, ambiência adiada, retry após falha parcial, fiação no `main3d.js`), com `GameAudio` e `MusicEngine` reais. A leitura audível final continua dependendo de reteste em navegador/celular.

## Diagnóstico do WebGL no Sandbox

O navegador Sandbox foi testado diretamente com canvas novos. `webgl2`, `webgl` e `experimental-webgl` retornaram `null`. A falha se repetiu com contexto padrão, `antialias: false`, `powerPreference: 'default'` e `powerPreference: 'low-power'`. Portanto, não é uma rejeição causada apenas por antialias ou pelo hint de GPU usado pelo renderer.

`initRenderer()` agora tenta primeiro a configuração de produção e depois duas configurações conservadoras. Quando nenhuma cria contexto, o jogo mostra uma mensagem visível e registra a causa original em vez de deixar uma exceção opaca na inicialização. A correção melhora o fallback e o diagnóstico, mas a sessão Sandbox continua sem fornecer uma GPU/WebGL funcional para renderizar a partida.

## Análise da F67

A suíte específica executada foi:

```text
node --test test/train-ride-vehicles.test.js test/zu-departure.test.js
```

Resultado:

```text
24 testes aprovados
0 falhas
0 ignorados
```

A implementação principal está em `game-runtime/src/game3d/trainRide3d.js` e possui 1.355 linhas. Os contratos verificados incluem:

- locomotiva, dez vagões canônicos e vagão de armamentos;
- rodas instanciadas nos trilhos;
- teto curvo, janelas, portas duplas, gangues e foles;
- nariz aerodinâmico, para-brisa, faróis e pantógrafo;
- sincronização do armory com loot real na chegada;
- partida com rampa quadrática e velocidade máxima;
- esteira da via e rolamento das rodas;
- handover sem desaparecimento do trem;
- vidro transparente na viagem;
- câmera determinística e sem `NaN`;
- dispose completo da cena;
- orçamento máximo atual de 147 draw calls e pelo menos 35 `InstancedMesh`, incluindo as extensões F72, F9a e F68.

A F67 preserva a SSOT do protocolo ZU. A otimização reduz o custo de repetição usando `InstancedMesh`, mantém `update()` com trabalho controlado e não altera as regras de embarque, salto, escudo ou chegada.

## Resultado e ação seguinte

A validação PBR passou no runtime real e a suíte F67 passou integralmente. A parte acústica passou na validação estrutural e determinística, mas requer uma segunda escuta com `AudioContext` em estado `running`. Este relatório não altera assets de produção; ele registra apenas evidências da validação.
