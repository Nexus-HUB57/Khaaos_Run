# Fase 2.2 — Auditoria de Fidelidade dos 5 Mundos

**Base auditada:** `main` = merge da PR #447 (`3fce53e1ffe384ddab350bd5ed19cdd112ca79ca`), 2026-12-06.
**Método:** leitura da P1 (`Docs/P1_Fase1_Biblia_Identidade.md`), da errata (`Docs/P1_Errata_Visual.md`) e do texto do PDF de referência (47 págs.), confrontadas com o código do runtime em `game-runtime/src/game3d/` via API Contents — sem clone, sem execução do jogo.
**Regra de canonicidade:** texto do PDF é cânone; imagens do PDF são clima/massa, nunca cópia literal; a errata corrige a P1 onde há conflito.
**Verificação ao vivo:** PENDENTE por mundo — o navegador do dispositivo estava ocupado com o reteste da PR #447 no momento desta auditoria, e esta auditoria é só de código. Nada neste documento afirma o que aparece na tela sem evidência de código ou de captura.

**Leitura rápida:** CIGKV é o mundo mais fiel no papel (9/9 itens em código) e ao mesmo tempo o mais invisível no jogo — seus marcos heróis vivem fora da área jogável. Barburhen tem a identidade parcial mais visível, mas o inventário canônico de estruturas está ausente. Priadus tem floresta, mas o templo é genérico. Ckesalth tem deserto e fogo, mas o resort é só um muro. Arukheea é o mais completo em itens e o mais divergente em identidade.

---

## 1. CIGKV — Campo de Treinamento / Khaaos Ville

**Veredito:** o mais fiel no papel e o mais invisível no jogo — 9/9 itens existem em código, mas anel, holowall, casas canônicas e rua ficam no anel r 205–340 m, fora da área jogável (limite 194 m).

| Elemento | Referência | Estado | Evidência |
|---|---|---|---|
| Vila militar abandonada | P1.1; PDF p. 1 "Modelo da Vila abandonada de Casas dos oficiais" | EXISTE (parcial) | `layout3d.js`: quartel, ruínas, pavilion; `districts3d.js:66` kit "vila abandonada das casas dos oficiais" (`officerhouse: 4`); `worldmarks3d.js:90` torres de vigia, alvos, mastros. Não há uma "vila" nomeada como entidade única. |
| Campo de treino | P1.1 | EXISTE | `layout3d.js`: Proving Grounds (hangar, barreiras, torre); `districts3d.js:64-65`: Pátio (`tent: 3, flagmast: 2, holowall: 2, patioring: 1`); `worldmarks3d.js:192-216`: 4 torres de vigia (h 8–11 m), 6 alvos de tiro, 3 mastros de antena. |
| Anel de energia ciano em pé, como portal | P1.1 | EXISTE | `worldmarks3d.js:96-110` `cigkv-armory-ring`: `TorusGeometry(10, 0.55, 8, 40)`, `#00E5FF`, emissive 1.4, y = 10, em pé (correção Fase 2.1; antes era toro deitado). **Fora da área jogável (anel 205–340 m).** Há ainda um segundo anel dentro da arena: `districts3d.js:1806` `patioring` (raio 3,2–4,4 m). |
| Holowall ciano translúcida | P1.1 | EXISTE | `worldmarks3d.js:111-123`: `PlaneGeometry(12, 7)`, `#00E5FF`, opacidade 0.55 (Fase 2.1, era 0.32), pulso de brilho. **Fora da área jogável.** E `districts3d.js:1532-1557`: 2 holowalls dentro da arena (vidro `#59e6ff`, op. 0.3, painel 1,9×1,25 m com 3 barras de stats). |
| 3 casas de oficiais em ruínas | P1.1; pastéis `#D9C7A8`, `#C9D4C5`, vermelha `#B85C4A`, madeira `#6B4A2F` | PARCIAL | `worldmarks3d.js:131-148`: as 3 casas existem com as cores exatas; `i === 2` com telhado tombado (ruína). **Divergências:** concreto `#8A8F98` não existe em nenhum arquivo lido (grep zero); há +4 casas dentro da arena (`districts3d.js:66,1636-1680`) com outra paleta (`#b0a898` / `#6e6254` queimada). Total em cena: 7 casas, não 3. |
| Rua de terra, 4 manchas de lama, 5 poças-espelho | P1.1; Errata (opção A) | EXISTE | `worldmarks3d.js:149-190`: rua `56×9 m` `#7A5C3E`; 4 manchas de lama `#6E5138`; 5 poças `#A8C8E0` (roughness 0.05, metalness 0.85, op. 0.85). Contagens exatas. **Fora da área jogável.** |
| Névoa `#b8ccd9` | P1.1; Errata | EXISTE | `scenarios.js` CIGKV `fogColor: '#b8ccd9'`; `world3d.js:950` `FogExp2(fogColor, 0.0026)`. |
| Chão de lama `#8a6f4d` | P1.1; Errata | EXISTE | `scenarios.js` `groundTint: '#8a6f4d'`; `world3d.js:342-343,1050`; `CLEAR_DAY_CIGKV` (`world3d.js:64-72`). |
| Céu azul, sol alto | P1.1; Errata (opção A) | EXISTE | `scenarios.js`: céu `#5b9bd5/#9cc3e5/#dceefb`, `sunDir.y 0.75`; `world3d.js:64-72`: sol `#fff3e0`, intensidade 2.6, exposição 1.26. |
| Trem do Zu — estação de treino, dia claro | P1.1 | PARCIAL | Ingresso por trem (`zuIngress: { protocol: 'zu_train_v1', mode: 'train' }`, `scenarios.js`); mas a estação é a `ZuStation` genérica (`station3d.js`), igual para todos os mundos — variação por mundo não evidenciada em código. |
| Fauna | P1.1: nenhuma fauna canônica | EXISTE | Nenhuma fauna hero implementada — conforme a referência. |

