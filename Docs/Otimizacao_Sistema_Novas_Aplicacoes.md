# Otimização do sistema com as novas aplicações — plano KR/Forge

Data: 2027-01-01. Pergunta de Lucas: "Você consegue otimizar nossos sistema com essas novas aplicações?"
Resposta curta: sim — absorvendo processo, sem dependência cega, sem Ctrl+C/Ctrl+V,
com Hero Gate e medição no G100. Este documento é plano/spec; não entrega asset,
presença nem performance por si só. Merge e veredito: Lucas.

## Princípios que governam

1. Hero Gate (#778): referência → hero em tamanho de telefone → orçamento G100 →
   sistema/escala → liberação com prova → veredito Lucas. Sem hero aprovado,
   não multiplicar mundos, níveis, variantes ou painel.
2. Arte × código: arte é GLB externo com rig/animações; código carrega, acopla
   peças `attach_*`, troca material e anima. Placeholder procedural nunca é asset.
3. Engenharia reversa de processo, implementação nossa. Referência externa é
   régua/princípio auditado, nunca dependência, código ou asset copiado.
4. Orçamento antes da promessa: tris, draws, textura, overdraw, frametime
   mediana/p5 medidos no G100 Low/High, retrato e paisagem.
5. Um dono por frente, stall declarado cedo, kill criteria antes de nascer.

## Estado auditado (2027-01-01)

- Stack real: Vite 6 + JavaScript ESM + three ^0.169.0. Sem Next/React/R3F.
- Main/BUILD `abd0da0`; #776 iluminação, #778 Hero Gate, #779 arquitetura
  mascotes, #780 pipeline Blender, #781 workflow export auditados e abertos.
- Mascotes: cânone + 30 imagens oficiais na main; nenhum GLB aprovado, nenhum
  mascote no ar; Fatia 1 procedural reprovada por Lucas ("muito Roblox", #777
  fechada sem merge). Pastor N1 é o único hero em curso (Forge #400, spike
  comparativo autorizado, gasto/conta ainda gated por Lucas).
- Flora: #774 sonda/baseline atrás de flag mergeada; presença ainda não
  aumentou; próxima fase espera veredito/medição de Lucas no G100.
- Solo: resolvedor próprio de material sob o pé já existe; falta umidade,
  velocidade em lama e pegada cosmética. GroundsJS não adotado (Three
  incompatível, escala 40×40 m vs arena ~894 m, G100 não provado).
- EVA: treinamento #387 mergeado; skills de pipeline mascotes na Forge #402;
  Gate de Leitura e receipts pendentes — currículo não é capacidade provada.

## Prioridades e ganhos mensuráveis

### P0 — Hero Pastor N1 (Ben57 AI / Forge / EVA em treinamento)
Spike comparativo autorizado → silhueta julgada por Lucas em tamanho de
telefone → refinamento (retopo/UV/PBR 2K) → rig quadrúpede + trote com foot
lock → orçamento G100 → PR de jogo atrás de flag.
Ganho mensurável: primeiro asset hero aprovado; LOD0 ≤22k tris, LOD1 ≤8k,
LOD2 ≤3k, ≤8 draws, basecolor 2K/normal 1K/ORM 1K; frametime Low sem
regressão >5% vs baseline na rota de julgamento.
Kill: silhueta errada nos candidatos, patas fundidas, leitura blocky →
rota IA morre, conversa artista externo por decisão de Lucas.

### P0 — Flora presença com overdraw (Ben2)
Baseline Priadus/CIGKV medido → variantes uma por vez atrás de flag
(FrontSide, alphaToCoverage, count dinâmico, faixa alpha curta/impostor
opaco) → presença sub-bosque CIGKV/Ckesalth/Arukheea Low comprada com
orçamento liberado. Princípio Horizon traduzido: não pintar o invisível;
dossel opaco #761 já cumpre, grama/sub-bosque alpha é o gargalo.
Ganho mensurável: ≥10% frametime Low OU mesma performance com presença
maior contada no 1º quadro/corredor; histerese 110–118 m sem flicker.
Kill: folha afinada, flicker, frametime imóvel → variante morre no spike.

### P1 — Asset pipeline GLB/LOD/Draco (Ben57 AI)
Pipeline Blender corrigido #780 (decimate em duplicatas, master intacto,
validação de prefixos/orçamento, águia sem braços humanoides), workflow
export artifact-only #781 (sem push na main, permissões mínimas, actions
pinadas). Draco/Meshopt só com decoder servido e ganho medido de download/
parse no G100; sem decoder provado, GLB sem compressão de malha.
Ganho mensurável: tamanho de download, tempo de parse/primeiro quadro,
memória; entrada no jogo só via PR humana + prova visual + merge Lucas.

