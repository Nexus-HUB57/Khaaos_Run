#!/usr/bin/env python3
"""Khaaos Run mascot asset pipeline (our corrected version, 2027-01-01).

Arte = GLB externo esculpido/gerado e refinado; codigo do jogo so carrega.
Este script roda DENTRO do Blender headless (bpy) para validar/padronizar/
exportar, e FORA do Blender apenas para os testes puros de validacao
(nomenclatura, orcamento, anatomia proibida) -- sem bpy instalado.

Correcoes vs script externo auditado:
- Sem clear_scene()+open_mainfile redundante/destrutivo: abre o .blend
  uma vez, apos conferir que o arquivo existe.
- Decimate NUNCA muta o LOD0: LOD1 e gerado em duplicatas e as duplicatas
  sao removidas depois; a cena master fica intacta.
- Pivot: nao aplica transform no armature (quebra bind/skin). Move apenas
  a raiz e valida o ponto mais baixo avaliado; aguia em perch/hover usa
  --ground-offset explicito em vez de forcar Z=0.
- FBX/UE5 e OPCIONAL e gated (--ue5): UE5.8 so apos identidade web
  provada no G100 (decisao Lucas). Eixo UE: forward -Y, up Z (Unreal e
  Z-up); o preset Y-up/-Z do script externo e convencao glTF, nao UE.
- Draco e OPCIONAL (--draco): so habilitar com decoder embarcado e
  provado no loader do jogo; padrao e GLB sem Draco (Meshopt e a
  alternativa a provar). Quantizacao nao e promessa de tamanho.
- Orcamento G100 manda: LOD0 <= 22k tris, LOD1 <= 8k, LOD2 <= 3k.
  Os 35-45k do script externo estouram o teto mobile e foram rejeitados.
- Validacao FALHA (nao so warning): prefixo fora do padrao, tris acima
  do orcamento, animacao obrigatoria ausente, e aguia com braco/mao
  humanoide (N9/N10: apenas asas, torso blindado e duas patas c/ garras).
- export_apply=False: aplicar modificadores as cegas pode quebrar skin/
  shape keys; modificadores nao-armature devem vir aplicados no master.
- Ordem de producao: Pastor N1 primeiro (spike aprovado por Lucas),
  nao Gorila. Procedural ?mascots=1 ja removido do caminho (#777
  fechada sem merge, reprovada visual); loader aponta p/ GLB real.

Uso (Blender headless, apos aprovacao de instalacao):
  blender --background --python khaaos_mascot_pipeline.py -- \
    --blend assets_source/shepherd_master.blend --mascot shepherd \
    --out public/assets/mascots/shepherd [--draco] [--ue5]

Testes puros (sem Blender):
  python3 -m unittest discover -s tests
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys

try:  # pragma: no cover - so existe dentro do Blender
    import bpy  # type: ignore
    from mathutils import Vector  # type: ignore
except Exception:  # fora do Blender: apenas validacao pura
    bpy = None
    Vector = None

# Orcamento G100 (auditoria pipeline real 2027-01-01): 2K web, nao 4K.
CONFIG = {
    "shepherd": {"mass": 25, "lod0_max_tris": 22000, "lod1_max_tris": 8000,
                 "lod2_max_tris": 3000,
                 "animations": ["Idle", "Walk", "Run", "Bite", "Howl",
                                "Damage", "Death"]},
    "gorilla": {"mass": 150, "lod0_max_tris": 22000, "lod1_max_tris": 8000,
                "lod2_max_tris": 3000,
                "animations": ["Idle", "Walk", "Run", "Attack",
                               "GroundSlam", "Damage", "Death"]},
    "eagle": {"mass": 8, "lod0_max_tris": 22000, "lod1_max_tris": 8000,
              "lod2_max_tris": 3000,
              "animations": ["Idle", "Fly", "DiveAttack", "Screech",
                             "Damage", "Death"]},
}

REQUIRED_PREFIXES = ("base_", "attach_", "teeth_", "beak_", "claws_",
                     "socket_")
# Aguia N9/N10: proibido braco/mao humanoide em qualquer nivel.
EAGLE_FORBIDDEN = ("arm", "hand", "braco", "mao", "finger", "dedo")


def validate_names(mascot_key, mesh_names):
    """Retorna lista de erros (vazia = ok). Puro, testavel sem Blender."""
    errors = []
    if mascot_key not in CONFIG:
        errors.append(f"mascote desconhecido: {mascot_key}")
        return errors
    if not any(n.startswith("base_") for n in mesh_names):
        errors.append("nenhuma malha base_* (corpo N1) encontrada")
    for name in mesh_names:
        if not name.startswith(REQUIRED_PREFIXES):
            errors.append(f"malha '{name}' fora dos prefixos {REQUIRED_PREFIXES}")
        if mascot_key == "eagle":
            low = name.lower()
            if any(tok in low for tok in EAGLE_FORBIDDEN):
                errors.append(
                    f"aguia com parte humanoide proibida: '{name}' "
                    "(apenas asas, torso blindado e patas com garras)")
    return errors


def validate_budget(mascot_key, total_tris, lod="lod0"):
    cfg = CONFIG[mascot_key]
    cap = cfg[f"{lod}_max_tris"]
    if total_tris > cap:
        return [f"{lod} {total_tris} tris acima do teto G100 {cap}"]
    return []


def validate_animations(mascot_key, action_names):
    missing = [a for a in CONFIG[mascot_key]["animations"]
               if a not in action_names]
    return [f"animacao obrigatoria ausente: {a}" for a in missing]


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


# ---------------------------------------------------------------- Blender
def _require_bpy():
    if bpy is None:
        raise SystemExit("bpy ausente: rode dentro do Blender headless "
                         "(instalacao do Blender exige aprovacao).")


def open_master(blend_file):
    _require_bpy()
    if not os.path.isfile(blend_file):
        raise SystemExit(f".blend nao encontrado: {blend_file}")
    # Uma abertura so. Nada de read_factory_settings antes (apagava a cena
    # e o open seguinte tornava o clear redundante e confuso).
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend_file))
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0  # 1u = 1m


def scene_report(mascot_key):
    meshes, total = [], 0
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
            meshes.append({"name": obj.name, "tris": tris})
            total += tris
    actions = [a.name for a in bpy.data.actions]
    errors = (validate_names(mascot_key, [m["name"] for m in meshes])
              + validate_budget(mascot_key, total, "lod0")
              + validate_animations(mascot_key, actions))
    return {"mascot": mascot_key, "meshes": meshes, "total_tris": total,
            "animations": actions, "errors": errors}


def check_ground_pivot(ground_offset=0.0):
    """Valida (nao corrige as cegas) o ponto mais baixo avaliado."""
    deps = bpy.context.evaluated_depsgraph_get()
    min_z = None
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        ev = obj.evaluated_get(deps)
        for corner in ev.bound_box:
            z = (ev.matrix_world @ Vector(corner)).z
            min_z = z if min_z is None else min(min_z, z)
    if min_z is None:
        return ["nenhuma malha para validar pivot"]
    if abs(min_z - ground_offset) > 0.01:
        return [f"pivot: ponto mais baixo z={min_z:.3f}, esperado "
                f"{ground_offset:.3f} (corrigir na raiz, sem aplicar "
                "transform no armature)"]
    return []


def export_glb(path, use_draco=False):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True,
        export_apply=False,  # nao aplicar modificadores as cegas
        export_texcoords=True, export_normals=True,
        export_materials="EXPORT", export_animations=True,
        export_skins=True,
        export_draco_mesh_compression_enable=use_draco,
    )


def export_fbx_ue5(path):
    """Gated: so com --ue5, apos identidade web provada no G100."""
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.fbx(
        filepath=path, global_scale=1.0, apply_unit_scale=True,
        axis_forward="-Y", axis_up="Z",  # Unreal e Z-up
        object_types={"ARMATURE", "MESH"}, add_leaf_bones=False,
        bake_anim=True, bake_anim_use_all_actions=True,
        path_mode="COPY", embed_textures=True,
    )


def export_lod1_glb(path, ratio, use_draco=False):
    """LOD1 em duplicatas; master/LOD0 intactos ao final."""
    dupes = []
    for obj in list(bpy.data.objects):
        if obj.type == "MESH" and obj.name.startswith(("base_", "attach_")):
            dup = obj.copy()
            dup.data = obj.data.copy()
            dup.name = obj.name + "__lod1"
            bpy.context.collection.objects.link(dup)
            mod = dup.modifiers.new(name="LOD1_Decimate", type="DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = ratio
            dupes.append(dup)
    try:
        # Esconde originais durante o export do LOD1.
        hidden = []
        for obj in bpy.data.objects:
            if obj not in dupes and obj.type == "MESH":
                hidden.append((obj, obj.hide_viewport))
                obj.hide_viewport = True
        try:
            export_glb(path, use_draco=use_draco)
        finally:
            for obj, was in hidden:
                obj.hide_viewport = was
    finally:
        for dup in dupes:
            bpy.data.objects.remove(dup, do_unlink=True)


def process(args):
    open_master(args.blend)
    report = scene_report(args.mascot)
    report["errors"] += check_ground_pivot(args.ground_offset)
    if report["errors"]:
        print(json.dumps(report, indent=2, ensure_ascii=False))
        raise SystemExit("validacao falhou; nada exportado")
    out = args.out
    export_glb(os.path.join(out, "web", f"{args.mascot}_LOD0.glb"),
               use_draco=args.draco)
    ratio = CONFIG[args.mascot]["lod1_max_tris"] / max(
        report["total_tris"], 1)
    export_lod1_glb(os.path.join(out, "web", f"{args.mascot}_LOD1.glb"),
                    ratio=min(ratio, 1.0), use_draco=args.draco)
    if args.ue5:
        export_fbx_ue5(os.path.join(out, "ue5", f"{args.mascot}_LOD0.fbx"))
    for root, _dirs, files in os.walk(out):
        for name in files:
            if name.endswith((".glb", ".fbx")):
                p = os.path.join(root, name)
                report.setdefault("exports", []).append(
                    {"path": p, "bytes": os.path.getsize(p),
                     "sha256": sha256_file(p)})
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, f"{args.mascot}_audit.json"), "w",
              encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)
    print(f"[OK] {args.mascot} exportado -> {out}")


def parse_args(argv):
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blend", required=True)
    parser.add_argument("--mascot", required=True, choices=sorted(CONFIG))
    parser.add_argument("--out", required=True)
    parser.add_argument("--draco", action="store_true",
                        help="so com decoder provado no loader do jogo")
    parser.add_argument("--ue5", action="store_true",
                        help="gated: UE5 apos identidade web no G100")
    parser.add_argument("--ground-offset", type=float, default=0.0,
                        help="aguia perch/hover: offset explicito")
    return parser.parse_args(argv)


if __name__ == "__main__":
    process(parse_args(sys.argv[1:]))
