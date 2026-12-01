# Fase 70 — REALISMO DA VIAGEM DO ZU: motion, luz, som, via e passageiros vivos

> "prosseguir com otimização aumentando o grau de realismo end to end"

F67 deu a ANATOMIA de trem de passageiros, F68 o INTERIOR por operativo e o
vagão de armamentos com loot real, F69 a ESTAÇÃO canônica da chegada. O que
faltava era o que separa uma maquete de um trem de verdade: **movimento físico
crível, luz real, som procedural, via ferroviária e gente viva a bordo**. A
Fase 70 fecha esse ciclo com uma regra de ouro herdada das SSOTs anteriores:
**nenhum número de realismo é improvisado na apresentação** — toda constante
e toda fórmula vivem em uma fonte única de FX puros consumida por cliente e
testes.

## 1. SSOT nova: `src/shared/zuRideFx.js`

Funções PURAS de `(elapsedMs, rota)` — determinístico entre cliente e
autoridade (mesma gramática de `zuTrain.js`/`zuArmory.js`):

| Função | Contrato |
| --- | --- |
| `trainSpeedAt(t, len)` | derivada ANALÍTICA do easeInOutQuad da pose: pico `2·len/ARRIVAL_S` no meio da rota (18,75 m/s com a rota canônica de 150 m), simétrica, 0 nas pontas |
| `trainSpeedNormAt` | 0..1 (1 no pico) — governa sway, rumble e clack |
| `wheelSpinAt(t, len, r)` | rolamento SEM deslizamento: `spin = distância percorrida / raio` (375 rad ≈ 59,7 voltas na chegada, roda de 0,4 m); sinal canônico `WHEEL_SPIN_SIGN = −1` |
| `traveledAt` / `railJointIndex` | via percorrida = progress da pose × len; juntas a cada `RAIL_JOINT_M = 24` m — período do clack no pico: 1,28 s |
| `seatBreathAt(seat, t)` | respiração de repouso (0,31 Hz, bob ±14 mm) + olhar lento (±0,16 rad) com separação de fase áurea (2,399963 rad) — os 10 lugares NUNCA sincronizados |
| `pantographFlashAt(t)` | 1 faísca de captação por janela de 6,8 s, posição por HASH de janela (nunca `Math.random`), decai em 240 ms |
| `headlightIntensityAt(t)` | fade-in de 400 ms no embarque, intensidade canônica 95 durante toda a viagem |

## 2. Trem real em movimento (`trainRide3d.js`)

- **Rodas que rolam de verdade**: as 96 rodas instanciadas giram por frame com
  o spin da SSOT (quaternion `Qz(spin)·Qx(π/2)` — eixo fixo na bitola) e um
  **lug** no aro de cada roda torna a rotação VISÍVEL de qualquer ângculo da
  cabine; paridade testada: quaternion aplicado ≡ fórmula pura (ângulo < 1e-6).
- **Via realista**: 326 travessas (dormantes) sob os trilhos, 9 mastros de
  catenária alinhados aos pilares do viaduto com braço cantilever e **fio de
  contato contínuo a 8,10 m** — a cabeça do pantógrafo (8,08 m) toca por baixo.
- **Luz real**: `SpotLight` de farol no nariz (fade-in canônico) + **cone
  volumétrico aditivo** projetando a fascia adiante; 2 `PointLight` quentes
  (0xffd9a0) sob as barras de luz da cabine; faísca emissiva do pantógrafo na
  captação. Tudo filho do comboio — morre com o `dispose()` (orçamento por
  frame volta ao estado anterior no fim da viagem).
- **Motion crível**: sway do vagão escala com a velocidade real
  (`0.3 + 0.7·norm`), e cada junta de trilho cruzado dá um **impulso vertical**
  (`bounce` decai exp(−7·dt), limite −35 mm) sentido pelo corpo do comboio E
  pela câmera (`bounceY·0.6` no olho).
- **Passageiros vivos**: os 10 lugares do vagão da câmera respiram e olham por
  frame (`seatBreathAt`) — o salão deixa de ser estátua.

## 3. Som procedural (`audio3d.js` — zero assets)

Métodos novos no `GameAudio` (padrão das fases 19/26: headless-safe, flags de
estado testáveis, barramento `sfx`):