### P1 — Viewer JS no painel de Guildas (Ben57 AI)
Viewer em JS da casa (sem React), carga via assets3d.js, SkeletonUtils.clone
quando houver clone, seletor N1–N10 lendo SSOT, attach_*/material swap em
cache, render sob demanda, DPR por tier, dispose completo testado 20×.
Sem GLB aprovado: ficha + referência 2D oficial, sem vida fingida.
Ganho mensurável: frametime do painel, memória após abrir/fechar, zero
vazamento GPU; aura N8–N10 gated por tier/overdraw medido.

### P1 — Solo umidade/pegada (Ben2 ou Ben57, um dono)
Estender resolvedor próprio: wet + fator de afundamento/velocidade, som por
material/umidade, pegada como decalque cosmético temporário perto da câmera,
máscaras orgânicas rua→lama→poça. Sem GroundsJS, sem upgrade forçado do Three.
Ganho mensurável: custo por passo (consulta só no strike), draws de decalque
com teto, prova visual CIGKV lama/poça no telefone.

### P2 — EVA skills apresentadas (Ben57 AI)
Gate de Leitura ≥9/10 → artefato pequeno datado com receipt/hash → veredito
Lucas por gate. Skills: naming base_/attach_/teeth_/beak_/claws_, sockets,
PBR, LOD, rig/clipes, validação telefone. PhD só após 3 animais completos
aprovados no G100, como reconhecimento de Lucas.
Ganho mensurável: receipts versionados, taxa de aprovação por gate, tempo
até stall declarado (ack 30 min, checkpoint 2 h).

### P2 — Iluminação hero (Ben57 AI)
Um quadro hero CIGKV céu azul e um Ckesalth dourado (#776) antes de calibrar
parâmetros em escala. Ganho: identidade por mundo sem custo novo de shader;
calibração numérica só com prova G100 Low/High.

## Riscos

- Image-to-3D inventa lado oculto: refinamento obrigatório, kill de silhueta.
- Licença/privacidade de rota externa: só Pastor N1 sobe, termos conferidos
  no dia, payload deletado, gasto/conta só com aprovação específica de Lucas.
- Polycount/textura de tabela externa estoura G100: orçamento da casa manda.
- Workflow com escrita na main fura "Lucas mergeia": artifact-only sempre.
- Paralelismo sem julgamento: fila de PRs docs não é progresso visual.
- Dependência nova (React, GroundsJS, skill externa) sem gate: proibida.

## Ordem de PRs e donos

1. #776 iluminação cânone (Ben57) — merge Lucas.
2. #778 Hero Gate processo (Ben57) — adoção e merge Lucas.
3. #779 arquitetura mascotes, #780 pipeline Blender, #781 workflow export
   (Ben57) — merge Lucas, rechecar CI/head se main andar.
4. Forge #400 Pastor N1 plano/receipt e #402 EVA skills — merge Lucas.
5. Spike Pastor N1 (Ben57) — só após aprovação conta/gasto; silhueta Lucas.
6. Flora baseline/variantes (Ben2) — após veredito/medição G100 de Lucas.
7. Viewer JS e solo umidade — só após hero/baseline aprovados, um dono cada.

Nenhuma etapa promete mascote no ar, presença de flora ou ganho de FPS antes
da medição correspondente no aparelho de Lucas.
