# Forge3D — Contrato API/CDN de Assets (spec corrigida, sem Next)

> Auditoria 2027-01-01 do contrato trazido por Lucas (Next.js 15,
> `/api/forge3d/manifest`, headers imutáveis, FBX/UE5) contra a stack real.
> Princípios adotados, implementação rejeitada como código. Nenhum asset de
> mascote existe/aprovado ainda; isto é contrato, não entrega.

## Stack real (medida, não presumida)

- **Jogo/Forge3D web:** `game-runtime/` Vite 6 + JavaScript ESM, única
  dependência de render `three ^0.169.0`; `forge3d/index.html` é entrada
  multi-page do Vite. Sem Next, sem React neste runtime.
- **App raiz:** Express 5 + React 18 + Drizzle (`server/static.ts` serve
  `dist/public` com `express.static` sem headers de cache customizados).
  Também sem Next — `next-themes` é biblioteca de tema, não framework.
- **Produção:** VPS HostGator, **nginx 1.18** servindo estático
  (`gcodegames.top` e `/forge3d/` respondem `Server: nginx`, ETag,
  `X-Content-Type-Options: nosniff`, sem `Cache-Control` hoje), Node
  autoritativo atrás para `/ws`, `/auth`, `/guilds` etc.
- **Loader da casa:** `assets3d.js` importa `GLTFLoader` dinamicamente,
  memoiza loader e modelo, falha retorna `null` com fallback. URL hoje é
  fixa em `/assets/models/<nome>.gltf` — manifesto é evolução real, mas
  não exige endpoint novo.

Conclusão: introduzir Next.js 15 só para manifest/headers criaria um
terceiro runtime, segundo deploy e superfície nova no VPS para fazer o que
arquivo estático + nginx já fazem melhor.

## Veredito por item trazido

