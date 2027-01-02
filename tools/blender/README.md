# Pipeline Blender dos mascotes — auditoria e versão corrigida

Decisão Lucas 2027-01-01: placeholder procedural reprovado ("muito
Roblox"); arte = GLB externo real, código só carrega. #777 fechada sem
merge. Ordem: **Pastor N1 primeiro** (spike aprovado), não Gorila —
o checklist externo mandava Gorila primeiro e foi corrigido.

## Bugs do script externo auditado (não executado cegamente)

1. `clear_scene()` + `open_mainfile`: redundante/destrutivo — abre uma vez.
2. Decimate mutava a cena: LOD1 destruía o master/LOD0 em memória e um
   segundo export sairia decimado. Corrigido: duplicatas removidas depois.
3. `enforce_ground_pivot` aplicava transform no armature — quebra
   bind/skin. Corrigido: valida pivot avaliado, corrige na raiz; águia
   perch/hover usa `--ground-offset` explícito.
4. FBX "Y-up p/ UE5": Unreal é Z-up (forward -Y, up Z). E UE5 é gated
   (`--ue5`): UE5.8 só após identidade web provada no G100.
5. Draco ligado por padrão sem decoder provado no loader: virou opt-in
   (`--draco`). Meshopt é a alternativa a provar.
6. Orçamento 35–45k tris estoura o teto G100: LOD0 ≤22k, LOD1 ≤8k,
   LOD2 ≤3k; PBR 2K web (4K só master/UE gated).
7. Validação era só warning: agora falha — prefixo, orçamento, animação
   obrigatória e águia com braço/mão humanoide (N9/N10 proibido; atenção:
   `attach_wing_armor` dispara o filtro por conter "arm" — usar
   `attach_wingplate`).
8. `export_apply=True` às cegas pode quebrar skin/shape keys: `False`.

## Uso

Blender **não instalado** nesta VM e não será sem aprovação. Testes
puros rodam sem Blender:

    python3 -m unittest discover -s tools/blender/tests

Com Blender aprovado e master refinado (retopo/UV/PBR/rig):

    blender --background --python tools/blender/khaaos_mascot_pipeline.py -- \
      --blend assets_source/shepherd_master.blend --mascot shepherd \
      --out public/assets/mascots/shepherd

Saída: `web/<mascote>_LOD0.glb`, `web/<mascote>_LOD1.glb`,
`<mascote>_audit.json` com tris, animações, bytes e SHA-256.
