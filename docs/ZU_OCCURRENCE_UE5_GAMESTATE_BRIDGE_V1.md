# Ponte UE5.8 para `ZU_OCCURRENCE_ORCHESTRATOR_V1`

## Objetivo

`FReplicatedZuOccurrencePlan` é a representação replicada, no Unreal Engine 5.8, do plano autoritativo produzido por `KhaaosSim3D` ou `MatchRoom3D`. A estrutura não reimplementa o sorteio, não usa relógio local para avançar o plano e não substitui `ZU_VEHICLE_ENTRY_V1`.

O fluxo oficial é:

```text
KhaaosSim3D / MatchRoom3D
        -> snapshot V1
bridge autoritativo UE5.8
        -> ParseAndValidate()
AKhaaosGameState::SetZuOccurrencePlan()
        -> replicação normal do GameState
cliente UE5.8
        -> VFX / áudio / HUD / counterplay
```

O cliente não escolhe `kind`, não altera `seed`, não recalcula pesos e não aplica dano autoritativo.

## Estrutura replicada

A estrutura está em `Unreal/KhaaosRun/Source/KhaaosRun/Game/World/Zu/KhaaosZuOccurrencePlan.h`.

### Identidade e protocolo

| Campo | Tipo UE | Regra |
|---|---|---|
| `Protocol` | `FString` | Deve ser `ZU_OCCURRENCE_ORCHESTRATOR_V1` |
| `Id` | `FString` | Deve ser exatamente `` `${Seed}:${Nonce}:${RingIndex}` `` |
| `Seed` | `FString` | Não vazio; não é reinterpretado pelo UE |
| `Nonce` | `int32` | Não negativo |
| `RingIndex` | `int32` | Não negativo |

### Contexto canônico

| Campo | Tipo UE | Regra |
|---|---|---|
| `World` | `FString` | `CIGKV`, `Barburhen`, `Priadus`, `Ckesalth` ou `Arukheea` |
| `Vehicle` | `FString` | Somente `train` ou `truck` |
| `State` | `FString` | `planned`, `warned`, `active`, `resolved` ou `cancelled` |
| `Kind` | `FString` | `acidente`, `explosao`, `incendio`, `colisao` ou `gas` |
| `LegacyKind` | `FString` | Mantido para compatibilidade de FX/replay |

Enums Blueprint (`EKhaaosZuOccurrenceState`, `EKhaaosZuOccurrenceKind` e `EKhaaosZuVehicle`) existem para consumidores nativos, mas a representação de transporte permanece textual para preservar o contrato JSON sem conversões implícitas.

### Destino

`Destination` contém:

```text
world   : mesmo valor de Plan.World
vehicle : mesmo valor de Plan.Vehicle
zone    : ring-arrival
```

Qualquer divergência entre o destino e o plano é rejeitada.

### Relógio

Os tempos são `int64` em milissegundos:

```text
PlannedAtMs
WarnAtMs
OccurrenceAtMs
DestinationAtMs
ResolveAtMs
```

A validação exige:

```text
plannedAtMs <= warnAtMs
warnAtMs <= occurrenceAtMs
occurrenceAtMs <= destinationAtMs
 destinationAtMs <= resolveAtMs
```

O UE não transforma esses valores em `GetWorld()->GetTimeSeconds()` dentro do adaptador. A conversão para relógio de execução, se necessária, deve usar o relógio autoritativo sincronizado pela camada de transporte.

### Pesos

No envelope JSON, `weights` é um objeto com exatamente cinco chaves e valores positivos:

```json
{"acidente":21.6,"explosao":15.2,"incendio":25.2,"colisao":19,"gas":14.4}
```

O adaptador materializa os valores em `TArray<float>` na ordem fixa `[acidente, explosao, incendio, colisao, gas]`. Os pesos são dados de auditoria/replay; o UE não usa essa representação para sortear novamente.

### Evento legado