| Item | Veredito | Motivo |
|---|---|---|
| Desacoplar arte × código, GLB externo | **Adotar** | Já é a arquitetura corrigida (#779) |
| Manifest com hash SHA-256 e URLs versionadas | **Adotar adaptado** | Gerado no CI/build, não em runtime |
| Endpoint Next lendo `fs` e hasheando por request | **Rejeitar** | I/O síncrono por request, sem Next na stack, hash de arquivo imutável não muda entre deploys |
| `?v=<hash12>` como versionamento | **Adaptar** | Query string é ignorada por alguns caches/CDNs e não garante immutable; hash vai **no nome do arquivo** |
| `Cache-Control: immutable` em `/assets/mascots/*.glb` genérico | **Rejeitar como escrito** | Immutable em URL mutável prende asset velho por 1 ano no aparelho; só URL com hash no nome pode ser immutable |
| MIME `model/gltf-binary`, `application/wasm` | **Adotar** | Correto; hoje nginx não declara `.glb`/`.wasm` — entra no vhost |
| FBX/UE5 servido publicamente immutable | **Gate** | UE5 fechada prematura por Lucas (#762/#763); FBX não é asset web, não entra em CDN pública agora |
| `mascots_evolution.json` como API de combate | **Rejeitar como fonte** | Duplica SSOT e mistura rating de painel com dano/HP (#779); manifest carrega só entrega de arquivo |

## Contrato corrigido (nossa implementação)

### 1. Manifest estático gerado no CI/build

O pipeline de exportação (artifact-only, #781) e/ou o build geram
`forge3d-manifest.json` como arquivo estático versionado junto do deploy:

```json
{
  "schema": 1,
  "generatedFromCommit": "<sha do merge de Lucas>",
  "mascots": {
    "shepherd": {
      "ready": false,
      "assets": {
        "web_lod1": {
          "url": "/assets/models/mascots/shepherd/shepherd_lod1.<sha256-12>.glb",
          "sha256": "<hash completo>",
          "bytes": 0,
          "tris": 0,
          "draco": false
        }
      },
      "audit": { "prefixesOk": true, "warnings": [] }
    }
  }
}
```

Regras:

- Hash calculado **uma vez** no CI sobre os bytes finais; nome do arquivo
  carrega os 12 primeiros hex do SHA-256. Conteúdo novo = URL nova.
- `ready: false` até existir GLB aprovado por Lucas no G100. Manifest
  nunca anuncia asset que não pousou.
- Manifest é pequeno, muda a cada deploy de asset: cache curto com
  revalidação (abaixo), nunca immutable.
- Sem `generatedAt` volátil: reprodutibilidade do build vale mais que
  timestamp; a versão é o commit + hashes.
- Validação no CI: schema, hash confere com bytes, URL existe no pacote,
  orçamento tris/bytes por LOD, prefixos `base_/attach_/teeth_/beak_/claws_`.
  Falha = build vermelho, não manifest mentiroso.

### 2. Rotas e cache (nginx, sem endpoint novo)

| Rota | Origem | Cache-Control |
|---|---|---|
| `/forge3d-manifest.json` | estático do deploy | `public, max-age=60, stale-while-revalidate=300` + ETag |
| `/assets/models/mascots/<key>/<file>.<hash>.glb` | estático versionado | `public, max-age=31536000, immutable` |
| `/assets/models/mascots/<key>/<file>.glb` (sem hash) | — | **não servir** (404) ou `no-cache`; nunca immutable |
| `/draco/<file>.<hash>.wasm` (se Draco provado) | estático versionado | immutable, `application/wasm` |
| FBX/UE5 | fora da web pública | gate UE5; entrega por artifact/PR, não CDN |

- Immutable **somente** quando o nome contém hash do conteúdo. Query
  `?v=` não qualifica.
- HTML (`/`, `/forge3d/`) segue revalidável (ETag/`no-cache`), para o
  BUILD novo chegar ao aparelho; asset versionado é quem fica 1 ano.
- Compressão: GLB já é binário (Draco/Meshopt gated com decoder medido);
  gzip/brotli no nginx só para JSON/JS/CSS, não recomprimir GLB.
- `Accept-Ranges` já presente ajuda retomada em rede móvel; manter.

### 3. MIME e headers no vhost nginx

```nginx
types {
    model/gltf-binary glb;
    model/gltf+json   gltf;
    application/wasm  wasm;
}
# location ~* ^/assets/models/mascots/.+\.[0-9a-f]{12}\.glb$ {
#     add_header Cache-Control "public, max-age=31536000, immutable";
#     add_header X-Content-Type-Options nosniff;
# }
# location = /forge3d-manifest.json {
#     add_header Cache-Control "public, max-age=60, stale-while-revalidate=300";
# }
```

Aplicação no VPS é passo de deploy com `nginx -t` + reload e prova por
`curl -sI` antes/depois — não entra por PR de docs sozinha.

### 4. Segurança de path

- Nenhum endpoint recebe `key`/`file` do cliente para montar caminho em
  disco. O cliente só lê o manifest estático e segue URLs dele.
- Se um dia existir rota dinâmica: allowlist fechada de chaves
  (`shepherd|gorilla|eagle`), regex de nome, `path.resolve` + prefixo
  confinado, rejeitar `..`, `%2e`, barra invertida e symlink para fora.
  O código trazido montava path a partir de constantes (seguro), mas a
  rota `/mascots/[key]` proposta abriria essa superfície sem necessidade.
- Manifest e GLB são públicos por desenho (asset de jogo); nada de
  referência oficial, `.blend` fonte ou FBX na mesma árvore pública.
- `nosniff` mantido; CORS só se um dia houver origem separada de CDN,
  com origem exata, nunca `*` por reflexo.

### 5. Consumo no cliente (JS da casa)

1. `fetch('/forge3d-manifest.json')` uma vez, cache curto.
2. `ready:false` ou asset ausente → painel mostra ficha + referência 2D
   oficial; jogo não inventa placeholder procedural.
3. URL versionada entra no `assets3d.js` (loader lazy existente);
   Draco só com decoder versionado servido e ganho medido no G100.
4. Troca de nível = `attach_*` + material swap sobre o mesmo GLB;
   nenhum download novo por nível.

### 6. Gates

- **UE5/FBX:** fora até identidade web provada e reabertura decidida por
  Lucas. FBX em CDN pública immutable é rejeitado agora.
- **CDN externa:** só com medição de latência/banda no G100 justificando;
  nginx no VPS + cache immutable já resolve o caso atual.
- **Ativação:** primeiro asset real aprovado (Pastor N1 hero) → manifest
  gerado no CI → headers no vhost com prova `curl` → merge de Lucas →
  BUILD novo → veredito no aparelho.

## Resumo

Manifest sim, endpoint Next não. Hash no nome, immutable só aí. Nginx
serve, CI gera, cliente lê. FBX/UE5 gated. É o mesmo contrato trazido,
otimizado para a stack que realmente roda em gcodegames.top.