**Extras fora da referência:** Pulso Khaaos / anomalia de gravidade (`KHAOS_GRAVITY`, 4 anchors); anel de zona segura 1000→60 m em 5 fases; Parque com `ancienttree: 2, boulder: 3, stream: 2`.

---

## 2. Barburhen — W1, Mundo da Destruição

**Veredito:** identidade parcial visível — coreto, lago seco, musgo e chuva ácida existem, mas o inventário canônico de estruturas (bunkers, tanques, hospitais, delegacias, snipers, 15 ZEX) está ausente. **7 EXISTE / 3 PARCIAL / 7 AUSENTE.**

| Elemento | Referência | Estado | Evidência |
|---|---|---|---|
| Cidade em ruínas; setores Urbano/Comercial, Industrial, Parque Abandonado | P1.2; PDF p. 2–3 | EXISTE | `scenarios.js`: `sectorNames` com os 3 setores + Zona de Extração; `districts3d.js:69-82` kits distintos por distrito; ruína materializada por `rubble`, `collapse`, `skeleton`, `burntcar`, `deadtree`, `crater`, `smokecolumn`. |
| Coreto central, 1 coluna tombada | P1.2; PDF p. 8 | EXISTE | `districts3d.js:1563-1593`: base octogonal, banda de musgo, 6 colunas, `i === 2` tombada (altura 1,0 m em vez de 2,1 m, `rotation.z = .8`). Ressalva: encurtada e inclinada a ~46°, não caída horizontalmente. Parque inclui `brokenbench: 3`. |
| Lago seco de lama rachada | P1.2; PDF p. 8 | EXISTE | `districts3d.js:80` `drylake: 1`; material `textures3d.js:1363-1403` "barro claro rachado pelo sol — grietas radiais de evaporação". |
| Estação Ferroviária de extração ao norte | P1.2; PDF p. 8–9 | PARCIAL | Distrito norte tem `rail: 2` (trilhos de aço) + `depot` 18×8 (`layout3d.js`, bloco Barburhen). **Não existe nenhum edifício/terminal chamado "Estação Ferroviária"** em `layout3d.js`, `districts3d.js` ou `station3d.js`. |
| Anel "Água da Morte" 250 m → 40 m em 10 min | PDF p. 3 | PARCIAL | Duração e destino confirmados: `safeZone.js` 5 fases × 120 s = 600 s, centro deriva até `ringFinal: Parque Abandonado`. Raios literais não: arena projeta 170 → ~46,3 m (não 250→40 m); `sim3d.js:35` raio inicial 170 m. Parede do anel = cortina de chuva ácida verde (`world3d.js:204`). |
| Chuva ácida −1% Vitalidade/10 s | PDF p. 3; P1.2 | EXISTE | Mecânica: `sim3d.js:1214,2014-2023` pulso a cada 10 s, 1 de dano ignorando armadura; visual: `survivalfx3d.js:340-372` drizzle verde (90 partículas/s); áudio: `ambience3d.js:114,437`; pós-processo `main3d.js:308-314` `setAcidTint(true)`. Nuance: `scenarios.js` não tem campo `survival` — o ácido é id-gated no sim. |
| 8 spawns (só no Industrial) | PDF p. 3, 9 | AUSENTE | Nenhum contador "8 spawns". Existe 1 `playerSpawn { x: 80, z: 125 }` e 16 `botSpawns` genéricos em anel, idênticos para todos os mundos. |
| 2 bunkers | PDF p. 9 | AUSENTE | Zero ocorrências de `bunker` em todos os arquivos lidos. |
| 5 tanques | PDF p. 9 | AUSENTE | Nenhum tanque de guerra/veículo. Só detalhe decorativo de fachada (`world3d.js:456-461`) e `oiltank` 2× no kit de Ckesalth. |
| 10 snipers | PDF p. 9 | AUSENTE | Zero ocorrências de `sniper` como posto/entidade. Existe a arma `barrett` e a operativa `OP_FEMALE_SNIPER` — catálogo, não postos no mapa. |
| 2 hospitais | PDF p. 9 | AUSENTE | Zero ocorrências de `hospital`. |
| 3 delegacias | PDF p. 9 | AUSENTE | Zero ocorrências de `police`/`delegacia`/`precinct`. Há `building` genéricos sem rótulo de delegacia. |
| 15 terminais ZEX | PDF p. 9 | AUSENTE | Terminais ZEX são **3**, iguais para todos os mundos (`layout3d.js`: CENTRO, OESTE, LESTE). Nenhum "15" associado a ZEX. |
| Musgo/grama tomando a cidade | P1.2; PDF p. 2 | EXISTE | `moss` 12 patches + `grasstuft` 24 tufos (`districts3d.js:78-81`); `crackasphalt` (asfalto rachado com musgo nas juntas); musgo em coreto, bancos e casas. |
| Pouco concreto/asfalto | PDF p. 2; P1 regra 6 | PARCIAL | Intenção no dressing (asfalto rachado invadido por musgo), mas a rede viária asfaltada permanece estrutural: 4 radiais + anel de perímetro, largura 7,5 m (`world3d.js:352-398`), praça central de asfalto. |
| Corpos estáticos que não despawnam | PDF p. 3–4, 10 | EXISTE | `rotcorpse: 1` em cada um dos 4 distritos = 4 corpos; builder `districts3d.js:1722-1750`, comentário "mesh ESTÁTICO que não despawna (cânon de lore)". |
| Fauna: chacal (hero), cão raivoso, rato; abutre só fundo | P1.2; PDF p. 22, 46–47 | PARCIAL | Abutres existem em áudio (`vultureScreech`, `ambience3d.js`). Chacal, cão e rato não foram confirmados no código lido de `fauna3d.js` nesta auditoria — verificar na Fase 3. |
| Trem do Zu — estação de chegada, chuva, ferrugem | P1.2 | PARCIAL | Estação genérica igual para todos os mundos (`station3d.js`); chuva ácida e ferrugem existem como atmosfera, mas a variação de trem por mundo não está implementada. |

