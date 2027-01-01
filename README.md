# Khaaos Run

**Um Jogo · Uma Chance · Um Legado**

> Plataforma Battle Royale multi-mundo com possibilidade futura de recompensa de referência de até **US$ 1.000.000**, condicionada a regras e aprovações próprias; não é oferta, promessa ou garantia atual.
> O jogador se alista voluntariamente, assume o posto de **Zheers** e atravessa uma sequência de *Rings* (mundos) que funcionam como filtros psicológicos, táticos e econômicos progressivos.

## Estado real medido (2026-12-25)

> **Snapshot 2026-12-25:** cinco mundos jogáveis ao vivo em [gcodegames.top](https://gcodegames.top) (CIGKV, Barburhen, Priadus, Ckesalth, Arukheea) · QG/War'I com PackBack Tática de 5 espaços consumida pelo loadout da partida (pistola slot 1, rifle/escopeta slot 2, Faca Nível 1 do coldre slot 3, segunda arma longa slot 4; seleção por toque sincroniza HUD/munição) · Guildas com backend sincronizado versionado (fundador = Alto Líder) · trilha KTD por mundo · Apache de guerra forjado na Forge3D aguardando veredito no G100 antes de atravessar ao jogo. **Mergeado não é deployado, e deployado não é aprovado**: o veredito final é o reteste de Lucas no moto g(100), mundo a mundo.

> **Limite da evidência PackBack:** o código e o teste comprovam que o QG grava no mesmo armazenamento local que `startMatch` relê e aplica à simulação local. Não comprovam persistência autenticada do jogador nem autoridade/sincronização de loadout no servidor multiplayer; deploy público e aceite G100 também são gates separados.

### Linhas de código (medição 2026-12-25)

Contagem real via API do GitHub (tree recursivo + leitura de cada blob de texto, linhas físicas arquivo a arquivo; PRs abertas fora), nas mains `a057e9c` (Khaaos_Run) e `e55ed59` (Forge):

| Repositório | Código (sem testes) | Testes | Código + testes |
|---|---:|---:|---:|
| Khaaos_Run | 322.237 linhas / 1.279 arquivos | 87.206 / 485 | **409.443** |
| Forge (KR_In-Gamers-3D) | 18.365 / 95 | 4.609 / 31 | **22.974** |
| **Total** | **340.602** | **91.815** | **432.417 linhas** |

Sem linhas em branco: 386.124 (301.955 só de código). Documentação à parte: 47.863 linhas neste repo e 3.204 na Forge. Config/dados (JSON/YAML/CSV/lockfiles) **não** contam como código — são 353.900 linhas aqui, em grande parte dado gerado (relatórios, CSVs de cenários, colliders). Por linguagem (código+testes, dois repos): JavaScript 166.438 · C++/headers 139.087 · TypeScript/TSX 69.396 · Python 25.012 · Shell 13.348 · Rust 6.801 · HTML 6.082 · demais 6.363. A contagem muda a cada merge; este é o número medido na data acima, não uma promessa permanente.

### Protocolo de Desenvolvimento Oficial

1. **End to end levado a sério**: pedido → código → teste → CI verde no head → merge de Lucas → deploy → BUILD novo → reteste no G100. Nenhuma etapa anterior substitui a seguinte.
2. **Nunca qualidade inferior à aceitável**: nada amador, genérico ou "Roblox" chega ao G100 como pronto; referência oficial de Lucas manda sobre invenção.
3. **Sem alucinações**: só real, executável, funcional e responsivo; asset/vídeo/feature só existe com arquivo pousado e provado (hash/medição), nunca por narrativa.
4. **Inteiro teor no repo**: specs, decisões, assets, áudios e aprendizado registrados aqui, não só em chat.
5. **Lei da melhora constante**: hoje melhor que ontem, amanhã melhor que hoje; falha repetida é proibida — cada correção ganha guarda/teste.
6. **Papéis**: Lucas decide, mergeia e julga no G100; Ben57 AI orquestra e é dono da frente Forge3D; Ben2/Ben3 executam frentes paralelas sem duplicar. Agentes nunca mergeiam.
7. **Camadas separadas**: main ≠ deploy ≠ BUILD ao vivo ≠ veredito de Lucas. Status sempre conferido ao vivo no turno.

### Pendências honestas (2026-12-25)

- **Arukheea reprovada no G100**: ossadas de baleia ainda longe das referências (precisa muitas, reais, de vários tamanhos), palmeiras artificiais, caminhões do Zu flutuando sobre o mar, faltam navios naufragados na areia perto da fábrica e tsunami fechando a Safe Zone. Correção mapeada, execução pendente.
- **Mapas dos 5 mundos reprovados**: padrão genérico igual para todos e landmarks fora da localização; refazer fiéis ao layout real de cada mundo, no padrão das referências.
- **Apache**: forjado e medido na Forge (LOD0 3.454 tris), ainda **não** está no jogo — aguarda giro/veredito F1 de Lucas no G100; o helicóptero atual segue reprovado.
- **Zu live-action de Arukheea**: roteiro/spec travados no cânone, **vídeo ainda não existe** (`video_present: false` na Forge).
- **Guildas**: backend mergeado, mas o runtime da VPS ainda não foi deployado (`/guilds` responde 404 no runtime antigo); ativação exige deploy manual na VPS + reteste de Lucas como Alto Líder.
- **BanKhaaos/KRC**: caminho de código pronto atrás de flags desligadas; cobrança real só após compliance (Stripe/Pix, CNPJ, KYC, termos/fiscal/LGPD, SKUs/limites, migration). Nenhum saldo, taxa ou prêmio é prometido hoje.
- **KTD**: faltam 4 MP3 Single 1 demo v1 oficiais (CIGKV, Barburhen, Ckesalth, Arukheea); playlist usa instrumentais do repo até os arquivos chegarem — sem substitutos inventados.
- **UE5.8**: código versionado; build/cook real ainda depende de runner licenciado — a identidade se prova primeiro no runtime web ao vivo.
- **Vereditos G100 pendentes**: War'I como oficial, prone/crawl com corpo+mochila, primeira pessoa, HUD circular/mapa, Packbag final, playlist de ouvido, preview F1 da Forge.

### Atualização — iluminação CIGKV e gate G100 (2027-01-01)

- **Direção visual vigente**: CIGKV é fim de tarde dourado, conforme a decisão A1; descrições legadas conflitantes foram alinhadas em alterações editoriais no [PR #775](https://github.com/Nexus-HUB57/Khaaos_Run/pull/775), ainda em draft. Nenhum valor numérico de iluminação, exposição ou cor foi alterado por esse PR.
- **Verificações portáteis**: bateria do runbook 141/141; bateria complementar 99/99; teste auxiliar Chromium/PBR 1/1; build de produção aprovado; smoke do preview respondeu HTTP 200. Esses resultados validam código/build no sandbox, não a aparência nem a performance no aparelho.
- **Moto G100: PENDENTE — não aprovado**. Nesta execução não houve aparelho nem Chrome DevTools conectado, capturas válidas do jogo ou telemetria coletada no G100. O gate ainda exige as quatro poses, seis trechos visíveis e medições contínuas por tier conforme o [runbook de aceitação visual CIGKV](docs/CIGKV_TRENCHES_VISUAL_ACCEPTANCE.md).
- **Calibração numérica: não iniciada**. O perfil existente continua com sol `#ffb066`/intensidade `3.7`, exposição `1.22` e ambiente total `1.60`. A razão `3.31:1` é um proxy de intensidade (`shadowContrastRatio`), não uma medição fotométrica da cena. Qualquer ajuste depende de capturas comparáveis do baseline no G100 e de validação Low/High dentro do orçamento mobile.

As seções abaixo preservam o histórico e o desenho do projeto; onde um snapshot antigo divergir desta seção, vale o estado medido acima.

---

## Sumário

- [Status do Projeto](#status-do-projeto)
- [Trem do Zu — Viagem Habitada (F67→F72)](#trem-do-zu--viagem-habitada-f67f72)
- [Vertical Slice de Personagens CIGKV](#vertical-slice-de-personagens-cigkv)
- [Qualidade de assets 3D CIGKV](#qualidade-de-assets-3d-cigkv)
- [Realismo máximo dos avatares CIGKV](#realismo-máximo-dos-avatares-cigkv)
- [Otimização de runtime dos avatares CIGKV](#otimização-de-runtime-dos-avatares-cigkv)
- [Runner GPU UE5.8 e validação de materiais](#runner-gpu-ue58-e-validação-de-materiais)
- [Performance UE5.8 e FPS Live Action](#performance-ue58-e-fps-live-action)
- [Otimização visual dos mundos — Priadus e Ckesalth](#otimização-visual-dos-mundos--priadus-e-ckesalth)
- [Jornada Oficial do Jogador](#jornada-oficial-do-jogador)
- [Desenvolvimento recente — CIGKV + Barburhen](#desenvolvimento-recente--cigkv--barburhen-pr-45)
- [Desenvolvimento recente — Console Web + Mundos canônicos (2026-11-02)](#desenvolvimento-recente--console-web--mundos-canônicos-2026-11-02)
- [Desenvolvimento recente — Personagens (2026-11-02)](#desenvolvimento-recente--personagens-2026-11-02)
- [Desenvolvimento recente — Cenário dos Mundos 1:1 com o DOCX de referência (F66, 2026-11-28)](#desenvolvimento-recente--cenário-dos-mundos-11-com-o-docx-de-referência-f66-2026-11-28)
- [Ontologia dos Mundos](#ontologia-dos-mundos)
- [Arquitetura de Ciclos e Rings](#arquitetura-de-ciclos-e-rings)
- [Protocolo CIGKV — Campo de Treinamento](#protocolo-cigkv--campo-de-treinamento)
- [Mundos Oficiais (W1–W4)](#mundos-oficiais-w1w4)
- [Protocolos de Ingresso (Zu)](#protocolos-de-ingresso-zu)
- [Orquestrador de Ocorrências Zu (V1)](#orquestrador-de-ocorrências-zu-v1)
- [Modelo Econômico e Persistência](#modelo-econômico-e-persistência)
- [Figuras de alistamento](#figuras-de-alistamento)
- [Classe Especial](#classe-especial)
- [Geometria dos corpos](#geometria-dos-corpos)
- [Arquitetura Técnica — Devs Ph.D](#arquitetura-técnica--devs-phd)
- [Inventário de Sistemas UE5](#inventário-de-sistemas-ue5)
- [CI/CD e Automação](#cicd-e-automação)
- [Infraestrutura de Produção](#infraestrutura-de-produção)
- [Fluxo de uma Partida](#fluxo-de-uma-partida)
- [Modelo de Dados](#modelo-de-dados)
- [Autenticação e Limites de Confiança](#autenticação-e-limites-de-confiança)
- [API e WebSocket](#api-e-websocket)
- [Desenvolvimento Local](#desenvolvimento-local)
- [Validação TypeScript e Integridade Estrutural](#validação-typescript-e-integridade-estrutural)
- [Qualidade e Validação](#qualidade-e-validação)
- [Build e Implantação](#build-e-implantação)
- [Limitações Conhecidas](#limitações-conhecidas)
- [Roadmap Go Live](#roadmap-go-live)
- [Auditoria e Roadmap de Correções](docs/README_AUDIT_ROADMAP.md)
- [Roadmap de Desenvolvimento — Próximos Passos end to end](docs/ROADMAP_DESENVOLVIMENTO_2026-11.md)
- [Referências](#referências)
- [Colaboradores](#colaboradores)

---

## Status do Projeto

| Dimensão | Estado | Detalhe |
|----------|--------|---------|
| **Web/API (TS/Node)** | 🟢 Staging validado | Express 5, React 18, WebSocket, Economy, Matchmaking; `/readyz` aceito com Postgres/Redis; ownership cross-node, fencing, relay e resume com replay limitado versionados; produção ainda requer aceite próprio; [runbook Render](docs/RENDER_DEPLOYMENT.md) |
| **UE5 C++ Core** | 🟡 Código versionado; build real pendente | 311 arquivos C/C++ e headers; **136.848 linhas** em `Unreal/**`; compilação/cook UE5.8 ainda pendentes |
| **Gameplay Ability System** | 🟡 Código implementado | 11 abilities, GameplayEffects, Tags, Enhanced Input; compilação UE5 pendente |
| **Rede / Replicação** | 🟡 Código implementado | Iris, Relevancy, NetMetrics, Spatial Grid; validação em servidor pendente |
| **EOS (Epic Online Services)** | 🟡 Integração implementada | Auth, Lobby, Matchmaking, Sessions, Cloud Save; credenciais e staging pendentes |
| **CI/CD** | 🟡 Versionado / aceite por workflow | 52 workflows em `.github/workflows/`; alguns gates usam runners, credenciais ou serviços externos e não equivalem a aceite operacional |
| **Web E2E (Playwright)** | ✅ 17/17 | 4 arquivos de teste passaram em 2026-11-12; inclui seleção de personagem e carregamento do WebP realista no lobby; APIs/WS simulados, sem acesso a conta real; [como executar](tests/e2e/README.md) |
| **Docker / Dedicated Server** | 🟡 Configurado | Compose versionado com 5 serviços e 1 rede; build/execução operacional pendentes |
| **Anti-Cheat** | 🟡 Validações implementadas | Movement validation e 3-strike; binário/SDK EAC e build UE5 pendentes |
| **Economia (KRC)** | 🟡 Código de jogo | AtomicLedger e Compliance versionados; runtime com ledger idempotente e recompensas de partida; não habilitar valor real sem auditoria e aceite |
| **Mundos W1-W4** | 🟡 Regras/dados + intake visual | Contratos visuais README-validáveis; catálogo narrativo Zu sincronizado em C++/TypeScript e 15 variantes cobertas no gate portátil; integração de cada cinematic/decisão com chegada ao Ring, `.uasset`/`.umap`, cook e playtest ainda pendem validação no UE5.8; [status Zu](Unreal/KhaaosRun/Docs/Worlds/ZuIngress_Status.md) e [pipeline visual](Unreal/KhaaosRun/Docs/Worlds/README.md) |
| **Load Testing** | 🟡 Perfis implementados | 4 profiles (100–2000 bots), 3 ramp strategies; execução e relatório de aceite pendentes |
| **Beta → Go Live** | 🟡 Código/documentação | BetaCampaign e StreamingIntegration versionados; go-live depende dos gates restantes |
| **Infraestrutura (IaC)** | 🟡 Parcialmente validada | 9 arquivos `.tf`/`.tfvars`; staging web Render validado em 2026-11-12, enquanto deploy/failover operacional do dedicated server e evidência multi-região continuam pendentes |
| **Launch Readiness** | 🟡 Checklist versionado | Rate limiting, DDoS e checklist implementados; PASS operacional ainda precisa ser demonstrado |
| **Build UE5 (compilação)** | 🟡 Preflight operacional; build real pendente de engine | Preflight UE5.8 em toda PR (verde); caminhos prontos: container `ghcr.io/epicgames/unreal-engine` (gate no secret `UE_CONTAINER_PAT`) ou runner self-hosted (`scripts/build/bootstrap_ue58_runner.sh`) |
| **3D Assets / Mapas** | 🟡 Pacotes 3D + pipeline de mundos | `scripts/build/generate_world_asset_packages.py` gera intake determinístico para os cinco mundos; `.uasset`/`.umap` finais exigem import/cook no UE Editor |
| **Entrada dos Mundos (Zu)** | 🟡 Protocolo autoritativo implementado | `ZU_VEHICLE_ENTRY_V1` sincroniza o veículo e a variante de ingresso canônicos por relógio do servidor, elimina `Deploy → Parachute` do fluxo UE5 e mantém airdrop de suprimentos separado do ingresso |
| **EAC SDK Binary** | 🟡 Camadas prontas; validação de build pendente | Bridge C-ABI com binários provisionados via script (app raiz) e módulo `KhaaosEAC` com SDK condicional (stub sem `KHAAOS_EAC_SDK_DIR`); binários oficiais exigem download no dev portal da Epic |
| **Hierarquia do Jogo (E2E)** | ✅ 5 Eixos Sincronizados | Escada EP555 (8 patentes) + 12 Especializações GAS + DAG Mundos/Zu 1-3/Dedo-Duro + Submundo KR (`executable: false`) + `UKhaaosHierarchySubsystem` C++20 + `/hierarquia` |
| **Avatares & Operativos (32)** | ✅ Catálogo + retratos realistas | 32 selecionáveis: 16 militares + 16 não militares, com 8M/8F em cada grupo; TALON é apenas asset legado não selecionável; 3 insígnias OCE são papéis especiais, não avatares adicionais. Retratos WebP realistas no perfil/lobby, SVG canônico como fallback |
| **Gráficos & Personagem** | ✅ Otimizações implementadas | 5 presets (Low→PhD), DLSS/FSR/XeSS/TSR, Dynamic Resolution, Species LOD (5 níveis), Post-Process (9 tipos), Material Optimizer (9 grupos), Morph Targets (5 categorias), Physics Animation (8 partes), Cosmetic Validator server-side |
| **Coordenação de PRs & Git** | ✅ Branches & Workflow Ativos | Proteção Multi-Dev Zero-Deletion (`scripts/khaaos_workflow.sh`) e pipeline `verify:all` 100% verde |
| **Jornada Oficial do Jogador** | 🟡 Código de conta por email/senha versionado; alistamento e lançamento ainda pendentes | App passa a ter cadastro/login local com verificação por email e OIDC coexistente nesta entrega; criação de conta por email permanece indisponível até SMTP configurado. Taxa nominal de US$ 1, perfil/War’I após pagamento, Academia KR e marco de 1.000.000 continuam condicionados aos gates de cobrança, compliance e produção. |

---

### Contagem de código

Ver **Linhas de código (medição 2026-12-25)** no topo: 409.443 linhas de código+testes neste repo e 432.417 somando a Forge. A contagem antiga de 8 de dezembro (178.388 linhas de produção) ficou superada e foi substituída pela medição datada acima.

## Vertical Slice de Personagens CIGKV

O slice canônico de personagens para o CIGKV está versionado e pronto para execução em um runner com **Unreal Engine 5.8 licenciado e GPU**. Ele cobre um operador humano (`Kane`) e uma espécie não-humana (`Zheers Base`), normalização para altura canônica de 180 cm, origem nos pés, T-pose, retargeting Mixamo para `SK_Manny`/`SK_Gwen`, receitas master PBR para pele/tecido/cabelo e capturas nos perfis Low, Medium, High e Ultra.

Arquivos principais:

- [Manifesto canônico do slice](Unreal/KhaaosRun/Content/Characters/CIGKV_VerticalSlice/CIGKV_character_slice.json)
- [Receita master PBR e instâncias](Unreal/KhaaosRun/Content/Materials/CIGKV/M_CIGKV_character_materials.json)
- [Auditoria gráfica Free Fire/Call of Duty](docs/REVISAO_GRAFICA_PERSONAGENS_FREEFIRE_COD_2026-11.md)
- [Normalizador Blender 4.x](scripts/ue5/normalize_cigkv_character_blender.py)
- [Preparação engine-less e relatório de proveniência](scripts/ue5/prepare_cigkv_vertical_slice.py)
- [Automação do Editor UE5.8](scripts/ue5_editor/cigkv_vertical_slice.py)
- [Workflow de validação e captura](.github/workflows/cigkv-vertical-slice.yml)

### Verificação

O preflight local valida JSON, sintaxe Python, presença das fontes e gera um relatório sem alegar que assets binários foram criados:

```bash
python3 -m json.tool Unreal/KhaaosRun/Content/Characters/CIGKV_VerticalSlice/CIGKV_character_slice.json >/dev/null
python3 -m json.tool Unreal/KhaaosRun/Content/Materials/CIGKV/M_CIGKV_character_materials.json >/dev/null
python3 scripts/ue5/prepare_cigkv_vertical_slice.py
```

O job `recipe` do workflow pode terminar como `blocked_missing_source` quando uma fonte não estiver no checkout, mas ainda preserva o relatório e não fabrica evidência. A etapa `engine` só é habilitada manualmente com `run_engine=true`, `UE58_ENABLED=true` e um runner com labels `self-hosted`, `linux`, `gpu`, `ue5.8` e `x64`. Nesse runner, o Blender normaliza os arquivos para FBX; em seguida o Editor importa, aplica o retarget/material master e captura as oito evidências de screenshot. Até essa execução, `.uasset`, `.umap`, métricas de GPU e screenshots permanecem explicitamente como **não medidos** no sandbox.

---

## Qualidade de assets 3D CIGKV

O ciclo pós-PR adiciona uma auditoria engine-less para distinguir fontes de prova de personagens de produção. O auditor mede contêiner, vértices, triângulos, UVs, materiais, texturas, skin/controllers e animações expostas pelo formato; fontes abaixo dos gates são classificadas como `proxy_source`, sem promoção automática para qualidade AAA.

- [Auditoria automatizada de assets](scripts/ue5/audit_cigkv_character_assets.py)
- [Contrato de qualidade e próximos gates de modelagem](docs/CIGKV_CHARACTER_ASSET_QUALITY.md)
- [Workflow que publica o relatório](.github/workflows/cigkv-vertical-slice.yml)

O resultado engine-less não substitui a revisão de silhueta, deformação, clipping, cabelo, roupa, sockets, LOD, PBR, Lumen, Nanite ou GPU. Esses itens continuam exigindo Blender 4.x e um runner UE5.8 licenciado.

---

## Runner GPU UE5.8 e validação de materiais

O provisionamento está separado em diagnóstico, instalação e registro: `scripts/build/provision_ue58_gpu_runner.sh` exige `nvidia-smi` quando `GPU_REQUIRED=1`, usa os labels `ue5.8` e `gpu`, injeta `UE5_ROOT` no runner e não imprime tokens. `scripts/build/ue58_gpu_diagnostic.py` publica evidência JSON de GPU, UE5.8 e Blender 4.x.

No Editor, `scripts/ue5_editor/validate_cigkv_materials.py` verifica o master material, parents, Subsurface Profiles, parâmetros de SSS, anisotropia e fluxo de cabelo antes da matriz de screenshots. Consulte o [guia do runner e da validação de materiais](docs/UE58_GPU_RUNNER_AND_MATERIAL_VALIDATION.md).

## Realismo máximo dos avatares CIGKV

O próximo nível de qualidade está formalizado no perfil hero: pele em camadas com micro poros e roughness variável, córnea/íris/esclera/tearline, cabelo Groom ou cards direcionais com fluxo, boca com dentes/língua/cavidade, no mínimo 52 blendshapes e testes de deformação sem clipping.

- [Perfil canônico de realismo hero](Unreal/KhaaosRun/Content/Characters/CIGKV_VerticalSlice/CIGKV_avatar_realism_profile.json)
- [Validador engine-less do contrato](scripts/ue5/validate_cigkv_avatar_realism.py)
- [Guia de realismo dos avatares](docs/CIGKV_HERO_AVATAR_REALISM.md)

O gate engine-less valida a estrutura e os parâmetros, mas não declara realismo visual. Topologia, morph targets, materiais de olhos/boca, deformação, LOD, screenshots e métricas GPU continuam exigindo o runner UE5.8 licenciado.

O Editor pode criar/atualizar os `SubsurfaceProfile`, aplicar radius/strength de SSS e gravar anisotropia/fluxo de cabelo com [`configure_cigkv_sss_anisotropy.py`](scripts/ue5_editor/configure_cigkv_sss_anisotropy.py). O fluxo está detalhado no [guia de configuração UE5.8](docs/UE58_EDITOR_SSS_ANISOTROPY_CONFIGURATION.md).

## Otimização de runtime dos avatares CIGKV

Os proxies low-poly dos avatares agora compartilham os quatro materiais estáticos por paleta — corpo/colete, pele, equipamento e botas — além das geometrias já compartilhadas. O material da sombra permanece independente por instância porque sua opacidade muda durante salto, queda e DBNO.

Os braços procedurais também usam `arm-motion3d.js`: ombros e cotovelos têm estado independente por avatar, taxas assimétricas e mola amortecida nas transições sprint/low-ready↔ADS. O braço direito continua sendo a âncora do weld da arma; o esquerdo mantém o apoio IK. O impacto segue aditivo e não altera o eixo x de mira.

- [Especificação da otimização e limites](docs/CIGKV_AVATAR_RUNTIME_OPTIMIZATION.md)
- Regressão em `game-runtime/test/character-lod.test.js` confirma quatro materiais compartilhados e sombras isoladas;
- thresholds, histerese, pivôs, sockets, silhueta e orçamento de até 1.200 triângulos permanecem inalterados;
- a otimização reduz alocações de materiais, mas não declara FPS de GPU sem execução no runner UE5.8 licenciado.
- `game-runtime/test/arm-motion3d.test.js` valida convergência, limite de salto, ausência de drift e isolamento de estado; os testes de locomoção, arma e impacto permanecem verdes;
- a validação é engine-less: esta sandbox usa SwiftShader e não fornece benchmark confiável de FPS, VRAM ou GPU p95.

Após a configuração, o Editor captura 24 combinações de preset, iluminação e câmera. O [pipeline de captura e análise](docs/CIGKV_SCREENSHOT_CAPTURE_AND_REPORT_ANALYSIS.md) bloqueia a captura quando `material-configuration-report.json` está ausente ou não está em `status=pass`.

O fluxo completo de [renderização headless GPU e pre-bake](docs/CIGKV_HEADLESS_GPU_BAKE_PIPELINE.md) aquece caches, solicita o bake antes da captura e rejeita explicitamente Virtio/CPU-only. O runner precisa expor NVIDIA física/vGPU, UE5.8 licenciado e memória suficiente; o VPS atualmente auditado não atende esse contrato.

O [guia de migração para NVIDIA e mock local](docs/CIGKV_GPU_MIGRATION_AND_MOCK_RUN.md) documenta o pedido ao provedor e o teste `python3 scripts/build/simulate_cigkv_headless_gpu.py`, que valida a orquestração sem declarar screenshots ou aceite visual.

O [workflow Brev GPU](docs/CIGKV_BREV_GPU_PROVISIONING.md) foi preparado com dry-run padrão, secret `BREV_API_KEY` e provisionamento manual explícito. `provision=true` pode gerar cobrança e deve ser usado somente após revisar GPU, disponibilidade, créditos e custo.

A [validação da tentativa NVIDIA L4](docs/CIGKV_BREV_L4_PROVISION_VALIDATION.md) registra o resultado `0/1 instances` por erro HTTP 500 do backend Brev e a validação local end to end com mock de 24 casos.

O [modelo de chamado para o suporte Brev](docs/CIGKV_BREV_SUPPORT_TICKET_L4.md) reúne a organização, timestamp, configuração L4, comandos, evidências e perguntas de causa raiz sem incluir credenciais.

## Performance UE5.8 e FPS Live Action

O ciclo de 05/11/2026 validou a simulação autoritativa dos cinco mundos em execução simultânea, após a otimização dos hotspots de ray casting e LOS:

| Métrica | Resultado |
|----------|-----------|
| Mundos | CIGKV, Barburhen, Priadus, Ckesalth e Arukheea |
| Carga | 60 operadores por mundo; 300 no total |
| Duração | 30 segundos; 900 ticks por mundo |
| Gate da simulação | **PASS** — p95 agregado de 4,589 ms contra orçamento de 33,33 ms |
| Pior mundo no p95 | Barburhen — 4,589 ms |
| FPS gráfico UE5.8 | **Ainda não medido** — o sandbox não possui Unreal Engine 5.8 licenciado |

O número de 217,91 FPS registrado no relatório é **server-equivalente do proxy determinístico da simulação**. Ele não é FPS de tela, não mede GPU e não aprova a renderização Live Action. A aprovação gráfica depende de captura no runner UE5.8 com frame time p95 de renderização igual ou inferior a 16,67 ms no perfil Medium.

## Otimização visual dos mundos — Priadus e Ckesalth

O ciclo de otimização por `THREE.InstancedMesh` agrupa elementos repetidos dos marcos fora da área jogável, reduzindo objetos no grafo de cena sem alterar gameplay, posições determinísticas, hazards ou contadores canônicos.

### Métricas auditáveis da entrega

As métricas abaixo são calculadas contra o commit-base `e643735` e o commit da implementação `3dbb7e9`, usando `git diff --numstat`. “Linhas tocadas” é a soma de adições e remoções; não representa linhas finais do arquivo nem FPS medido.

| Escopo | Adicionadas | Removidas | Linhas tocadas | Saldo líquido |
|--------|------------:|----------:|---------------:|--------------:|
| Implementação (`worldmarks3d.js`) | 135 | 108 | **243** | +27 |
| Testes (`worldmarks.test.js`) | 35 | 15 | **50** | +20 |
| Código + testes | **170** | **123** | **293** | **+47** |
| Documentação (`README` + 3 docs) | 189 | 0 | 189 | +189 |
| **Entrega completa — 6 arquivos** | **359** | **123** | **482** | **+236** |

Assim, o total atualizado desta otimização é de **482 linhas tocadas**, sendo **293 linhas de código/testes** e **189 linhas de documentação**. A implementação reduziu o número de objetos repetidos no grafo de cena sem alegar FPS de GPU; a medição gráfica permanece condicionada ao runner UE5.8 licenciado.

### Priadus/W2 — A Floresta da Escuridão

- 5 domos de coral e 10 tubos em lotes nomeados;
- 26 troncos de mangue e 26 copas em lotes nomeados;
- anel d’água, templo e neblina de esporos preservados;
- bounds valida cada matriz instanciada com raio mínimo de 190 m.

Consulte a [documentação da otimização Priadus](docs/PRIADUS_RENDER_OPTIMIZATION.md) e a [revisão técnica com o plano de Ckesalth](docs/PRIADUS_REVIEW_CKESALTH_RENDER_PLAN.md).

### Ckesalth/W3 — Refinaria e Deserto das Almas

- 4 bases e 4 topos de mesas estratificadas em lotes separados;
- 3 colunas de destilação e 3 bandejas em lotes separados;
- 8 dunas mantidas em `InstancedMesh`;
- chaminé, chama emissiva, `flameFlicker` e partículas pooled preservados;
- teste de cardinalidade e bounds por instância adicionado ao runtime.

Consulte a [documentação da otimização Ckesalth](docs/CKESALTH_RENDER_OPTIMIZATION.md).

O checkout funcional foi restaurado a partir do histórico Git oficial. A validação completa deve ser executada com `npm test` e `npm run test:stress`; build/cook UE5.8 continua dependente de runner licenciado.

Documentação e evidências:

- [Relatório de performance e FPS Live Action](docs/performance/UE58_LIVE_ACTION_FPS_REPORT.md)
- [Auditoria de gargalos e configuração UE5.8/CI-CD](docs/performance/UE58_PERFORMANCE_AUDIT_2026-11.md)
- [Manifesto do replay fixo de 10 minutos](scripts/performance/ue58-fixed-replay.json)
- [Executor do replay e captura Game/Render/GPU](scripts/performance/ue58_fixed_replay.mjs)
- [Análise detalhada do dry-run, p50/p95 e gates Lumen/Nanite](docs/performance/UE58_FIXED_REPLAY_DRY_RUN_2026-11.md)
- [Roteiro de apresentação dos resultados](docs/performance/ROTEIRO_APRESENTACAO_UE58_LIVE_ACTION.md)
- [Resultado JSON do stress dos cinco mundos](artifacts/performance/ue58-all-worlds-stress.json)
- [Workflow CI/CD UE5.8](.github/workflows/ue58-release-cd.yml)

### Executar o stress localmente

```bash
node scripts/performance/ue58_all_world_stress.mjs \
  --duration-seconds 30 \
  --players-per-world 60 \
  --run-engine \
  --output artifacts/performance/ue58-all-worlds-stress.json \
  --markdown docs/performance/UE58_LIVE_ACTION_FPS_REPORT.md
```

Sem `UE5_ROOT` ou `UnrealEditor-Cmd`, `--run-engine` registra `skipped_no_engine` e executa somente o proxy determinístico. Isso é intencional: o resultado não transforma uma simulação engine-less em uma alegação de FPS gráfico.

### Pipeline de release UE5.8

O workflow [`UE5.8 Release CI/CD`](.github/workflows/ue58-release-cd.yml) executa preflight, testes do runtime, stress dos cinco mundos, empacotamento reprodutível e publicação controlada. O build/cook/pak real é habilitado quando `run_engine=true` e `UE58_ENABLED=true` em um runner com as labels `self-hosted`, `linux`, `ue5.8` e `x64`.

Para o soak gráfico, habilite também `run_graphics_soak=true`. O job usa um runner com GPU e labels `self-hosted`, `linux`, `gpu`, `ue5.8` e `x64`, executa o replay fixo por 10 minutos com Lumen e Virtual Shadow Maps e publica as métricas de Game Thread, Render Thread e GPU. A variável protegida `UE5_REPLAY_COMMAND` deve apontar para o AutomationTest cookado.

O modo `--dry-run --simulate-metrics` valida o contrato e o parser com métricas sintéticas. Ele reporta `configurationPass=true`, mas mantém `realRunnerPass=false` enquanto não houver amostras específicas de custo Lumen e fallback Nanite capturadas no runner UE5.8.

Configure `UE5_ROOT` e `UE5_WORLD_STRESS_COMMAND` como variáveis do GitHub Actions. A promoção para staging ou produção exige o secret protegido `KHAAOS_DEPLOY_COMMAND`, que recebe `KHAAOS_PACKAGE` e `KHAAOS_ENVIRONMENT`.

### Critérios de go/no-go

- Servidor: p95 do tick menor ou igual a 33,33 ms nos cinco mundos.
- Cliente: p95 do frame time de renderização menor ou igual a 16,67 ms no perfil Medium.
- Estabilidade: nenhum crash, hitch persistente ou crescimento de memória no soak test.
- Qualidade: câmera de primeira pessoa, iluminação PBR/Lumen e feedback de combate preservados.

---

## Jornada Oficial do Jogador

> **Escopo:** este é o fluxo-alvo de produto para cadastro, alistamento e abertura do CIGKV. Documentá-lo não ativa checkout, não autoriza cobrança live e não declara essas etapas implementadas. O estado executável continua limitado ao que está descrito em [Console Web — preview](#desenvolvimento-recente--console-web--mundos-canônicos-2026-11-02) e nos gates de [economia e compliance](docs/ROADMAP_DESENVOLVIMENTO_2026-11.md).

| Etapa | Experiência do jogador | Regra de produto e autorização | Situação atual |
|---|---|---|---|
| 1. Cadastro | Informa nome, email, senha e confirmação de senha. | A confirmação é validada e descartada; nunca é armazenada como credencial. Email é normalizado e senha fica somente em hash scrypt. A confirmação do email é obrigatória para login. | Formulário, endpoints e persistência versionados; contas novas por email só podem ser criadas quando SMTP estiver configurado. OIDC continua separado e não há vinculação automática por email. |
| 2. Login | Entra com email e senha ou continua com OIDC. | Login local só cria sessão após confirmação de email; limites por IP, Origin verificada e mensagens neutras para falhas/recuperação. A conta autenticada ainda não implica alistamento pago. | Login local e recuperação por token implementados no código e cobertos por testes locais; SMTP e staging não configurados nesta entrega. |
| 3. Efetivação e pagamento | Paga uma taxa única nominal de **US$ 1,00** para efetivar o alistamento. | Para jogadores no Brasil, o checkout deve apresentar e cobrar o total em **BRL**, resolvido no servidor a partir de uma cotação aprovada e fixada na ordem. Fonte e horário do câmbio, validade da cotação, arredondamento, taxas e tributos precisam ser definidos antes do lançamento; o cliente não escolhe valor nem conversão. | Há gateway de teste opcional em USD; sem gateway a API falha fechado (`503`) e não credita. Conversão BRL e cobrança live não estão aprovadas nem habilitadas. |
| 4. Confirmação e liberação | Recebe a confirmação do pagamento e passa a acessar a plataforma, incluindo Perfil e painel de controle War’I. | A liberação ocorre após confirmação final server-side do provedor e conciliação da ordem; retorno/redirect do navegador não prova pagamento. A operação é idempotente para impedir dupla cobrança ou dupla concessão. | Webhook de teste pode concluir a sessão, mas o gate pago transversal de Perfil/War’I ainda não existe; login OIDC não comprova pagamento. |
| 5. Espera pelo marco | A plataforma mostra o progresso até **1.000.000 de alistamentos efetivados**. | A contagem é global e autoritativa no servidor. Definição operacional proposta: uma conta elegível por alistamento, com pagamento confirmado; sandbox, duplicatas, pagamentos pendentes/falhos e pagamentos revertidos não contam. O tratamento final de reembolsos/chargebacks e a regra de unicidade devem ser aprovados por Produto/Compliance antes do go-live. | Contador e gate global de Academia ainda não implementados na aplicação principal. |
| 6. Academia KR | Ao atingir o marco, jogadores alistados recebem acesso à Academia KR: dicas, manual, estratégia de jogo, testes de armas e conteúdo de preparação. | O desbloqueio é concedido pelo servidor aos alistados elegíveis, em evento único e idempotente. A experiência não deve depender de contador enviado pelo cliente. | Conteúdo e automação de desbloqueio ainda precisam ser construídos e aprovados. |
| 7. Confirmação do marco e CIGKV | Ao cruzar 1.000.000, recebe notificação de confirmação do alistamento e o cronograma de abertura do CIGKV. | Registrar o marco uma única vez; publicar data, hora, fuso, regras de acesso e capacidade. O alcance do número inicia o processo de comunicação/agendamento, não abre automaticamente uma partida ou ambiente sem os gates operacionais. Canal de notificação e janela de abertura ainda serão definidos. | Gatilho, notificações e agenda do CIGKV não estão conectados ao cadastro/pagamento atual. |

### Separação de moedas e confirmação

A taxa nominal de **US$ 1,00** é uma cobrança fiduciária de alistamento e não é uma conversão de KRC. KRC permanece moeda exclusivamente interna do jogo, sem paridade, saque ou resgate externo. Qualquer valor em BRL deve ser cotado e gravado server-side em unidades monetárias menores, com a moeda ISO e a regra de cotação aprovadas; não fixar uma taxa USD/BRL no cliente ou inferi-la a partir de KRC.

O contador deve consumir somente eventos de alistamento confirmados pelo servidor e deduplicados. O evento de chegada ao marco precisa ser persistido de modo que retry de webhook, reload de página ou reprocessamento não duplique o desbloqueio da Academia, a notificação ou o agendamento.

### Gates antes de qualquer lançamento com dinheiro real

Permanecem obrigatórios: configurar e validar SMTP em staging, confirmar comportamento do email/OIDC já associado sem vínculo automático, aprovar cotação e preço exato em BRL, tributos e recibo; fechar política de reembolso, chargeback, suporte e proteção de dados; concluir a revisão jurídica/fiscal de T5.3; tornar tentativas de pagamento e fulfillment atômicos, duráveis e conciliáveis; habilitar provedor/webhooks apenas após testes; aplicar o gate pago; e definir a contagem elegível, conteúdo da Academia e agenda/capacidade do CIGKV. Até esses gates e autorização de rollout serem concluídos, a taxa de US$ 1,00 é requisito de produto documentado, não cobrança disponível. Ver [`docs/LOCAL_EMAIL_PASSWORD_AUTH.md`](docs/LOCAL_EMAIL_PASSWORD_AUTH.md) para status/configuração de auth e [`docs/ROADMAP_DESENVOLVIMENTO_2026-11.md`](docs/ROADMAP_DESENVOLVIMENTO_2026-11.md) para os gates do restante da jornada.

---


## Desenvolvimento recente — CIGKV + Barburhen (PR #45)

> **Nota de status:** neste README, “implementado” significa que o código/configuração está versionado. “Produção”, “GO” e “concluído” exigem build, execução e evidência de aceite; o plano de auditoria está em [`docs/README_AUDIT_ROADMAP.md`](docs/README_AUDIT_ROADMAP.md).

Branch: `feat/cigkv-barburhen-e2e`

### CIGKV (treino)
| Sistema | Path | Função |
|---------|------|--------|
| Zu 1 / 2 / 3 | `Unreal/KhaaosRun/Source/KhaaosRun/Game/CIGKV/` | Ingresso cinematográfico, pop-up, debuffs |
| Vitalidade | `Unreal/KhaaosRun/Source/KhaaosRun/Game/Player/KhaaosVitalityComponent` | % dano, fome/sede/medo, Sync GAS Health |
| Bankhaoos | `Unreal/KhaaosRun/Source/KhaaosRun/Game/Economy/KhaaosBankhaoosComponent` | Conta + **1000 KRC** no Zu 1 |
| Transfer 20 % | `Unreal/KhaaosRun/Source/KhaaosRun/Game/Economy/KhaaosTransferSystem` | ZEX → W1 + Token Veterano (top 50) |
| ZEX | `Unreal/KhaaosRun/Source/KhaaosRun/Game/CIGKV/KhaaosZEXTerminal` | Luz azul, crédito KRC + registro transfer |
| Forja | `Unreal/KhaaosRun/Source/KhaaosRun/Game/Economy/KhaaosArmorerForge` | Loja KRC (DataTable catálogo) |

### Barburhen W1/C1
| Sistema | Função |
|---------|--------|
| `ABarburhenRingController` | Água da Morte: 250 m → 40 m / 10 min; **fora do anel ≈ −5 %/s** vitalidade |
| `ABarburhenAcidRainVolume` | Chuva ácida: **−1 % / 10 s** (sem tag `HasAcidProtection`) |
| `ABarburhenMapBuilder` | Lê DT e spawna Ring + Rain + ZEX |
| Content | CSV pontos, OBJ/glTF, HTML 3D, SVG |

### Fórmula chuva ácida (sincronizada)

```
DamagePercentPerTick = AcidRainDamagePerSecond × AcidRainTickInterval
                     = 0.001 × 10
                     = 0.01   →  −1 % MaxVitality por tick

ApplyRainTick (a cada 10 s):
  ∀ Character player no volume
    se NÃO HasAcidProtection
      Vitality.ApplyPercentageDamage(0.01)
      Fear += 2
      → SyncToGASHealth (UKhaaosAttributeSet)
```

Ring e chuva **acumulam**. Colete/máscara (tag `HasAcidProtection`) só bloqueia chuva, não o ring.

### Assets mapa
`Unreal/KhaaosRun/Content/Barburhen/` — importar `Barburhen_Map.obj` (metros) no Level + MapBuilder.

Docs: `Docs/CIGKV_Barburhen/`

---


### Combate ↔ Vitalidade (integração)
- Projéteis (`AKhaaosProjectile`) aplicam dano na ordem: **Vitality → AttributeSet → Engine fallback**
- Abilities de tiro/melee usam GAS; survival (Zu/Ring/chuva) usa `%` via Vitality
- Doc: `Docs/CIGKV_Barburhen/Combat_and_Vitality.md`

---

## Desenvolvimento recente — Console Web + Mundos canônicos (2026-11-02)

> **Nota de status:** "validado E2E" abaixo significa evidência de execução em browser real no preview do console; não equivale a staging de produção, build UE5 ou go-live. Branch de trabalho do repo: **novo branch a partir de `main` atual (`9df772e`)** — `feat/e2e-phases-9-12` está 100% contido na `main` (232 commits atrás; congelar). Revisão E2E de 2026-11-02: `docs/REVISAO_E2E_2026-11-02.md`.

### Console Web (preview Next.js) — alistamento de teste, sem pagamento fiduciário

| Item | Estado | Evidência |
|------|--------|----------|
| Fluxo de inscrição/alistamento do preview (ETAPA 1/3 inscrição → 2/3 taxa simulada → 3/3 alistamento) | ✅ Validado E2E em browser real | Usuário de teste: protocolo `KR-REG-*` gerado, `enrollmentPaid=true`, carteira 500 KRC |
| Taxa simulada do preview (mapeamento interno de U$1 para 100 KRC) | ✅ Transações de jogo `ENROLLMENT_FEE` e `WELCOME_BONUS` persistidas | `POST /api/enrollment` idempotente (`alreadyPaid:true` no replay); não cria cobrança fiduciária |
| Retomada de sessão | ✅ `GET /api/enrollment?username=` reconhece alistado após reload | Não repete inscrição |
| Erro Prisma `Unknown argument enrollmentProtocol` | ✅ Resolvido | Causa: PrismaClient stale em memória (schema e SQLite já tinham as colunas); processo atualizado sem migração |

- Contrato do preview: `POST /api/enrollment` (registra a taxa simulada em KRC, credita bônus de boas-vindas de 500 KRC só após a etapa de teste, protocolo `KR-REG-<base36>`), `GET /api/enrollment` (status para retomada).
- O mapeamento de 100 KRC **não é** cotação de USD para BRL nem pagamento de US$ 1. Não há processador fiduciário nem confirmação bancária neste fluxo de preview. A jornada oficial-alvo está em [Jornada Oficial do Jogador](#jornada-oficial-do-jogador); cobrança real continua bloqueada pelos gates de compliance do [Roadmap end to end](docs/ROADMAP_DESENVOLVIMENTO_2026-11.md).

### Aba Mundos — especificação canônica do Descentralizador aplicada

- **100 operadores por ring** nos 5 rings (CIGKV PRÉ + C1–C4), perímetros **15.000–25.000 m²**, densidade **150–250 m²/jogador** (CQB estilo Free Fire).
- `WorldMapPreview` (canvas 2D top-down, `src/components/world-map-preview.tsx`): 5 formas orgânicas por bioma (`fortified_rectangle`, `urban_gridiron`, `organic_blob`, `coastal_island`, `desert_basin`), POIs com tier T1–T3, anel de zona pulsante/contraindo, trajetória de dropship bezier animada, cluster de 100 dots, pontos Zu, barra de escala métrica e bússola; RNG seedado por id do mundo (FNV-1a + LCG) — render determinístico.
- Contrato de dimensões sincronizado console ↔ orquestração: `src/lib/game-constants.ts` (`WorldDef.dimensions`) espelha `shared/worlds.ts` do repo.
- Render validado por análise visual (VLM) dos 5 cartões: formas não-quadradas, POIs rotulados, métricas m² legíveis, sem anomalias.

### Infra do preview

- Keeper embutido no game-service (porta 3003) com spawn detached do `next dev :3000` + watchdog cron a cada 5 min em `GET /api/match` (auto-religue documentada no runbook interno).

### Gráficos v3–v5 (repo UE5, branch `feat/e2e-phases-9-12`)

| Commit | Escopo |
|--------|--------|
| `98aa769` | Post-processing real + lighting director + character pop (look Free Fire) |
| `7e18ff0` | 5 subsistemas gráficos v3.0 — PostProcessStack (13 LUTs), StylizedMaterialSystem (11 shading models), AtmosphereLighting (8 fases do dia × 8 biomas), VFXQualityManager, PerformanceBudget |
| `519be5c` | ColorGradeLUT + Outline + MobileOptimizer + ShaderTiers (v4) |
| `fca74b0` | LUT procedural factory, material de PostProcess, servidor 2PC TypeScript, CI de runner GPU, painéis Grafana 2PC (v5) |

> Esses commits estão **versionados**, não compilados: o gate de build real permanece na Fase 0 do [Roadmap end to end](docs/ROADMAP_DESENVOLVIMENTO_2026-11.md).

## Desenvolvimento recente — Personagens (2026-11-02)

> Contrato novo de espécies + fechamento de lacunas do domínio de personagens, a partir de `main` (`495b91f`), branch `feat/prossiga-personagens`. Suíte oficial 100% verde após os dois lotes (504 testes em `tests/official`, 0 falhas; `tsc` limpo).

### Catálogo de espécies — SPC_Huran completo no schema PhD

| Item | Estado | Evidência |
|------|--------|----------|
| `SPC_Huran.json` reescrito no schema PhD (12 chaves → 17 chaves) | ✅ | lore (4 dimensões), `base_stats` (11 campos), `stat_curves` 10 níveis, `physical` (SK_Gwen, morphs, IK, cloth), passive com 4 mecânicas, 3 habilidades ativas, kit UE5 com as 8 habilidades, 5 skins enriquecidas, 25 animações (3 blend spaces incl. `BS_Huran_Swim`), áudio por superfície, 6 slots VFX |
| Habilidades espelhadas do header UE5 | ✅ | `ue5_kit` com TidalSurge/AquaShield/DiveBomb/FloodZone/PressureStrike/GillsRegen/Whirlpool/TsunamiRage — números idênticos a `KhaaosAbility_HuranAbilities.h` (cooldown/energia/dano) |
| Stats ancorados no canônico | ✅ | `DT_SpeciesStats.csv`: 110 HP / 90 energia / speed 1.1 / stamina 110 / armadura 10; passive "Regeneracao Aquatica" (paridade com manifest) |

### Reconciliação numérica SPC ↔ CSV ↔ manifest (fonte canônica: CSV + manifest)

Divergências pré-existentes corrigidas nos SPC (curvas re-ancoradas preservando os growth ratios):

| Espécie | Campo | Antes (SPC) | Depois (CSV/manifest) |
|---------|-------|-------------|--------------------|
| SPC_Venex | health / energy / armor_base | 110 / 110 / 10 | 90 / 130 / 5 |
| SPC_Skeetw | speed | 1.15 | 1.3 |
| SPC_Khael | health / stamina | 70 / 60 | 85 / 85 |
| SPC_Onith | stamina | 130 | 120 |

### Contrato automatizado — `tests/official/species-catalog.test.ts` (4 testes)

1. **Schema PhD** — os 6 SPC com lore/base_stats/curvas/physical/passive/3 habilidades/5 skins (escada COMUM→MITICO)/≥23 animações/áudio/VFX/5 mundos válidos.
2. **Paridade numérica** — SPC ↔ `DT_SpeciesStats.csv` ↔ `avatars_manifest.json` (health/energy/speed/stamina/armor + hp do manifest + passive humanizado).
3. **Kit UE5 do Huran** — 8 classes `UKhaaosAbility_*` no header com tags, cooldown, energia e dano batendo com o JSON (Damage só existe nas classes que causam dano).
4. **emote_catalog** — 13 emotes, categorias canônicas (typo `ACAo` banido), resumo `by_category`/`by_rarity` batendo com a lista.

### Correções pontuais

- `emote_catalog.json`: `_meta` prometia "40 emotes" (entrega 13, como o README §12 e o `summary`); 2 emotes com categoria `ACAo` → `ACAO`.
- `CharacterPromptStudio` estava **órfão** (nenhuma rota importava o componente de 1.245 linhas): nova rota protegida **`/studio`** (`client/src/pages/studio.tsx` wrapper lazy) + entrada STUDIO no menu lateral/mobile do `LayoutShell`.

### Lote 2 (mesmo dia) — matriz fechada, ADR de esqueleto e seleção de avatar persistida

Os 3 passos mapeados acima foram executados no mesmo branch (`feat/prossiga-personagens`), com merge do branch de avatar-sync e suíte oficial 100% verde (504+39 testes, 0 falhas; `tsc` limpo):

1. **Seleção de operante persistida** — merge de `feat/character-avatar-sync` (migration `0012_operative-selection.sql`: `player_stats.selected_operative_id`, default `OP_MALE_VANGUARD`; catálogo `shared/operative-avatar-catalog.ts` com os 16 canônicos + TALON; PATCH em `/api/player/operative` com propagação ao `RoomManager`; UI de perfil/lobby).
2. **Matriz de proofs sexo×espécie FECHADA** — 6 novos dossiês (`PROOF_M-09..M-11` Skeetw/Huran/Khael · `PROOF_F-11..F-13` Zheers/Onith/Venex) com a mesma estrutura dos 18 existentes (etnia/heritage inéditos: Andino/Quechua, Cabo-verdiana, Himalaia/Tibetana, Amazigh, Mongol/Khalkha, Coreana); `proofs_manifest.json` atualizado (24 proofs, 11 M + 13 F, cobertura 12/12); `base_stats` dos 24 proofs normalizados ao canônico `DT_SpeciesStats.csv`. Contrato novo `tests/official/proofs-matrix.test.ts` (4 testes).
3. **ADR-ESQUELETO-RIG-POR-SEXO** (`docs/ADR-ESQUELETO-RIG-POR-SEXO.md`) — decisão: rig base **por sexo** (`SK_Manny` M / `SK_Gwen` F, padrão dos 24 actors `KhaaosOp*.cpp` e do fluxo Lyra); espécie vira camada (mesh variant + morphs + ABP). Executado: `shared/character-studio.ts` abandona o rótulo genérico `UE5_Mannequin` (type + 16 operatives + pipeline UE5), SPCs ganham `physical.rig_by_sex` + `skeleton_note`; testes de studio/espécies atualizados.
4. **Malhas GLB das figuras de alistamento** — 6 manequins A-pose low-poly (glTF 2.0 binário, cores por vértice da ficha de cada figura) em `client/public/figures/glb/` + manifest com sha256/contagens; exportador versionado `scripts/figures/export_figures_glb.py`; contrato `tests/official/figures-glb.test.ts`.

### Lote 3 (mesmo dia) — rigs canônicos no mapeamento Lyra e viewer 3D das figuras

Validação end to end do branch + execução dos follow-ups do ADR e do consumo dos GLBs (suíte oficial 518+39 testes, 0 falhas; `tsc` limpo; auditoria F44/F46 FIEL ✅ 53/0):

1. **Follow-up 1 do ADR executado** — `epic_integration/lyra_mapping.json` ganhou a seção `skeleton_rigs`: os DOIS rigs canônicos (`SK_Manny` masculino / `SK_Gwen` feminino, derivados de `SKM_Manny`/`SKM_Quinn` do UE5 5.8, 4 LODs), as 6 camadas de espécie (preview rig do SPC + `SK_<Espécie>_LOD0..3` + `ABP_<Espécie>` + `PA_<Espécie>`) e o estado honesto da validação de editor (PENDENTE — bloqueada por 0 self-hosted runners). Contrato novo `tests/official/lyra-mapping.test.ts` (5 testes): rigs exatos, paridade `preview_rig` ↔ `SPC.physical.skeleton` e paridade 1:1 de `anim_bp`/`physics_asset` com `KhaaosSpeciesMeshRegistry.cpp` — o runtime UE5 é a fonte da verdade, o mapping não pode derivar dele.
2. **Viewer 3D das figuras de alistamento (sem dependências)** — `client/src/lib/glb.ts` (parser GLB puro, sem DOM, testável em Node — cobre o layout do exportador; erro explícito fora dele) + `client/src/components/FigureGlbViewer.tsx` (WebGL 2 com fallback 1, cor por vértice, luz chave+rim, câmera orbitada por arraste, rotação idle, enquadramento pela bbox). Consumido na grade **FIGURAS DE ALISTAMENTO** do perfil — os 6 manequins agora são exibidos em 3D junto à placa de rosto; o texto desatualizado "A malha riggada (GLB) ainda não foi exportada" foi corrigido. Contrato novo `tests/official/figures-glb-viewer.test.ts` (9 testes): parser lê os 6 GLB reais com paridade total ao manifest (vértices/triângulos/altura/bbox y=0/alpha opaco) e rejeita arquivos não-GLB com erro explícito. Smoke visual Playwright (mock das rotas, mesma escola da spec war-i-ui) confirmou 6 viewers montados, 0 overlays de erro e renderização correta das paletas por ficha.
3. **Mapeamento de asset à prova de substituição** — `figureGlbSrc()` fixa `/figures/glb/FIG_<id>.glb` como nome canônico; a troca futura do placeholder por scan/retopo real (mesmo nome de asset) não exige mudança no viewer, no parser ou no card.

### Lote 4 — Milícias e Gangues Urbanas (16 operantes não-militares)

O roster jogável tem exatamente 32 identidades: 16 militares (8M/8F) e 16 não militares — 8 milicianos + 8 membros de gangues, também 8M/8F — com facção declarada no dado (`faction: MILICIA_URBANA | GANGUE_URBANA`) e rig base por sexo (ADR-ESQUELETO-RIG-POR-SEXO). O asset TALON é preservado como registro suplementar (`selectable: false`) para compatibilidade, mas sai da whitelist de novas seleções, da UI e do pool aleatório de bots. IDs antigos fora do roster são exibidos com fallback VANGUARD até o jogador salvar outra escolha. As três insígnias OCE continuam separadas como funções especiais, não elevando a contagem de avatares.

| Item | Estado | Evidência |
|------|--------|----------|
| 8 milicianos (MIL-01..08) | ✅ | VULTO (comandante de bloco), ECO (radarista das lajes), FERRAZ (armeiro de quintal), GRAU (motoqueiro), NOTA (cobradora de proteção), SIRENE (oradora de perímetro), SORO (enfermeira de clínica), CORUJA (vigia noturna) — 4M/4F, ranks ZHEERS/ONITH/SKEETW |
| 8 gangues urbanas (GNG-01..08) | ✅ | SPRAY (grafiteiro de viaduto), VENTANIA (corredor de galho), CORTA (soldado de facção), BAILE (DJ do comando), ROTA (entregadora), COTOVELA (lutadora de galpão), SOMBRA (batedora), PIXEL (hacker de lan house) — 4M/4F |
| `KHAAOS_MILITIA_ARCHETYPES` + `ALL_KHAAOS_OPERATIVE_ARCHETYPES` | ✅ | `shared/character-studio.ts`: campo opcional `faction?: OperativeFaction` (militares ficam sem o campo = MILITAR); `buildOperativePromptBundle` busca no roster combinado (bundles de imagem/vídeo funcionam para todo o lote) |
| Catálogo de avatares | ✅ | `shared/operative-avatar-catalog.ts` com campo `branch` por facção; 32 opções (16 MILITAR + 8 MILÍCIA + 8 GANGUE); TALON suplementar está fora da whitelist; `DEFAULT_OPERATIVE_AVATAR_ID` segue `OP_MALE_VANGUARD` |
| Assets e manifest | ✅ | `Content/Avatars/{male,female}/` ↔ `client/public/avatars/{male,female}/`; `avatar_catalog.json` mantém 33 registros idênticos (32 jogáveis + TALON legado `selectable:false`) sem apagar o asset |
| `Content/Assets/asset_manifest.json` | ✅ | +16 entradas `CHR_{clã}_{Sexo}_{Nome}` com `skeleton` por sexo (SK_Manny/SK_Gwen), `faction`, 4 mapas PBR canônicos, `priority: P1`, `status: avatar_generated` — zero resíduo `UE5_Mannequin` |
| UI de perfil/runtime | ✅ | Perfil e seletor 3D listam 32 avatares. O seletor distingue as 3 insígnias OCE e não as conta como avatares; a whitelist do POST `/api/player/operative` aceita apenas os 32 IDs. Valores legados inválidos usam fallback visível até nova escolha |
| Estúdio de personagens (follow-up) | ✅ | `/studio` expõe o roster completo (32 arquétipos) com novo filtro de facção (TODAS/MILITAR/MILÍCIA/GANGUE, `data-testid` por botão), chips de facção nos cards e cópia sem resíduo `UE5_Mannequin` (exporta para os rigs Lyra `SK_Manny`/`SK_Gwen`); contrato `tests/official/character-prompt-studio.test.ts` (4 testes: roster combinado, filtro, cópia e matemática 32/16M/16F/16-8-8 com bundles válidos para todos) + smoke de browser `tests/e2e/studio-ui.spec.ts` (5 testes Playwright: 32 cards, filtro 16/8/8, interseção ♀×MILÍCIA = 4, dossiê do VULTO, busca PIXEL) |
| Contrato automatizado | ✅ | `tests/official/militia-roster.test.ts` cobre a distribuição 8M/8F por grupo, 32 opções, TALON legado excluído da whitelist e IDs falsos rejeitados; `character-studio.test.ts` valida os 33 registros de asset, mas exige paridade selecionável somente nos 32 avatares jogáveis |

Distribuição de mundos: 7 em Barburhen (coração urbano pós-guerra), 7 no CIGKV (vilas e lajes), 1 em Priadus (posto avançado de floresta — CORUJA) e 1 em Ckesalth (entreposto — PIXEL). Espécie-clã no `ueAssetId`: Zheers×3, Skeetw×3, Venex×3, Khael×3, Onith×2, Huran×2. Raridades COMUM/RARO (equipamento irregular) — os militares mantêm EPICO/LENDÁRIO/MÍTICO.

### Próximos passos mapeados (fora deste lote)

1. Merge do PR deste branch na `main` e novo deploy de staging com o viewer 3D das figuras ativo.
2. Validar no editor UE5 que as variantes de espécie carregam sobre `SK_Manny`/`SK_Gwen` nos 4 LODs (bloqueio: 0 self-hosted runners `[self-hosted, linux, gpu, ue5.8, x64]`).
3. Substituir os manequins GLB placeholders por scans/retopo reais (mesmos nomes de asset — `figureGlbSrc()` e o contrato `figures-glb-viewer.test.ts` já garantem a troca transparente).

## Desenvolvimento recente — Cenário dos Mundos 1:1 com o DOCX de referência (F66, 2026-11-28)

> Cânon dos cenários guiado pelo **DOCX de referência oficial dos Mundos** ("Khaaos Ville — Ref. Mundos"), com **Free Fire** e **Call of Duty** como benchmark de realismo. Matriz completa em `docs/FASE66_CENARIO_MUNDOS_DOCX.md`. Esta fase vem depois da F48/T74 (fauna de carniça + chalés/barris W4 + Pátio holográfico CIGKV, PRs #419/#420).

| Mundo | Exigência do DOCX agora materializada no RUNTIME |
|-------|---------------------------------------------------|
| **W1 Barburhen** | "a floresta tomando a cidade, **musgo e gramas por todos os lados**, pouco concreto, pouco asfalto": discos de musgo com falhas de concreto + tufos de grama nas rachaduras (10 musgos + 16 tufos por mapa); Parque Abandonado com **coreto central** (1 coluna tombada), **lago seco** de barro rachado e **bancos quebrados**; **corpos estáticos** de lore (não despawnam) |
| **W2 Priadus** | "**lago**, onde deve haver **pontes em deterioração**, com **pequenas ilhas espalhadas**": espelho d'água canônico com **3 ilhotas DENTRO** (mangue anão + capim) e **2 pontes NA borda** (pranchas faltando, verga cedida); "**abutres, chacais** e corpos apodrecendo": térmico de abutres + matilha de chacais + corpos/esqueletos entre as folhagens |
| **W3 Ckesalth** | resort "**sem as montanhas e o mar ao fundo, apenas deserto**": cordilheira de fundo REMOVIDA do skyline (testado em 2 seeds; demais mundos mantêm); refinaria com fumaça tóxica; "os caídos são alimento dos abutres" no Cemitério de Areia |
| **W4 Arukheea** | prisão ameaçadora: **arames farpados** com **cercas em curto circuito e faíscas** (emitter real); fábrica de óleo de baleia com **chaminé fumegante** (fumaça real na boca da chaminé; voluta estática removida) |
| **CIGKV** | "**vila abandonada de casas dos oficiais**": 4 casas com telhado de duas águas, janelas escurecidas com ripas tortas e musgo na base (variante colapsada) |
| **Fauna canônica** | lista oficial "Animais do Jogo" completada: **cão raivoso** (W1 Plus− "cães raivosos" — vira-lata territorial, boldness > chacal) + abutres/chacais em W2 |

**Garantias:** determinismo por seed (byte-idêntico), zero collider novo, exclusividade por mundo, patches como InstancedMesh (contrato de draw calls da T70). **Validação:** suíte game-runtime 1359 testes (1346 pass / 0 fail / 13 skip de DB), tsc 0 erros, build OK, 11 capturas E2E headless dirigidas por bbox em `download/f66-evidencias/` (coreto, banco+musgo, corpo, cão, lago+pontes+ilhotas, abutre, casa dos oficiais, cerca em curto, fábrica, horizonte do deserto).

## Ontologia dos Mundos

O console **não possui um único mundo**. A Guerra do Khaaos é uma sequência de *Rings* (ambientes de batalha) organizados em estágios de intensidade crescente. Cada Ring é, simultaneamente:

1. **Campo de combate** (mecânicas, loot, zona, eliminação);
2. **Filtro psicológico** (melancolia, paranoia, asfixia, isolamento);
3. **Instrumento de coleta de dados** (balanceamento, taxa de retenção, padrões de risco);
4. **Mecanismo de persistência seletiva** (conquistas, Tokens de Veterano, KRC).

| Estágio | Identificador | Nome Canônico | Função Primária | Duração-alvo |
|---------|---------------|---------------|-----------------|--------------|
| Pré-lançamento | **CIGKV** | Khaaos Ville — Campo de Instrução de Guerra | Treinamento, coleta de dados, campanha de massa | Batalhas de 3 h; etapa ativa até 1.000.000 de alistamentos |
| Ciclo 1 | **W1/C1** | Barburhen — Mundo da Destruição | Brutalidade urbana pós-guerra | 7 dias (12 h/dia) |
| Ciclo 2 | **W2/C2** | Priadus — Floresta da Escuridão | Sanidade sob invisibilidade e neblina | 7 dias |
| Ciclo 3 | **W3/C3** | Ckesalth — Deserto das Almas Esquecidas | Fragilidade da vaidade / ambiente em extinção | 7 dias |
| Ciclo 4 | **W4/C4** | Arukheea — Ilha dos Gritos Calados | Isolamento absoluto e pressão hidráulica | 7 dias |

O desenho segue a doutrina do **Descentralizador**: cada mundo remove uma dimensão de segurança (tecnologia → estômago → sanidade → vaidade → refúgio) até restar apenas o sobrevivente capaz de ocupar o helicóptero de extração final.

---

## Arquitetura de Ciclos e Rings

```
┌─────────────────────────────────────────────────────────────────┐
│                    GUERRA DO KHAAOS (Ciclos)                    │
├──────────────┬──────────────┬──────────────┬────────────────────┤
│   CIGKV      │   W1/C1      │   W2/C2      │  W3/C3 → W4/C4     │
│  (Treinamento│  Barburhen   │  Priadus     │  Ckesalth →        │
│   + Campanha)│  (Urbano)    │  (Selva)     │  Arukheea (Ilha)   │
└──────────────┴──────────────┴──────────────┴────────────────────┘
         │              │              │              │
         ▼              ▼              ▼              ▼
   Protocolo CIGKV   Anel de       Emboscada      Tsunami /
   Ring 3 h          Conflito      Verde          Assassino
   50/100 pendente   10 min        10 min         Silencioso
   Fluxo contínuo    Zona →        Zona →         Zona →
                     Parque        Templo         Prisão
```

Cada Ring possui:

- **Perímetros fracionados** (frações de ⅛ a ⅜ do mapa) com funções táticas distintas;
- **Plus +** (vantagens posicionais: bunkers, sniper points, veículos, kits médicos);
- **Plus −** (perigos ambientais: chuva ácida, neblina alucinógena, areia movediça, flora carnívora, tsunami);
- **Zonas de Extração de XP (ZEX)** — terminais que permitem persistir parte das conquistas;
- **Dinâmica de inatividade** — "dedo-duro" (ratos, mosquitos, gafanhotos, gaivotas) que pune o jogador que evita combate.

---

## Protocolo CIGKV — Campo de Treinamento

O **CIGKV** (Campo de Instrução de Guerra Khaaos Ville) é o *spoiler experimental* aberto após o alistamento. Ele permanece ativo até a marca de **1.000.000 de inscrições confirmadas** (sigla **EXCO** — Excesso e Contingente).

### Ambientes (perímetro total = 1)

| Setor | Fração | Função |
|-------|--------|--------|
| Pátio de Armamento (Armory Hub) | ⅛ | Zona neutra de loadout sem restrição de patente |
| Setor de Testes (Proving Grounds) | ⅜ | Urbano denso, prédios destrutíveis, túneis |
| Parque Abandonado | ⁴⁄₈ | Vegetação, riachos, emboscadas |
| 15 Zonas de Extração de XP (ZEX) | dispersas | Persistência seletiva de conquistas |

### Dinâmica de Ring

- **Capacidade da partida**: 50 jogadores por ring CIGKV. A capacidade física do cenário permanece dimensionada para até 100 operadores, com espaço para dispersão; são métricas diferentes.
- **Área canônica**: 16.000 m² (160 m × 100 m; perímetro de contorno 520 m) • 320 m² por jogador no limite de 50 participantes, preservando espaço físico para até 100 operadores.
- **Duração oficial**: 3 horas (Ring de Longa Duração; 10.800 s), com fases de zona segura derivadas proporcionalmente da duração do cenário.
- **Entrada em fluxo contínuo**: vaga aberta instantaneamente ao sair/eliminar; bloqueio nos últimos 5 minutos.
- **Pulso Khaaos**: a cada 10 minutos (600 s), alteração climática ou drop de loot lendário.
- **Arsenal sem limites de patente**: Recruta pode testar equipamento de nível General — objetivo é coleta de dados de balanceamento.

### Desafio de Gigantes (pós-EXCO)

Os 50 melhores do CIGKV são convocados para a "Guerra dos Filhos da Escuridão" (batalha noturna, transmissão YouTube). Recebem:

- Insígnia **Mérito KR**;
- **Código KR-N1** (manual de instrução);
- 1000 KRC + kits;
- **Token de Veterano** conversível em pack diferenciado no W1/C1 oficial.

Os 1000 melhores pontuados do período experimental recebem persistência parcial de itens/KRC/medalhas/skins.

---

## Mundos Oficiais (W1–W4)

> **Dimensões canônicas (especificação do Descentralizador):** faixa de 15.000–25.000 m², 100 operadores por ring, densidade de 150–250 m²/jogador (combate CQB estilo Free Fire). O contrato vigente do repositório está em `shared/worlds.ts` (`WORLD_RING_DIMENSIONS`; `areaM2` é distinto do perímetro de contorno), com testes em `tests/official/worlds-dimensions.test.ts`. **Conflito ainda aberto:** o DOCX oficial `KhaaosRun-Mundos.docx` define limite de 50 jogadores para CIGKV, enquanto o README e o contrato de dimensões definem 100; requer decisão editorial antes da validação de capacidade.

| Ring | Área canônica | Bounding box | Perímetro de contorno | Densidade (100 operadores) | Shape/bioma |
|------|---------------|--------------|------------------------|----------------------------|-------------|
| CIGKV (PRÉ) | 16.000 m² | 160 m × 100 m | 520 m | 160 (100p) / 320 (50p) m²/jogador | Vila militar murada (`fortified_rectangle`) |
| W1/C1 Barburhen | 19.000 m² | 190 m × 100 m | 580 m | 190 m²/jogador | Grid urbano irregular (`urban_gridiron`) |
| W2/C2 Priadus | 22.000 m² | 220 m × 100 m | 640 m | 220 m²/jogador | Blob orgânico radial (`organic_blob`) |
| W3/C3 Ckesalth | 25.000 m² | 250 m × 100 m | 700 m | 250 m²/jogador | Bacia de dunas (`desert_basin`) |
| W4/C4 Arukheea | 18.000 m² | 180 m × 100 m | 560 m | 180 m²/jogador | Ilha costeira com enseadas (`coastal_island`) |

> **Vias por mundo (cânon F58):** estradas/ruas asfaltadas existem APENAS nos
> mundos urbanos — CIGKV ("Khaaos Ville", setor Urbano Denso) e W1 Barburhen
> (urbano pós-guerra, "carros abandonados"). W2 Priadus, W3 Ckesalth e
> W4 Arukheea não descrevem vias nas descrições oficiais e não as possuem no
> runtime (`roadSegments` = ∅; praça central = clareira do bioma). Contrato em
> `game-runtime/src/game3d/detail3d.js` (`URBAN_WORLDS`/`hasCanonicalRoads`) e
> testes em `game-runtime/test/mundos-vias-canon.test.js`.

### W1/C1 — Barburhen (Mundo da Destruição)

Ambiente urbano pós-guerra: construções inacabadas, carros abandonados, corpos que **não desaparecem** e apodrecem — alimento dos **abutres** (termal de carniça sobre os setores de esqueletos/desabamento) e dos **chacais** (matilha que vasculha o urbano e a estação). O cenário degrada dia após dia (chuva ácida, desabamentos, fumaça).

| Setor | Fração |
|-------|--------|
| Área Urbana e Comercial | ²⁄₈ |
| Setor Industrial (desembarque) | ⅜ |
| Parque Abandonado (centro) | ⅜ |
| Zona de Extração (estação ferroviária) | — |

**Dinâmica**: "Água da Morte" — anel de conflito fecha em 10 min em direção ao Parque; quem não corre é consumido pela chuva ácida.

### W2/C2 — Priadus (Floresta da Escuridão)

Selva hostil, neblina alucinógena, pântanos, flora carnívora, jacarés. Teste de sanidade mental diante do invisível.

| Setor | Fração |
|-------|--------|
| Área Pantanosa | ²⁄₈ |
| Bosque (desembarque) | ⅜ |
| Área de Caça + Templo Antigo | ⅜ |
| Zona de Extração (matadouro) | — |

**Dinâmica**: "Emboscada Verde" — anel fecha no templo; neblina com esporos tóxicos pune atraso.

### W3/C3 — Ckesalth (Deserto das Almas Esquecidas)

Deserto árido, lagoas de petróleo em chamas, fumaça tóxica, areia movediça e **palmeiras derrubadas** nos três setores de areia. Os caídos são alimento dos **abutres**, que circulam o Cemitério de Areia (o grito rasgado do perfil de áudio tem corpo no céu desde a F48). Lição sobre a fragilidade da vaidade.

| Setor | Fração |
|-------|--------|
| Resort Abandonado | ⅜ |
| Vilarejo dos Beduínos | ²⁄₈ |
| Refinaria de Petróleo (centro) | ⅜ |
| Zona de Extração (expedição) | — |

**Dinâmica**: "Assassino Silencioso" — a partir de 5 min o anel fecha na Vila Sombria sob fumaça tóxica.

### W4/C4 — Arukheea (Ilha dos Gritos Calados)

Ilha pirata **canon-pura**: a identidade "quantum" da Singularidade saiu dos distritos (o README não a descreve) — no lugar, **chalés de palha** em ruínas/destruídos pelo fogo, a **Prisão do Sol da Noite monumental** com torre de ameias, grilhões vazios e o **helicóptero de fuga** ("quem não sobe no helicóptero torna-se 'grito calado'"), a **fábrica de óleo de baleia** enferrujada com chaminé fumegando, **barris de óleo em chamas** na marina, tubarões no mar e **aves carnicentas** em círculo baixo sobre o Cemitério das Baleias. Pressão hidráulica e claustrofobia em céu aberto.

| Setor | Fração |
|-------|--------|
| Bosque dos Perdidos | ⁴⁄₈ |
| Prisão do Sol da Noite | ⅜ |
| Fábrica / Cemitério das Baleias | ⅛ |
| Extração final (heliporto da torre) | — |

**Dinâmica**: "Tsunami" — anel fecha na Prisão; quem não sobe no helicóptero torna-se "grito calado".

### Fidelidade canônica dos cenários (F48 — benchmark de realismo Free Fire / Call of Duty)

> A linha visual do jogo usa **Free Fire** e **Call of Duty** como referências
> principais de realismo. A F48 fecha o inventário de fidelidade 1:1 entre o
> README dos Mundos (cânon) e o RUNTIME 3D (`fauna3d.js`, `faunaAI3d.js`,
> `districts3d.js`, `ambience3d.js`), com contrato travado em testes.

| Mundo | Cânon (README dos Mundos) | Implementação RUNTIME |
|-------|---------------------------|------------------------|
| W1 Barburhen | "corpos... tornam-se alimentos dos **abutres** e **chacais** famintos" | `vulture` (planador de carniça: primárias separadas em dedos, cabeça careca, corcunda; banking + ciclo planio/batida) + `jackal` (matilha com passada de 4 pernas, farejo, group-flee) — FAUNA_PLAN + SPECIES_AI |
| W3 Ckesalth | "alimentos dos **abutres**... consumidos pela areia movediça"; "palmeiras derrubadas" | `vulture` sobre o Cemitério de Areia (corpo do `vultureScreech` do áudio) + `quicksand` + `fallenpalm` (tronco tombado, raízes arrancadas, frondes caídas) |
| W4 Arukheea | "alimentos dos tubarões e **aves carnicentas**"; "chalés de palha em ruínas ou destruídos pelo fogo"; "barris de óleo por todos os cantos e chamas"; fábrica de óleo de baleia; helicóptero de fuga | `carrionbird` (gaivota-do-morto: ardósia, olho vermelho, bico adunco; círculo BAIXO) + `strawhut` (3 variantes c/ brasas) + `oilbarrel` (chama real) + `burnthut` (carbonizado, vigas desabadas) + `prisonkeep` (torre monumental) + `heli` (rotor girando) + `whalefactory` (chaminé fumegando) — distritos canon-puros, sem vestuário quantum |
| CIGKV | Pátio de Armamento: "zona neutra circular", "paredes holográficas"; Parque: "árvores antigas, copas altas, riachos e rochas" | `patioring` (anel de energia ciano do pátio) + `holowall` (painéis com barras de stats) + `ancienttree` + `boulder` + patch `stream` |

Contratos de teste: `game-runtime/test/fauna3d.test.js` (espécies por mundo,
âncoras de térmico, zero-collider, animators headless) e
`game-runtime/test/district-dressing.test.js` (assinaturas + exclusividade
cruzada por mundo). Evidências visuais E2E: `artifacts/f48-validate-*.png`
(captura headless WebGL dos 5 mundos, técnica rAF → canvas.toDataURL).

---

## Trem do Zu — Viagem Habitada (F67→F72)

O ingresso dos Rings pelo **trem oficial do Zu** (10 vagões × 10 operativos, chegada em cadência de 5 s por vagão) virou um trem de passageiros REAL, ponta a ponta:

- **Anatomia ferroviária (F67)**: locomotiva com nariz aerodinâmico, pantógrafo articulado e bogies rodantes; vagões com teto curvo, janelas individuais, portas deslizantes de folha dupla e fole entre veículos; viaduto elevado contínuo sob todo o comboio (~200 peças em ~17 draw calls).
- **Assentos individuais por operativo (F68)**: poltrona ferroviária completa por lugar (pedestal, coxim, encosto, apoio de cabeça e braços) com a IDENTIDADE do operativo pintada no assento (paleta do colete; lugar 0 = âmbar, o do jogador).
- **Vagão de armamentos com loot REAL (F68)**: os 6 caixotes ZU recebem o plano determinístico do seed (`armoryDropPlan` — mesma função da autoridade), despertam NA CHEGADA (`armoryActivate`) e instanciam o loot `loot-zu-<crate>` na doca de resgate com o MESMO catálogo/rolagem do loot de solo (RNG dedicado `<seed>:zu-armory`, sem tocar nos streams das partidas).
- **Realismo físico da viagem (F70/F71)**: 96 rodas girando sem deslizamento, catenária + travessas em paralaxe, farol volumétrico, faísca do pantógrafo, sway/bounce ∝ velocidade, som procedural (rumble/clack/apito/freio) e vidro REAL nas janelas.
- **Estação canônica (F69)**: plataforma na grade de desembarque 10×10, marquise terminal acima do envelope do trem e doca de resgate com pads nas poses reais do loot — autovalidada pelo guarda-canônico do pipeline de IA.
- **VIAGEM HABITADA (F72)**: os 10 lugares do vagão da câmera ganham passageiros ANATÔMICOS sentados (pelve elíptica, membros em cápsula com juntas esféricas, tronco cônico V-taper, crânio oval — gramática Fase 9) com respiração e micro-olhar determinísticos por lugar (SSOT `src/shared/zuRideFx.js`); tecla **X** alterna a câmera cinematográfica pelo **POV INTERIOR sentado no lugar 0** — o salão, os co-passageiros e a paisagem passando pela banda de janelas. 7 InstancedMesh novos; orçamento de malha 147 dc (pinado por teste).

Cobertura: `test/zu-ride-anatomy.test.js` (9), `test/zu-ride-realism.test.js`, `test/train-ride-vehicles.test.js`, `test/zu-armory.test.js`, `test/zu-station.test.js`, `test/zu-train-protocol.test.js` — suíte completa 1.481 testes, 0 falhas.

## Protocolos de Ingresso (Zu)

Todo Ring possui **três variantes de Zu** (entrada cinematográfica). O jogador recebe um pop-up de decisão que determina dano inicial e posicionamento.

| Mundo | Zu 1 | Zu 2 | Zu 3 |
|-------|------|------|------|
| **CIGKV** | Caminhão atropela bois → apertar cinto | Capota com rocha → saltar | Cai da ponte → máscara O₂ |
| **W1/C1** | Trem descarrila → cinto | Colisão frontal → saltar | Incêndio elétrico → máscara |
| **W2/C2** | Fim de trilho → cinto | Homens-bomba → saltar | Neblina tóxica → máscara |
| **W3/C3** | Tempestade de areia → cinto | Explosão no túnel → saltar | Caminhão-tanque em chamas → máscara |
| **W4/C4** | Trilho desmorona → cinto | Colisão com tanque → saltar no mar | Bombas de gás por drones → máscara |

Em todos os casos, a decisão ocorre durante a cinemática do veículo Zu, sem lançamento aéreo do jogador:

- Decisão correta → 0 dano + possível atordoamento/visão embaçada (5–7 s);
- Decisão incorreta → até −30 % de vitalidade;
- Caixotes de armamento caem no perímetro (1 item por jogador).

### Contrato de execução

O runtime offline (`KhaaosSim3D`) e o servidor online (`MatchRoom3D`) usam `zu_vehicle_entry_v1` por padrão. O evento `zuIngress` carrega `protocol: "ZU_VEHICLE_ENTRY_V1"`, `vehicle`, `startedAt` e `durationMs: 2200`; no runtime atual, o trem do Zu é o veículo sincronizado e o ator é entregue no spawn autoritativo após a cinemática. A opção `airdrop: true` foi preservada apenas para fixtures legados explícitos e não participa do caminho normal de partida. No UE5, a máquina de estados usa `Lobby → ZuIngress → Looting`, e o `GameMode` não instancia mais o sistema de deploy/parachute do jogador.

---

## Orquestrador de Ocorrências Zu (V1)

O ingresso canônico agora possui uma camada autoritativa adicional, sem alterar `ZU_VEHICLE_ENTRY_V1`: `ZU_OCCURRENCE_ORCHESTRATOR_V1`. A política determinística escolhe, por `seed + nonce + ringIndex`, uma ocorrência ponderada entre **acidente, explosão, incêndio, colisão e gás**, com vieses explícitos por mundo e veículo. “IA” aqui significa uma política reproduzível, não um modelo generativo nem uma decisão tomada pelo cliente.

O plano usa um stream próprio (`<seed>:zu-orchestrator:<nonce>:<ring>:<world>:<vehicle>`) para a escolha nova, mas preserva o stream histórico `drawZuEvent(seed, ringIndex)` para `zuEvent`, mantendo instante, dano, counterplay, FX e replays legados. `explosao` é apresentado ao cliente como `bomba`; `colisao` usa a encenação legada de `acidente`. O cliente visual continua consumindo `zuEvent` e não precisa conhecer o catálogo novo.

`MatchRoom3D` é a autoridade online e `KhaaosSim3D` é a autoridade offline. Ambos criam um único plano, avançam sua máquina `planned → warned → active → resolved` (ou `cancelled`) e expõem `zuOccurrencePlan` no snapshot. O destino é sorteado semanticamente para `ring-arrival`, mas a ocorrência é executada durante a aproximação/viagem no relógio atual; não existe uma segunda máquina pós-chegada. Reconnect valida protocolo, identidade, tipo, horários e estado em modo fail-closed, preservando o estado serializado sem novo sorteio incompatível.

Detalhes formais de pesos, seed/nonce, compatibilidade, autoridade, idempotência, limites da política e matriz de testes estão em [`docs/ZU_OCCURRENCE_ORCHESTRATOR_V1.md`](docs/ZU_OCCURRENCE_ORCHESTRATOR_V1.md). A suíte direcionada legada/orquestrador passou com **48/48 testes**; a matriz E2E adicional de sincronização offline/online passou com **27/27**, cobrindo os cinco mundos, trem/comboio, snapshots e estado `active` sob o mesmo instante lógico.

---

## Modelo Econômico e Persistência

- **KRC** (Khaaos Run Coin) — moeda virtual exclusivamente interna, adquirida por atividades do jogo; não é criptomoeda, não tem paridade ou valor externo e não permite saque/resgate.
- **Bankhaoos** — representação de conta/saldo de jogo. Não é conta bancária, não cria endereço de depósito e não está conectada a instituição financeira.
- **Meta/recompensa de US$ 1.000.000** — conceito de campanha/lore, não garantia de prêmio ou investimento. Qualquer premiação fiduciária depende de financiamento comprovado, regras publicadas e aprovação jurídica, fiscal e operacional antes de divulgação como oferta real.
- **Forja do Armeiro** — marketplace de equipamentos e upgrades pagos em KRC.
- **Persistência seletiva**: conquistas do CIGKV não migram integralmente; apenas Tokens de Veterano, packs e os 1000 melhores pontuados recebem transferência parcial para W1/C1.
- **Zonas de extração de XP**: terminais no mapa que "salvam" progresso para o inventário War'I, desde que o jogador não seja eliminado antes.

> **Atenção de engenharia**: a economia atual é de jogo. A taxa fiduciária nominal de alistamento descrita na jornada oficial é um fluxo separado e não está habilitada. Antes de qualquer cobrança ou prêmio em valor real, são obrigatórios ledger imutável, atomicidade, idempotência, prevenção de fraude e revisão jurídica/fiscal/compliance. Consulte [`docs/INTERNAL_CURRENCY_AND_PAYMENTS.md`](docs/INTERNAL_CURRENCY_AND_PAYMENTS.md) e [`docs/STRIPE_BRAZIL_CHECKOUT.md`](docs/STRIPE_BRAZIL_CHECKOUT.md).

---

## Figuras de alistamento

O corpo não altera XP, dano nem saque. Sexo e origem são identidade visual. O kit de Zheers é o mesmo para todos: jaqueta olive, kevlar, máscara no peito, faca à direita de quem olha.

| Id | Nome | Sexo | Origem | Marca | Render |
|----|------|------|--------|-------|--------|
| kane | Idris Kane | Masculino | Afro-brasileiro | Queimadura no pescoço | `client/public/figures/kane.jpg` |
| puri | Yara Puri | Feminino | Indígena amazônica | Marca de nascença sob o olho | `client/public/figures/puri.jpg` |
| voss | Leandro Voss | Masculino | Levantina | Nariz quebrado | `client/public/figures/voss.jpg` |
| okada | Mei Okada | Feminino | Nikkei | Cicatriz na têmpora | `client/public/figures/okada.jpg` |
| hald | Soren Hald | Masculino | Norte-europeia | Sardas no nariz e nas maçãs | `client/public/figures/hald.jpg` |
| okonkwo | Nia Okonkwo | Feminino | África Ocidental | Heterocromia e diastema | `client/public/figures/okonkwo.jpg` |

Catálogo: [`shared/figures.ts`](shared/figures.ts). As seis placas são render 3D realista de estúdio, não ilustração. A malha riggada (GLB) ainda não está no repositório.

## Classe Especial

Os três agentes do console não entram na tabela de alistamento. O render segue o mesmo estúdio 3D. Catálogo: [`shared/special-class.ts`](shared/special-class.ts).

| Id | Nome | Posto | Origem | Marca | Placa |
|----|------|-------|--------|-------|-------|
| henricks | Henricks Hunterheads III | Marechal | Luso-brasileira | Cicatriz na sobrancelha | `client/public/agents/henricks.jpg` |
| krapulla | King Krapulla | Centralizador | Sul-asiática | Tinta abstrata no pescoço | `client/public/agents/krapulla.jpg` |
| uryan | Uryan Horks | Embaixadora | Andina | Queimadura na garganta | `client/public/agents/uryan.jpg` |

## Geometria dos corpos

Nove silhuetas, em metros, com a origem no chão. A estatura, o ombro e a cabeça desenham dezessete volumes. Só a cabeça classifica headshot. Tronco e membro usam o dano da arma. Origem, sexo e marca não somam XP. Catálogo: [`shared/body-geometry.ts`](shared/body-geometry.ts).

| Id | Estatura | Ombro | Cabeça |
|----|----------|-------|--------|
| kane | 1,88 m | 0,48 m | 0,24 m |
| puri | 1,68 m | 0,38 m | 0,22 m |
| voss | 1,82 m | 0,46 m | 0,23 m |
| okada | 1,62 m | 0,36 m | 0,21 m |
| hald | 1,90 m | 0,47 m | 0,24 m |
| okonkwo | 1,76 m | 0,40 m | 0,22 m |
| henricks | 1,84 m | 0,50 m | 0,24 m |
| krapulla | 1,78 m | 0,44 m | 0,23 m |
| uryan | 1,73 m | 0,38 m | 0,22 m |

A perna é 42,5% da estatura. Andar, trote e sprint usam a mesma lei: a cadência cai com a raiz da perna e o passo cresce com ela. Na referência de 1,78 m o sprint fica em 5,40 m/s. O slide parte dessa velocidade com atrito 0,62 para todos. O vault sem salto para no quadril. Origem e marca não mudam o passo.

A massa da silhueta parte de 76 kg em 1,78 m com ombro de 0,44 m e cresce com a estatura e com o quadrado do ombro. O kit soma 8 kg para todos. Os segmentos fecham nessa massa. O Froude do andar fica em 0,21 e o do sprint em 3,92, iguais nos nove: a marcha é dinamicamente a mesma. Abaixo de 0,50 os pés trocam no chão. Acima disso há fase no ar. A folga do pé no balanço é absoluta, então o corpo mais baixo dobra mais o joelho. Catálogo: [`shared/biomech.ts`](shared/biomech.ts).

---

## Arquitetura Técnica — Devs Ph.D

> **Métricas auditadas em 2026-11-12 (main `7e96ddf`):** o escopo de arquivos versionados `Unreal/**/*.cpp|*.h|*.hpp` contém 309 `.cpp`, 303 headers e 136.618 linhas combinadas. A contagem inclui todos esses arquivos rastreados sob `Unreal/**`; mudanças futuras devem manter esse escopo explícito.

### Visão Geral de Duas Camadas

O Khaaos Run opera em duas camadas complementares que se comunicam via HTTP REST e shared database:

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         CAMADA WEB (Node.js)                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────────────┐  │
│  │ React SPA │  │ Express 5│  │ WebSocket│  │ Economy Microservice    │  │
│  │ Vite+TS   │  │ API/REST │  │ RoomMgr  │  │ MonteCarlo / SpatialGrid│  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────────────────┘  │
│         │            │             │                    │                  │
│         └────────────┴─────────────┴────────────────────┘                 │
│                              │  PostgreSQL (Drizzle)                      │
└──────────────────────────────┼───────────────────────────────────────────┘
                               │
┌──────────────────────────────┼───────────────────────────────────────────┐
│                    CAMADA UE5 (C++ Dedicated Server)                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────────────┐  │
│  │ GameMode  │  │ GAS      │  │ Iris Net │  │ EOS (Auth/Lobby/Session) │  │
│  │ 100p BR  │  │ Abilities│  │ Relevancy│  │ Cloud Save / Matchmaking │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────────────────┘  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────────────┐  │
│  │ AntiCheat│  │ Pool+Sig │  │ HUD+Audio│  │ Production Config        │  │
│  │ 3-Strike │  │ Niagara  │  │ MetaSound│  │ RateLimit / DDoS / Mon   │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────────────────┘  │
│                              │  EconomyBridge (HTTP → Node.js)            │
└──────────────────────────────┴───────────────────────────────────────────┘
```

### Mapa de Código

| Caminho | Responsabilidade | Stack |
|---------|------------------|-------|
| `client/` | SPA React, telas, hooks, cliente WebSocket | React 18, TypeScript, Vite, Wouter, TanStack Query, Tailwind |
| `server/` | API HTTP, sessões OIDC, salas, simulação authoritative | Node.js, Express 5, `ws`, Passport, PostgreSQL |
| `shared/` | Schema Drizzle, tipos e contratos | Drizzle ORM, Zod |
| `game-runtime/` | Runtime JS isolado (simulação, replay, testes) | Node.js, Vite, `node:test` |
| `Unreal/KhaaosRun/` | **UE5.8 C++ — 19 subsistemas; 108 `.cpp` + 107 headers no checkout auditado** | Unreal Engine 5.8, C++20, GAS, Iris, EOS, Lyra; build pendente |
| `server/game/matchmaking-*.{js,py}` | Algoritmos de referência skill-based | JS / Python 3 |

### Diagrama de Fluxo

```mermaid
flowchart TB
  subgraph Web["Camada Web (Node.js)"]
    Browser[React SPA] -->|HTTPS + OIDC| API[Express API]
    Browser -->|WSS /ws| Rooms[RoomManager]
    API --> Auth[Passport OIDC]
    API --> DB[(PostgreSQL)]
    Rooms --> MM[MatchmakingService]
    Rooms --> Sim[Zone · Combat · Loot · Ranking]
  end

  subgraph UE5["Camada UE5 (C++ Dedicated Server)"]
    Clients[UE5 Clients] -->|Iris Replication| DS[Dedicated Server]
    DS --> GAS[Gameplay Ability System]
    DS --> EOS[EOS Lobby + Sessions]
    DS --> AC[Anti-Cheat Validator]
    DS -->|HTTP REST| EconBridge[EconomyBridge]
  end

  EconBridge -->|KRC / Transactions| API
  Sim --> DB
  DS --> Save[(EOS Cloud Save)]
```

O `RoomManager` (Node.js) é a fonte de verdade da partida live na camada web. O `KhaaosGameMode` (C++) é a fonte de verdade na camada UE5. A `EconomyBridge` conecta as duas camadas, delegando transações KRC ao microsserviço Node.js.

---

## Inventário de Sistemas UE5

Todos os sistemas abaixo estão implementados em C++20 no diretório `Unreal/KhaaosRun/Source/KhaaosRun/Game/`:

### 1. Game Core

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosGameMode** | .h + .cpp | 510 | GameMode BR 100p, zone shrinking, elimination, win condition |
| **KhaaosGameState** | .h + .cpp | 123 | Estado replicado da partida (phase, zone, alive count) |
| **KhaaosPlayerState** | .h + .cpp | 237 | Stats do jogador (kills, damage, KRC, rank, sequela) |
| **KhaaosAttributeSet** | .h + .cpp | 148 | GAS attributes: Health, Shield, Energy, Stamina, Speed |

### 2. Combat & Abilities (GAS)

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosAbilityComponent** | .h + .cpp | 232 | UAbilitySystemComponent wrapper com tag-based init |
| **KhaaosAbilitySet** | .h/.cpp | 228 | UPrimaryDataAsset com GiveAbilities/RemoveAbilities |
| **Movement Abilities** | 4 × .h/.cpp | 718 | Sprint, Jump, Slide, GrapplingHook — LocalPredicted |
| **Combat Abilities** | 5 × .h/.cpp | 803 | Shoot, Reload, Melee, Throw, Ultimate — ServerInitiated |
| **Defense Abilities** | 2 × .h/.cpp | 505 | Shield, Heal — ServerInitiated |
| **KhaaosProjectile** | .h + .cpp | 300 | Projectile replicado com pooled lifecycle |
| **KhaaosGameplayTags** | .h + .cpp | 416 | 60+ tags estáticas via FGameplayTag::RequestGameplayTag |
| **KhaaosGameplayEffects** | .h/.cpp | 795 | Factory: Cooldown, Cost, Buff, Debuff, HealOT, Damage, ZoneDamage |
| **KhaaosEffectApplier** | .h + .cpp | — | UGameInstanceSubsystem Apply/Remove/Query effects |

### 3. Input

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosInputConfig** | .h + .cpp | 439 | UPrimaryDataAsset: Native + Ability Input Actions |
| **KhaaosInputComponent** | .h + .cpp | — | UEnhancedInputComponent (padrão Lyra) |
| **KhaaosInputTags** | .h + .cpp | — | 15 IA_ references (Move/Look/Jump/Sprint/Slide/Shoot/etc.) |

### 4. Network & Replication

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosReplicationConfig** | .h + .cpp | 384 | Iris priorities, NetUpdateFrequency, push model |
| **KhaaosNetworkRelevancy** | .h + .cpp | 428 | Distance-based relevancy com hysteresis, dynamic throttling |
| **KhaaosNetMetrics** | .h + .cpp | 381 | RTT/loss/BW tracking, EMA smoothing, 150ms alert |
| **SpatialGrid** | .h + .cpp | 203 | Grid espacial para queries eficientes de proximidade |

### 5. EOS (Epic Online Services)

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosEOSManager** | .h + .cpp | 1.517 | Platform init + Auth (Login/Logout), Product/Sandbox/Deploy IDs |
| **KhaaosEOSLobby** | — | — | CreateLobby/JoinLobby/LeaveLobby/PromoteMember |
| **KhaaosEOSMatchmaking** | — | — | StartMatchmaking/CancelMatchmaking (Pool/Region/Skill) |
| **KhaaosEOSSession** | — | — | HostDedicatedServer/JoinSession/DestroySession/RegisterServer |
| **KhaaosCloudSave** | .h/.cpp | 1.403 | CloudStorage upload/download/delete, auto-save 120s |
| **KhaaosSaveSync** | — | — | ComputeDiff, MergeSaves (4 strategies), auto-sync on login |

### 6. AI & Load Testing

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosAIController** | .h + .cpp | 363 | AI bot controller para populate de partidas |
| **KhaaosLoadTestBot** | .h + .cpp | 887 | Bot com behavior profile, timed actions |
| **KhaaosLoadTestManager** | — | — | 100-bot wave spawning, metrics, JSON report |

### 7. World & VFX

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosSafeZone** | .h + .cpp | 324 | Shrinking zone com damage, phase, timer |
| **KhaaosPCGConfig** | .h + .cpp | 434 | 5 biomes PCG rules, DataTable-driven |
| **KhaaosVFXManager** | .h + .cpp | 623 | Niagara VFX subsystem com SignificanceManager |
| **KhaaosZoneAudio** | — | — | Warning loop, damage tick, phase advance, distance intensity |

### 8. Pooling & Optimization

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosActorPool** | .h + .cpp | 1.279 | GetPooledActor/ReturnToPool/WarmPool/DrainPool, max 500/class |
| **KhaaosSignificanceManager** | — | — | 5-level LOD (Critical→Insignificant), auto-disable tick |
| **KhaaosPooledProjectile** | — | — | Activate/Deactivate lifecycle, MaxLifetime, never Destroy |

### 9. Data & Blueprints

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosDataTables** | .h + .cpp | 511 | 5 DataTables com typed accessors |
| **KhaaosBlueprintRegistry** | .h + .cpp | 326 | 27 TSoftClassPtr, async LoadAll() |
| **KhaaosSaveGame** | .h + .cpp | 192 | Save game structure local |

### 10. HUD & Audio

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosHUD** | .h + .cpp | 1.107 | Widget orchestration, Show/Hide/Toggle scoreboard |
| **KhaaosHUDWidget** | — | — | UCommonActivatableWidget — bars, cooldowns, kill feed, crosshair |
| **KhaaosScoreboardWidget** | — | — | KDA entries, sort by Kills/Damage/Rank |
| **KhaaosMinimapWidget** | — | — | Player-centered, rotation, zone circle, WorldToMinimap |
| **KhaaosAudioManager** | .h/.cpp | 1.572 | 5 SoundClasses, 4 SoundMixes, Play3D/2D/Attached |
| **KhaaosAdaptiveMusic** | — | — | 7 states, intensity [0,1], crossfade, combat transitions |

### 11. Debug & Dev Tools

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosGameplayDebugger** | .h + .cpp | 1.244 | 5 IGameplayDebuggerCategory — Abilities, Relevancy, Pool, Zone, Net |
| **KhaaosDebugCommands** | — | — | 8 console commands (khaaos.debug.*), god mode, infinite ammo |

### 12. Economy Bridge

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **EconomyBridge** | .h + .cpp | 428 | HTTP REST client para Node.js Economy microservice (KRC, Bank, Loans) |

### 13. Anti-Cheat

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosAntiCheat** | .h + .cpp | 1.010 | ValidateMovement/Shot/Damage/ItemPickup, 3-strike auto-kick |
| **KhaaosMovementValidator** | — | — | Circular buffer 120 samples, speed/teleport/fly hack detection |

### 14. Loot

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosLootPickup** | .h + .cpp | 148 | Loot pickup replicado com rarity, context-sensitive interaction |

### 15. Launch Readiness & Production

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosServerConfig** | .h + .cpp | 932 | Server/Network/Performance config, CLI+INI overrides |
| **KhaaosProductionConfig** | .h + .cpp | 2.252 | Feature flags + production lockdown |
| **KhaaosRateLimiter** | — | — | 60/min + 10/s + burst 5, per-IP + per-player |
| **KhaaosDDoSProtection** | — | — | 50/s global, 5/IP, auto-block 30min |
| **KhaaosMonitorDashboard** | — | — | Server/Game/Security metrics, 5s collection |
| **KhaaosLaunchChecklist** | — | — | 14 checks de pre-launch no código UE5; execução/aceite dependem do build |

### 16. Player Experience — Graphics & Characters

| Sistema | Arquivos | Linhas | Descrição |
|---------|----------|--------|-----------|
| **KhaaosGraphicsPresetSubsystem** | .h + .cpp | 408 | 5 quality presets (Low→PhD), auto GPU VRAM detection, DLSS/FSR/XeSS/TSR upscaler, console command application |
| **KhaaosDynamicResolution** | .h + .cpp | 291 | GPU-time dynamic resolution scaling, 4 modes (Off/Conservative/Aggressive/Adaptive), 8-frame moving average, hysteresis with separate scale up/down speeds |
| **KhaaosMaterialOptimizer** | .h + .cpp | 227 | Texture streaming budget (9 groups), batch MID parameter updates, distant material optimization (emissive→0, mip bias, normal disable) |
| **KhaaosSpeciesLODManager** | .h + .cpp | 340 | Per-species skeletal mesh LOD (5 levels: LOD0-LOD4), distance + screen-size thresholds, morph/emissive/VFX/bone count disable per LOD level |
| **KhaaosPostProcessManager** | .h + .cpp | 390 | Species-specific post-process effects pipeline, 9 effect types (Bloom/CA/DoF/Distortion/MotionBlur/ColorGrading/Vignette/ScreenFade/Custom), fade blending, GPU budget optimizer |
| **KhaaosCharacterCustomizer** | .h + .cpp | 280 | Morph targets (5 categories) + color channels (5 channels), 6 species-specific presets (9 morphs each), JSON serialization |
| **KhaaosAnimationBlendManager** | .h + .cpp | 410 | Physics-driven animation per species, 8 physics parts (Tail/Wings/Crystal/GillPulse/CyberLimb/EarBounce/Membrane/None), spring-damper simulation, gameplay event reactions |
| **KhaaosAccessorySocketSystem** | .h + .cpp | 283 | Socket-based cosmetic attachment with instanced meshes, draw call optimization, first-person visibility toggle |
| **KhaaosSkinSystem** | .h + .cpp | — | Skin rarity pipeline (COMUM→MITICO), material/mesh/VFX overrides, cosmetic loadout (8 slots), shop ownership |
| **KhaaosCosmeticValidator** | .h + .cpp | 340 | Server-side loadout validation, 8 result types, anti-cheat rate limiting (10 failures/300s → flag), species compatibility, battle pass tier checks |
| **KhaaosGraphicsBenchmarkCommandlet** | .h + .cpp | 320 | Headless CI/CD benchmark (8 suites), validates presets/LOD/post-process/materials/DRS/cosmetics/customizer/animation |

### Módulos UE5 no Build.cs

```
Public:  Core, CoreUObject, Engine, InputCore, EnhancedInput,
         GameplayAbilities, GameplayTags, GameplayTasks, Niagara,
         NavigationSystem, AIModule, StateTreeModule,
         SignificanceManager, Iris, NetCore,
         OnlineSubsystem, OnlineSubsystemUtils,
         ModularGameplay, ModularGameplayActors, CommonUI, UIExtension,
         OnlineServicesInterface

Private: GameFeatures, LyraGame, PCG, Metasound, AudioMixer,
         Chaos, PhysicsCore, EOSIntegrationKit

Editor:  UnrealEd, EditorFramework, KhaaosRunEditor
```

---

## CI/CD e Automação

### Workflows GitHub Actions

| Workflow | Arquivo | Trigger | Função |
|----------|---------|---------|--------|
| **CI** | `ci.yml` | Push/PR | Lint, typecheck, unit tests, game-runtime tests, Docker build, UE5 C++ validation, economy integrity, security scan |
| **UE5 Build** | `ue5-build.yml` | Push Source/Config | Validate .uproject, generate project files, build server target, package, Docker push |
| **EOS Integration** | `eos-integration.yml` | Push EOS/Save/AntiCheat | Validate EOS config (3 regions), C++ implementation audit, auth smoke test, region connectivity |
| **Economy Validation** | `economy-validation.yml` | Push Economy | Ledger integrity audit (15 tx types, SHA256, escrow), Compliance (KYC/AML/BCB/IRPF), bridge validation, world progression gates |
| **Deploy** | `deploy.yml` | Push main + manual | Pre-deploy validation, build Docker images, deploy staging (Render) / production (3 regions), health checks, notifications |
| **Marshal Console Load** | `marshal-console-load.yml` | Every PR + manual | 400 overview reads + 100 council simulations + 40 SSE streams; latency assertions and 30-day artifact |
| **Stress Test** | `stress-test.yml` | Manual + weekly | 100/500/1000/2000 bot profiles, ramp-up strategies, region targeting, Prometheus push, JSON reporting |
| **Release** | `release.yml` | Tag v* + manual | Version + changelog, build all artifacts, Docker images (server + UE5), GitHub Release, notifications |
| **PR Checks** | `pr-checks.yml` | PR events | Auto-label by path, size classification, conventional commits validation, changed files summary |
| **Configure Staging DB** | `configure-staging-database.yml` | Manual, main + confirmação | Configuração controlada do banco PostgreSQL de staging |
| **Dev Coordination** | `dev-coordination.yml` | Eventos de PR/issues | Coordenação e sinais de colaboração entre branches |
| **PR Automation** | `pr-automation.yml` | PR events | Checklist, labels e validações auxiliares de PR |
| **UE5 CD** | `ue5-cd.yml` | Push/PR com paths de app/UE5 | Verificação e entrega da imagem da aplicação |
| **UE5 CI** | `ue5-ci.yml` | Push/PR com paths UE5 | Estrutura `.uproject`, headers, naming, LFS e regras UE5 |
| **UE5 Headless Compile** | `ue5-headless-compile.yml` | Push específico + manual | Build `KhaaosRunEditor`, teste de serialização e POST real do `FHttpModule` a mock loopback com retry 503→202; depende de runner UE5.8 |
| **UE5 Dedicated Server Build** | `ue5-server-build.yml` | Push main em `Unreal/**` + manual | Build Linux dedicado e publicação opcional no GHCR |
| **Auto Merge PR 48** | `Auto Merge PR 48` | Workflow histórico | Automação específica mantida no checkout; não contar como gate de produto |

**Inventário auditado em 2026-10-26:** 16 arquivos em `.github/workflows/`. A presença de um workflow significa automação versionada, não execução bem-sucedida nem aceite de staging/produção. O CI principal executa `test:official` e `test:postgres`, mas ainda não chama `npm run test:coverage` nem publica `coverage/`.

### Automação de Push/PR

- **`scripts/khaaos_workflow.sh`** — automação completa: stage → commit → rebase main → push → create PR (draft/ready, com reviewers)
- **`scripts/khaaos_auto_push.sh`** — referência histórica; o arquivo não está presente no checkout atual
- Opera em branch dedicada, **NUNCA** diretamente na `main`; a convenção atual também usa prefixes `fix/` e `docs/`
- Rebase automático da `main` antes de cada push (sync com outros Devs)

### Labels Automáticas

Configuradas em `.github/labeler.yml`: `ue5`, `cpp`, `gameplay`, `economy`, `ai`, `client`, `ci-cd`, `tests`, `docs`

### Histórico de PRs

| PR | Branch | Status | Sistemas |
|----|--------|--------|----------|
| #1 | feat/e2e-hardening | MERGED | Matchmaking unit tests + import guard |
| #2 | feat/ue5-phd-foundation | MERGED | UE5.8 project structure + C++ headers |
| #3 | feat/e2e-core-validation | MERGED | Core path validation (match→lobby→ELO) |
| #4 | feat/pr4-lag-spatial-e2e | MERGED | Lag compensation + spatial grid e2e |
| #5 | feat/ue5-cicd-automation | MERGED | CI/CD pipelines, PR automation, dev coordination |
| #6 | feat/pr5-economy-procgen-e2e | MERGED | Economy price discovery + seeded procgen |
| #7 | feat/render-cicd | MERGED | Deploy verified commits to Render |
| #8 | feat/full-pipeline-e2e | MERGED | Full pipeline narrative (match→combat→rank→economy) |
| #9 | feat/ue5-cpp-implementations | MERGED | C++ implementations for all game systems |
| #10 | fix/ue5-server-docker | MERGED | Fix UE5 server Docker build |
| #11 | feat/ue5-assets-gameplaytags | MERGED | GameplayTags (60+), Niagara VFX, PCG, Blueprints, DataTables |
| #12 | feat/ue5-abilities-replication | MERGED | UGameplayAbility subclasses + Iris replication hardening |
| #13 | feat/ue5-ge-input-eos-pooling | MERGED | GameplayEffects, Enhanced Input, EOS Integration, Actor Pooling |
| #14 | feat/ue5-debugger-saveui-audio | MERGED | Gameplay Debugger, EOS Cloud Save, CommonUI HUD, MetaSound Audio |
| #15 | feat/ue5-server-load-anticheat-launch | MERGED | Dedicated Server, Load Test, Anti-Cheat, Launch Readiness |

O quadro acima é um histórico parcial dos primeiros PRs e não é um inventário completo. Em 2026-10-26, o snapshot registrava **97 PRs mesclados** e **4 abertos**; aquela lista de PRs abertos (#102, #111, #112 e #113) é histórica, não um retrato atual. No snapshot de 2026-11-12, após a mesclagem da PR #372, o GitHub registra **356 PRs mesclados**.

---

## Infraestrutura de Produção

### Docker — Dedicated Server

Compose canônico: `Unreal/KhaaosRun/Build/docker-compose.yml` (5 serviços, 1 rede, 6 volumes nomeados). O arquivo `docker-compose.test.yml` na raiz é destinado aos testes.

```yaml
# docker-compose.yml
services:
  ue5-server:     # UE5.8 Linux dedicated (5GB runtime, non-root, healthcheck)
  economy-api:    # Node.js Economy microservice
  redis:          # Session cache + rate limiting
  prometheus:     # Metrics collection
  grafana:        # Monitoring dashboards
```

- **Dockerfile**: `Unreal/KhaaosRun/Build/Dockerfile`, multi-stage (50 GB builder → 5 GB runtime), non-root, healthcheck
- **docker-compose.yml**: `Unreal/KhaaosRun/Build/docker-compose.yml` — Dedicated Server + Economy API + Redis + Prometheus + Grafana
- **GHCR**: Imagens publicadas no GitHub Container Registry

### Segurança em Produção

| Camada | Implementação | Parâmetros |
|--------|---------------|-----------|
| **Rate Limiting** | KhaaosRateLimiter | 60/min, 10/s, burst 5 (per-IP + per-player) |
| **DDoS Protection** | KhaaosDDoSProtection | 50/s global, 5/IP, auto-block 30 min |
| **Anti-Cheat** | KhaaosAntiCheat + MovementValidator | 3-strike auto-kick, circular buffer 120 samples |
| **Network** | Iris + Relevancy + Metrics | Distance-based, hysteresis, 150 ms alert |
| **Authentication** | EOS Auth + HMAC WS tokens | OIDC sessions, signed subprotocol |
| **Monitoring** | KhaaosMonitorDashboard | Server/Game/Security metrics, 5 s collection |

### Launch Checklist (14 checks)

8 **Critical**: Server build, Anti-Cheat active, Rate Limiter, DDoS, EOS Auth, DB migrations, SSL/TLS, Healthcheck
6 **Warning**: Monitoring dashboard, Backup strategy, Log aggregation, CDN, Feature flags, Load test pass

---

## Fluxo de uma Partida

Documentado em detalhe em [`docs/E2E_BATTLE_FLOW.md`](docs/E2E_BATTLE_FLOW.md):

1. Autenticação OIDC → estatísticas e conta bancária inicializadas.
2. Cliente obtém token WebSocket de curta duração (`GET /api/auth/ws-token`).
3. `BattleRoomProvider` mantém conexão compartilhada; identidade derivada exclusivamente do token assinado.
4. Entrada na fila (`queue`) → matchmaking por modo/rating → lobby.
5. Host controla readiness, convites e countdown.
6. Em partida o cliente envia **intenções** (posição, ataque, pickup); o servidor é authoritative para saúde, dano, loot e eliminação.
7. Zone ticks, combate, lag compensation e spatial grid executados no servidor.
8. `RankingService` persiste placement, rating/ELO, XP e patente.

### Fluxo UE5 Dedicated Server

1. Client → EOS Auth → Login → Session Token
2. EOS Matchmaking → Pool (Region/Skill) → Lobby
3. Lobby → Ready → KhaaosGameMode::StartMatch()
4. Iris Replication → State sync (LocalPredicted + ServerInitiated)
5. Gameplay Abilities → Combat loop (Shoot/Melee/Reload/Ultimate)
6. KhaaosAntiCheat → ValidateMovement/Shot/Damage cada tick
7. KhaaosSafeZone → Phase advance → Zone damage
8. Elimination → KhaaosGameState update → Kill feed
9. Match end → RankingService → EOS Cloud Save → EconomyBridge (KRC)

---

## Modelo de Dados

Fonte canônica: `shared/schema.ts`.

- `users` — identidade OIDC
- `player_stats` — patente, XP, saúde/energia, eliminações
- `bank_accounts`, `transactions`, `loans` — economia de jogo
- `items` — inventário, raridade, durabilidade, stats JSON
- `zone_sessions`, `loot_items` — estado de zona e pickups
- `eliminations` — eventos de eliminação
- `match_results` — placement, kills, dano, rating, XP

Mudanças no schema devem gerar uma migration revisável com `npm run db:generate`; aplique somente migrations commitadas com `npm run db:migrate` e `DATABASE_URL` definido. O CI valida as migrations contra um PostgreSQL efêmero criado do zero. O deploy normal não altera o schema; `RUN_DB_MIGRATIONS=true` é um opt-in temporário para procedimento controlado e deve voltar a `false` após a aplicação.

---

## Autenticação e Limites de Confiança

- **Sessão HTTP**: cookie `httpOnly` + `secure`, store PostgreSQL, renovação OIDC.
- **WebSocket**: token HMAC-SHA256 (finalidade `khaaos-websocket`, TTL 60 s) enviado como subprotocolo. Identidade = `sub` assinado; mensagens do cliente não podem forjá-la.
- **EOS Auth**: Epic Online Services Login/Logout com Product/Sandbox/Deployment IDs configurados.
- **Operadores de zona**: allowlist `ZONE_OPERATOR_IDS` (deny-by-default).
- Toda mutação de recurso verifica ownership no servidor.

Detalhes: [`docs/REALTIME_AUTH.md`](docs/REALTIME_AUTH.md).

---

## API e WebSocket

| Grupo | Exemplos | Propósito |
|-------|----------|-----------|
| Auth | `/api/auth/user`, `/api/auth/ws-token` | Sessão e token WS |
| Player | `/api/player/me`, `/api/player/daily` | Perfil e estado |
| Bank / Loans | `/api/bank/*`, `/api/loans/*` | Economia |
| Inventory / Loot | `/api/items/*`, `/api/loot/*` | Inventário e pickups |
| Zone | `/api/zone/status`, `/api/zone/start` | Operação de zona |
| Rooms / Matchmaking | `/api/rooms/*`, `/api/matchmaking/*`, WS `/ws` | Multiplayer |
| Ranking | `/api/ranking/*` | Leaderboard e histórico |

Protocolo WS: JSON com discriminador `type`. Contrato vivo em `server/game/RoomManager.ts` + `client/src/hooks/use-battle-room.ts`.

O reconnect legado envia `{"type":"resume","roomId":"..."}` e recebe `welcome`, `room_state` e, durante partidas, `packback_ready`. O reconnect incremental pode enviar `lastSeq` no mesmo comando. O servidor responde com `room_event` para os eventos ainda presentes na janela bounded e encerra com `room_replay_complete`. O cliente confirma progresso com `{"type":"room_ack","roomId":"...","seq":N}`. Quando a sequência solicitada saiu da janela, envia `room_state` e marca `snapshotRequired: true`. O cursor é por sala e não substitui o ownership/fencing do nó autoritativo.

O buffer está em [`server/game/RoomEventReplay.ts`](server/game/RoomEventReplay.ts). A integração e o smoke test de dois processos estão cobertos por [`tests/official/room-manager-zu.test.ts`](tests/official/room-manager-zu.test.ts) e [`tests/official/room-replay-multiprocess.test.ts`](tests/official/room-replay-multiprocess.test.ts). O plano de trabalho das issues #55 e #56 está em [`docs/ISSUES_55_56_ROADMAP.md`](docs/ISSUES_55_56_ROADMAP.md).

---

## Desenvolvimento Local

### Pré-requisitos comuns
O CI principal usa Node.js 20; `package.json` ainda não declara `engines`. A aplicação web requer PostgreSQL acessível. Configure valores locais em `.env` (não versionar segredos) e revise `.env.example`: ele contém placeholders e defaults de produção, não deve ser copiado sem revisão.

### Web/API (Node.js)

```bash
npm ci
npm run check
npm run db:migrate   # DATABASE_URL deve apontar para o PostgreSQL local
npm run dev          # PORT ou 5000
```

Configure `DATABASE_URL`. Para autenticação Replit, configure também `SESSION_SECRET` e `REPL_ID`; `WS_TOKEN_SECRET` é opcional quando `SESSION_SECRET` está definido (o código usa fallback). A autenticação depende da configuração OIDC/Replit correspondente.

### Game runtime (projeto independente)
O diretório `game-runtime/` tem manifest e lockfile próprios. Para desenvolver ou testar esse componente:

```bash
npm ci --prefix game-runtime
npm --prefix game-runtime run dev
npm --prefix game-runtime test
```

Modos com PostgreSQL/Redis e testes contra adapters reais exigem configuração adicional; veja [game-runtime/README.md](game-runtime/README.md). O runtime não é iniciado por `npm run dev` da aplicação raiz.

### UE5 Dedicated Server

```bash
# Build do servidor dedicado Linux
bash scripts/build-server.sh --release

# Build com Docker
bash scripts/build-server.sh --docker

# Debug build
bash scripts/build-server.sh --debug
```

Requer: UE5.8 Editor instalado, Linux target, 50 GB+ SDK. O script aceita `UE5_PATH=/caminho` ou `--ue5=/caminho`; ele valida a instalação antes de compilar.

### Verificação

```bash
npm run test:official
npm run test:game
npm run verify:all

# Fluxo local de resume/replay, sem PostgreSQL real
DATABASE_URL=postgres://test:test@127.0.0.1:5432/khaaos_test \
WS_TOKEN_SECRET=test-room-manager-key-32-bytes \
node --import tsx --test \
  tests/official/room-manager-zu.test.ts \
  tests/official/room-event-replay.test.ts \
  tests/official/room-replay-multiprocess.test.ts
```

Para validar o cenário multi-worker da issue #55 contra Redis real, inicie um Redis local efêmero e execute o teste opt-in. O teste cria dois processos Node com `NODE_ID` distintos, confirma descoberta remota, encerra o worker A, aguarda a expiração do lease de 30 segundos e verifica a reassunção pelo worker B com fence `2`.

```bash
redis-server --port 56379 --save '' --appendonly no --daemonize yes
REDIS_URL=redis://127.0.0.1:56379 npm run test:redis:issue55
redis-cli -p 56379 shutdown nosave
```

O namespace Redis é UUID por execução e o teste falha se algum worker não estiver usando um cliente Redis conectado. Sem `REDIS_URL`, o teste é marcado como skip para manter a suíte padrão independente de infraestrutura externa.

---

## Validação TypeScript e Integridade Estrutural

O gate de tipos da camada Web/API foi executado após uma instalação limpa pelo lockfile:

```bash
npm ci
npm run check
```

**Resultado:** ✅ `tsc` concluído sem erros.

| Componente | Versão validada | Papel no gate |
|------------|-----------------|---------------|
| TypeScript | `5.6.3` | Compilação estática sem emissão (`noEmit`) |
| `@types/node` | `20.19.27` | Tipos do runtime Node.js e APIs de servidor |
| Vite | `7.3.7` | Tipos `vite/client` e integração do bundler |

As correções estruturais que desbloquearam o gate incluíram:

- imports explícitos para as rotas do Marshal Console e para `canUseItemOutsideMatch`;
- validação e leitura do header `Idempotency-Key`;
- remoção de parsing duplicado e correção de escopos `input` nas rotas financeiras;
- conversão explícita de valores monetários antes de operações aritméticas;
- declaração de `userId` na rota de pagamento de empréstimo;
- alinhamento do contrato de transferência entre API e storage (`fbm | bonus`);
- implementação dos métodos de empréstimo exigidos por `IStorage`.

Esse resultado comprova a integridade estática da camada TypeScript. Não equivale a aceite de staging, build UE5, execução de banco PostgreSQL ou go-live; esses gates permanecem separados e rastreados no [`docs/README_AUDIT_ROADMAP.md`](docs/README_AUDIT_ROADMAP.md).

---

## Qualidade e Validação

Os workflows em `.github/workflows/` são acionados por push/PR conforme filtros de branch e `paths`; alterações apenas em `docs/**`, `*.md` e `attached_assets/**` são ignoradas pelo CI principal. A auditoria separa três níveis: teste local reproduzível, gate automatizado e aceite operacional com infraestrutura/credenciais reais.

### Pipeline Web

- Typecheck + build da aplicação principal
- Vite separa React, Radix, TanStack Query, ícones, schema, catálogos e módulos eager em chunks nomeados; a validação rejeita chunks client JavaScript acima de 500 kB
- Testes oficiais HTTP/auth/storage/WebSocket/matchmaking
- Testes de persistência PostgreSQL com `TEST_DATABASE_URL` no job de CI
- Build + testes + stress do `game-runtime/`
- Docker build do servidor Node e publicação condicionada ao push em `main`

### Pipeline UE5

- Validação da estrutura do projeto `.uproject`
- Checagem de headers C++ (compilabilidade sintática)
- Convenções de nomenclatura (ue5-style-guide)
- Git LFS tracking configuration
- Detecção de merge conflicts
- Security scan (secret scanning, push protection)
- Auto-label por caminho de arquivo
- Validação de conventional commits
- Review checklist UE5
- Detecção de sobreposição com PRs de outros Devs

### Smoke HTTP de telemetria Unreal → mock

O workflow `ue5-headless-compile.yml` inicia um mock Python limitado a `127.0.0.1`, executa o Automation Test `Khaaos.Telemetry.HttpTransportIntegration` no `UnrealEditor-Cmd` e verifica a captura. O cenário do mock devolve `503` na primeira tentativa e `202` na segunda; o verificador exige o mesmo corpo e `Idempotency-Key` nas duas, schema `1`, autorização de teste válida, um evento e ausência do EOS ID bruto. A resposta 2xx também precisa ser observada pelo callback assíncrono do pipeline.

Para validar somente o servidor mock e o contrato de captura sem instalar Unreal:

```sh
python3 -m unittest tests.python.test_telemetry_mock_backend -v
```

Para executar o smoke end-to-end localmente, compile primeiro o target Editor com UE 5.8 e defina `UE5_INSTALL_DIR`. Use apenas o token sintético abaixo; não passe credenciais de produção:

```sh
set -euo pipefail
: "${UE5_INSTALL_DIR:?Defina o diretório do Unreal Engine 5.8}"
MOCK_DIR="$(mktemp -d)"
export KHAAOS_TELEMETRY_TOKEN="telemetry-integration-test-token"
export KHAAOS_TELEMETRY_MOCK_CAPTURE_FILE="$MOCK_DIR/capture.json"
export KHAAOS_TELEMETRY_MOCK_READY_FILE="$MOCK_DIR/ready.json"
export KHAAOS_TELEMETRY_MOCK_SCENARIO="retry-once"

python3 scripts/telemetry_mock_backend.py > "$MOCK_DIR/server.log" 2>&1 &
MOCK_PID=$!
trap 'kill "$MOCK_PID" 2>/dev/null || true; rm -rf "$MOCK_DIR"' EXIT
for _ in $(seq 1 50); do
  [ -s "$KHAAOS_TELEMETRY_MOCK_READY_FILE" ] && break
  sleep 0.2
done
export KHAAOS_TELEMETRY_TEST_URL="$(python3 -c 'import json,os; print(json.load(open(os.environ["KHAAOS_TELEMETRY_MOCK_READY_FILE"]))["url"])')"

mkdir -p Unreal/KhaaosRun/Saved/AutomationReports
"$UE5_INSTALL_DIR/Engine/Binaries/Linux/UnrealEditor-Cmd" \
  Unreal/KhaaosRun/KhaaosRun.uproject \
  -NullRHI -unattended -nopause -nosplash \
  -ExecCmds="Automation RunTest Khaaos.Telemetry.HttpTransportIntegration" \
  -TestExit="Automation Test Queue Empty" \
  -ReportExportPath="Unreal/KhaaosRun/Saved/AutomationReports" -log
python3 scripts/verify_telemetry_mock_capture.py "$KHAAOS_TELEMETRY_MOCK_CAPTURE_FILE"
```

O HTTP sem TLS e o bypass do requisito de dedicated server existem somente no caminho explícito `WITH_DEV_AUTOMATION_TESTS`, que recusa endpoints fora de `http://127.0.0.1:<porta>`. Builds de produção continuam exigindo HTTPS e dedicated server. O mock valida o contrato de transporte, não substitui uma rota backend real: a auditoria ainda não encontrou endpoint de ingestão de telemetria implementado no backend. O workflow publica o relatório Unreal e a captura sanitizada como artifacts; execução automática exige runner self-hosted com UE 5.8 e labels configuradas no workflow. Como o job executa código do checkout, configure runner efêmero/restrito, sem segredos de produção, e não use host persistente compartilhado para branches não confiáveis.

**Limitações do gate atual:** `npm run test:coverage` gera cobertura localmente, mas ainda não é executado nem publicado como artefato pelo CI. O passo ESLint do workflow principal usa `|| true`, portanto o typecheck é bloqueante, mas o lint não é. Os workflows de compilação UE5 exigem runner self-hosted/UE5.8 ou infraestrutura equivalente; sua existência não comprova build executado.

### Auditoria UE5 e intake visual — 2026-10-27

- `node scripts/verify_ue5_build_readiness.mjs`: **0 violações** de `KHAAOSRUN_API` após corrigir 15 headers que usavam `KHAOSRUN_API`.
- `python3 scripts/build/generate_world_asset_packages.py`: **5/5 pacotes source** gerados em `Unreal/KhaaosRun/Content/Maps/{CIGKV,Barburhen,Priadus,Ckesalth,Arukheea}`.
- Cada pacote contém OBJ, glTF, contrato `.umap.json`, `MapPoints.csv`, `WorldConfig.csv` e SVG top-down. Esses arquivos são intake auditável; não são substitutos de `.uasset`/`.umap` cozidos.
- Os módulos de personagem já possuem anatomia procedural, materiais PBR/pele, blendshapes faciais, mãos articuladas, LOD, reação de impacto, corrida, crouch, slide, DBNO e morte direcional; a geração procedural de texturas agora usa PRNG estável para manter a aparência consistente entre reloads/clientes.
- `npm run test:game` e `npm run verify:all` devem ser executados após `npm ci --prefix game-runtime`; o ambiente sem UnrealEditor não comprova compilação UBT nem import final.

Baseline de cobertura: [`docs/TEST_COVERAGE_BASELINE.md`](docs/TEST_COVERAGE_BASELINE.md).

---

## Snapshot Histórico de Auditoria do Desenvolvimento — 2026-10-27

Este é um registro histórico do checkout e do GitHub em 2026-10-27, não o estado atual nem uma promessa de produção. Para métricas atuais, consulte o banner e a tabela de Status do Projeto acima:

| Evidência | Resultado | Interpretação |
|-----------|-----------|---------------|
| `npm run check` | ✅ PASS | TypeScript sem erros no checkout auditado |
| `npm run test:official` | ✅ 337 pass · 2 skip · 0 fail | Suíte oficial passa; os skips dependem de PostgreSQL/serviços externos |
| `npm run verify:all` | ✅ 7/7 gates | Inclui instalação do runtime pelo lockfile, app, UE5 logic, runtime build e coverage; não substitui build UE5 real |
| Personagens/movimento | ✅ 52 testes focados | Anatomia procedural, PBR/pele, blendshapes, mãos articuladas, LOD, corrida, crouch, slide, DBNO, impacto e morte direcional |
| UE5 macro preflight | ✅ 0 violações | 15 headers corrigidos de `KHAOSRUN_API` para `KHAAOSRUN_API` |
| Pacotes visuais | ✅ 5/5 intake packages | OBJ/glTF/umap-contract/DataTables/SVG gerados; import/cook final ainda depende de UE5.8 |
| GitHub | 🟡 97 PRs mesclados · 4 abertos | PRs #102, #111, #112 e #113 permanecem fora da base `main` até merge |

Naquela fotografia, os PRs abertos representavam desenvolvimento em andamento: WebSocket/README (#102), observabilidade distribuída (#111), preflight/build UE5.8 (#112) e staging com PostgreSQL/Redis (#113). A lista descreve o estado da data do snapshot; não deve ser usada como estado atual desses PRs.

---

## Build e Implantação

### Web

- **Replit Autoscale**: `npm run build` → `node ./dist/index.mjs`
- **Render**: Blueprint `render.yaml` + Deploy Hook (opt-in via `RENDER_DEPLOY_ENABLED`)

### UE5 Dedicated Server

- **Docker**: `docker compose -f Unreal/KhaaosRun/Build/docker-compose.yml up` — UE5 server + Economy API + Redis + Prometheus + Grafana
- **GHCR**: `ue5-server-build.yml` é disparado em push para `main` com mudanças em `Unreal/**` ou manualmente; publicação depende do runner e das permissões do workflow
- **Trivy**: Vulnerability scanning no container antes do deploy

Guia completo: [`docs/RENDER_DEPLOYMENT.md`](docs/RENDER_DEPLOYMENT.md).

---

## Autenticação no Render

A documentação oficial do Replit Auth não confirma suporte a hosting externo em Render. O callback gerado pelo código não comprova que o issuer autorize `onrender.com`; valide login, callback, cookie e logout em staging antes de migrar usuários ou tráfego. Veja [`docs/REPLIT_AUTH_RENDER_COMPATIBILITY.md`](docs/REPLIT_AUTH_RENDER_COMPATIBILITY.md).

---

## Limitações Conhecidas e Notas de Engenharia

- **Build UE5 não compilado**: Todo o C++ está implementado mas não foi compilado — requer UE5.8 Editor + Linux SDK (50 GB+).
- **Sem assets cozidos no Unreal**: Os cinco mundos agora têm pacotes source de intake e contratos visuais versionados; mapas jogáveis, `.uasset`/`.umap`, materiais Niagara finais e cook ainda exigem UE5.8 Editor/runner.
- **EAC sem aceite operacional**: Há integração e validações versionadas, mas o binário/SDK da Epic e a execução em servidor compilado ainda são necessários.
- **Economia sem aceite para valor real**: Há ledger e regras versionados, mas não habilitar valor real até auditoria imutável, teste de atomicidade, compliance review e aceite operacional.
- **Aceite operacional do monitoring**: ownership/fencing e relay cross-replica já usam Redis em `KR_DISTRIBUTED=1`; o overlay Prometheus/Grafana/Alertmanager e os exporters estão versionados em `monitoring/`, mas o go-live ainda exige executar a stack de staging com duas ou mais réplicas e validar os canais reais do Alertmanager.
- **Persistência multi-mundo**: CIGKV → W1–W4 e protocolos Zu permanecem em design; implementação concentra-se no CIGKV.
- **Coverage instrumentado**: c8 configurado para `client/src`, `server` e `shared`, com relatório completo atual de 27,46% de linhas, 68,45% de branches e 48,58% de funções; a suíte browser ainda é incompleta.
- **Webhook secrets placeholder**: DISCORD_WEBHOOK_URL e SLACK_WEBHOOK_URL configurados como placeholder — necessitam URLs reais.

---

## Roadmap Go Live

### Fase 0 — Compilação & Validação (Semanas 1–3) 🟡 ARTEFATOS IMPLEMENTADOS; ACEITE PENDENTE

> Nesta tabela, `✅` significa que o artefato ou a lógica está versionado. Não significa que o critério operacional foi aceito. O aceite exige a evidência indicada na coluna “Critério de Aceite”.

| # | Tarefa | Prioridade | Critério de Aceite | Status |
|---|--------|------------|-------------------|--------|
| 0.1 | Instalar UE5.8 Editor + Linux Dedicated Server SDK | P0 | Build completo sem erros | ✅ Scripts criados |
| 0.2 | Compilar projeto KhaaosRun.uproject em Development/Linux | P0 | Zero erros de compilação | ⏳ Requer UE5.8 SDK |
| 0.3 | Configurar webhooks reais Discord/Slack | P0 | Alertas chegando nos canais | 🟡 `scripts/configure_webhooks_v2.sh` versionado; URLs/execução pendentes |
| 0.4 | Build Docker multi-stage — imagem GHCR <5 GB | P1 | `docker compose -f Unreal/KhaaosRun/Build/docker-compose.yml up` funcional | 🟡 Artefatos versionados; build pendente |
| 0.5 | Validação Anti-Cheat: movement hack, speed hack, teleport | P0 | 3-strike kick em <2s | ✅ Implementado |
| 0.6 | Rodar KhaaosLoadTestManager com 100 bots local | P0 | JSON report: 0 crashes, <100ms RTT | ✅ Código implementado |

### Fase 1 — Primeiro Mapa Jogável (Semanas 4–7) 🟡 CÓDIGO/DADOS IMPLEMENTADOS; ASSETS E ACEITE PENDENTES

| # | Tarefa | Prioridade | Critério de Aceite | Status |
|---|--------|------------|-------------------|--------|
| 1.1 | Criar mapa CIGKV (Khaaos Ville) no Unreal Editor | P0 | Mapa carrega, 50 spawn points, ZEX positions | 🟡 Código/MapData versionados; assets e execução UE5 pendentes |
| 1.2 | Implementar Zone shrinking (4 phases: Clear→Rain→Fog→Storm) | P0 | Zone timer + phase advance funcionais | ✅ Implementado |
| 1.3 | Integrar KhaaosSafeZone com mapa real | P0 | Zone timer + phase advance funcionais | ✅ Implementado |
| 1.4 | Loot spawner no mapa (KhaaosLootPickup placement) | P1 | 60+ loot points com rarity distribuída | 🟡 Regras/dados versionados; mapa jogável pendente |
| 1.5 | Protocolo Zu cinematográfico (3 variantes: cinto/saltar/máscara) | P1 | Decisão → dano/posicionamento | ✅ Implementado |
| 1.6 | Dedo-duro (inactivity punishment: rats/mosquitoes/locusts/seagulls) | P1 | Punishment system funcional | ✅ Implementado |

### Fase 2 — EOS Live + Matchmaking (Semanas 8–10) 🟡 CÓDIGO IMPLEMENTADO; STAGING PENDENTE

| # | Tarefa | Prioridade | Critério de Aceite | Status |
|---|--------|------------|-------------------|--------|
| 2.1 | Configurar EOS Product/Sandbox/Deployment IDs reais | P0 | EOS Auth login/logout funcional | 🟡 Script/configuração versionados; IDs e staging pendentes |
| 2.2 | EOS Lobby: create/join/leave/promote em produção | P0 | 100 players em lobby sem crash | 🟡 Implementação versionada; teste de produção pendente |
| 2.3 | EOS Matchmaking: pool/region/skill em produção | P0 | Matchmaking <30s para 95% | 🟡 Implementação versionada; medição de produção pendente |
| 2.4 | EOS Sessions: host dedicated, join, register server | P0 | Dedicated server registrada no EOS | 🟡 Código versionado; dedicated server/EOS pendentes |
| 2.5 | EOS Cloud Save: upload/download/merge em produção | P1 | Auto-save 120s, merge sem data loss | 🟡 Código versionado; teste live e perda-zero pendentes |
| 2.6 | Integrar EAC (Easy Anti-Cheat) SDK | P0 | EAC running, kicks detectados | 🟡 Integração declarada no código; binário/SDK e execução pendentes |
| 2.7 | EOS Region Manager — 3 regiões (sa1/na1/eu1) | P1 | Ping-based routing funcional | 🟡 Código/configuração versionados; routing medido pendente |
| 2.8 | EOS Production Config — matchmaking pools, cache, rate limits | P0 | DefaultEOS_Production.ini completo | 🟡 Configuração versionada; credenciais e aceite pendentes |

### Fase 3 — Alpha Fechado (Semanas 11–14) 🟡 CÓDIGO/IAC IMPLEMENTADOS; EXECUÇÃO PENDENTE

| # | Tarefa | Prioridade | Critério de Aceite | Status |
|---|--------|------------|-------------------|--------|
| 3.1 | Deploy dedicated server em cloud (AWS ECS Fargate) | P0 | Server running 24/7, auto-restart | ✅ Terraform IaC criado |
| 3.2 | Rate Limiter + DDoS Protection em produção | P0 | 60/min, 50/s global, auto-block | ✅ `KhaaosRateLimiter` + `KhaaosDDoSProtection` |
| 3.3 | Monitor Dashboard (Grafana) + alerting (Discord/Slack) | P0 | Dashboards visíveis, alertas em <5 min | ✅ 8 panels + 12 alert rules |
| 3.4 | 14-point Launch Checklist — todos Critical = PASS | P0 | Zero Critical failures | 🟡 `KhaaosLaunchChecklist` (14 checks); execução UE5 pendente |
| 3.5 | Production Config (feature flags, lockdown mode) | P0 | `ApplyProductionOverrides()` funcional | ✅ `KhaaosProductionConfig` |
| 3.6 | Feature Flags (rollout %, presets, console cmd) | P1 | Gradual rollout funcional | ✅ `KhaaosFeatureFlags` |
| 3.7 | Prometheus + Grafana provisioning (auto-config) | P1 | Zero manual setup | ✅ datasources + dashboards |
| 3.8 | Alpha deploy/verify/backup/restore scripts | P1 | Full deploy automation | ✅ `scripts/alpha/` |

### Fase 4 — Mapas W1–W4 & Economia Real (Semanas 15–22) 🟡 PROTÓTIPOS VERSIONADOS; FIDELIDADE E VALIDAÇÃO UE5 PENDENTES

| # | Tarefa | Prioridade | Critério de Aceite | Status |
|---|--------|------------|-------------------|--------|
| 4.1 | Mapa W1/C1 — Barburhen: cidade pós-guerra, setores urbano/industrial/parque e extração na estação ferroviária | P0 | Anel em direção ao Parque e chuva ácida conforme contrato canônico | 🟡 Protótipo versionado; fidelidade e validação em Editor/UE5 pendentes |
| 4.2 | Mapa W2/C2 — Priadus: floresta/pântano, neblina alucinógena, flora carnívora e jacarés | P0 | Anel no Templo Antigo, perigos e extração no matadouro conforme contrato | 🟡 Protótipo versionado; fidelidade e validação em Editor/UE5 pendentes |
| 4.3 | Mapa W3/C3 — Ckesalth: deserto, resort, vilarejo beduíno, refinaria e fumaça tóxica | P1 | Anel na Vila Sombria, setores e perigos conforme contrato canônico | 🟡 Protótipo versionado; fidelidade e validação em Editor/UE5 pendentes |
| 4.4 | Mapa W4/C4 — Arukheea: ilha isolada, Prisão do Sol da Noite, tsunami e tubarões | P1 | Anel na Prisão e extração final no heliporto da torre | 🟡 Protótipo versionado; fidelidade e validação em Editor/UE5 pendentes |
| 4.5 | Ledger atômico para KRC (15 tx types, SHA256, escrow, 1B cap) | P0 | Zero double-spend em stress test | ✅ `KhaaosAtomicLedger` (460 linhas) |
| 4.6 | Compliance Framework (KYC/AML/BCB/IRPF) | P0 | Legal sign-off ready | ✅ `KhaaosComplianceFramework` (373 linhas) |
| 4.7 | Economy Bridge (UE5 ↔ Node.js HTTP) | P1 | Transfer/buy/sell funcional | ✅ `EconomyBridge` (428 linhas) |
| 4.8 | Multi-World Persistence (CIGKV → W1–W4) | P1 | Token de Veterano conversível | ✅ `KhaaosMultiWorldPersistence` |
| 4.9 | Desafio de Gigantes (top 50 CIGKV → 100K KRC prize pool) | P2 | Evento noturno, transmissão | ✅ Em BarburhenLevel |

### Fase 5 — Beta Aberto → Go Live (Semanas 23–28) 🟡 AUTOMAÇÃO IMPLEMENTADA; GO-LIVE PENDENTE

| # | Tarefa | Prioridade | Critério de Aceite | Status |
|---|--------|------------|-------------------|--------|
| 5.1 | Stress test: 4 profiles (100/500/1000/2000 bots) | P0 | <150ms RTT p95, zero crashes em 8h | ✅ `KhaaosStressTestConfig` (972 linhas) |
| 5.2 | Beta Campaign (6 phases, NDA, invites, referral, EXCO 1M) | P0 | 100.000+ inscrições | ✅ `KhaaosBetaCampaign` (672 linhas) |
| 5.3 | Multi-region deploy (SA/NA/EU) + failover + rollback | P0 | <80ms RTT por região | ✅ `scripts/fase5/deploy_multiregion.sh` (584 linhas) |
| 5.4 | CDN (CloudFront+Cloudflare) + WAF + TLS 1.3 | P1 | Download client <2 min | ✅ `cdn-config.yml` (449 linhas) |
| 5.5 | Streaming Integration (OWS/Twitch/YouTube/Kick) | P2 | Transmissão ao vivo funcional | ✅ `KhaaosStreamingIntegration` (574 linhas) |
| 5.6 | Go-Live Checklist (25 checks, GO/NO-GO) | P0 | All critical checks pass | 🟡 `scripts/fase5/golive_checklist.sh` versionado; execução operacional pendente |
| 5.7 | EXCO milestone (1.000.000 alistamentos) | P0 | Trigger transição CIGKV → W1/C1 | ✅ Em BetaCampaign |
| 5.8 | **GO LIVE** — W1/C1 Barburhen oficial | P0 | 7 dias, 12h/dia, prêmio ativo | ⏳ Requer UE5 build + 3D assets |

### Timeline Visual

```
Semana  1   4   8   11  15  23  28
        │   │   │   │   │   │   │
  F0    ├──────┤              Compilação & Validação
  F1         ├──────┤         Primeiro Mapa (CIGKV)
  F2              ├──────┤    EOS Live + Matchmaking
  F3                   ├──────┤  Alpha Fechado (50p)
  F4                        ├──────────────┤  Mapas W1-W4 + Economia
  F5                                      ├──────────────┤  Beta → GO LIVE
```

---

## Referências
- [Arquitetura dos mundos e agentes especiais](docs/ARCHITECTURE_WORLDS_AND_SPECIAL_AGENTS.md)
- [API ativa do painel do Marechal, telemetria e persistência](docs/API_MARECHAL_CONTROL_PANEL.md)
- [Diretrizes narrativas da Classe Especial](docs/SPECIAL_CLASS_NARRATIVE_GUIDELINES.md)
- [Chaos determinístico de perda de pacotes dos agentes](docs/AGENT_PACKET_LOSS_CHAOS.md)
- [Fluxo end-to-end de batalha](docs/E2E_BATTLE_FLOW.md)
- [Autenticação realtime](docs/REALTIME_AUTH.md)
- [Baseline de cobertura](docs/TEST_COVERAGE_BASELINE.md)
- [Lighthouse / code-splitting](docs/LIGHTHOUSE_PERFORMANCE.md)
- [Deploy Render](docs/RENDER_DEPLOYMENT.md)
- [Roadmap de engenharia](docs/ROADMAP.md)
- [Roadmap de Desenvolvimento — Próximos Passos end to end (2026-11)](docs/ROADMAP_DESENVOLVIMENTO_2026-11.md)
- [Fundação Unreal Engine 5.8](Unreal/README.md)
- [Plano do runtime isolado](game-runtime/plan.md)
- [Convenções de nomenclatura UE5](Unreal/KhaaosRun/Docs/ASSET_NAMING_CONVENTIONS.md)
- [Mascotes de Guilda — cânone e fichas N1–N10](Docs/Guildas_Mascotes.md) · [30 imagens oficiais de referência](Docs/referencias/mascotes/README.md)

---

## Novos Subsistemas — Sessão 2026-10-27

### Otimizações Gráficas (3 novos subsistemas C++20)

1. **KhaaosGraphicsPresetSubsystem** (UEngineSubsystem) — 5 presets de qualidade adaptativos (Low/Medium/High/Ultra/PhD) com auto-detecção de GPU via VRAM, integração DLSS/FSR/XeSS/TSR, e aplicação automática de console commands. Tabela:

   | Preset | Resolução | Target FPS | Shadow | AO    | Lumen | Upscaler |
   |--------|-----------|------------|--------|-------|-------|----------|
   | Low    | 720p      | 30         | Low    | Off   | No    | TSR      |
   | Medium | 1080p     | 60         | Medium | SSAO  | No    | TSR      |
   | High   | 1440p     | 60         | High   | GTAO  | Yes   | FSR      |
   | Ultra  | 4K        | 60         | Ultra  | Lumen | Yes   | DLSS     |
   | PhD    | 4K        | 120        | RT     | Lumen | Yes   | DLSS     |

2. **KhaaosDynamicResolution** (UEngineSubsystem) — Escalação dinâmica de resolução baseada em utilização de GPU com média móvel de 8 frames e histerese. Modos: Off/Conservative (80-100%)/Aggressive (50-100%)/Adaptive. Mantém frame budget <16ms@60fps ou <8.33ms@120fps.

3. **KhaaosMaterialOptimizer** (UEngineSubsystem) — Streaming budget adaptativo de textura (1GB-8GB pool baseado em VRAM), 9 grupos de textura com prioridades, batch updates de MaterialInstanceDynamic para redução de draw calls, e otimização de materiais distantes (mip bias, emissive shutoff, normal map LOD).

### Personalização de Personagens (2 novos subsistemas C++20)

4. **KhaaosCharacterCustomizer** (UActorComponent) — Sistema de morph targets com 7+ morphs comuns (Face_Width, Chin_Prominence, Nose_Size, Brow_Ridge, Body_Muscle, Body_Shoulders, Body_Waist) + 2 morphs species-specific por espécie (ex: Gill_Size/Webbing_Extent para Huran, Crystal_Size/Rune_Glow para Khael, Cyber_Implant/Optic_Lens para Venex, etc.). 5 canais de cor (SkinTone, EyeColor, HairColor, AccentColor, EmissiveColor) com paletas species-specific. Budget de 8 morphs ativos simultâneos. Serialização JSON para EOS Cloud Save.

5. **KhaaosAccessorySocketSystem** (UActorComponent) — Sistema otimizado de attachment de acessórios cosméticos via sockets do skeletal mesh com instancing para redução de draw calls. Suporta 8 slots cosméticos (HEAD, BODY, LEGS, BACK, MELEE, PARACHUTE, EMOTE, BANNER). HideInFirstPerson para câmera FP. Draw call batching por material.

### Economia 2PC (2 novos arquivos C++20 + 1 TypeScript)

6. **EconomyBridge2PC** (UGameInstanceSubsystem) — Protocolo Two-Phase Commit (Prepare→Commit/Abort) para consistência transacional de KRC, usado pelo processo UE5 dedicated server. Idempotency-Key HTTP header contra double-spending. Estados: Idle→Preparing→Prepared→Committing→Idle (sucesso) ou Idle→Preparing→Aborting→Idle (rollback).

7. **server/routes/economy-2pc.ts** — Express 5 + Drizzle ORM + PostgreSQL backend com endpoints /prepare, /commit, /abort, /health. Escrow registry com TTL de 60s, garbage collector periódico (15s) para transações órfãs, row-level locking ACID no commit, idempotência O(1) via header. ✅ **IMPLEMENTADO (P0)** — ver detalhes abaixo.

#### Implementação server-side 2PC (P0 — end-to-end com o cliente UE5)

| Arquivo | Papel |
|---|---|
| `shared/schema.ts` | Tabela `economy_2pc_transactions` (escrow): PK uuid, `client_transaction_id` (fallback não-UUID), unique `(actor_id, idempotency_key)`, `request_hash` SHA-256, TTL `expires_at`, CHECKs de status/valor/destino. Conta contábil `system.2pc_escrow` adicionada ao ledger. |
| `server/game/economy2pcService.ts` | Serviço 2PC: escrow double-entry (`wallet.weapons`→`system.2pc_escrow` linhas 1-2; commit linhas 3-4; abort linhas 5-6 — mesma key, linhas disjuntas), claim idempotente via unique index, `SELECT ... FOR UPDATE` na wallet, TTL 60s (10-300), GC preventivo no prepare + `recoverExpired()` + loop 15s (`startRecoveryLoop`, unref). |
| `server/routes/economy-2pc.ts` | Rotas `POST /api/economy/2pc/prepare|commit|abort`, `GET /transactions/:id`, `GET /health`. Zod validation com o payload UE5 (`transactionId, idempotencyKey, amountKrc:int, playerId:int, itemId, description, coordinatorNodeId, expiryTimestamp`; resposta com `prepared: bool`). Em produção exige `x-2pc-node-secret` ou sessão; fallback sintético `ue5-player-<playerId>` existe somente fora de produção. |
| `server/routes.ts` | `registerEconomy2PCRoutes(app)` é montado dentro de `registerApiRoutes`, após CSRF/rate-limit globais; `economy2pcService.startRecoveryLoop()` inicia em `registerRoutes`. |
| `Unreal/.../KhaaosEconomyBridge2PC.cpp` | Lê `ECONOMY_2PC_NODE_SECRET` do ambiente do processo e envia o header apenas em dedicated server; nunca embutir a chave em build/config de cliente. |
| `migrations/0006_economy-2pc-escrow.sql` | Migration idempotente (IF NOT EXISTS / DROP CONSTRAINT IF EXISTS). |
| `tests/official/economy-2pc-contract.test.ts` | 28 testes de contrato DB-free: payload UE5 nos schemas Zod, GUID FGuid, plano de linhas 1-2/3-4/5-6, TTL bounds e resolve2PCActor (secret/sessão/dev/produção). `economy-2pc-route-guards.test.ts` cobre CSRF, rate limit e auth HTTP. |
| `tests/integration/economy-2pc.postgres.test.ts` | 15 testes E2E PostgreSQL: payload UE5 exato, anti double-spend (replay sem duplo débito), 402/404/409 por cenário, commit pós-abort, TTL→ESCROW_EXPIRED com reembolso, GC, invariante ΣDEBIT=ΣCREDIT por operationId. Bootstrap: mini-migrador idempotente de `migrations/*.sql`. |

**Executar:**
```bash
# Contrato (sem DB)
node --import tsx --test tests/official/economy-2pc-contract.test.ts

# E2E (PostgreSQL real; host local + sufixo _test)
TEST_DATABASE_URL="postgresql://127.0.0.1:5432/khaaos_2pc_test?max=1" \
  node --import tsx --test tests/integration/economy-2pc.postgres.test.ts

# Sem docker/psql local? Bridge PGlite (wire-protocol):
node scripts/dev-pglite-socket.mjs --port 54329 &
TEST_DATABASE_URL="postgresql://test:test@127.0.0.1:54329/khaaos_test?max=1" \
  node --import tsx --test tests/integration/economy-2pc-observability.test.ts
```

#### Wire do cliente UE5 + observability (P0 — fase 2)

| Componente | Papel |
|---|---|
| `Game/Economy/KhaaosArmorerForge.h/.cpp` | `TryPurchase` roteado pelo **Two-Phase Commit**: `BeginTransaction` + `PreparePhase` (escrow server-side) → bridge auto-commita → `Handle2PCPurchaseCompleted` entrega o item e sincroniza o Bankhaoos local; falha → `Handle2PCPurchaseFailed` (abort já com refund). `bUseTwoPhaseCommit` (default true) mantém fallback local para offline. Guardas: 1 compra em andamento por jogador, `EndPlay` aborta pendências (GC reembolsa órfãos), idempotency key `forge.<item>.<guid32>` (charset server-safe). |
| `Game/Economy/KhaaosEconomyBridge2PC.cpp` | **Fixes de contrato**: include `Game/Economy/` (path antigo quebrado), HTTP aceita toda faixa 2xx (`prepare` fresh = 201), erro server lido de `code`/`message`, e **`playerId` enviado em TODAS as fases** (commit/abort/recovery) — em modo dev o ator sintético `ue5-player-<playerId>` precisa casar com o escrow, senão 403. |
| `server/game/metricsRegistry.ts` | Registry Prometheus hand-rolled (zero deps): `khaaos_economy_2pc_requests_total{phase,result}`, `khaaos_economy_2pc_errors_total{phase}`, `khaaos_economy_2pc_phase_duration_ms` (histograma 12 buckets), `khaaos_economy_2pc_gc_recovered_total`, gauges `khaaos_economy_2pc_escrows{status}` e `khaaos_economy_2pc_oldest_prepared_age_seconds`, `khaaos_up`, `khaaos_build_info`, `khaaos_process_uptime_seconds`. |
| `server/routes/metrics.ts` | `GET /metrics` (text/plain; version=0.0.4 — scrape do job `khaaos-economy-api`) e `GET /healthz` (**postgres/health**: SELECT 1 com latência + saúde do 2PC; 503 se banco fora). Registrados antes de todas as rotas (sem auth). |
| `server/game/economy2pcService.ts` | Instrumentado: wrappers `prepare/commit/abort` medem duração + resultado (`prepared/committed/aborted/replayed/rejected`), GC conta recuperações. |
| `infra/grafana/khaaos-economy-dashboard.json` | Painéis 2PC: Prepares/s, Commits/s, Aborts+GC/s, Escrows PREPARED abertos, escrow mais antigo (s), taxa por fase/resultado e latência p95 por fase (`histogram_quantile`). Provisionado em produção via `infra/deploy/docker-compose.production.yml`. |
| `tests/integration/economy-2pc-observability.test.ts` | 8 testes E2E HTTP (supertest + PostgreSQL real): payload Prometheus canônico, counters incrementam exatamente 1 por fase, abort/rejected refletidos, `/api/economy/2pc/health` com escrows, `/healthz` 200/503 (outage simulado), `/metrics` de pé com banco fora. |
| CI | `05-test-integration.yml`: YAML corrigido + `npm run check` + PostgreSQL real (service container) rodando E2E + observability. `ue5-headless-compile.yml`: step de UHT pré-compile + `branches` corrigido. `13-monitoring.yml`: valida prometheus.yml, dashboards JSON e métricas 2PC (antes era JSON inválido). |

### CI/CD e Pipeline

8. **.github/workflows/ue5-headless-compile.yml** — GitHub Actions workflow 8 steps: checkout→LFS pull→nvidia-smi→Xorg init→GenerateProjectFiles+Build→KhaaosVFXValidation Commandlet→Log analysis→Artifact upload. Rejeita PRs se [FAIL] detectado nos 48 abilities ou 27 VFX.

9. **scripts/pipeline/parse_acid_rain_volumes.py** — Parser de volumes de chuva ácida do mapa Barburhen W1/C1. Lê .umap.json, extrai ABarburhenAcidRainVolume actors, calcula damage_per_tick (0.01 = -1% Vitality por tick de 10s), exporta CSV para KhaaosDataTables C++.

### Infraestrutura Atualizada

10. **Terraform variables.tf** — Instância default atualizada de `ecs.vgn6i-m4.xlarge` (DEPRECATED) para `ecs.gn6i-c4g1.xlarge` (NVIDIA T4 física, 16GB VRAM, sem licença GRID). Nova variável `gpu_driver_type` (tesla/grid).

11. **gpu_machine_bootstrap.sh v4.0** — Suporte a driver Tesla (gn6i T4 física, sem GRID) e GRID (vgn7i-vws/sgn8ia com licença vWS). Auto-detecção de BusID via lspci, geração automática de xorg.conf.d com BusID correto.

### Dados Cosméticos (3 novos JSON)

12. **emote_catalog.json** — 13 emotes em 5 categorias (EXPRESSAO, ACAO, DANCA, MEDITACAO, INTERACAO) e 5 raridades. 5 species-exclusive (Huran GillFlare, Onith TailWhip, Venex SystemCheck, Skeetw SpreadWings, Zheers Oath).

13. **skin_shop_catalog.json** — 12 itens de loja: 8 skins, 2 gliders, 1 banner, 1 weapon skin. Pricing 800-8000 KRC. Daily deals (24h rotation, 10-30% discount) e Featured items (7d rotation).

14. **battle_pass_season1.json** — Temporada 1 "Estação da Convergência": 100 tiers, Free Track (20 rewards, 2800 KRC total) + Premium Track (20 rewards, 4200 KRC total). Tier 100 Premium: Skeetw Solar Phoenix (MITICO).

### Higienização de Repositório

- Removido diretório `script/` (singular) — conteúdo unificado em `scripts/` (plural)
- Removido diretório `.aistudio/` (artefatos temporários de IDE)
- parse_acid_rain_volumes.py validado: 4 volumes exportados para CSV

## Colaboradores

- **Lucas Thomaz** — criador do Khaaos Run e do rapper Kháirus the Dragon (KTD).
- **Ben57 AI** — colaborador e sócio, principal Dev PhD do Khaaos Run: desenvolvimento dos mundos, do Trem do Zu e do comboio de guerra, da trilha KTD (música por mundo) e das correções validadas ao vivo.

---

<sub>Khaaos Run · Plataforma Battle Royale multi-mundo · Nível Devs Ph.D · Equipe Nexus</sub>
