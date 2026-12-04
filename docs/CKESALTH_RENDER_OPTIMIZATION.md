# Ckesalth/W3 — otimização dos marcos da refinaria

## Implementação

Os elementos repetidos de Ckesalth foram agrupados em `THREE.InstancedMesh`:

- `ckesalth-mesa-bases`: 4 bases;
- `ckesalth-mesa-tops`: 4 camadas superiores;
- `ckesalth-distillation-columns`: 3 colunas;
- `ckesalth-distillation-trays`: 3 bandejas;
- `ckesalth-dunes`: 8 dunas, agora com nome explícito para inspeção.

A chaminé da tocha, a chama emissiva e os emissores de fagulha/fumaça permanecem individuais para preservar `flameFlicker`, reação ao hazard `smoke` e o contrato de partículas pooled.

## Nota sobre a geometria das mesas

O contrato procedural original varia os raios superior e inferior de cada mesa. Para permitir instancing com uma geometria compartilhada, cada base/topo usa um cilindro unitário escalado pelo raio médio da instância. A posição, altura, material, ordem do `SeededRng` e leitura de silhueta das camadas são preservadas; a pequena diferença de taper é intencional e deve ser refinada posteriormente no shader/asset final se a arte hero exigir o perfil exato.

As colunas usam geometrias compartilhadas com os raios originais e apenas a altura variável em escala Y, preservando o perfil de destilação. As bandejas mantêm escala vertical de `0.5`.

## Testes

`worldmarks.test.js` verifica os cinco lotes e suas cardinalidades:

```text
mesa-bases: 4
mesa-tops: 4
distillation-columns: 3
distillation-trays: 3
dunes: 8
```

O gate de bounds percorre cada matriz de instância e valida o raio horizontal mínimo de 190 m. Os contadores canônicos permanecem:

```text
mesas: 4
columns: 3
flareStack: 1
dunes: 8
```

## Estado de validação

A validação sintática dos arquivos alterados é possível neste checkout. A suíte funcional depende de `node_modules/three`, `sim3d.js` e dos demais módulos do runtime, que não estão presentes na restauração atual. Nenhum PASS funcional deve ser declarado até a restauração completa das dependências e do histórico Git.