**Extras fora da referência:** marcos industriais no anel 205–340 m (2 torres de resfriamento, 3 chaminés com emissores reais de fumaça, ponte de dutos); `groundTint '#d9d4ca'`, `fogColor '#a89e92'`, céu golden hour (`#4e5a64/#8e958f/#d8b894`); névoa `FogExp2` 0,0036 (mais densa que o padrão 0,0026).

---

## 3. Priadus — W2, Floresta da Escuridão

**Veredito:** floresta presente, templo ausente em espírito — lago, pontes, flora carnívora e jacarés existem, mas o templo é genérico sem nada de Angkor e a névoa "alucinógena" é só rótulo. **6 EXISTE / 3 PARCIAL / 1 AUSENTE.**

| Elemento | Referência | Estado | Evidência |
|---|---|---|---|
| Lago com pontes deterioradas e pequenas ilhas | P1.3; PDF p. 22 | EXISTE | `districts3d.js:92` `lake: 1` (raio 5,5–7,5 m, `#2e6b63`); 3 `isle` dentro do espelho e 2 `brokenbridge` na borda (`:282-311`); builders `isle()` e `brokenbridge()` (vãos cedidos, pranchas faltando). |
| Névoa alucinógena verde-esporo | P1.3; PDF p. 22–23 | PARCIAL | Névoa existe em 4 camadas: `fogColor '#42584a'` (`scenarios.js:91`; o `#2a2f45` quase preto foi removido por deixar a tela preta), patches `mist` (op. pulsante 0,15–0,32), `sporesac` bioluminescente, hazard `SPORE_FOG` (7 dps). **O "alucinógeno" é só rótulo:** grep `distort/warp/halluc` em `postfx3d.js`/`survivalfx3d.js` = zero. |
| Pântano | P1.3; PDF p. 23 | PARCIAL | Só representação por patches e nomes: setor "Área Pantanosa", `mudpatch`, `waterpool`, `groundTint '#86a58e'`. Sem água parada extensa dentro da arena jogável. |
| Flora carnívora | P1.3 | EXISTE | `carnplant` e `snaptrap` nos kits (`districts3d.js:92-93`); builders com bulbo ácido, dentes e mandíbulas que abrem/cerram; `vegetation3d.js:916-919` `CARNIVORE_PLAN` (pitcher ×7, snapTrap ×5). |
| Crocodilos/jacarés (hero) | P1.3; PDF p. 23, 46–47 | EXISTE | `fauna3d.js:89` `croc: { count: 4 }`; `buildCroc()` (corpo, mandíbula, cauda em 3 segmentos, olhos emissivos `#ff2d1a`); cérebro em `faunaAI3d.js`; áudio `crocBellow`. |
| Abutres (fundo) | P1.3 | EXISTE | `fauna3d.js:92` `vulture` (1 banda, 3 aves, distritos 0 e 2, órbita 15 m, altura 22 m). |
| Chacais | P1.3; PDF p. 22 | EXISTE | `fauna3d.js:93` `jackal: { count: 2 }`. |
| Corpos em decomposição | P1.3; PDF p. 22 | EXISTE | `rotcorpse` d0/d1/d2; builder `:1723` (torso, crânio, costela, braço ósseo, mancha escura, estático). |
| Esqueletos na folhagem | P1.3; PDF p. 22 | AUSENTE | Armadilha de nomenclatura: o `skeleton: 1` do kit é **esqueleto de concreto** (4 pilares + 2 lajes + vergalhão, `:1135`). O builder ósseo `bones()` não está no kit de Priadus (só Ckesalth e Arukheea). Não há esqueleto inteiro na folhagem. |
| Templo Antigo (Angkor, pedra — foto de baixo) | P1.3; Errata p. 26 | PARCIAL | Existe templo em pedra, mas **genérico, sem nada de Angkor**: `templestep` d3×1 (3 degraus `#a8a091`) + altar, 2 estátuas, 2 braseiros; zigurate de 3 corpos (16 m) no horizonte (`worldmarks3d.js:342`). Grep `angkor|colonial|mansão|mansion` em todos os 67 arquivos = zero. Mansão colonial também ausente (correto). |
| Matadouro (zona de extração) | P1.3; PDF p. 23 | PARCIAL | `ringFinal: { x: 100, z: 95, name: 'Templo Antigo' }` — o fim do anel é o templo, não o matadouro. Nenhum matadouro como estrutura no código lido. |
| Trem do Zu — estação tomada por vegetação, pântano | P1.3 | PARCIAL | Estação genérica igual para todos os mundos; variação por mundo não evidenciada. |