- `railClack(intensity)` — clack-DUPLO metálico (bogies dianteiro/traseiro
  sobre o mesmo junta: dois ticks a 45 ms, bandpass 1,9 kHz→700 Hz);
- `trainWhistle()` — acorde de partida dó♯/sol♯ com vibrato (5,5 Hz);
- `brakeHiss()` — freio pneumático na chegada (highpass 900 Hz, swell 0,9 s);
- `trainRumble` (existente) agora é alimentado pelo `TrainRide` com
  intensidade `RUMBLE_BASE + RUMBLE_SPEED_GAIN·norm`, atualizado a cada 0,8 s.

Gatilhos (todos dentro do `TrainRide`, mock-safe via `?.`):

| Evento | Som |
| --- | --- |
| primeiro frame | rumble contínuo liga |
| fase → `em_rota` | apito de partida (1×) |
| fase → `portas` | porta metálica (1×) |
| junta cruzado com `norm > 0.12` | clack duplo + impulso vertical |
| chegada (`norm < 0.06` após 80% da rota) | hiss do freio (1×) |
| handover (`end`/`dispose`) | rumble desliga |

## 4. Pipeline de IA fecha o laço (RAG + MCP)

- **RAG**: `zuRideFx.js` e o documento desta fase entram no corpus canônico
  (`CANON_SOURCES`) — `zu_canon_search "rolamento das rodas"` responde com a
  SSOT, não com improviso.
- **MCP**: tool nova **`zu_ride_fx_facts`** devolve as constantes canônicas +
  derivadas (pico 18,75 m/s, spin final 375 rad, período de clack 1,28 s,
  respiração 3,23 s, faísca a cada 6,8 s) — o agente de código consulta o
  contrato ANTES de tocar em motion/som; `zu-ai.mjs ridefx [len]` no CLI.
- Guarda-canônico da F69 permanece intocado (a via/catenária vive no VIADUTO,
  fora das zonas da estação).

## 5. Orçamento e determinismo

- Malha total do comboio: 138 objetos (`≤ 140` pinado; +4 instanciados +
  3 meshes vs F68) — lugs/travessas/mastros/braços em `InstancedMesh` (1 draw
  call cada). Custo por frame adicional: ~212 escritas de matriz (96 rodas +
  96 lugs + 20 passageiros) e 1 luz spot + 2 point — O(1), zero alocação.
- Nenhum `Math.random`: faísca por hash de janela, respiração por fase
  analítica, clack por índice de via — a MESMA viagem produz o MESMO frame em
  qualquer máquina.
- Contratos anteriores preservados: pose/portas/salto/armory/estação intactos
  (`zuTrain.js`/`zuArmory.js`/`station3d.js` NÃO mudam).

## 6. Testes (`test/zu-ride-realism.test.js` — 14 novos)

1. velocidade: 0 nas pontas, pico analítico no meio, simétrica, monotônica;
2. norm 0..1 + `routeLengthOf` em paridade com o frame;
3. rolamento: `spin(ARRIVAL) = len/raio`, monotônico, paridade `spin·r = via`;
4. clack: 24 m, índice monotônico, período 1,28 s no pico;
5. respiração: determinística, limitada, fases distintas, período 1/0,31 s;
6. pantógrafo: determinístico, ≤ 1 flash/janela, intensidade ∈ (0,1];
7. farol: fade-in monotônico, intensidade constante na viagem;
8. integração: 96 rodas + 96 lugs giram, posição no trilho intacta;
9. passageiros: bob/yaw aplicados por frame + altura = fórmula pura;
10. luz: SpotLight + cone aditivo + 2 PointLights de cabine + faísca ≥ 0;
11. via: 326 travessas + 9 mastros + 9 braços + fio a 8,10 m;
12. motion: sway ∝ velocidade, bounce no clack, câmera sem NaN;
13. som: rumble liga/sobe/desliga 1×, clack nos juntas, apito/porta/freio 1×;
14. áudio3d headless: estados `lastRailClack/lastTrainWhistle/lastBrakeHiss`.

Pins atualizados em `train-ride-vehicles.test.js` (contagem exata de
instanciados + orçamento 140) e `zu-ai-tools.test.js` (7 tools MCP).
