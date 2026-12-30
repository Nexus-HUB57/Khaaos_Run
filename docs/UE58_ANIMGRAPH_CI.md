# CI/CD do wiring do AnimGraph UE5.8

## Arquitetura

O pipeline possui dois gates:

1. `contract`: roda em `ubuntu-latest`, sem Unreal, e valida sintaxe Python,
   manifesto, e os seis registros canônicos.
2. `editor`: roda em um runner self-hosted com Unreal Engine 5.8 e executa o
   validador dentro do `UnrealEditor-Cmd`, carregando os `.uasset` reais.

O workflow é `.github/workflows/animgraph-wiring-validation.yml`.

## Configuração do runner

Registrar um runner Linux x86_64 com as labels:

```text
self-hosted, linux, x64, ue5.8, python-ue
```

O runner precisa ter:

- Unreal Engine 5.8 instalado;
- `UnrealEditor-Cmd` executável;
- PythonScriptPlugin habilitado/disponível no projeto;
- Git LFS;
- acesso aos `.uasset` do projeto;
- espaço suficiente para `Saved`, logs e Derived Data Cache.

Configure a variável de repositório `UE5_ROOT`, por exemplo:

```text
/opt/UnrealEngine
```

O workflow verifica:

- arquitetura `x86_64`;
- existência do `UnrealEditor-Cmd`;
- existência do projeto;
- `MajorVersion = 5` e `MinorVersion = 8`.

Não execute código de PRs de forks em runner self-hosted. O job do Editor é
condicionado para não aceitar esse tipo de checkout não confiável.

## Códigos de saída

O script usa um contrato fail-closed:

| Código | Veredito | Significado |
|---:|---|---|
| 0 | `PASS` | Os seis AnimBPs tiveram assets, propriedades e pinos X/Y validados. |
| 1 | `FAIL` | Existe erro determinístico de manifesto, asset, propriedade ou wiring. |
| 2 | `BLOCKED` | A validação ficou inconclusiva, como quando a API de grafos não está disponível. |

`BLOCKED` não é convertido em sucesso pelo workflow.

## Relatório

O Editor deve gerar:

```text
Unreal/KhaaosRun/Saved/NaturalLocomotionAnimGraphValidation_report.json
```

O workflow exige que o relatório exista, valida o JSON e exige:

```json
{
  "verdict": "PASS",
  "coverage": {
    "assets": true,
    "properties": true,
    "graphPins": true
  }
}
```

Logs e relatório são publicados como artifact por 14 dias.

## Reexecução segura

O validador é somente de leitura. Não deve ser feito retry cego em caso de
falha. Primeiro classifique:

- `FAIL`: corrigir manifesto, asset, propriedade ou wiring;
- `BLOCKED`: corrigir runner/API/plugin e executar novamente;
- ausência de relatório: tratar como falha de infraestrutura ou processo
  interrompido, nunca como sucesso.

O workflow usa `concurrency` por branch e cancela execuções antigas da mesma
branch para evitar disputa pelo projeto e pelo Derived Data Cache.

## Limitação atual

A validação end-to-end do job `editor` só ocorrerá quando um runner self-hosted
UE5.8 com os `.uasset` reais estiver configurado. O ambiente de desenvolvimento
não possui Unreal Editor 5.8, portanto a validação local disponível é a etapa
engine-less de sintaxe e contrato.
