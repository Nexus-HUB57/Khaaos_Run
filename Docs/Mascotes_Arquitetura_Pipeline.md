# Mascotes — arquitetura técnica e pipeline de produção (corrigida contra o KR)

Data: 2027-01-01. Origem: arquitetura trazida por Lucas (desacoplamento arte × código,
GLB modular, sockets, JSON de evolução, loader Three.js). Este documento audita essa
proposta contra o repositório real e registra a versão corrigida. **Nenhum asset é
implementado aqui**: não existe GLB de mascote aprovado, e placeholder procedural
(Fatia 1, PR #777) foi reprovado por Lucas ("muito Roblox") e fechado sem merge.

Cânone de gameplay e fichas: `Docs/Guildas_Mascotes.md` e
`game-runtime/src/game3d/guildMascot3d.js` (SSOT). Referências oficiais:
`Docs/referencias/mascotes/` (30 imagens N1–N10, régua, não textura).

## Veredito por parte

| Proposta trazida | Veredito | Correção contra o KR |
|---|---|---|
| Arte externa GLB, código não constrói vértices | **Adotar** | É a regra. Geometria por primitivas nunca mais como mascote. |
| 1 corpo base + peças modulares por nível (não 10 modelos) | **Adotar** | Peças rígidas separadas por articulação, socket no osso dono, sem skin weight na peça; correia flexível é a única exceção. |
| Next.js / TypeScript | **Rejeitar** | O KR web é Vite 6 + JavaScript ESM (`game-runtime/package.json`), sem Next e sem TS no runtime. Loader novo nasce em JS no padrão da casa. |
| Three.js | **Adaptar** | Versão real: `three ^0.169.0`. Import de exemplos é `three/examples/jsm/...` via chunk `three-examples-*` já configurado no `vite.config.js`. Nada de API de versão mais nova sem upgrade provado. |
| GLTFLoader novo (`MascotAssetController`) | **Adaptar** | Já existe loader da casa: `assets3d.js` (GLB primeiro, `.gltf` legado, cache memoizado, LOD nomeado `*_LOD<n>`, fallback). Mascote estende esse caminho; não cria loader paralelo. |
| Draco/Meshopt | **Adaptar, gated** | Hoje nenhum GLB do jogo usa Draco/Meshopt e não há decoder servido (`/draco/` não existe no deploy). Adotar só com decoder self-hosted versionado, custo de decode medido no G100 e ganho de download provado; Meshopt tende a decodificar mais rápido em mobile, Draco comprime mais — decisão por medição, não por moda. Sem isso, GLB sem compressão de geometria com orçamento de tamanho. |
| FBX / Unreal Engine 5 | **Rejeitar por agora** | UE5 foi fechada sem merge por decisão de Lucas (#762/#763, prematuras; UE5.8 só após identidade web provada no G100). FBX master pode existir na Forge como arquivo-fonte, sem pipeline UE5 ativo. |
| Polycount LOD0 35–45k (gorila), 25–35k (pastor), 20–30k (águia) | **Rejeitar p/ web** | Teto de cena inteira no Low é 182k–274k tris (`perfBudget3d.js`, por mundo). Um gorila de 45k é 16–25% da cena; com mascotes rivais em tela, estoura. Orçamento web corrigido abaixo. LOD0 alto só como master na Forge. |
| LOD1 web 8–18k | **Adaptar** | Vira a faixa do LOD0 web de perto; LOD1/LOD2 menores, com troca por distância e cull (padrão `cull3d.js`/`lod3d.js`). |
| PBR 4K UE5 / 2K web | **Adaptar** | Web/G100: basecolor 2K, normal 1K, ORM empacotado 1K; 4K só master no repo/Forge, nunca no BUILD mobile. KTX2/Basis só se o pipeline provar decode e qualidade no aparelho. |
| Escala 1u = 1m, Y-up | **Adotar** | Já é o padrão dos GLBs da Forge que atravessam (ex.: Apache). Facing, pivô no solo e altura registrados no manifest. |
| Massa 150/25/8, cápsula, wing collision | **Rejeitar como física** | Não há motor de física de mascote na sim; massa é número sem consumidor. Colisão, quando houver gameplay, nasce como cápsula simples de gameplay (raio/altura por espécie) no servidor/sim, não no asset. Wing collision é custo sem função: águia usa cápsula única. |
| JSON `mascots_evolution.json` com ah/atk/def/res | **Rejeitar como fonte** | Duplica a SSOT e mistura camadas: `atk/def/res` das fichas são **rating de painel**, não dano nem HP. Gameplay é tabela exata de Lucas (dano por ataque, identificação em metros, perda de vitalidade por calibre) em `guildMascot3d.js`. Manifest visual pode existir, gerado/referenciando a SSOT, sem números de combate próprios. |
| Attachments por nível no JSON | **Adaptar** | Nomes de peça derivam do perfil visual canônico e das fichas por espécie (faixa da guilda, peitoral, cabeçal, armadura, ouro N10), não de lista inventada por espécie isolada. Aura/VFX por nível é gated: custo de overdraw medido, desligável no Low. |
| Material swap dentes/bico/garras | **Adaptar** | Material compartilhado em cache (natural/prata/ouro), troca de referência — nunca `new MeshStandardMaterial` por carga sem dispose (vazamento). Dente/bico de ouro é material, não geometria nova. |
| Loader com castShadow+receiveShadow em tudo | **Rejeitar** | Shadow map Low é 1024² num volume de 120 m (`quality3d.js`); peça pequena projetando sombra é custo sem leitura. Regra: corpo LOD0 projeta; attachments não projetam no Low; receive só onde lê. Sombra de contato barata sustenta o chão. |
| Animações Idle/Walk/Run/Attack/Damage/Death + ultimates | **Adaptar** | Lista nasce das funções canônicas por espécie/nível (trote/galope/derrubada/uivo; knuckle-walk/taunt/Pancada; voo/rasante/Garra/Impacto Sônico), um clipe por vez com evento de contato nomeado e foot lock. Clipe sem função no cânone não entra. |
| Substituir `?mascots=1` imediatamente | **Rejeitar** | Não há asset aprovado para substituir. Flag só volta com GLB hero aprovado em prova de telefone; placeholder não retorna disfarçado. |

## Arquitetura corrigida

### Camadas

1. **Arte (Forge, fora do runtime):** escultura/geração de malha refinada →
   retopologia → UV → bake PBR → rig por espécie → clipes → GLB + manifest
   (hash, tris por LOD, draws, texturas, bones, clipes, escala/facing/pivô).
   Master 4K e fonte editável ficam na Forge; o jogo recebe só o GLB web.
2. **Loader (código da casa):** extensão de `assets3d.js` — mesmo cache,
   mesmo fallback honesto (sem asset = sem mascote, nunca substituto
   procedural), LOD nomeado no GLB, clone de skinned mesh via
   `SkeletonUtils.clone` (clone comum quebra skin), dispose completo ao
   descarregar (geometria, materiais não compartilhados, texturas, mixer).
3. **Evolução (dados da SSOT):** nível vem de AH (`MASCOT_LEVEL_AH`), peças e
   presença vêm do perfil/ficha canônicos; o manifest visual só mapeia
   espécie+nível → peças visíveis, materiais e aura. Nenhum número de combate
   mora no manifest.
4. **Sim/gameplay (gated):** acompanhamento Barburhen→Priadus, identificação,
   dano e defesa pelas tabelas exatas, funções de área com cooldown/duração/
   raio balanceados e provados. Asset bonito sem sim não é mascote jogável;
   sim sem asset aprovado não entra em cena.

### Orçamento web/G100 (alvo a provar, não promessa)

| Item | Gorila | Pastor | Águia |
|---|---|---|---|
| LOD0 web (perto) | 15–22k tris | 12–18k tris | 10–16k tris |
| LOD1 | ~8k | ~7k | ~6k |
| LOD2 / longe | ~3k ou impostor | ~3k ou impostor | ~2,5k ou impostor |
| Draws por animal | ≤ 8 | ≤ 8 | ≤ 8 |
| Texturas | base 2K, normal 1K, ORM 1K | idem | idem + alpha só onde a pena exige |

Critério é medição no G100 Low/High (FPS sustentado, frametime, draws, tris,
memória de textura) contra o teto do mundo em `perfBudget3d.js` — orçamento
que estoura o teto não é aprovado por tabela, é reprovado por medição.
Alpha de pena é overdraw: faixa alpha curta, impostor opaco cedo, mesmo
princípio de visibilidade da flora.

### Rig e peças

- Corpo = um `SkinnedMesh` por espécie, skeleton próprio, skin weights só no
  corpo. Bind/rest pose, unidades e facing documentados no manifest.
- Armadura = peças rígidas separadas por articulação, parentadas por socket
  ao osso dono com offset/roll registrados, sem skin weight. Ascensão troca
  conjunto de peças, não o animal; sincronização painel ↔ Ring pelo mesmo
  estado de AH.
- Marcha com pé/punho plantado (foot lock) e velocidade do root casada com a
  passada; gorila levanta bípede só em taunt/Pancada (transição é clipe);
  águia sem foot lock no ar, garra com frame de contato próprio.
- Validação de movimento em sequência inteira em tamanho de telefone
  (marcha, curva, parada, ataque, retorno). Still bonito não prova movimento.

### Loader — o que o código trazido erra e a correção

- Cria material novo por carga sem dispose nem cache → vazamento de GPU a
  cada troca de nível/mascote. Correção: materiais compartilhados por tipo,
  dispose explícito do que é instância.
- `castShadow`/`receiveShadow` em toda mesh → custo de shadow pass sem
  leitura no Low. Correção: regra de sombra acima.
- Não clona skinned mesh, não trata LOD, não tem fallback, não valida
  manifest/hash, não limita draws/tris, não desliga aura no Low.
- Decoder Draco apontando para caminho inexistente no deploy → falha em
  produção. Correção: compressão gated com decoder servido e medido, ou
  GLB sem compressão dentro do orçamento de download.
- TypeScript/Next não existem neste runtime; o módulo nasce em JS ESM no
  chunk certo de `vite.game-chunks.json` (módulo novo sem chunk explícito já
  quebrou o boot uma vez — lição da #768).

## Ordem de produção (Hero Gate)

1. Um animal hero primeiro: Pastor N1 — silhueta/proporção julgadas por Lucas
   em tamanho de telefone contra a referência oficial, antes de sistema.
2. UV/PBR, rig, trote com foot lock, orçamento medido. Só então PR de jogo
   atrás de flag, CI verde no head exato, merge de Lucas, BUILD novo,
   veredito no G100.
3. Método repetido em Gorila e Águia; peças de ascensão sobre o mesmo
   corpo/rig; painel de seleção, acompanhamento e gameplay em fatias
   julgadas separadamente.
4. Kill criteria: silhueta reprovada, patinação que não fecha, orçamento
   estourado no Low ou peça que desliza/deforma após refit — volta para
   desenho, não entra na main.

## O que esta arquitetura não promete

Realismo oficial, mascote no ar, UE5, física de massa, 4K no mobile ou prazo.
Promete separação arte × código, orçamento medido e prova antes de sistema —
que é o que faltou na Fatia 1.