**Extras fora da referência:** anel d'água de arquipélago fora da arena (`worldmarks3d.js:330`, RingGeometry 190–360 m — o mundo vira "Arquipélago Abissal" no cabeçalho, divergindo de "Floresta"); domos de coral ×5 + tubos ×10; mangues ×26; `labdome`, `hut` sobre palafitas, `walkway`, `totem`, mosquitos ×3.

---

## 4. Ckesalth — W3, Deserto das Almas Esquecidas

**Veredito:** deserto e fogo existem, resort e pumpjack não — refinaria parcial, resort reduzido a um muro, e mesas estratificadas extras conflitam com a proibição de montanhas. **5 EXISTE / 3 PARCIAL / 1 AUSENTE.**

| Elemento | Referência | Estado | Evidência |
|---|---|---|---|
| Deserto árido | P1.4; PDF p. 30 | EXISTE | `groundTint '#cdbb9d'`, `fogColor '#5e452c'`, céu `#241418/#8a4a2a/#e8bd6e`; dunas ×8 (`worldmarks3d.js:562`) + patches `dune`; maior amplitude de terreno dos 5 mundos (`terrain3d.js` amp 7,4, "dunas altas + cristas de basalto"). |
| Lagoas de óleo em chamas | P1.4; PDF p. 30 | EXISTE | `oilpool` d0×2 + d2×1, `#0a0c0e` op. 0,92; chamas reais: grupo `oilfire` com 3 cones tremulando + emissores de fagulhas e fumaça (`districts3d.js:2051-2072, 1972-1990`). |
| Fumaça tóxica | P1.4; PDF p. 30 | EXISTE | Hazard `TOXIC_SMOKE` (teto cinza `#2e2c28` op. 0,62 até 180 m, 9 dps); parede do anel modo `smoke`; fumaça real na tocha da refinaria e na `smokecolumn`. |
| Areia movediça | P1.4; PDF p. 30 | PARCIAL | Só visual: patch `quicksand` d3×2, op. 0,94, aspecto molhado. **Sem mecânica de afundamento** — grep `quicksand` em `sim3d.js`/`main3d.js`/`survivalfx3d.js`/`world3d.js` = zero; o comentário admite "a mecânica de afundamento segue UE5". |
| Palmeiras caídas | P1.4; PDF p. 30 | EXISTE | `fallenpalm` d0×2/d1×1/d3×2; builder `:1394` (tronco tombado 3 m, raízes arrancadas, coroa de 5 frondes no chão); + `palmstump`. |
| Resort abandonado, SEM montanhas e SEM mar | P1.4; PDF p. 32; Errata p. 32 | PARCIAL | O "resort" é **só um muro**: `resortwall` d0×1 — 3 segmentos de pedra, o 3º desabado; nenhum edifício de resort no kit. **Proibições cumpridas:** `world3d.js:712-716` `buildMountains()` retorna imediatamente para Ckesalth; sem anel de mar em `marksCkesalth`. |
| Vilarejo dos Beduínos | P1.4; PDF p. 30–31, 33–34 | EXISTE | d1: `tent: 2, campfire: 1, banner: 1, bones: 2, palmstump: 1, fallenpalm: 1`; builder `tent()` (pirâmide de tecido 2,6×3,4 m, 3 variantes). Ressalva de nome: `ringFinal` chama o local de `'Vila Sombria'`, não "Vilarejo dos Beduínos". |
| Refinaria (pumpjack, flare, tanques) | P1.4; PDF p. 35; Errata p. 35 | PARCIAL | Flare e tanques existem: `refinetower` (coluna 6,4 m + flare + fagulhas), `oiltank` ×2 com chama, `pipeline` ×2; no horizonte, colunas de destilação ×3 (13–19 m) e flare stack 17 m (`worldmarks3d.js:494-543`). **Pumpjack: AUSENTE** — grep `pumpjack` em todos os 67 arquivos = zero. |
| Cemitério de Areia | P1.4; PDF p. 30 | PARCIAL | Abutres ×3 circulam sobre ele (fauna); o cemitério como lugar nomeado/estrutura não foi confirmado no código lido. |
| Trem do Zu — estação de expedição no deserto | P1.4 | PARCIAL | Estação genérica igual para todos os mundos; variação por mundo não evidenciada. |

