# CIGKV — aceite visual das trincheiras (P0)

## Escopo

Slice atual: **Armory Hub → Proving Grounds**. O teste aceita as trincheiras isoladas do módulo visual do runtime; **Parque Abandonado permanece fora do slice vertical**. Instanciar o mundo completo para medir essa família não adiciona o parque ao blockout nem implica mudança de cenário, placement ou IA. O teste não valida integração Unreal nem visibilidade por oclusão real.

## Aceite automatizado

Na raiz do repositório:

```bash
node --test game-runtime/test/cigkv-trincheiras-visual-e2e.test.js
```

Com a seed fixa `CIGKV-3D-01`, em Low e High, o teste instancia `buildScene`, encontra os seis grupos e seus 18 meshes (três por linha), valida bounding boxes world-space finitas e não degeneradas, e aplica o orçamento total existente da família (>1500 e ≤2200 triângulos). Mede draws da família nas poses spawn, acesso sul, proving e centro, exigindo observabilidade na chegada e zero draws pagos no centro. A decisão de culling usa a matemática do runtime; isso não simula rasterização, z-buffer nem oclusão.

## Gate visual manual obrigatório

Depois de um **BUILD fresco no G100** e aberto no **Unreal Editor**, conferir em captura/render real a leitura dos volumes e materiais, a silhueta e legibilidade das seis linhas, observabilidade durante a chegada/acesso sul, cobertura visual na aproximação ao Proving Grounds, ausência de custo visível no centro, artefatos de render e desempenho no aparelho alvo. Registrar build/commit, configuração de qualidade, poses, screenshots e medição de performance. Se não houver build fresco ou evidência verificável, deixar o gate pendente.

Screenshots, render e performance reais dependem do build fresco no G100/Unreal Editor, indisponíveis neste sandbox. Portanto, o teste automatizado cobre apenas geometria e visibilidade/culling calculados; não afirmar que Unreal, engine, renderização, oclusão real ou performance passaram.
