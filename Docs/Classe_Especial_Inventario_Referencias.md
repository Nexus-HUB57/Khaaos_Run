# Classe Especial — Inventário de Referências e Exclusão do Não Oficial

**Data:** 2026-12-23  
**Base inventariada:** `main` em `f4f039092709b34184ad89a44a6a5d9cb002a2e4`.  
**Decisão de Lucas:** as referências oficiais de aparência do Marechal, da
Embaixadora e do King são as do DOCX MKT 5; criar documentos canônicos e excluir
qualquer outra referência não oficial. Estes são os personagens de Classe Especial.

Este inventário separa **cânone**, **superado** e **funcional sem valor de
referência**. Nenhum arquivo funcional foi excluído nesta frente sem mapear suas
dependências; exclusão cega quebraria gameplay/testes e violaria a regra de prova.
O que já está decidido é o status: referência superada não pode mais orientar
aparência, arte, UI, marketing ou lore visual dos três personagens.

## Cânone confirmado — manter

| Referência | Estado | Ação |
|---|---|---|
| `Docs/Classe_Especial_Personagens_Oficiais.md` | Novo documento canônico de aparência | Manter como fonte única |
| `Docs/Referencias/Classe_Especial/*.png` | 4 PNGs oficiais extraídos íntegros do DOCX | Manter; hashes no manifesto |
| `Docs/Referencias/Classe_Especial/manifest.json` | Proveniência, dimensões, bytes e SHA-256 | Manter e atualizar só com aprovação de Lucas |
| `Docs/A_Voz_Do_Caos_Vozes_Oficiais.md` | Vozes oficiais aprovadas em 2026-12-18 | Manter; complementa aparência com voz |
| `game-runtime/public/assets/voices/marshal-official-en.mp3` | Voz oficial do Marechal | Manter |
| `game-runtime/public/assets/voices/ambassador-uryan-horks-official-en.mp3` | Voz oficial da Embaixadora | Manter |
| `game-runtime/public/assets/voices/king-krapulla-official-en.mp3` | Voz oficial do King | Manter |
| `game-runtime/public/assets/voices/marshal-go-go-go-run-en.mp3` | Derivada aprovada da voz do Marechal | Manter |
| `Docs/Referencias/MKT_5/*.png` | 5 imagens-fonte preservadas do mesmo DOCX | Manter como fonte; não definem aparência dos três |

## Superado como referência de aparência — excluir da orientação visual

| Referência encontrada | Por que não é cânone | Ação segura |
|---|---|---|
| `game-runtime/src/game3d/officers.js` — `OCE-VALKON`, `OCE-MORRAK`, `OCE-SYLVEX` | São oficiais genéricos provisórios, não Marechal/Uryan/King | Não usar nomes/rostos como personagens; remapear ou aposentar em frente de gameplay com testes |
| `officers.js` — `operativeId` `OP_MALE_VANGUARD`, `OP_FEMALE_HEAVY_AFRICAN`, `OP_FEMALE_SNIPER` | Ligam a Classe Especial a operativos genéricos | Substituir por identidades canônicas quando houver modelos/retratos aprovados |
| `officers.js` — cores `#c8a27a`, `#b98a1e`, `#5c430d` e “paleta dourada canônica” | Paleta provisória anterior às referências oficiais | Tratar como placeholder de gameplay, nunca como aparência oficial |
| `Docs/Fase9b_Operativos_Rostos.md` — menção ao “colete dourado canônico dos Oficiais (OCE)” | Documento histórico de diagnóstico | Manter como histórico; a palavra “canônico” ali está superada por este inventário |
| Avatares GLB em `game-runtime/public/assets/avatars/` | São corpos genéricos de jogador/operativos | Não apresentar como Marechal, Uryan ou King |
| Catálogo/SVGs de operativos em `Content/Avatars/` | Identidades genéricas de operativo | Não usar como retrato dos três personagens |
| Poster/vídeo live action em `game-runtime/public/assets/video/` | Cena de entrada do CIGKV, não retrato oficial dos três | Manter para a entrada; não extrair aparência dos personagens dele |
| `game-runtime/public/assets/brand/kr-emblem-official.jpg` | Emblema de marca | Manter como marca; não é personagem |

## Diagnóstico

Antes desta frente, o repo tinha as **vozes oficiais** dos três personagens, mas
não tinha os **retratos oficiais** versionados. A Classe Especial jogável estava
representada por três oficiais genéricos (`OCE-VALKON`, `OCE-MORRAK`,
`OCE-SYLVEX`) ligados a operativos genéricos e a uma paleta dourada provisória.
Isso é mecânica/placeholder, não identidade visual aprovada.

Também não foi encontrado, nos diretórios de assets do runtime inventariados,
nenhum retrato oficial anterior do Marechal, da Embaixadora ou do King para
substituir: `avatars/` contém GLBs genéricos, `brand/` contém o emblema KR,
`video/` contém a entrada live action do CIGKV e `voices/` contém os áudios
oficiais. Portanto, a ação correta agora é **povoar o repo com as imagens
oficiais e congelar o cânone**, marcando o genérico como superado.

## Plano de exclusão/substituição sem quebrar o jogo

1. **Agora:** imagens oficiais + documento canônico + manifesto + este inventário.
2. **Próxima frente de identidade:** decidir com Lucas como os três personagens
   aparecem no jogo (retratos no QG/War’I, cenas, HUD, lobby e/ou modelos 3D),
   usando somente as referências canônicas.
3. **Migração de gameplay:** remapear `OCE_01/02/03` para identidades aprovadas ou
   aposentar os oficiais genéricos, atualizando servidor, simulação, catálogo,
   testes e saves/compatibilidade no mesmo PR.
4. **Exclusão física:** só depois da migração provada, remover nomes, cores,
   operativeIds e textos que ainda apresentem o genérico como Classe Especial.
5. **Guarda:** teste/manifesto deve falhar se um novo asset se declarar referência
   oficial dos três sem hash registrado e aprovação de Lucas.

## Critério de aceite

- As 4 imagens de personagem no repo têm SHA-256 idêntico ao PNG interno do DOCX.
- As 5 imagens-fonte restantes do DOCX também estão preservadas e classificadas.
- Nenhuma tela, documento ou asset novo pode chamar o genérico OCE de aparência
  oficial do Marechal, da Embaixadora ou do King.
- A exclusão física do placeholder só é declarada concluída após migração com
  testes verdes e veredito de Lucas no G100, quando houver mudança visível.