**Extras fora da referência:** mesas estratificadas ×4 (`worldmarks3d.js:449`, 7–12 m) — ver conflito nº 1 abaixo; `lavapatch` ×2 na refinaria (o comentário de `scenarios.js:105` diz que "a erupção de lava saiu", mas o patch permanece); `minecart` + trilhos, escorpiões ×5, gafanhotos ×3 enxames.

---

## 5. Arukheea — W4, Ilha dos Gritos Calados

**Veredito:** o mais completo em itens e o mais divergente em identidade — 8/10 existem, mas a arena é plana e genérica e restos da identidade "quantum" contradizem a ilha pirata. **8 EXISTE / 2 PARCIAL / 0 AUSENTE.**

| Elemento | Referência | Estado | Evidência |
|---|---|---|---|
| Ilha pirata | P1.5; PDF p. 37 | PARCIAL | O caráter insular existe só no anel externo: mar em anel 190–360 m `#3d566e` op. 0,82, `shipwreck`, `palmtree`, cabanas. A **arena jogável é um plano 400×400 idêntico aos outros mundos** — sem massa insular, costão ou relevo de ilha dentro da área de jogo. O cabeçalho de `worldmarks3d.js:16` ainda rotula o mundo como "Singularidade Dimensional". |
| Cabanas de palha arruinadas/queimadas | P1.5; PDF p. 37 | EXISTE | `strawhut` com variantes 0=intacta / 1=meio queimada / 2=colapsada; `burnthut` (paredes carbonizadas, vigas desabadas, brasas pulsantes). |
| Prisão do Sol da Noite, torre ameada, SEM painéis solares e SEM horta | P1.5; PDF p. 37, 41–42; Errata p. 41–42 | PARCIAL | Existe, mas modesta para "monumental": `prisonkeep` — torre cilíndrica de pedra `#5e5a52`, corpo 3,4 m, coroa + 6 ameias, grilhões vazios, bandeira esfarrapada; `prisonwall` com muro + ameia + barras de janela. Ressalva: as barras usam `m.steel` (`#4c4f55`), não material de ferrugem. **Solar/horta: zero ocorrências** em todos os 67 arquivos — proibição cumprida. |
| Arame farpado | P1.5; PDF p. 41 | EXISTE | `barbwire` d1×3; builder `:1765` (2 postes tortos enferrujados, 3 fios com 9 farpas). |
| Cercas em curto-circuito com faíscas | P1.5; PDF p. 41 | EXISTE | Mesmo `barbwire` + emissor real de faíscas na ponta em curto (rate 2,2, cor `[1, .82, .3]`, `:1939-1951`). |
| Helicóptero de fuga | P1.5; PDF p. 37, 43 | EXISTE | `heli` d1×1 (corpo, cauda, estabilizador, esqui, rotor); rotor gira no registry `spinners` (vel. 1,1). |
| Fábrica de óleo de baleia enferrujada, chaminé fumegante | P1.5; PDF p. 37–38 | EXISTE | `whalefactory` (galpão de ferrugem + chaminé 1,5 m inclinada + tanque tombado); fumaça real na boca da chaminé (rate 2,6). |
| Barris de óleo em chamas | P1.5; PDF p. 37 | EXISTE | `oilbarrel` d3×3; variante 1 = aberto com óleo negro + cone de chama tremulando; ~1/3 dos barris nasce em chamas. |
| Tubarões (hero) | P1.5; PDF p. 37, 46–47 | EXISTE | Fauna `shark: { count: 4, ringMin: 205, ringMax: 268 }` com cérebro + 3 `sharkfin` em patrulha no mar (`worldmarks3d.js:683-745`). |
| Aves carniceiras sobre o Cemitério das Baleias | P1.5; PDF p. 37 | EXISTE | `carrionbird` (1 banda, 4 aves, círculo baixo sobre o Cemitério); cemitério: `whaleribs` (4 costelas + espinha) + `bones` + `whaleSkeleton` ×2. |
| Trem do Zu — estação portuária, mar e prisão | P1.5 | PARCIAL | Estação genérica igual para todos os mundos; variação por mundo não evidenciada. |

