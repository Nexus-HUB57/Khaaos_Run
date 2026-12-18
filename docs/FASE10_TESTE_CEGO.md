# Fase 10 — Teste cego de reconhecimento dos mundos

**Critério canônico:** ≥80% de reconhecimento **por mundo**, olhando o
primeiro quadro, sem legenda. Quem decide é o olho do jogador — o gate
automatizado (`game-runtime/test/fase10-teste-cego.test.js`, régua em
`game-runtime/src/game3d/blindTest3d.js`) é condição necessária, nunca
substituto do teste humano.

## Instrumento (gate automatizado, CI)

Primeiro quadro real de cada mundo no preset **Low**: slot de
desembarque (vagão/caminhão 0, lugar 0), câmera TPS do cliente (ombro
0,75 m, recuo 4,4 m, pitch 0, yaw para o centro), retrato 9:16 e
paisagem 16:9, transporte em dwell na cena. Cinco critérios × 20:

1. Centro da assinatura no quadro em retrato.
2. Centro em paisagem e ≤15° fora do eixo (TPS).
3. Sem oclusão de cenário no centro/topo (olho no slot + TPS;
   transporte/estação em dwell excluídos — o jogador acabou de sair
   deles).
4. Altura angular ≥8° e slot→assinatura ≤90 m.
5. Identidade secundária: ≥2 pistas no retrato, ou 1 pista + paleta
   (chão/névoa/horizonte) distante ≥60 do mundo mais parecido.

Assinaturas: CIGKV Torre de Comando · Barburhen Estação Ferroviária ·
Priadus Templo Antigo · Ckesalth Refinaria · Arukheea Prisão do Sol da
Noite.

## Protocolo humano (Lucas / testadores)

1. Celular em retrato, preset Low, página recarregada (sem cache velho).
2. Uma pessoa sorteia a ordem dos 5 mundos; quem testa **não** vê o
   seletor nem o nome do mundo.
3. Ao desembarcar, sem girar a câmera: dizer em até 5 segundos em que
   mundo está — e o que denunciou (assinatura, paleta, fauna, clima).
4. Repetir em paisagem e, se possível, com outra seed/ordem. Mínimo
   sugerido: 5 rodadas por mundo (25 quadros) por testador.
5. Planilha simples: mundo real × palpite. **PASS da Fase 10:**
   ≥80% de acerto **em cada mundo** (não só na média). Confusão
   recorrente entre dois mundos = frente de identidade nomeada, mesmo
   com média alta — atenção especial a Barburhen × Priadus (paletas
   mais próximas na medição do instrumento).
6. Registrar também: tempo até reconhecer, o que leu primeiro e o que
   atrapalhou (HUD, transporte em dwell, primeiro plano).

## Limites honestos

- O instrumento mede geometria/oclusão/paleta — não mede leitura
  humana, textura percebida nem FPS. Leveza e reconhecimento final são
  o veredito no moto g100.
- Seed padrão do cliente (`CIGKV-3D-01`) e slot 0: saltos precoces e
  outros slots podem variar; o protocolo humano cobre a variação.
