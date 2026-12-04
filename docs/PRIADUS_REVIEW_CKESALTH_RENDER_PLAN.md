# Revisão Priadus e plano do próximo mundo

## Revisão da implementação Priadus

### Coral

`worldmarks3d.js` cria uma geometria-base de domo hemisférico e uma geometria-base de tubo. As dimensões originais são preservadas por escala na matriz de cada instância:

- `priadus-coral-domes`: `SphereGeometry(1, 14, 10, ..., Math.PI / 2)` com escala radial de `3.4 + rng.next() * 1.8`;
- `priadus-coral-tubes`: `CylinderGeometry(.22, .3, 1, 6)` com escala vertical de `2.4 + rng.next() * 2`;
- cada domo mantém dois tubos;
- a ordem das chamadas ao `SeededRng` foi preservada, mantendo posições e variações determinísticas.

As matrizes são marcadas com `instanceMatrix.needsUpdate = true` e os lotes calculam `computeBoundingSphere()` antes de entrar no grupo de worldmarks.

### Mangues

Os mangues já eram instanciados, mas agora possuem nomes explícitos para inspeção:

- `priadus-mangrove-trunks`: 26 instâncias;
- `priadus-mangrove-canopies`: 26 instâncias.

### Cobertura dos testes

`worldmarks.test.js` cobre todos os quatro lotes instanciados com cardinalidade explícita:

```text
coral-domes: 5
coral-tubes: 10
mangrove-trunks: 26
mangrove-canopies: 26
```

O teste também verifica os contadores canônicos de Priadus. O gate de bounds percorre todas as instâncias, aplica `matrixWorld` e valida raio horizontal mínimo de 190 m. Água, marcos centralizados e exceções canônicas continuam tratados separadamente.

## Próximo mundo: Ckesalth/W3 — implementação local

O próximo mundo após Priadus/W2 é **Ckesalth — O Deserto das Almas Esquecidas / Refinaria**.

### Lotes implementados

1. **Mesas estratificadas:** quatro bases e quatro topos em dois lotes instanciados, com materiais `rock` e `rockDark` separados.
2. **Colunas de destilação:** três colunas e três bandejas em dois lotes instanciados, com altura variável na escala Y.
3. **Dunas:** permanecem em `InstancedMesh` com oito instâncias e receberam nome de inspeção.
4. **Chaminé e chama:** permanecem individuais, pois a chama tem animação emissiva/hazard própria.
5. **Fagulhas e fumaça:** permanecem pooled e inalteradas.

### Aceite planejado

- preservar contadores `mesas`, `columns`, `flareStack` e `dunes`;
- preservar `Ckesalth × smoke`, intensidade/escala da chama e partículas reais;
- adicionar nomes aos cinco lotes instanciados de mesas/colunas/dunas;
- validar cada matriz no gate de bounds;
- comparar meshes antes/depois para documentar a redução estrutural;
- executar `worldmarks.test.js`, `mundos-fidelidade.test.js` e `test:stress` após restaurar o checkout completo.

## Estado de publicação

Os arquivos Priadus estão presentes no diretório de trabalho, mas esta sessão restaurada não possui uma raiz Git (`git rev-parse` falha), remoto ou `node_modules`. Por isso não foi possível criar commit, push ou Pull Request com segurança. O PR só deve ser criado depois de restaurar o checkout Git completo e executar os testes funcionais reais.