**Extras fora da referência:** fragmentos flutuantes ×14, espira astral de cristal 26 m, pilões de gravidade ×4, fendas do vazio ×4, manchas `voidscorch` nos 4 distritos, farol giratório (`lighthouse`), caranguejos ×6, gaivotas 2 bandas ×5. A identidade "quantum" saiu dos distritos (`districts3d.js:115-118`), mas permanece em `worldmarks3d.js`.

---

## 6. Regras globais — quanto falta

| Regra (P1) | Estado |
|---|---|
| 1. Nenhum asset hero compartilhado entre mundos | PARCIAL — os marcos heróis são próprios por mundo, mas `layout3d.js` usa os mesmos distritos/estruturas genéricos para todos os mundos (só nomes de setor e um bloco extra de Barburhen diferenciam). |
| 2. Assinatura própria de luz e névoa por mundo | EXISTE em código — 5 perfis distintos de céu/sol/névoa em `scenarios.js` + `world3d.js`. A confirmar ao vivo (a névoa do CIGKV foi vista âmbar no reteste da Fase 2, antes do dia claro). |
| 3. Três marcos nomeáveis visíveis a 100 m | AUSENTE na prática — os marcos heróis vivem no anel 205–340 m, fora da área jogável; dentro da arena só há dressing de distrito. |
| 4. Teste cego de screenshot sem HUD ≥80% | NÃO APLICADO — nenhum teste cego foi rodado; as capturas ao vivo até aqui mostram mundos distinguíveis por paleta/névoa, não por marcos. |
| 5. Fauna hero única por mundo | PARCIAL — ver conflito nº 2 (Arukheea tem 2 faunas hero na P1). |
| 6. Negações do PDF são regras | EXISTE onde verificado — sem montanhas/mar em Ckesalth, sem solar/horta em Arukheea; pouco concreto/asfalto em Barburhen só parcial. |
| 7. Benchmark FreeFire/CoD só para clareza | EXISTE — nenhuma cópia identificada em código. |
| 8. Variação por instância | EXISTE — `setColorAt` / variação determinística por instância em Priadus/Ckesalth e nos kits. |
| 9. Visual comunica o número do gameplay | PARCIAL — chuva ácida, fumaça tóxica e névoa de esporos têm hazard legível; areia movediça não tem mecânica. |

