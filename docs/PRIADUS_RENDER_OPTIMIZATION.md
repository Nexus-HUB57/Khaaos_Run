# Priadus/W2 — otimização dos marcos de floresta e coral

## Referência canônica

A implementação segue `KhaaosVille—Ref.Mundos.docx` e o contrato de fidelidade do runtime para Priadus — **A Floresta da Escuridão / Arquipélago Abissal**:

- água somente no anel do horizonte, mantendo a arena jogável seca;
- templo antigo/zigurate como marco de leitura;
- domos e tubos de coral como laboratório coral;
- mangues com troncos inclinados e copas escuras;
- neblina de esporos preservada como dinâmica de sobrevivência;
- todos os marcos fora do raio jogável de 190 m.

Nenhuma regra de gameplay, dano por esporos, posição do anel, templo ou layout de setores foi alterada.

## Mudança de renderização

Os elementos repetidos foram convertidos para lotes `THREE.InstancedMesh`:

- `priadus-coral-domes`: 5 domos;
- `priadus-coral-tubes`: 10 tubos, dois por domo;
- `priadus-mangrove-trunks`: 26 troncos;
- `priadus-mangrove-canopies`: 26 copas.

As matrizes continuam sendo geradas pela mesma sequência determinística de `SeededRng`. Escalas, rotações, alturas e posições são preservadas; apenas a representação no grafo de cena foi agrupada.

## Evidência estrutural disponível

Na medição headless anterior da mesma alteração, com seed `4242`, os marcos de Priadus passaram de **22 meshes / 20 não instanciados** para **9 meshes / 5 não instanciados**, preservando os contadores canônicos:

```text
waterPlane: 1
temple: 1
coralDomes: 5
mangroves: 26
```

A redução estrutural foi de 22 para 9 objetos mesh no conjunto de worldmarks (**59,1%**), sem remover instâncias visuais.

## Bounds e testes

O teste de bounds não ignora mais `InstancedMesh`. Ele percorre cada matriz de instância, aplica `matrixWorld` e verifica o raio horizontal `>= 190 m`. Os lotes de água centrados na origem e os elementos explicitamente internos de outros mundos continuam tratados pelas exceções canônicas.

Foram adicionadas regressões para:

- existência e cardinalidade dos quatro lotes instanciados;
- preservação de `worldMarks.counts`;
- anel d’água como `RingGeometry` com raio interno de 190 m;
- bounds por instância.

## Estado de validação desta sessão

A checagem sintática dos arquivos alterados pode ser executada com:

```bash
node --check game-runtime/src/game3d/worldmarks3d.js
node --check game-runtime/test/worldmarks.test.js
```

A suíte funcional não pôde ser executada neste checkout restaurado porque o ambiente perdeu a raiz Git, `node_modules/three` e módulos rastreados necessários, incluindo `game-runtime/src/game3d/sim3d.js`. O resultado não deve ser apresentado como um novo PASS até que o checkout completo e as dependências sejam restaurados.
