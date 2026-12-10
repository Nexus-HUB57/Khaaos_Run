# API do War’I — rota canônica e inventário

## Escopo

A interface autenticada do War’I está disponível em `/wari`. A rota `/inventory` permanece como alias compatível para clientes e links existentes. As duas rotas renderizam a mesma página React e usam os mesmos contratos de API; não existe um segundo inventário nem uma API separada por rota.

A página consulta apenas o estado do usuário autenticado. O servidor identifica o proprietário pela sessão e não aceita `userId` enviado pelo cliente para filtrar ou alterar itens.

## Rotas de interface

| Método | Rota | Autenticação | Comportamento |
|---|---|---|---|
| `GET` | `/wari` | Sessão obrigatória | Abre o Arsenal War’I e a PackBack Tática. Sem sessão, exibe a landing pública e o acesso à autenticação. |
| `GET` | `/inventory` | Sessão obrigatória | Alias de compatibilidade de `/wari`; renderiza a mesma página e mantém os links antigos funcionais. |

A navegação autenticada aponta para `/wari`. O manifesto público de rotas também registra `/wari` como `War'I — Arsenal e PackBack` e conserva `/inventory` como alias.

## Autenticação e transporte

As chamadas usam cookies de sessão do navegador (`credentials: "include"`). Uma sessão ausente ou expirada é rejeitada pelo middleware de autenticação; a página não tenta carregar inventário de outro usuário.

As mutações com efeito econômico ou de durabilidade exigem o header `Idempotency-Key`:

```http
Idempotency-Key: wari-repair-2026-0001
```

O valor deve conter de 16 a 128 caracteres ASCII entre `A-Z`, `a-z`, `0-9`, `.`, `_`, `~` ou `-`. A ausência ou um valor inválido retorna `400` com a mensagem `Cabeçalho Idempotency-Key ausente ou inválido`.

## Códigos HTTP comuns

| Código | Quando se aplica | Corpo usual |
|---:|---|---|
| `200` | Leitura ou mutação concluída | JSON definido pelo endpoint. |
| `201` | Item fabricado com sucesso | Item criado e, quando previsto pelo contrato, `operationId`. |
| `400` | Path ID, JSON, schema ou header de idempotência inválido | `{ "message": "..." }`. |
| `401` | Sessão ausente, expirada ou inválida | Resposta de autenticação do middleware. |
| `402` | Saldo KRC insuficiente em fabricação ou reparo | `{ "message": "Saldo insuficiente", "required": "...", "available": "..." }`. |
| `404` | Item não existe ou não pertence ao usuário | `{ "message": "Item não encontrado" }`. |
| `409` | Estado incompatível, loadout congelado, materiais insuficientes ou conflito de idempotência | `{ "message": "..." }`, com `missingMaterials` quando aplicável. |
| `500` | Falha interna não classificada pelo handler | `{ "message": "Internal server error" }`. |

Os códigos `401` e `500` são aplicáveis a todos os endpoints protegidos, além dos códigos específicos listados em cada seção. Repetir uma mesma chave de idempotência com o mesmo payload devolve a resposta persistida da operação. Reutilizá-la com outro payload retorna `409` com `Esta chave de idempotência já foi usada com outro conteúdo.`

## Endpoints consumidos pelo War’I

### Listar o Arsenal

```http
GET /api/items
```

Retorna somente os itens pertencentes à sessão autenticada.

Resposta `200`:

```json
[
  {
    "id": 101,
    "userId": "player-123",
    "name": "Fuzil Khaaos-47",
    "type": "ARMA",
    "rarity": "RARO",
    "durability": "100",
    "maxDurability": "100",
    "isEquipped": true,
    "stats": { "damage": 35, "range": 8 },
    "imageUrl": null,
    "createdAt": "2026-01-01T12:00:00.000Z"
  }
]
```

Os campos `durability`, `maxDurability` e valores monetários são serializados como texto quando vêm de colunas numéricas. `stats` é um objeto JSON de atributos resolvidos pelo servidor.

### Listar matérias-primas da Forja

```http
GET /api/armorer/materials
```

Resposta `200`:

```json
[
  { "materialId": "metal", "quantity": 12 },
  { "materialId": "polimero", "quantity": 4 }
]
```

Esse endpoint abastece a tela da Forja do Armeiro. As receitas, atributos, raridade e taxas não são aceitos do cliente; são resolvidos pelo catálogo canônico compartilhado.

### Equipar ou remover da PackBack

```http
POST /api/items/:id/equip
Content-Type: application/json

{ "isEquipped": true }
```

O corpo é estrito e aceita somente o booleano `isEquipped`. A resposta `200` devolve o item atualizado.

Erros relevantes:

- `400` para ID ou corpo inválido;
- `401` para sessão ausente ou expirada;
- `404` quando o item não pertence ao usuário ou não existe;
- `409` quando o jogador está no countdown ou em uma partida, pois o loadout está congelado.
- `500` para falha interna não classificada.

### Usar curativo fora da partida

```http
POST /api/items/:id/use
Content-Type: application/json

{}
```

O corpo deve ser um objeto vazio. O endpoint é restrito a curativos com `stats.heal` positivo e só funciona fora de uma partida ao vivo.

Resposta `200`:

```json
{
  "message": "Bandagem de Campo usado",
  "newDurability": "90",
  "effect": { "healed": 10 }
}
```

Cada uso confirmado consome 10 pontos de durabilidade. O servidor limita a cura à saúde que falta e resolve o efeito a partir dos stats persistidos do item.

Erros relevantes:

- `400` para ID ou corpo inválido;
- `401` para sessão ausente ou expirada;
- `404` para item inexistente ou fora do inventário do usuário;
- `409` durante partida, para tipo sem uso fora do combate ou sem durabilidade disponível.
- `500` para falha interna não classificada.

Durante uma partida, curas, granadas e reconhecimento devem usar os controles WebSocket autoritativos da Zona, e não este endpoint HTTP.

### Reparar um item

```http
POST /api/items/:id/repair
Idempotency-Key: wari-repair-2026-0001
Content-Type: application/json

{ "amountKrc": 50 }
```

`amountKrc` aceita valor monetário entre `100` e `10.000.000`, com no máximo duas casas decimais, conforme o schema compartilhado. A interface atual exibe o custo canônico de 50 KRC para o reparo de durabilidade, quando aplicável ao item; o servidor continua sendo a autoridade do valor aceito pela operação.

Resposta `200`:

```json
{
  "message": "Item reparado",
  "newDurability": "100",
  "operationId": "00000000-0000-4000-8000-000000000001"
}
```

Erros relevantes:

- `400` para corpo, ID ou header inválido;
- `401` para sessão ausente ou expirada;
- `402` para saldo KRC insuficiente;
- `404` para item inexistente ou fora do inventário do usuário;
- `409` quando a chave já foi usada com outro payload ou quando a operação entra em conflito;
- `500` para falha interna não classificada.

O schema compartilhado declara `operationId` na resposta `200`, mas a implementação atual de `server/game/economyService.ts` retorna apenas `message` e `newDurability`. Essa divergência deve ser resolvida antes de tratar `operationId` como campo garantido para consumidores.

### Fabricar um item na Forja

```http
POST /api/items/craft
Idempotency-Key: wari-craft-2026-0001
Content-Type: application/json

{ "catalogId": "granada-de-fragmentacao" }
```

O cliente envia apenas um `catalogId` presente no catálogo canônico. A resposta `201` contém o novo item e `operationId`.

Erros relevantes:

- `400` para catálogo inválido ou body com campos extras;
- `401` para sessão ausente ou expirada;
- `402` para saldo KRC insuficiente;
- `409` para materiais ausentes, conflito de operação ou reutilização de chave com payload diferente;
- `500` para falha interna não classificada.

Quando a fabricação é confirmada, a página invalida as consultas do Arsenal, dos materiais e do saldo para refletir o novo estado.

## Regras de consistência da interface

A página mantém os filtros locais `ARSENAL`, `ARMAMENTO`, `DEFESA`, `BAG` e `PACKBACK`. A busca procura por nome, tipo e raridade. Esses filtros não alteram o escopo server-side da consulta.

Um item só está pronto para a batalha quando sua durabilidade atual é maior que zero, a máxima é válida e a atual não excede a máxima. Itens equipados sem durabilidade válida permanecem no Arsenal, mas não concedem bônus no loadout.

O estado da PackBack é congelado durante `COUNTDOWN` e `IN_PROGRESS`. A tela desabilita equipar e remover enquanto o servidor mantém esse bloqueio. A ação de combate da PackBack ocorre na Zona por WebSocket, com confirmação do servidor e consumo de durabilidade.

## Fontes canônicas

- Roteamento: `client/src/App.tsx`.
- Navegação: `client/src/components/layout-shell.tsx`.
- Tela: `client/src/pages/inventory.tsx`.
- Hooks HTTP: `client/src/hooks/use-items.ts`.
- Schemas: `shared/routes.ts` e `shared/schema.ts`.
- Handlers: `server/routes.ts`.
- Regras de categoria e uso: `shared/war-i.ts`.
- Guia funcional: `docs/WARI_PACKBACK_PLAYER_GUIDE.md`.
- Testes: `tests/official/war-i-ui-contract.test.ts`, `tests/official/war-i.test.ts` e `tests/e2e/war-i-ui.spec.ts`.
