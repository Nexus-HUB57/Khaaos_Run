# Fase 4a — Priadus: Floresta da Escuridão (identidade visual/cenário P1.3)

> **STATUS 2026-12-15 (pós-#473/#524):** o modo portal descrito neste registro
> foi APOSENTADO — decisão do Lucas (09-12): os 5 mundos entram de
> trem/comboio (`zu_train_v1`/`zu_convoy_v1`); o fallback `zu_portal_v1` foi
> removido do runtime (PR #524) e o ingresso é pino por
> `test/zu-ingress-contract.test.js`. O texto abaixo permanece como registro
> histórico da época, sem valor de comportamento atual.
> **Contagens ativas (main `afc413d2`, 2026-12-25):** 7 jacarés, 5 mosquitos,
> 2 bandas de 3 abutres e 5 chacais (`game-runtime/src/game3d/fauna3d.js`,
> `FAUNA_PLAN.Priadus`). Os números antigos abaixo permanecem apenas como
> registro histórico da versão documentada; não descrevem o runtime atual.


**Base:** `main` = `feaa82de` (merge da PR #448, auditoria Fase 2.2).
**Branch:** `feat/fase4a-priadas` — **não mergear sem `npm test` verde (ver §6).**
**Escopo:** SÓ identidade visual/cenário de Priadus + piso de luz em 1ª pessoa +
névoa alucinógena como efeito + aviso de modo portal no celular. Não toca
economia/EOS/EAC, não reverte o dia claro do CIGKV, não altera outros mundos
além do necessário compartilhado (grade de pós-processo, com custo zero fora
de Priadus). Não cria sistemas novos de gameplay; fauna é visual/ambiente.

## 1. Diagnóstico (evidência de código)

Priadus ao vivo era o pior mundo: no reteste na nuvem, em 1ª pessoa a tela
era totalmente preta; no reteste no celular voltou a ser visível, com a
névoa verde-esporo confirmada. A auditoria Fase 2.2 (§3,
`Docs/Fase2_2_Auditoria_Fidelidade_Mundos.md`) deu **6 EXISTE / 3 PARCIAL /
1 AUSENTE** — "floresta presente, templo ausente em espírito".

| Item P1.3 | O que existia | Evidência |
|---|---|---|
| Lago com pontes deterioradas e ilhotas | Só como dressing pequeno e por rng: `lake: 1` (r 5,5–7,5 m), 3 `isle` + 2 `brokenbridge` ancorados ao lago | `districts3d.js:92,282-311` |
| Névoa alucinógena verde-esporo | PARCIAL — névoa existe em 4 camadas, mas o "alucinógeno" era só rótulo: grep `distort/warp/halluc` em `postfx3d.js`/`survivalfx3d.js` = zero | `scenarios.js:91` (`fogColor '#42584a'`), `survivalfx3d.js` |
| Pântano | PARCIAL — só patches e nomes (`mudpatch`, `waterpool`, setor "Área Pantanosa"); sem água parada extensa na arena | `districts3d.js`, `scenarios.js` |
| Flora carnívora | EXISTE, mas só como dressing pequeno por rng (`carnplant`, `snaptrap`) + `CARNIVORE_PLAN` (pitcher ×7, snapTrap ×5) | `districts3d.js:92-93`, `vegetation3d.js:916-919` |
| Jacarés (hero) | EXISTE — `croc: { count: 4 }` (contagem histórica; runtime atual: 7), `buildCroc()`, cérebro em `faunaAI3d.js` | `fauna3d.js:89,314` |
| Abutres (fundo) | EXISTE — 1 banda, 3 aves, órbita 15 m, altura 22 m (contagem histórica; runtime atual: 2 bandas × 3) | `fauna3d.js:92` |
| Chacais | EXISTE — `jackal: { count: 2 }` (contagem histórica; runtime atual: 5) | `fauna3d.js:93` |
| Corpos em decomposição | EXISTE — `rotcorpse` d0/d1/d2 | `districts3d.js:1723` |
| Esqueletos na folhagem | **AUSENTE** — armadilha de nomenclatura: o `skeleton: 1` do kit é **esqueleto de concreto** (4 pilares + 2 lajes + vergalhão); o builder ósseo `bones()` não está no kit de Priadus | `districts3d.js:1135` |
| Templo Antigo (Angkor, foto de BAIXO) | PARCIAL — existe templo em pedra, mas **genérico, sem nada de Angkor**: `templestep` + altar, 2 estátuas, 2 braseiros; zigurate de 3 corpos (16 m) no horizonte, por rng, fora da arena | `districts3d.js` (kit d3), `worldmarks3d.js:342` |
| Matadouro (zona de extração) | **AUSENTE como estrutura** — `ringFinal` é o templo, não o matadouro | `scenarios.js` (`ringFinal: { x: 100, z: 95, name: 'Templo Antigo' }`) |
| Trem do Zu | PARCIAL — estação genérica igual para todos os mundos | `station3d.js` |

**Extras fora da referência (mantidos, não removidos):** anel d'água de
arquipélago fora da arena (`worldmarks3d.js:330`, RingGeometry 190–360 m),
domos de coral ×5 + tubos ×10, mangues ×26, `labdome`, `hut` sobre
palafitas, `walkway`, `totem`, mosquitos ×3. A geração "Arquipélago
Abissal" do anel continua existindo por compatibilidade — a identidade
canônica agora vive DENTRO da arena, nos heróis.

### 1.1 Por que a 1ª pessoa era tela preta (causas confirmadas em código)

Nenhuma causa única — é a soma de um piso de luz inexistente:

1. **Céu quase preto:** `scenarios.js` PRIADUS tinha `sky.top '#0a0f1c'`
   (luminância 0,005) e `mid '#252c44'` — não há luz de referência no
   zênite nem no meio do céu.
2. **Rebatida de chão quase preta:** `LIGHTING_PROFILES.Priadas` tinha
   `hemiGround '#2c3138'` (luminância 0,030) com `hemiIntensity 1.05`,
   `fillIntensity 0.6` e `exposure 1.12` — a menor exposição de todos os
   mundos. O chão/sombra não devolvia luz nenhuma.
3. **Sol baixo sem `sunDir`:** Priadus não define `sunDir`, então o sol
   fica em `(-160, 60, -240)` — elevação de ~11° — e a copa densa
   (`treeDensity 7`, a maior) sombreia o chão.
4. A névoa (`FogExp2 0,0026`, `'#42584a'`) NÃO é a causa: a 30 m ela cobre
   só ~0,6% do quadro. O `nightness` também não é: `nightT` começa em 0.

Em 1ª pessoa (olho a 1,62 m, olhando para a selva escura), o quadro era
dominado por chão/vegetação em sombra + céu preto — lia como tela preta.
**Não confundir** com a tela preta *após o salto* (PR #449, outro agente):
aquela é perda de contexto WebGL (instrumentada, causa não confirmada).
Esta fase resolve o preto *em solo, em 1ª pessoa*.

### 1.2 Por que o rádio do modo portal não foi observado (causa confirmada)

O aviso **existe e roda**: `main3d.js:956` (`startMatch`) faz
`hud.feed('ZU', 'Entrada pelo portal — em solo; neste mundo não há salto
do trem.', '')` sempre que `sim.trainT === null` — e em Priadus o
`zuIngress` é o portal por padrão (`scenarios.js`: Priadus não define
`zuIngress`, cai no default `zu_portal_v1`). O caminho foi confirmado:
Espaço com o modal do Zu aberto → `startMatch('rush')` → `sim.start()` →
`trainT` continua `null` (só o modo `'train'` o preenche) → feed emitido.

O problema é **onde o feed aparece**: `styles3d.css:493-496`:

```css
@media (pointer: coarse) {
  ...
  .feed-panel, .mission-panel { display: none; }
}
```

Em telas de toque — **o celular do Lucas, onde foi feito o reteste que
observou a falta do aviso** — o painel inteiro do rádio (`RÁDIO // LOG AO
VIVO`, `#feedList`) é `display: none`. A mensagem entra no DOM e ninguém
a vê. No desktop o feed é visível (e persistente, sem expiração, máx. 6
entradas). Ou seja: não faltava o aviso, faltava um canal visível no
celular. A correção (§2.5) usa o toast — o canal que já existe para
avisos grandes e não tem regra de mídia que o esconda.

## 2. O que mudou

### `game-runtime/src/game3d/worldmarks3d.js` — heróis de Priadus na arena

Novo grupo **`priadus-heroes`** (mesmo padrão da Fase 3 de Barburhen),
isento do bounds test como os `anchor-pylons` de Arukheea, com
`propagateNoCull` (lição da Fase 2.1). Posições FIXAS/canônicas (não por
rng). Visual puro, sem colliders. O anel antigo (lâmina d'água, zigurate,
corais, mangues) está intacto.

| Herói | Posição | Conteúdo |
|---|---|---|
| **Templo Angkor** `priadus-temple-angkor` | (100, 110), portão para o centro | Pirâmide de pedra estilo Angkor — foto de BAIXO do PDF p. 26 (a de cima é mansão colonial, nunca templo): 3 terraços com rotação própria + capitel (~10,6 m), portão esculpido com lintel e vão escuro, calçada de pedra (5 lajes), 2 estátuas guardiãs, limo tomando a pedra, 2 sacos de esporo violeta, 1 abutre pousado no terraço |
| **Lago herói** `priadus-hero-lake` | (-125, -125), Área Pantanosa | Espelho d'água quase preta r 11 m (`'#16302b'`, errata p. 22: "água quase preta"), anel de lama, 3 ilhotas com muda de mangue, 2 pontes em deterioração (3 pranchas cada — a 4ª FALTANDO, última afundada — + 2 postes tortos), 4 juncos, 1 jacaré tomando sol na ilhota |
| **Matadouro** `priadus-matadouro` | (-100, 45), borda sul da Área de Caça | Galpão aberto (4 postes + telhado inclinado), 3 ganchos com correntes, 2 mesas de corte, mancha escura, pilha de ossos |
| **Flora carnívora herói** | (-110, -110) e (88, 118) | 3 plantas-bulbo em escala ~2,5× o dressing (caule + bulbo + dentes), 2 armadilhas de mandíbula (mandíbulas + isca violeta + folhas), 2 sacos de esporo violeta |
| **Esqueletos na folhagem** | (-118, -112) e (112, 118) | 2 esqueletos inteiros deitados (crânio + espinha + costelas + membros), meio-enterrados — ósseos de verdade, não o `skeleton` de concreto do kit |
| **Fauna como prop visual** | no lago e no templo | Jacaré estático no lago + abutre pousado no templo. A fauna com IA (histórico: 4 jacarés, 2 chacais, 3 abutres; atual: 7 jacarés, 5 chacais, 2 bandas × 3 abutres e 5 mosquitos — `fauna3d.js`) continua como está; nada de novo em gameplay |

Novo animador **`sporePulse`**: os sacos de esporo violeta pulsam sempre e
incandescem com o boost do `SPORE_FOG` (o `SurvivalFX` já empurra kind
`'spore'` aos marcos — mesmo hook da Fase 26, sem sistema novo).
Animadores de 1 → 2. Contagens novas:
`angkorTemple 1, heroLake 1, heroIsles 3, heroBridges 2, matadouro 1,
heroFlora 7, heroSkeletons 2, heroCroc 1, heroVulture 1`.

### `game-runtime/src/game3d/scenarios.js` — céu com luz de referência

PRIADUS `sky.top '#0a0f1c'` → `'#1d2836'`, `mid '#252c44'` → `'#37455e'`
(luminância do zênite ×4). Horizonte `'#7d9078'`, névoa `'#42584a'` e chão
`'#86a58e'` intactos — o mundo continua fechado/entardecer, não virou dia
claro. CIGKV intocado.

### `game-runtime/src/game3d/world3d.js` — piso de luz (F41 respeitado)

`LIGHTING_PROFILES.Priadas`: `hemiGround '#2c3138'` → `'#55604e'`
(rebatida de musgo, luminância ×3,6), `hemiIntensity 1.05` → `1.3`,
`fillIntensity 0.6` → `0.75`, `exposure 1.12` → `1.16`. Sol frio e baixo
intacto (`2.1`, na faixa F41 1,8–2,8). Priadus continua o mais escuro
(`1.16 < 1.26` do CIGKV) e as 5 exposições seguem distintas. O `nightBase`
deriva do perfil, então o piso noturno também sobe.

### `game-runtime/src/game3d/postfx3d.js` + `main3d.js` — névoa alucinógena

A névoa deixa de ser só rótulo, na mesma gramática do tint ácido de
Barburhen (T02): novos uniforms `uSpore` + `uSporeColor '#7a4a8c'`
(violeta alucinógeno da P1.3), warp sutil de UV
(`0.0016 * uSpore`, senos em `uTime`) + tint violeta + escuros que sobem
para o violeta — com lerp de 1,5 s, API `setSporeTint(on)` /
`sporeTintActive`, e ativação permanente em Priadus no `initPost` (flag
`scene.userData.postfx.sporeTint`). **Custo zero quando inativo**
(`uSpore=0` ⇒ `wuv=vUv` e os mixes são no-op; os outros 4 mundos não
pagam nada). Pesos menores que o ácido de propósito: a névoa confunde
sem escurecer a cena.

### `game-runtime/src/game3d/main3d.js` — aviso de portal no celular

Em `startMatch`, o aviso de portal agora vai por **dois canais**: o feed
`'ZU'` (registro persistente no desktop, como antes) **+**
`hud.viewToast('MODO PORTAL — EM SOLO, SEM SALTO DO TREM')` — o toast
grande central (Task 62), fixo com `z-index: 60` e sem nenhuma regra de
mídia que o esconda, visível em desktop e no celular. O CSS do painel
(`display: none` em `pointer: coarse`) NÃO foi mexido: espaço de tela no
touch é decisão de layout, não bug do aviso — se o Lucas quiser o rádio
persistente no celular, é follow-up de HUD.

### `game-runtime/test/worldmarks.test.js` — contagens e bounds atualizados

Lista de identidade de Priadus estendida (`angkorTemple`, `heroLake`,
`matadouro`); isenção `'priadus-heroes'` no bounds test (2 ramos, como
os pilões); `deepEqual` das contagens de Priadus estendido com as 9
chaves novas. Nenhuma outra contagem muda.

### `game-runtime/test/priadus-fase4a.test.js` (novo, 13 testes)

Piso de visibilidade (luminância do céu/chão, perfil de luz, guards do
CIGKV); templo Angkor (posição canônica, altura ≥ 10 m, portão,
estátuas, contagens exatas); lago herói (r 11 m, ilhotas dentro, pontes
na borda com a prancha faltando, jacaré na ilhota); matadouro/flora/
esqueletos/abutre; heróis livres das AABBs fixas do `layout3d.js`;
`noCull` em todos os meshes dos heróis + posições idênticas entre seeds;
outros 4 mundos sem heróis de Priadus + Ckesalth pinado; pulso de esporo
(idle finito → +1,2 com hazard → recuo ao idle; hazard alheio ignorado);
fauna (plano `FAUNA_PLAN` + presença na cena); contrato do grade
`uSpore` (uniforms, warp, tint, lerp, API, ativação em Priadus); rádio
(diagnóstico do CSS pinado + feed + toast em `startMatch`).

## 3. Como provar ao vivo

`?scenario=priadus`, sem HUD, em 1ª pessoa (V) no spawn:

1. **Visibilidade:** ao nascer, o quadro NÃO é preto — chão, troncos e céu
   têm leitura. Caminhar 20 m em qualquer direção sem lanterna.
2. **Templo:** ir para (100, 110) — pirâmide de pedra com portão e
   estátuas, legível a 100 m da calçada. Teste cego: sem HUD, ler
   "templo de pedra na selva" (não "mansão", não "zigurate genérico").
3. **Lago:** ir para (-125, -125) — espelho escuro com 3 ilhotas, 2
   pontes quebradas e o jacaré na ilhota. Teste cego: "lago com pontes
   caindo aos pedaços".
4. **Matadouro:** (-100, 45) — galpão com ganchos e mesas.
5. **Névoa:** durante o `SPORE_FOG` (a partir de ~2,5 min), os sacos
   violeta incandescem e a tela ganha o warp + tint violeta sutil.
6. **Rádio no celular:** iniciar com Espaço em Priadus — o toast
   "MODO PORTAL — EM SOLO, SEM SALTO DO TREM" aparece no topo, e no
   desktop a linha `ZU //` fica no feed.
7. FPS/frame time via painel GFX com F3 (referência do reteste no
   celular, 2026-12-07: 18–32 em Priadus em pé).

## 4. Nota de performance (orçamento implícito)

- **Objetos novos: 120 meshes** — templo 28, lago 30, matadouro 19,
  flora 29, esqueletos 14. Geometrias simples (Box/Cylinder/Sphere/
  Cone/Torus/Circle), materiais planos compartilhados via `M()`.
  **Zero texturas novas, zero sistemas de partículas novos**, 1 animador
  novo (só `emissiveIntensity`, sem alocação por frame). Mudanças de
  paleta/luz/céu custam zero (mesmos shaders, uniformes diferentes); o
  grade `uSpore` custa zero fora de Priadus e ~2 amostras a mais por
  pixel dentro dele.
- Estimativa: baseline da cena ~3.759 meshes / ~1.100 draw calls
  (`cull3d.js`) → +~3,2% meshes no total; no pior caso teórico (todos os
  heróis no frustum ao mesmo tempo) +~120 draw calls, mas os heróis
  estão espalhados pelo mapa (templo SE, lago SO, matadouro O) e nunca
  cabem todos numa mesma vista a partir do solo — realista: +20–40 draw
  calls por vista. **Regra dura respeitada: nenhum marco foi removido
  para ganhar FPS**; se o reteste ao vivo regredir, ajustar distância
  de desenho/detalhe/textura primeiro (ex.: LOD nos juncos/grietas,
  sem sombra no matadouro).
- Não existe checagem automática de performance no CI.

## 5. O que NÃO foi confirmado / pendente

- **`npm test` (ver §6)** e **teste cego ≥80%** — não rodados; **nenhuma
  captura ao vivo pós-mudanças**. Roteiro no §3.
- Posições dos heróis verificadas à mão contra TODAS as estruturas fixas
  de `layout3d.js` (teste de AABB), mas NÃO contra os 6 containers do
  distrito 3 (Industrial = Templo, posições por rng) nem os 14 props
  espalhados (r 30–160 m, por rng) — só prováveis rodando o layout ou
  com captura ao vivo. Atenção: o distrito do templo é o Industrial do
  template compartilhado, então um container pode nascer sobre o templo
  ou a flora do templo. Se isso acontecer, ajustar a regra de
  espalhamento dos containers, **nunca remover o herói**.
- O lago pequeno do dressing (r 5,5–7,5 m, por rng) continua existindo
  junto com o lago herói — são dois lagos em Priadus; se ao vivo isso
  ler como duplicado, o follow-up é promover o dressing a satélite do
  herói (ou removê-lo do kit), nunca o contrário.
- Pendente (posicionamento de gameplay, fora do escopo visual): estação
  do Zu tomada por vegetação (variação por mundo, Fase 6); matadouro
  como ponto de extração jogável (hoje é só cenário — o `ringFinal`
  continua sendo o templo); pântano com água parada extensa dentro da
  arena (hoje só o lago herói + patches); spawn fora da zona segura e
  morte para o ring em ~1,5–2 min, altímetro em 000 m e câmera TPS
  colando na cabeça (achados do reteste no celular, 2026-12-07 — fora
  desta fase).
- A tela preta *após o salto* continua sendo a PR #449 (outro agente);
  esta PR só resolve o preto *em solo, em 1ª pessoa* (§1.1).

## 6. Testes

> ⚠️ **`npm test` NÃO foi executado — nem baseline nem pós-mudanças.**
> Duas tentativas honestas, ambas registradas sem contorno:
>
> 1. **Checkout esparso em `/tmp`:** `git clone --filter=blob:none
>    --no-checkout --depth 1` + `sparse-checkout set game-runtime` +
>    `checkout main` — falhou por falta de disco: o tmpfs `/tmp` (512M)
>    estava 100% cheio e o git abortou com `fatal: sha1 file
>    '/tmp/fase4a-test/.git/index.lock' write error. Out of diskspace`.
>    Os arquivos de `game-runtime/` ficaram com **0 byte** (verificado com
>    `wc -c` = 0 em todos os arquivos-chave). Checkout descartado.
> 2. **Checkout esparso no workspace (disco com 149G livres):** o clone
>    concluiu, mas a entrega do resultado foi sinalizada pela checagem de
>    risco de execução do runtime — conteúdo de checkout (`.git` com
>    hooks) que **não pode ser executado, testado, importado, nem
>    inspecionado com comandos git/gerenciador de pacotes**, incluindo
>    `npm test`. O processo foi interrompido e o diretório do checkout foi
>    removido. Nenhum contorno foi tentado, conforme a regra desta fase.
>
> **Não mergear sem `npm test` verde** — rodar com aprovação do usuário
> ou aguardar o CI desta PR. Baseline da `main` não medido por mim;
> último número conhecido é o da PR #443 (1.473 aprovados, 13 ignorados,
> 0 falhas — da descrição daquela PR, não medição minha).
>
> O que foi feito no lugar: os testes seguem exatamente os padrões dos
> existentes (Fase 3 de Barburhen, T02 ácido), e os 7 arquivos alterados/
> criados passaram em parse-only (`node --check`, sem execução,
> Node v24.22.1): `worldmarks3d.js`, `scenarios.js`, `world3d.js`,
> `postfx3d.js`, `main3d.js`, `worldmarks.test.js`,
> `priadus-fase4a.test.js`.

## 7. Não-mudanças (guards)

- CIGKV: dia claro intacto (céu `'#5b9bd5'`, névoa `'#b8ccd9'`, chão
  `'#8a6f4d'`, sol `'#fff3e0'`, exposição 1,26) — pinado nos testes.
- Outros mundos: nenhum herói de Priadus neles; contagens de Ckesalth
  pinadas; perfis de luz dos outros 4 mundos intactos.
- Anel antigo de Priadus (água, zigurate, corais, mangues): preservado.
- Regras de gameplay intactas: `SPORE_FOG` (7 dps, teto 90 m), anel,
  spawns, ZEX, fauna com IA — nada disso foi tocado.
