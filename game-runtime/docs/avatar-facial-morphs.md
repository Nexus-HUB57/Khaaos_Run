# Morph targets faciais de avatares

Este guia documenta os cinco canais faciais adicionados aos GLBs runtime na PR #436 e o contrato de `setAvatarFacialWeights`. Os canais deixam os assets prontos para microexpressões futuras; não ativam animação facial automaticamente.

## Canais disponíveis

| Canal | Intenção |
| --- | --- |
| `blink_left` | Fechar parcialmente o olho esquerdo |
| `blink_right` | Fechar parcialmente o olho direito |
| `smile` | Sugerir um sorriso leve |
| `jaw_open` | Abrir a mandíbula |
| `brow_raise` | Elevar as sobrancelhas |

Os nomes também estão exportados em `AVATAR_FACIAL_MORPHS`. Os cinco targets existem em todos os 10 GLBs do catálogo e seus pesos glTF iniciais são `0`, mantendo a expressão neutra.

## Carregamento e exemplo

`setAvatarFacialWeights(root, weights)` recebe a raiz `THREE.Object3D` que contém meshes carregadas pelo Three.js. Quando usado com `loadAvatarGlb`, passe `loaded.root` — não o objeto `{ root, clips }` inteiro:

```js
import {
  loadAvatarGlb,
  setAvatarFacialWeights,
} from '../game3d/avatars3d.js';

const loaded = await loadAvatarGlb('rigged-avatar-f-01');
if (loaded) {
  scene.add(loaded.root);

  // Os valores devem vir do controlador facial/da animação do jogo.
  setAvatarFacialWeights(loaded.root, {
    blink_left: 0.35,
    smile: 0.12,
  });
}
```

`loadAvatarGlb` retorna `{ root, clips }` quando o asset carrega e `null` quando há ID inválido, erro de rede ou falha de parse. O setter percorre a raiz e aplica pesos nos meshes que expõem `morphTargetDictionary` e `morphTargetInfluences`; portanto, ele também pode ser usado com uma raiz obtida por outro fluxo compatível do `GLTFLoader`.

## Contrato da API

| Comportamento | Regra |
| --- | --- |
| Entrada `weights` | Objeto com nomes de canais e valores numéricos finitos |
| Intervalo | Cada valor é limitado a `[0, 1]` |
| Canal desconhecido/indisponível | Ignorado com segurança |
| Valor não finito (`NaN`, `Infinity`) | Ignorado |
| Canal omitido | Mantém o peso atual; o setter não zera canais não fornecidos |
| Raiz inválida, sem mesh aplicável ou sem canais válidos | Retorna `0` |
| Retorno positivo | Número de nós/meshes em que pelo menos um peso foi atualizado |

A operação é imediata: ela não interpola, agenda piscadas, executa clips nem calcula expressões. O código chamador controla a suavização temporal, o ritmo e o reset dos canais. Para deixar a face neutra, informe explicitamente `0` nos canais que precisam ser limpos, por exemplo:

```js
setAvatarFacialWeights(loaded.root, {
  blink_left: 0,
  blink_right: 0,
  smile: 0,
  jaw_open: 0,
  brow_raise: 0,
});
```

Os valores podem ser compostos no mesmo frame; cada canal continua limitado individualmente. Recomenda-se que o controlador do jogo mantenha o estado e aplique easing antes de chamar o setter, especialmente para piscadas e transições de expressão.

## Compatibilidade e limites artísticos

Os targets foram gerados como deltas geométricos conservadores, localizados na região facial frontal. Eles não constituem um rig facial esquelético completo, não adicionam músculos/correctives e não são animações autoradas por artista. A leitura visual varia entre modelos; validar no avatar e na câmera finais antes de usar valores fortes. Os assets cobrem os tiers `static`, `rigged` e `animated`, mas a existência dos canais não depende de um rig corporal.

## Impacto de desempenho medido

A comparação foi feita entre o baseline `b4b90b6` (imediatamente antes dos morph targets) e o estado mergeado `ddef454`, incluindo os 10 GLBs. Tamanhos são somas de bytes dos arquivos; Gzip foi calculado em nível 6 e Brotli em qualidade 5. São medidas de compressão offline e podem diferir da configuração efetiva de CDN/servidor.

| Métrica agregada dos 10 GLBs | Baseline | Com morphs | Diferença |
| --- | ---: | ---: | ---: |
| Arquivos sem compressão | 40,963,876 B | 51,859,708 B | +10,895,832 B (+26.60%) |
| Gzip nível 6 | 35,366,822 B | 35,645,174 B | +278,352 B (+0.79%) |
| Brotli qualidade 5 | 35,253,637 B | 35,513,917 B | +260,280 B (+0.74%) |

No Chromium headless 156.0.8078.73, foram carregados os dez assets sequencialmente por HTTP local sem cache. Após uma passada de aquecimento, cinco rodadas medidas foram executadas; a ordem baseline/facial alternou entre rodadas. O `GLTFLoader.parseAsync` aceitou todos os modelos, sem erros de página. A mediana da soma dos tempos por rodada foi:

| Etapa dos 10 assets | Baseline | Com morphs | Variação |
| --- | ---: | ---: | ---: |
| Fetch local, bytes sem compressão | 176.6 ms | 200.1 ms | +23.5 ms (+13.3%) |
| Parse GLTFLoader | 593.9 ms | 608.7 ms | +14.8 ms (+2.5%) |
| Fetch + parse sequencial | 770.4 ms | 812.6 ms | +42.2 ms (+5.5%) |

O tempo de fetch acima é apenas loopback local com corpos sem compressão, não uma previsão de rede real. Usando a diferença Brotli medida, o acréscimo teórico de transferência para todos os dez assets seria aproximadamente 0.21 s a 10 Mbps, 0.08 s a 25 Mbps ou 0.04 s a 50 Mbps, sem considerar latência. A aplicação pode carregar apenas o avatar escolhido, então esses tempos de catálogo completo não equivalem ao custo de uma única seleção.

O teste mediu transferência local e parsing, não renderização, uso de VRAM nem frame time com deformações ativas. Os arrays extras de morph aumentam memória do asset; uma avaliação de custo GPU deve ser feita no renderer e nos dispositivos-alvo, com a quantidade real de avatares visíveis e pesos animados.

## Reproduzir a comparação

Use os mesmos dez caminhos `game-runtime/public/assets/avatars/*.glb`, extraindo cada versão com `git show <commit>:<caminho>`. Compare tamanhos brutos com `wc -c`, compressão com `gzip -6 -c` e `brotli -q 5 -c`, e parsing no mesmo Chromium/versão e Three.js usando `GLTFLoader.parseAsync`. Desative cache, aqueça uma vez, execute ao menos cinco rodadas alternando a ordem das versões e compare medianas. Registre se a medição usa corpos comprimidos ou brutos e não interprete fetch em loopback como latência de produção.
