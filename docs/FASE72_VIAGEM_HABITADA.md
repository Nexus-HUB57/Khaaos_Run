# Fase 72 — VIAGEM HABITADA: anatomia do passageiro sentado + POV interior

Data: 2026-12-04 · Base: main `f63b518` (PR #434) · Suíte: 1.481 testes, 1.468 pass / 0 fail / 13 skip

## Objetivo

Retomar a otimização de realismo nos dois eixos pedidos — **interiores com assentos por operative** e **vagão de armamentos com loot real** — fechando o último gap visual da viagem: os ocupantes dos 10 lugares eram volumes impostores (tronco/cabeça em caixa, sem membros) e não havia câmera interna.

## O que mudou

### SSOT — `src/shared/zuRideFx.js` (funções PURAS, determinísticas)

- `CAMERA_WAGON_SEATS`: os 10 lugares do vagão da câmera como FONTE ÚNICA
  (5 na fileira −Z `face:+1`, 5 no lado da porta `face:−1` — frente a frente);
  `trainRide3d.js` não tem mais cópia local das âncoras.
- `ZU_SEAT_ANATOMY`: proporções canônicas do ocupante sentado (pelve .565,
  quadril ±.115, coxa .34 com queda .12 no joelho, canela .38 com tíbia .20,
  ombro ±.19 a .855, braço .27 inclinado .5, antebraço .24 no apoio da
  poltrona, olho a 1.46).
- `seatAnatomyPose(seat, elapsedMs, floorY)`: as 12 partes (pelve, coxas,
  canelas, pés, braços, antebraços, mãos) em Euler, com a respiração da
  `seatBreathAt` aplicada ao corpo superior e pernas estáticas.
- `interiorEyeLocal(elapsedMs, seat=0, floorY)`: olho/olhar do POV sentado no
  lugar 0 (âmbar) — respiração + micro-olhar; o olhar cruza o salão e sai pela
  banda de janelas +Z (vidro real F71).
- `seatFacingOf(seat)`: face canônica por lugar.

### Apresentação — `src/game3d/trainRide3d.js`

- Geometrias anatômicas (gramática Fase 9): tronco passa de caixa para
  **cilindro cônico elíptico** (`.30→.24`, escala z .62), cabeça para **crânio
  oval** (esfera escalada), membros em **Cápsulas** com juntas esféricas
  (pelve esfera escalada 1.25/.85/1.05).
- 7 InstancedMesh novos: `pelvis` (10), `thigh`/`shin`/`foot`/`upperArm`/
  `forearm`/`hand` (20 cada). Identidade por instância: braços = colete do
  operativo (âmbar no lugar 0), antebraços/mãos = pele.
- `#writePart(im, index, part)`: escrita Euler→matriz; contagens reais setadas
  no build (o fill inicial escreve matrizes SEM incrementar count).
- `#updateRideFx`: anatomia reescrita por frame com a MESMA fonte pura do
  build — paridade build↔frame pinada por teste (1e-6).
- **POV interior**: `cameraMode` (`'cinema'` default, contrato Task 53/F71
  preservado bit a bit) + `setCameraMode`/`toggleCameraMode` + branch em
  `cameraPose(camera, mode)` que posiciona a câmera nos olhos do lugar 0 com
  sway/bounce do trem. Tecla **X** alterna (main3d, só com trem vivo), com
  aviso no rádio ZU e dica no HUD do embarque.

## Orçamento

- Malha do comboio: 136 → 143 meshes/IMs → **147 dc** (pins atualizados em
  `test/train-ride-vehicles.test.js` e `test/zu-departure.test.js` com a
  justificativa F72: +7 coletores, 1 draw call por parte).
- Custo por frame O(1): ~150 escritas de matriz novas (10 lugares × 13
  partes), zero alocação além do dummy compartilhado.

## Cobertura

- `test/zu-ride-anatomy.test.js` (NOVO, 9 testes): lugares canônicos
  congelados; anatomia determinística sem NaN (12 partes); coxa quase
  horizontal/canela vertical/pé no piso/antebraço no apoio; respiração só no
  corpo superior + 10 fases distintas; envelope do salão em 3 instantes;
  contagens/identidade/-tipos de geometria; paridade build↔frame 1e-6;
  POV determinístico com olhar saindo pela banda de janelas; paridade de
  mundo do POV; toggle com retorno bit a bit ao cinema e modo inválido
  ignorado.
- Pins atualizados: contagens exatas por IM (`train-ride-vehicles`) e budget
  147 (`zu-ride-vehicles` + `zu-departure`).

## Contratos preservados

- `_torsoIM`/`_headIM` (F70): mesmas posições/rotações/respiração — testes
  existentes passam sem alteração semântica.
- `cameraPose` cinema: código intocado; default `cinema` para todos os
  chamadores existentes.
- Autoridade/sim: NENHUMA mudança (apresentação + SSOT de FX apenas).
