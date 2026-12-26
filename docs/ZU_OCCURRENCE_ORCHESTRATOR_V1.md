# `ZU_OCCURRENCE_ORCHESTRATOR_V1`

## Status e escopo

Esta especificação descreve o orquestrador determinístico que controla a ocorrência associada ao ingresso Zu. O módulo é puro e compartilhado por `KhaaosSim3D` (offline), `MatchRoom3D` (online), replay e reconnect. Ele não instancia veículos, não renderiza efeitos e não substitui o contrato público de ingresso `ZU_VEHICLE_ENTRY_V1`.

A palavra “IA” neste contexto significa uma política determinística de seleção ponderada. Não há modelo generativo, chamada de rede, `Math.random`, estado oculto ou inferência não reproduzível. A mesma entrada produz o mesmo plano.

## Contratos

- Ingresso público preservado: `ZU_VEHICLE_ENTRY_V1`.
- Orquestrador: `ZU_OCCURRENCE_ORCHESTRATOR_V1`.
- Veículos canônicos: `train` e `truck` (comboio). Portal, paraquedas e ingresso aéreo não fazem parte deste protocolo.
- Destino: `{ world, vehicle, zone: "ring-arrival" }`.

O plano serializado contém `id`, `seed`, `nonce`, `ringIndex`, `world`, `vehicle`, `state`, `kind`, `legacyKind`, `destination`, `warnAtMs`, `occurrenceAtMs`, `destinationAtMs`, `resolveAtMs`, `weights` e `event`.

## Seleção determinística

A identidade do plano é:

```text
id = `${seed}:${nonce}:${ringIndex}`
```

A política usa um stream dedicado:

```text
`${seed}:zu-orchestrator:${nonce}:${ringIndex}:${world}:${vehicle}`
```

Sobre pesos positivos `w_k`, a seleção é o primeiro intervalo cumulativo que contém `u * Σw`, com `u ∈ [0, 1)`. O catálogo fechado é:

```text
acidente | explosao | incendio | colisao | gas
```

Os pesos base são, respectivamente, `24, 18, 22, 20, 16`. Cada peso é multiplicado por um viés de mundo e por um viés de veículo. Os vieses estão versionados em `game-runtime/src/shared/zuOccurrenceOrchestrator.js`; mudar a tabela é uma alteração de replay e exige revisão de versão.

### Compatibilidade histórica

A seleção nova (`kind`) e o evento legado (`event`) são camadas distintas. O evento legado continua sendo obtido de `drawZuEvent(seed, ringIndex)`, preservando o instante, o dano, o counterplay e os replays já existentes. O mapeamento semântico é:

| `kind` do orquestrador | `legacyKind`/FX legado |
|---|---|
| `explosao` | `bomba` |
| `colisao` | `acidente` |
| `acidente` | seleção legada determinística |
| `incendio` | seleção legada determinística |
| `gas` | seleção legada determinística |

Assim, o cliente continua consumindo `zuEvent` sem conhecer o catálogo novo. O texto do comboio permanece adaptado pelo caminho canônico de veículo, sem alterar números de dano ou relógio.

## Relógio e máquina de estados

O relógio é relativo ao início da viagem/protocolo e usa os tempos do evento legado. O plano pode ser sorteado para o destino (`destinationAtMs`), mas a execução visual e de gameplay ocorre na aproximação/viagem quando `occurrenceAtMs` é atingido. Isso evita criar uma segunda máquina pós-chegada concorrente.

```text
planned --(warnAtMs)--> warned --(occurrenceAtMs)--> active --(resolveAtMs)--> resolved
    \
     ---------------------------- cancel -----------------> cancelled
```

A função `stateAtZuOccurrence(plan, elapsedMs)` é pura. `transitionZuOccurrence` apenas materializa o estado para o snapshot. O servidor/offline continuam responsáveis por aplicar `zuEventWarned`, `zuEventFired`, `zuEventDotT`, counterplay e dano de atores realmente `trainOnboard`.

## Autoridade e sincronização

1. `start()` cria exatamente um plano por seed, mundo, veículo e ring.
2. A autoridade publica `zuOccurrencePlan` junto do snapshot e publica o `zuEvent` legado derivado do mesmo plano.
3. A cada tick, servidor e sim avançam somente o estado do plano; não sorteiam novamente.
4. O cliente online continua renderizando a superfície legada (`zuEvent`), incluindo luz, fumaça, fogo, explosão, tremor, áudio e prompt de counterplay.
5. Em reconnect, `restoreZuOccurrencePlan` valida protocolo, catálogo, identidade, horários e estado. Payload inválido retorna `null` (fail-closed); payload válido preserva exatamente o estado serializado, sem avançar o relógio por efeito colateral.

A autoridade online é `MatchRoom3D`; a autoridade offline é `KhaaosSim3D`. O cliente nunca escolhe ocorrência nem aplica dano autoritativo.

## Garantias e limites

- Determinismo: seed, nonce, ring, mundo e veículo definem o plano.
- Idempotência: repetir `start`/snapshot não dispara dano ou FX duplicados; as flags legadas continuam sendo as travas de execução.
- Compatibilidade: `ZU_VEHICLE_ENTRY_V1`, `zuEvent` e `convoyEventOf` permanecem públicos.
- Segurança: snapshot com protocolo, tipo, id ou relógio inválido não é aceito.
- Limite semântico: pesos não são aprendizado online nem garantia de distribuição estatística em uma amostra pequena.
- Limite operacional: o plano de destino não significa que o evento acontece depois do desembarque; a execução atual permanece durante a aproximação/viagem, conforme o relógio acima.

## Cobertura

A guarda principal está em `game-runtime/test/zu-occurrence-orchestrator.test.js`: determinismo, catálogo, pesos, destino, serialização, transições e reconnect/fail-closed. A integração ponta a ponta está em `game-runtime/test/zu-occurrence-orchestrator-e2e.test.js`: instancia `KhaaosSim3D` e `MatchRoom3D` para CIGKV, Barburhen, Priadus, Ckesalth e Arukheea, compara o plano/evento nos snapshots e força o mesmo instante lógico para validar `active`. A compatibilidade é protegida por `fase9a-zu-interior.test.js`, `zu-gas-mascara-cinto.test.js`, `zu-convoy-event.test.js`, `zu-entry.test.js` e `zu-ingress-contract.test.js`.

Validação direcionada executada em 2026-12-26:

```text
27 aprovados · 0 falhas (E2E + orquestrador + ingresso + comboio)
```
