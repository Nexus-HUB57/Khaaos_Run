# Workflow de exportação de mascotes — auditoria e spec corrigida

Data: 2027-01-01. Origem: workflow GitHub Actions trazido por Lucas
(`export-mascots.yml`: push na main → Blender via apt → commit/push automático
dos GLB/FBX pelo bot). Veredito: **ideia adotada, workflow rejeitado como
código**. A versão corrigida está em `.github/workflows/export-mascots.yml`
nesta PR: exportação manual que publica **artifact**, nunca commit, nunca
push, nunca main. Nada foi ativado com push na main; merge é de Lucas.

## Por que o trazido não pode entrar como está

1. **Bot com `contents: write` empurrando direto na main fura a regra da
   casa.** Lucas decide, mergeia e julga no G100; agente/bot nunca mergeia.
   Commit automático do `github-actions[bot]` na main é merge sem revisão,
   sem CI do conteúdo gerado e sem veredito visual — exatamente o atalho que
   produziu retrabalho. Pior: o token com escrita fica disponível para
   qualquer código executado no job, inclusive o Python embutido num
   `.blend` de origem externa (`.blend` pode carregar scripts; abrir arquivo
   não confiável no Blender com token de escrita é execução de código com
   credencial do repo).
2. **Loop e disparo sem dono.** O gatilho é push na main em
   `assets_source/*.blend` e no script. O commit do bot não toca esses paths,
   então o loop clássico não fecha sozinho — mas qualquer push humano que
   toque o script reexporta tudo e empurra binário novo sem ninguém pedir,
   e dois pushes próximos disputam o mesmo push do bot (rejeição non-fast-
   forward ou asset de um sobrescrevendo o outro). Exportação é ato
   deliberado, não efeito colateral de push.
3. **Blender via `apt-get install blender` é versão flutuante.** O pacote do
   Ubuntu muda com a imagem do runner; export glTF/FBX muda entre versões do
   Blender sem registro. Sem pin de versão + checksum, o mesmo `.blend`
   gera GLB diferente mês a mês e ninguém sabe por quê.
4. **Actions por tag mutável** (`@v4`): tag pode ser reapontada. Pin por SHA
   completo com comentário de versão é o padrão seguro.
5. **Paths não são os do KR.** Não existe `public/` na raiz nem
   `assets_source/` na main atual; o runtime é Vite em `game-runtime/` e os
   modelos vivem em `game-runtime/public/assets/models/`. `src/components/
   mascots/MascotViewer.tsx` e `src/data/mascots_evolution.json` também não
   existem (stack sem Next/React, SSOT em `Docs/Guildas_Mascotes.md` +
   `guildMascot3d.js` — ver auditorias anteriores). Asset exportado para
   path que o deploy não serve é asset que não existe no jogo.
6. **FBX/UE5 é prematuro por decisão de Lucas.** #762/#763 foram fechadas
   sem merge em 2027-01-01; UE5.8 só após identidade web provada no G100.
   Gerar FBX em todo export é custo e superfície sem consumidor. Na pipeline
   corrigida (#780) FBX já é opt-in `--ue5`; o workflow não o liga.
7. **Skip silencioso vira verde falso.** `[SKIP] arquivo não encontrado` com
   job verde esconde ausência de asset — a mesma classe de erro de "CI verde"
   sem prova. Export pedido sem `.blend` ou sem script tem que falhar alto.
8. **LFS já existe e precisa ser respeitado, não descoberto.** O
   `.gitattributes` da raiz já marca `*.blend`, `*.glb` e `*.fbx` como LFS.
   Isso é bom para a fonte, mas commit automático de GLB pelo bot consome
   banda/armazenamento LFS a cada export e esconde diff binário da revisão.
   Artifact não consome LFS e mantém o binário fora do histórico até um
   humano aprovar a entrada via PR.
9. **Sem teto de tempo/concorrência e com `ubuntu-latest` flutuante**, o job
   pode pendurar ou mudar de imagem sem registro.

## Spec corrigida (o que esta PR registra)

- **Gatilho:** somente `workflow_dispatch` manual, com escolha de mascote
  (`shepherd` padrão — Pastor N1 primeiro, spike aprovado por Lucas;
  `gorilla`/`eagle`/`all` quando existirem fontes aprovadas). Nenhum gatilho
  de push/pull_request: exportar não é efeito colateral.
- **Permissões mínimas:** `permissions: contents: read` no workflow inteiro.
  Checkout com `persist-credentials: false` — nenhum token de escrita no
  runner enquanto o Blender abre `.blend`. Sem segredos.
- **Actions pinadas por SHA:** `actions/checkout` v4.2.2 e
  `actions/upload-artifact` v4.6.2, SHA completo + comentário de versão.
- **Runner e Blender pinados:** `ubuntu-24.04`; Blender 4.2 LTS baixado do
  mirror oficial com versão e SHA-256 fixos no workflow, verificado com
  `sha256sum -c` antes de extrair. Nada de apt flutuante.
- **Fail-closed:** script da pipeline (#780) ausente, `.blend` ausente ou
  LFS pointer não resolvido = job vermelho com mensagem nomeando o que
  falta. Nenhum skip verde.
- **Fonte:** `assets_source/mascots/<key>_master.blend` (LFS, já coberto
  pelo `.gitattributes`). Fonte só entra por PR revisada por Lucas; o
  workflow nunca escreve nela.
- **Saída = artifact, nunca commit:** GLB LOD0/LOD1/LOD2 + `*_audit.json` +
  SHA-256 de cada arquivo, publicados com `upload-artifact`
  (retenção 14 dias). Draco continua opt-in da pipeline e **não** é ligado
  aqui até o decoder estar servido e medido no G100; FBX/UE5 não é gerado.
- **Entrada no jogo é PR humana:** quem exportou baixa o artifact, confere
  audit/hash, prova visual em tamanho de telefone contra a referência
  oficial e abre PR colocando o GLB aprovado em
  `game-runtime/public/assets/models/mascots/`. CI verde no head exato,
  merge de Lucas, BUILD novo confirmado, veredito no G100. Artifact
  expirado não é perda: reexporta do `.blend` versionado.
- **Concorrência e teto:** grupo por ref sem cancelar export em andamento,
  `timeout-minutes: 30`.

## O que continua gated

- Nenhum `.blend` de mascote existe no repo hoje e nenhum asset foi
  aprovado; este workflow não cria mascote nem o coloca no ar. Ele só
  automatiza a conversão quando houver fonte aprovada e a pipeline da #780
  mergeada.
- Upload de referência oficial a serviço externo, conta e gasto do spike
  Pastor N1 seguem aguardando aprovação específica de Lucas.
- UE5/FBX, Draco e presença jogável seguem nas gates já registradas.

Merge e veredito: Lucas.