---

## 7. Os 10 gaps de maior impacto, em ordem de prioridade

1. **Marcos heróis fora da área jogável (todos os mundos).** Anel/holowall/casas do CIGKV e os marcos dos demais mundos vivem no anel r 205–340 m; dentro da arena (r ≤ 194 m) só há dressing genérico. É por isso que nenhum teste ao vivo viu os marcos. Fix: trazer os marcos para linhas de visão do gameplay (ou réplicas visíveis a 100 m dentro da arena), sem quebrar o teste "marcos fora da área jogável" — o que precisa ser revisto é a regra, não só a posição.
2. **Barburhen: inventário canônico ausente.** 2 bunkers, 5 tanques, 10 snipers, 2 hospitais, 3 delegacias e 15 ZEX (hoje: 0/0/0/0/0 e 3 ZEX) + 8 spawns no Industrial (hoje: 1 spawn + 16 bots genéricos). É o maior buraco quantitativo da auditoria.
3. **Priadus: templo Angkor.** Hoje são 3 degraus genéricos + altar; falta a pirâmide de pedra estilo Angkor com portão esculpido, torres prasat e escadaria — o marco que fecha o anel. (E a mansão colonial da foto de cima continua proibida.)
4. **Priadus: névoa alucinógena sem efeito.** "Alucinógena" só existe em comentários; não há distorção visual. E a visibilidade curta pretendida não pode virar tela preta (o `#2a2f45` já foi removido por isso; o equilíbrio ainda precisa de prova ao vivo).
5. **Ckesalth: resort abandonado.** Hoje é só um muro de 3 segmentos; falta o edifício brutalista curvo em ruína, concreto branco manchado de ferrugem, piscina verde estagnada (que NÃO é lagoa de petróleo).
6. **Ckesalth: pumpjack ausente.** Zero ocorrências em todo o código; a refinaria tem flare e tanques, mas não a bomba — um dos 3 elementos canônicos da refinaria.
7. **Arukheea: remover a identidade "quantum" residual.** Fragmentos flutuantes ×14, espira astral de cristal 26 m, fendas do vazio e `voidscorch` contradizem a ilha pirata e o próprio `districts3d.js:115-118`. Junto: dar massa insular à arena (hoje é um plano idêntico aos outros mundos).
8. **Arukheea: prisão monumental de verdade.** Hoje a torre tem ~4 m na escala do dressing; escalar para marco dominante do fim do anel e trocar as barras `m.steel` por material de ferrugem.
9. **Ckesalth: decidir o conflito das mesas + remover a lava.** A P1.4 lista "mesa estratificada" como marco nº 2, mas a errata proíbe mesas/montanhas ao fundo — decidir antes de construir. E remover `lavapatch` ×2 (a erupção de lava saiu segundo `scenarios.js:105`, mas o patch permanece).
10. **Trem do Zu por mundo (todos).** A estação é genérica e igual para os 5 mundos; implementar a variação por mundo da P1 (luz, paisagem pela janela, interior, som) — é o primeiro cenário que o jogador vê em cada mundo.

---

## 8. Plano de implementação, mundo por mundo

