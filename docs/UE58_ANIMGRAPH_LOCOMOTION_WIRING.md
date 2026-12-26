# UE5.8 — Wiring do BlendSpace de Locomoção

## Objetivo

Substituir a entrada bruta de velocidade/direção no AnimGraph pelo BlendSpace
`BS_NaturalLocomotion`, usando os valores suavizados produzidos por
`UKhaaosNaturalLocomotionComponent`:

- eixo X: `SmoothedSpeed`;
- eixo Y: `SmoothedDirection`.

A branch deste trabalho não contém `.uasset` nem um host Unreal Editor. Por
isso, o nó não é fabricado por texto: a ligação final precisa ser salva pelo
UE5.8 Editor no AnimBP real.

## Manifesto e validação

O contrato versionado está em:

`Unreal/KhaaosRun/Content/Characters/natural_locomotion_animgraph_wiring.json`

Depois de importar os assets no projeto Unreal, executar dentro do Editor:

```text
UnrealEditor-Cmd.exe KhaaosRun.uproject -run=pythonscript -script=scripts/ue5/create_natural_locomotion_assets.py
UnrealEditor-Cmd.exe KhaaosRun.uproject -run=pythonscript -script=scripts/ue5/validate_natural_locomotion_animgraph.py
```

O validador gera `Saved/NaturalLocomotionAnimGraphValidation_report.json` e
falha se os AnimBPs, BlendSpaces ou propriedades esperadas não existirem. Ele
percorre os seis registros do manifesto em uma única execução. Quando o build
do UE5.8 expõe `BlueprintEditorLibrary.get_all_graphs/get_all_nodes`, também
inspeciona os nós `BlendSpace Player`, o asset selecionado e os pinos X/Y. Se
a API de grafos não estiver exposta, o relatório registra
`graph_requires_manual_confirmation` em vez de declarar um wiring inexistente.

O script não cria, move ou reescreve nós. Isso evita corromper AnimBPs binários
quando a API Python do Editor variar entre builds.

## Aplicação no AnimGraph

Para cada AnimBP canônico:

1. Abrir o AnimGraph do AnimBP.
2. Localizar o nó de locomoção baseado em `Speed`/`Direction`.
3. Substituí-lo por um `BlendSpace Player` usando o asset:
   `/Game/Characters/<Species>/Animations/BS_NaturalLocomotion`.
4. Ligar a variável `SmoothedSpeed` ao eixo X/Speed.
5. Ligar a variável `SmoothedDirection` ao eixo Y/Direction.
6. Remover o caminho paralelo que alimenta o BlendSpace com `Speed` e
   `Direction` crus; conservar esses valores somente como fallback fora do
   caminho natural.
7. Compilar o AnimBP e salvar o asset.
8. Reexecutar o validador para registrar a prontidão dos assets.

AnimBPs canônicos:

| Espécie | AnimBP |
|---|---|
| Huran | `ABP_Huran_Aquatic` |
| Khael | `ABP_Khael_Arcane` |
| Venex | `ABP_Venex_Tech` |
| Onith | `ABP_Onith_Brute` |
| Zheers | `ABP_Zheers_Tribal` |
| Skeetw | `ABP_Skeetw_Avian` |

## Validação PIE

Executar pelo menos estes casos:

- parado → caminhada: sem salto no parâmetro X;
- caminhada → sprint: X cresce continuamente;
- strafe esquerdo/direito: Y cruza a faixa direcional pelo caminho curto;
- mudança de direção em `+179°/-179°`: sem giro de 358°;
- frenagem: o BlendSpace retorna ao idle suavemente;
- proxy simulado: sem teleporte visual durante correções de rede.

Os valores vêm do kernel testado; esta etapa comprova a ligação visual entre
as variáveis e o nó dentro do AnimGraph real.