`Event` preserva a superfície consumida pelos sistemas visuais e de counterplay:

- `kind`, `label`, `warnText`, `text`;
- `damageVL`, `dotDps`, `dotS`, `visualMs`;
- `atMs`, `warnAtMs`;
- `counterplay`;
- `smoke`, `fire`.

A validação exige que `Event.atMs == Plan.OccurrenceAtMs` e `Event.warnAtMs == Plan.WarnAtMs`. Assim, `zuEvent` continua sendo a fonte de FX/HUD, enquanto `Kind` permanece a camada nova de política/telemetria.

## Adaptador de snapshot

O namespace `KhaaosZuOccurrenceSnapshot` expõe:

```cpp
bool ParseAndValidate(
    const TSharedPtr<FJsonObject>& Snapshot,
    FReplicatedZuOccurrencePlan& OutPlan,
    FString& OutError);

TSharedPtr<FJsonObject> ToJsonObject(
    const FReplicatedZuOccurrencePlan& Plan);
```

### Garantia de atomicidade

`ParseAndValidate` sempre limpa `OutPlan` antes de começar. Qualquer falha em protocolo, identidade, catálogo, destino, pesos, evento ou relógio retorna `false`, preenche `OutError` e não deixa plano parcial.

`AKhaaosGameState::ApplyZuOccurrenceSnapshot` executa:

1. verifica autoridade do GameState;
2. faz parse/validação em um candidato temporário;
3. somente então chama `SetZuOccurrencePlan`;
4. publica `OnZuOccurrencePlanUpdated` após o commit.

O plano anterior permanece intacto quando o payload novo é inválido.

### Reconnect

O snapshot válido pode ser reaplicado sem recalcular a ocorrência. O campo `State` serializado é preservado exatamente; o adaptador não avança o relógio como efeito colateral.

### Cancelamento

Cancelamento deve chegar como plano V1 com `state = cancelled`, sujeito à mesma validação. `ClearZuOccurrencePlan` é reservado para limpeza de ciclo de partida/transição de mundo, não para substituir o estado `cancelled` de um snapshot auditável.

## Replicação no GameState

`AKhaaosGameState` agora contém:

```cpp
UPROPERTY(ReplicatedUsing = OnRep_ZuOccurrencePlan)
FReplicatedZuOccurrencePlan ZuOccurrencePlan;

UPROPERTY(Replicated)
bool bHasZuOccurrencePlan;
```

A propriedade usa `COND_None` e `REPNOTIFY_Always`, pois o plano é estado de protocolo e deve permanecer disponível para clientes relevantes e reconnect. Não é um ator VFX espacial.

Consumidores nativos devem assinar `OnZuOccurrencePlanUpdated` e ler o plano. O callback não sorteia, não aplica dano e não deve mutar a estrutura.

## Testes

`Unreal/KhaaosRun/Source/KhaaosRun/Tests/ZuOccurrenceSnapshotSpec.cpp` cobre:

- parse do envelope `truck` em Priadus;
- estado `active` preservado;
- identidade `seed:nonce:ringIndex`;
- round-trip JSON;
- preservação de evento legado e tempos;
- rejeição de protocolo inválido;
- rejeição de kind inválido;
- rejeição de estado inválido;
- rejeição de relógio não monotônico;
- rejeição de veículo/destino inválido;
- ausência de plano parcial após falha.

A suíte Node continua sendo a prova de autoridade e paridade entre `KhaaosSim3D` e `MatchRoom3D`. A automação UE5.8 precisa ser executada em runner com Unreal Editor 5.8 para validar UHT, compilação, replicação em world real e execução dos testes Automation.

## Limites de validação

A implementação deste documento não declara cook, build, deploy ou aceite G100. O preflight engine-less pode validar estrutura e includes; somente um runner com UE5.8 instalado pode comprovar UHT, link, carregamento do GameState e replicação real server/client.