| Fase | Mundo | Construir (nesta ordem) | Prova ao vivo (captura que fecha cada item) |
|---|---|---|---|
| **Fase 3** | Barburhen | Inventário canônico (bunkers, tanques, snipers, hospitais, delegacias, 15 ZEX, 8 spawns no Industrial); edifício da Estação Ferroviária ao norte; reduzir asfalto estrutural ou cobri-lo com musgo/terra; confirmar fauna (chacal, cão, rato) em `fauna3d.js` | Captura no Industrial: 8 spawns visíveis; coreto + lago seco a 100 m; estação ao norte com torre de controle; chuva ácida legível |
| **Fase 4a** | Priadus | Templo Angkor (pirâmide, portão esculpido, escadaria); esqueletos ósseos na folhagem (usar `bones()` no kit); efeito alucinógeno (distorção leve, sem tela preta); matadouro como zona de extração | Captura no fim do anel: templo dominante; lago + pontes + ilhas; esqueleto na folhagem a 100 m; névoa com esporos visíveis |
| **Fase 4b** | Ckesalth | Resort (edifício brutalista em ruína + piscina estagnada); pumpjack na refinaria; decidir mesas (gap 9) e remover lava; mecânica de areia movediça ou remover o patch; renomear `ringFinal` "Vila Sombria" → "Vilarejo dos Beduínos" | Captura no centro: refinaria com pumpjack + flare; resort em ruína sem mar/montanhas ao fundo; lagoa de óleo em chamas |
| **Fase 5** | Arukheea | Remover quantum residual; massa insular na arena; prisão em escala monumental + barras enferrujadas; manter proibições (sem solar/horta) | Captura na colina: prisão dominante com ameias; helicóptero no heliporto; fábrica com chaminé fumegando; tubarões no mar |
| **Fase 6** | Todos | Trem do Zu por mundo (gap 10); marcos heróis visíveis a 100 m do gameplay (gap 1) | Captura por mundo: trem com variação própria; teste cego de screenshot ≥80% por mundo |
| **Fase 7** | Todos | Transferência UE5.8 PhD (só após identidade provada ao vivo) | Build UE5 com os mesmos marcos e teste cego |

**Ordem recomendada:** gaps 1 e 10 são transversais e desbloqueiam a prova de todos os mundos — resolver o 1 na Fase 3 (Barburhen) como padrão e replicar; o 10 na Fase 6, após cada mundo ter sua identidade.

---

## 9. Conflitos e lacunas nas referências (a decidir, não inventados)

1. **Ckesalth — mesa estratificada:** a P1.4 lista "Mesa estratificada maior, com chaminé fumegando" como marco nº 2, mas a Errata p. 32 afirma que a foto do resort "também tem montanhas/mesas ao fundo, o que a legenda proíbe", e a P1.4 diz "nada de montanhas". Decidir: mesa isolada como marco permitido, ou cai na proibição.
2. **Arukheea — 2 faunas hero:** a P1.5 atribui hero a tubarão **e** ave carnicenta, mas a regra global 5 da própria P1 diz "no máximo 1 fauna hero por mundo".
3. **Priadus — "domos de coral e tubos":** a P1.3 menciona na variação por instância, sem nenhuma fonte no texto do PDF — item órfão.
4. **Páginas do PDF sem inspeção imagem a imagem:** 24–25, 27–29, 33–34, 36–37, 39–40 (a errata registra como pendente). Os elementos dessas páginas além das legendas citadas não puderam ser extraídos do texto.
5. **CIGKV:** o PDF p. 1 tem só título e legenda; Pátio, Holowall, Forja e Setor de Testes vêm da P1.1 e das seções de sistemas do PDF, não de uma descrição de mapa.
6. **Fauna de Barburhen (chacal, cão, rato):** citada na P1.2 e no PDF, mas não confirmada no código de `fauna3d.js` nesta auditoria — verificar na Fase 3 antes de classificar.

---

## 10. O que foi verificado ao vivo e o que ficou pendente

- **Verificado ao vivo (capturas anteriores, não desta auditoria):** dia claro no CIGKV confirmado no celular do Lucas (2026-12-06 21:07–21:12, 3 partidas; lobby "TEMPO ATUAL // Dia Claro"); tela preta após o salto não ocorreu nessas 3 partidas; altímetro zerou ("QUEDA LIVRE 000 m"). Em capturas anteriores na nuvem: anel/holowall/casas não foram vistos em nenhum setor percorrido — consistente com o gap 1 desta auditoria (marcos fora da área jogável).
- **Pendente:** verificação ao vivo por mundo desta auditoria (`?scenario=barburhen`, `priadus`, `ckesalth`, `arukheea`) — o navegador do dispositivo estava ocupado com o reteste da PR #447, e esta auditoria é só de código. Cada item EXISTE acima precisa da prova de captura da seção 8 antes de ser dado como visível no jogo.
- **Não verificado:** `hud3d.js` em detalhe; comportamento de `density`/`dressingFactor` sobre as contagens finais de kit; aparência em runtime de qualquer item (só código lido).

---

*Documento de auditoria — sem mudanças de gameplay. Próximo passo: Fase 3 (Barburhen), gaps 1 e 2.*
