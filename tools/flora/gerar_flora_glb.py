#!/usr/bin/env python3
"""Biblioteca GLB de flora do Khaaos Run — gerador determinístico (offline).

Uma árvore-herói por mundo, cadeia LOD0/LOD1/LOD2 num único .glb por
espécie (nodes `<nome>_LOD<n>`, fora da cena os LOD1+ — mesmo contrato de
`extractGltfLods` em assets3d.js), 1 material PBR alpha-MASK double-sided,
atlas 512² embutido (casca | massa foliar sólida | cluster de folhas com
alpha). Origem no chão (y=0, centro da base), Y-up, 1 unidade = 1 m.

Orçamentos (gate, não meta): LOD0 ≤ 4.500 tris, LOD1 ≤ 1.600, LOD2 ≤ 550,
arquivo ≤ 500 KB — a floresta é instanciada (Priadus Low ~246 árvores);
herói de 10–19 mil tris / 2,2 MB (biblioteca v1) não cabe no Low.

Uso:  python3 tools/flora/gerar_flora_glb.py [dir_saida]
Dep.: Pillow (só o gerador offline; o jogo consome os .glb versionados).
Determinístico por seed: mesmo código → mesmos bytes (hash no manifesto).
"""
import hashlib, io, json, math, os, random, struct, sys
from PIL import Image, ImageDraw, ImageFilter

# ---------------------------------------------------------------- atlas ----
# Layout do atlas 1024² (u): casca [0,.3125) · massa sólida [.3125,.40) ·
# cluster de folhas com alpha [.40,1]. v cresce para baixo na imagem;
# UV glTF tem origem no topo-esquerda, então v da imagem = v do UV.
BARK_U = (0.0, 0.3125)
SOLID_U = (0.3125, 0.40)
LEAF_U = (0.40, 1.0)


def _lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def make_atlas(spec, seed):
    rng = random.Random(seed * 7919)
    S = 512
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = img.load()
    bark, bark_dark = spec["bark"], spec["bark_dark"]
    solid = spec["leaf_dark"]
    rings = spec.get("rings", False)
    moss = spec.get("moss")
    for y in range(S):
        v = y / S
        for x in range(int(S * BARK_U[1])):
            u = x / (S * BARK_U[1])
            fiss = 0.5 + 0.5 * math.sin(u * 90 + math.sin(v * 22) * 3 + math.sin(u * 23) * 2)
            plate = 0.5 + 0.5 * math.sin(v * (150 if rings else 46) + math.sin(u * 40) * 1.5)
            n = rng.random() * 0.07 - 0.035
            f = 0.38 + 0.62 * fiss * (0.45 + 0.55 * plate)
            c = _lerp(bark_dark, bark, max(0.0, min(1.0, f + n)))
            if moss and v > 0.55 and rng.random() < (v - 0.55) * 1.1:
                c = _lerp(c, moss, 0.65)
            px[x, y] = (int(c[0] * 255), int(c[1] * 255), int(c[2] * 255), 255)
        for x in range(int(S * SOLID_U[0]), int(S * SOLID_U[1])):
            n = rng.random() * 0.14 - 0.07
            c = tuple(max(0.0, min(1.0, solid[i] * (0.75 + n))) for i in range(3))
            px[x, y] = (int(c[0] * 255), int(c[1] * 255), int(c[2] * 255), 255)
    # ruído por pixel não comprime em PNG (atlas estourava 1 MB): borra a
    # casca/massa — fissura e placa sobrevivem, o grão vira gradiente.
    left = img.crop((0, 0, int(S * SOLID_U[1]), S)).filter(ImageFilter.GaussianBlur(2.2))
    img.paste(left, (0, 0))
    # cluster de folhas: ~1.100 folhas elípticas com nervura, cobertura alta
    # (~78%) p/ o alpha-MASK sobreviver ao mip sem a copa sumir de longe.
    d = ImageDraw.Draw(img)
    x0, x1 = int(S * LEAF_U[0]), S
    leaf_len = spec.get("leaf_len", 46) * S / 1024
    for _ in range(900):
        cx, cy = rng.uniform(x0, x1), rng.uniform(0, S)
        ang = rng.uniform(0, math.tau)
        L = leaf_len * rng.uniform(0.6, 1.25)
        W = L * rng.uniform(0.30, 0.42)
        t = rng.random()
        c = _lerp(spec["leaf_dark"], spec["leaf_light"], t)
        if spec.get("dry") and rng.random() < 0.35:
            c = _lerp(c, (0.55, 0.45, 0.22), 0.6)
        col = (int(c[0] * 255), int(c[1] * 255), int(c[2] * 255), 255)
        ca, sa = math.cos(ang), math.sin(ang)
        pts = []
        for k in range(9):  # elipse apontada (folha), não retângulo
            a = k / 8 * math.tau
            ex, ey = math.cos(a) * L / 2, math.sin(a) * W / 2 * (1 - abs(math.cos(a)) * 0.35)
            pts.append((cx + ex * ca - ey * sa, cy + ex * sa + ey * ca))
        d.polygon(pts, fill=col)
        vein = tuple(int(v * 0.72) for v in col[:3]) + (255,)
        d.line([(cx - ca * L / 2, cy - sa * L / 2), (cx + ca * L / 2, cy + sa * L / 2)],
               fill=vein, width=2)
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return buf.getvalue()


# ------------------------------------------------------------- geometria ----
class Mesh:
    def __init__(self):
        self.pos, self.nor, self.uv, self.idx = [], [], [], []

    def vert(self, p, n, uv):
        self.pos.append(p); self.nor.append(n); self.uv.append(uv)
        return len(self.pos) - 1

    def tri(self, a, b, c):
        self.idx += [a, b, c]

    def quad(self, a, b, c, d):
        self.tri(a, b, c); self.tri(a, c, d)


def _norm(v):
    l = math.sqrt(sum(c * c for c in v)) or 1.0
    return tuple(c / l for c in v)


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def tube(m, pts, r0, r1, sides, u_region=BARK_U, v_repeat=2.0, ring_bump=0.0):
    rings = []
    for i, p in enumerate(pts):
        t = i / (len(pts) - 1)
        d = _norm(tuple(pts[min(i + 1, len(pts) - 1)][k] - pts[max(i - 1, 0)][k] for k in range(3)))
        ref = (0, 0, 1) if abs(d[2]) < 0.9 else (1, 0, 0)
        n1 = _norm(_cross(d, ref)); n2 = _cross(d, n1)
        r = (r0 * (1 - t) + r1 * t) * (1 + ring_bump * math.sin(t * 40))
        ring = []
        for j in range(sides + 1):  # vértice de costura p/ UV fechar
            a = j / sides * math.tau
            n = tuple(n1[k] * math.cos(a) + n2[k] * math.sin(a) for k in range(3))
            u = u_region[0] + (j / sides) * (u_region[1] - u_region[0]) * 0.96
            ring.append(m.vert(tuple(p[k] + n[k] * r for k in range(3)), n,
                               (u, (t * v_repeat) % 1.0)))
        rings.append(ring)
    for i in range(len(pts) - 1):
        for j in range(sides):
            m.quad(rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j])


def blob(m, center, radii, seed, detail=1):
    """Massa foliar interna (icosfera deformada, UV sólido) — dá volume
    escuro atrás dos cards; sem ela o alpha vira papelão vazado."""
    rng = random.Random(seed)
    t = (1 + math.sqrt(5)) / 2
    verts = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t),
             (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    faces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9),
             (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2),
             (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10),
             (8, 6, 7), (9, 8, 1)]
    verts = [_norm(v) for v in verts]
    if detail:  # subdivide 1× (80 tris)
        cache, new_faces = {}, []
        def mid(a, b):
            key = tuple(sorted((a, b)))
            if key not in cache:
                cache[key] = len(verts)
                verts.append(_norm(tuple((verts[a][k] + verts[b][k]) / 2 for k in range(3))))
            return cache[key]
        for a, b, c in faces:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            new_faces += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        faces = new_faces
    base = []
    for v in verts:
        wob = 1 + (rng.random() - 0.5) * 0.22
        p = tuple(center[k] + v[k] * radii[k] * wob for k in range(3))
        u = SOLID_U[0] + 0.02 + (v[0] * 0.5 + 0.5) * (SOLID_U[1] - SOLID_U[0] - 0.04)
        base.append(m.vert(p, v, (u, v[1] * 0.5 + 0.5)))
    for a, b, c in faces:
        m.tri(base[a], base[b], base[c])


def leaf_cards(m, rng, center, radii, count, size):
    for _ in range(count):
        th, ph = rng.uniform(0, math.tau), math.acos(rng.uniform(-1, 1))
        rr = rng.uniform(0.55, 1.0)
        p = tuple(center[k] + radii[k] * rr * (math.sin(ph) * math.cos(th) if k == 0 else
                    math.sin(ph) * math.sin(th) if k == 2 else math.cos(ph)) for k in range(3))
        # normal do card p/ fora e p/ cima: capta luz como copa, não papel
        n = _norm((p[0] - center[0], abs(p[1] - center[1]) * 0.9 + 0.35, p[2] - center[2]))
        ref = (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0)
        ax = _norm(_cross(n, ref)); ay = _cross(n, ax)
        rot = rng.uniform(0, math.tau)
        ax, ay = (tuple(ax[k] * math.cos(rot) + ay[k] * math.sin(rot) for k in range(3)),
                  tuple(-ax[k] * math.sin(rot) + ay[k] * math.cos(rot) for k in range(3)))
        s = size * rng.uniform(0.75, 1.3)
        # dobra leve no meio (2 tris com vértice central elevado = volume)
        u0 = rng.uniform(LEAF_U[0] + 0.02, LEAF_U[1] - 0.30)
        v0 = rng.uniform(0.02, 0.68)
        du, dv = 0.28, 0.30
        corners = [(-0.5, -0.34), (0.5, -0.34), (0.44, 0.38), (-0.44, 0.38)]
        ids = []
        for (cx, cy), (uu, vv) in zip(corners, [(u0, v0 + dv), (u0 + du, v0 + dv),
                                                (u0 + du, v0), (u0, v0)]):
            ids.append(m.vert(tuple(p[k] + (ax[k] * cx + ay[k] * cy) * s for k in range(3)), n, (uu, vv)))
        m.quad(ids[0], ids[1], ids[2], ids[3])


def strand(m, rng, top, length, width=0.09):
    """Cortina de musgo/vinha: fita vertical com UV de folhas."""
    prev = None
    u0 = rng.uniform(LEAF_U[0] + 0.05, LEAF_U[1] - 0.12)
    for i in range(4):
        t = i / 3
        q = (top[0] + math.sin(t * 5 + top[0]) * 0.07, top[1] - length * t,
             top[2] + math.cos(t * 4 + top[2]) * 0.07)
        a = m.vert((q[0] - width / 2, q[1], q[2]), (0, 0, 1), (u0, t))
        b = m.vert((q[0] + width / 2, q[1], q[2]), (0, 0, 1), (u0 + 0.07, t))
        if prev:
            m.quad(prev[0], prev[1], b, a)
        prev = (a, b)


def branch(m, rng, start, direction, length, r0, depth, sides, ends, spread=0.5, up=0.3):
    pts, d, p = [start], _norm(direction), start
    steps = 3
    for _ in range(steps):
        d = _norm((d[0] + rng.uniform(-.16, .16), d[1] + up * 0.20, d[2] + rng.uniform(-.16, .16)))
        p = tuple(p[k] + d[k] * length / steps for k in range(3))
        pts.append(p)
    tube(m, pts, r0, r0 * 0.55, sides)
    if depth <= 0:
        ends.append(p)
        return
    for _ in range(rng.randint(2, 3)):
        nd = (d[0] + rng.uniform(-spread, spread), d[1] + rng.uniform(0, up),
              d[2] + rng.uniform(-spread, spread))
        branch(m, rng, p, nd, length * rng.uniform(0.6, 0.78), r0 * 0.58,
               depth - 1, max(4, sides - 1), ends, spread, up)


# -------------------------------------------------------------- espécies ----
# Porte ancorado nos arquétipos de vegetation3d.js (identidade por mundo),
# escala herói legível no Low. LOD: (lados do tubo, profundidade, cards, tamanho)
LOD_PARAMS = [(7, 2, 1.0, 1.0), (5, 1, 0.42, 1.35), (4, 0, 0.16, 2.2)]


def build_tree(spec, lod):
    rng = random.Random(spec["seed"] + lod * 131)
    sides, depth, card_f, card_s = LOD_PARAMS[lod]
    m = Mesh()
    kind = spec["kind"]
    if kind == "palm":
        build_palm(m, rng, spec, lod, sides)
        return _ground(m)
    lean = spec.get("lean", 0.0)
    th, tr = spec["trunk_h"], spec["trunk_r"]
    tube(m, [(0, 0, 0), (lean * 0.4, th * 0.55, 0), (lean, th, 0)],
         tr, tr * 0.62, sides + 2, v_repeat=2.5)
    # raízes / sapopemas
    for k in range(spec.get("roots", 5)):
        a = k / spec.get("roots", 5) * math.tau + 0.3
        tube(m, [(math.cos(a) * tr * 0.6, th * 0.16, math.sin(a) * tr * 0.6),
                 (math.cos(a) * (tr + 0.55), 0.02, math.sin(a) * (tr + 0.55))],
             tr * 0.42, tr * 0.16, 4)
    if spec.get("buttress"):
        for k in range(6):
            a = k / 6 * math.tau + 0.2
            d = (math.cos(a), 0, math.sin(a))
            ids = [m.vert((d[0] * 0.15, 2.1, d[2] * 0.15), (-d[2], 0, d[0]), (0.05, 0.1)),
                   m.vert((d[0] * 1.55, 0.0, d[2] * 1.55), (-d[2], 0, d[0]), (0.16, 0.9)),
                   m.vert((d[0] * 0.2, 0.0, d[2] * 0.2), (-d[2], 0, d[0]), (0.22, 0.9))]
            m.tri(*ids)
    ends = []
    nb = spec["branches"]
    for k in range(nb):
        a = k / nb * math.tau + rng.uniform(-0.2, 0.2)
        branch(m, rng, (lean, th * 0.96, 0),
               (math.cos(a) * spec["spread"], spec["rise"], math.sin(a) * spec["spread"]),
               spec["branch_len"], tr * 0.45, depth, sides, ends,
               spread=spec.get("bspread", 0.5), up=spec.get("up", 0.3))
    cy, radii = spec["canopy_y"], spec["canopy_r"]
    center = (lean * 1.4, cy, 0)
    if lod < 2:
        # só a massa central, menor que a copa: blob nas pontas lia como
        # hexágono chapado na prova v2 (face grande, cor sólida)
        blob(m, center, tuple(r * 0.60 for r in radii), spec["seed"] + 7, detail=1)
    leaf_cards(m, rng, center, radii, int(spec["cards"] * card_f), spec["card_size"] * card_s)
    for e in ends:
        if rng.random() < spec.get("bare", 0.0):
            continue  # galho nu (Barburhen morto / acácia seca)
        # orçamento de cards das pontas é total, não por ponta (senão a
        # recursão multiplica o custo sem o olho ganhar copa)
        per_end = max(5, int(spec["cards"] * 0.7 * card_f / max(1, len(ends))))
        leaf_cards(m, rng, e, (radii[0] * 0.42, radii[1] * 0.62, radii[2] * 0.42),
                   per_end, spec["card_size"] * 0.9 * card_s)
    for _ in range(int(spec.get("strands", 0) * (1 if lod == 0 else 0.4))):
        a = rng.uniform(0, math.tau)
        strand(m, rng, (center[0] + math.cos(a) * radii[0] * rng.uniform(0.5, 0.95),
                        cy - radii[1] * 0.5, math.sin(a) * radii[2] * rng.uniform(0.5, 0.95)),
               rng.uniform(0.9, 1.9))
    if spec.get("aerial_roots"):
        for _ in range(7 if lod == 0 else 2):
            a = rng.uniform(0, math.tau); rr = rng.uniform(1.4, 2.8)
            top = (math.cos(a) * rr, rng.uniform(6.2, 7.6), math.sin(a) * rr)
            tube(m, [top, (top[0] * 0.94 + 0.12, top[1] * 0.66, top[2] * 0.94),
                     (top[0] * 0.97 - 0.08, top[1] * 0.33, top[2] * 0.97),
                     (top[0] * 0.92, 0.0, top[2] * 0.92)], 0.03, 0.055, 4,
                 v_repeat=3)
    return _ground(m)


def _ground(m):
    # pivô no chão exato: raízes tubulares mergulhavam ~7 cm abaixo de y=0
    min_y = min(p[1] for p in m.pos)
    if min_y < 0:
        m.pos = [(p[0], p[1] - min_y, p[2]) for p in m.pos]
    return m


def build_palm(m, rng, spec, lod, sides):
    # tronco curvo anelado ~7 m, coroa de frondes em fita arqueada com
    # alpha de folíolos, cocos e saia de frondes secas (UV de casca).
    pts, x = [], 0.0
    for i in range(7):
        t = i / 6
        x = 0.85 * t * t
        pts.append((x, 7.8 * t, 0.12 * math.sin(t * 2)))
    tube(m, pts, 0.30, 0.17, sides + 2, v_repeat=7, ring_bump=0.05)
    for k in range(5):
        a = k / 5 * math.tau
        tube(m, [(math.cos(a) * 0.18, 0.35, math.sin(a) * 0.18),
                 (math.cos(a) * 0.62, 0.02, math.sin(a) * 0.62)], 0.11, 0.05, 4)
    crown = (pts[-1][0], 7.85, pts[-1][2])
    blob(m, crown, (0.42, 0.34, 0.42), spec["seed"] + 5, detail=0)
    for k in range(6 if lod == 0 else 3):  # cocos
        a = k / 6 * math.tau + rng.uniform(0, 0.6)
        blob(m, (crown[0] + math.cos(a) * 0.34, crown[1] - 0.42, crown[2] + math.sin(a) * 0.34),
             (0.15, 0.18, 0.15), spec["seed"] + k, detail=0)
    fronds = [23, 16, 10][lod]
    for f in range(fronds):
        dry = f >= fronds - 3
        a = f / fronds * math.tau + rng.uniform(-0.15, 0.15)
        length = rng.uniform(3.0, 3.8) * (0.5 if dry else 1.0)
        lift = rng.uniform(0.45, 0.95) if not dry else -0.9
        segs = 5 if lod == 0 else 4
        prev = None
        u0 = rng.uniform(LEAF_U[0] + 0.03, LEAF_U[1] - 0.34) if not dry else 0.02
        for i in range(segs + 1):
            t = i / segs
            horiz = length * t * 0.92
            y = crown[1] + length * (math.sin(lift) * t - 0.85 * t * t)
            p = (crown[0] + math.cos(a) * horiz, y, crown[2] + math.sin(a) * horiz)
            w = (0.30 if dry else 0.66) * math.sin(math.pi * min(1.0, t * 1.15)) + 0.02
            side = (-math.sin(a), 0, math.cos(a))
            n = _norm((math.cos(a) * 0.4, 1.0, math.sin(a) * 0.4))
            uv_l = (u0, t) if not dry else (0.02, t)
            uv_r = (u0 + 0.30, t) if not dry else (0.24, t)
            va = m.vert(tuple(p[k] - side[k] * w for k in range(3)), n, uv_l)
            vb = m.vert(tuple(p[k] + side[k] * w for k in range(3)), n, uv_r)
            if prev:
                m.quad(prev[0], prev[1], vb, va)
            prev = (va, vb)


SPECIES = [
    dict(file="flora-cigkv-platano", world="CIGKV", name="Plátano de guerra",
         kind="tree", seed=11, trunk_h=3.1, trunk_r=0.36, lean=0.08, branches=6,
         spread=0.62, rise=0.8, branch_len=2.1, canopy_y=6.1,
         canopy_r=(2.55, 1.45, 2.55), cards=520, card_size=0.95, roots=5,
         bark=(0.52, 0.46, 0.38), bark_dark=(0.30, 0.26, 0.20),
         leaf_dark=(0.09, 0.27, 0.08), leaf_light=(0.36, 0.54, 0.19), leaf_len=48),
    dict(file="flora-barburhen-carvalho", world="Barburhen", name="Carvalho retomado pelo musgo",
         kind="tree", seed=22, trunk_h=3.8, trunk_r=0.48, lean=0.55, branches=7,
         spread=0.78, rise=0.42, branch_len=2.0, canopy_y=6.6, bspread=0.75, up=0.12,
         canopy_r=(2.6, 1.1, 2.6), cards=380, card_size=0.9, roots=6, bare=0.35,
         strands=22, moss=(0.36, 0.46, 0.30),
         bark=(0.36, 0.29, 0.22), bark_dark=(0.18, 0.15, 0.12),
         leaf_dark=(0.07, 0.20, 0.08), leaf_light=(0.28, 0.42, 0.16), leaf_len=42),
    dict(file="flora-priadus-figueira", world="Priadus", name="Figueira estranguladora",
         kind="tree", seed=33, trunk_h=4.6, trunk_r=0.72, lean=0.05, branches=7,
         spread=0.85, rise=0.55, branch_len=2.6, canopy_y=8.6,
         canopy_r=(3.2, 1.7, 3.2), cards=380, card_size=1.05, roots=7,
         buttress=True, aerial_roots=True, strands=10, moss=(0.20, 0.38, 0.20),
         bark=(0.42, 0.36, 0.30), bark_dark=(0.22, 0.19, 0.16),
         leaf_dark=(0.05, 0.24, 0.09), leaf_light=(0.30, 0.56, 0.22), leaf_len=54),
    dict(file="flora-ckesalth-acacia", world="Ckesalth", name="Acácia guarda-sol",
         kind="tree", seed=44, trunk_h=2.6, trunk_r=0.34, lean=0.30, branches=6,
         spread=0.9, rise=0.38, branch_len=1.9, canopy_y=5.1, bspread=0.6, up=0.18,
         canopy_r=(3.0, 0.7, 3.0), cards=380, card_size=0.9, roots=5, bare=0.2, dry=True,
         bark=(0.40, 0.30, 0.20), bark_dark=(0.22, 0.16, 0.11),
         leaf_dark=(0.16, 0.28, 0.10), leaf_light=(0.45, 0.52, 0.24), leaf_len=34),
    dict(file="flora-arukheea-palmeira", world="Arukheea", name="Palmeira costeira",
         kind="palm", seed=55, rings=True,
         bark=(0.50, 0.42, 0.32), bark_dark=(0.30, 0.25, 0.19),
         leaf_dark=(0.08, 0.30, 0.12), leaf_light=(0.38, 0.60, 0.24), leaf_len=66),
]

BUDGETS = {"tris": [4500, 1600, 550], "bytes": 500_000}


# ------------------------------------------------------------------ GLB ----
def write_glb(spec, meshes, atlas_png):
    bin_parts, views, accessors, gltf_meshes, nodes = [], [], [], [], []
    offset = 0

    def add_view(data, target=None):
        nonlocal offset
        pad = (-len(data)) % 4
        views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(data),
                      **({"target": target} if target else {})})
        bin_parts.append(data + b"\0" * pad)
        offset += len(data) + pad
        return len(views) - 1

    def add_accessor(view, comp, count, typ, mn=None, mx=None):
        acc = {"bufferView": view, "componentType": comp, "count": count, "type": typ}
        if mn is not None:
            acc["min"], acc["max"] = mn, mx
        accessors.append(acc)
        return len(accessors) - 1

    img_view = add_view(atlas_png)
    for lod, m in enumerate(meshes):
        pos = b"".join(struct.pack("<3f", *p) for p in m.pos)
        nor = b"".join(struct.pack("<3f", *n) for n in m.nor)
        uv = b"".join(struct.pack("<2f", *t) for t in m.uv)
        idx = b"".join(struct.pack("<H", i) for i in m.idx)
        mn = [min(p[k] for p in m.pos) for k in range(3)]
        mx = [max(p[k] for p in m.pos) for k in range(3)]
        prim = {"attributes": {
                    "POSITION": add_accessor(add_view(pos, 34962), 5126, len(m.pos), "VEC3", mn, mx),
                    "NORMAL": add_accessor(add_view(nor, 34962), 5126, len(m.nor), "VEC3"),
                    "TEXCOORD_0": add_accessor(add_view(uv, 34962), 5126, len(m.uv), "VEC2")},
                "indices": add_accessor(add_view(idx, 34963), 5123, len(m.idx), "SCALAR"),
                "material": 0, "mode": 4}
        gltf_meshes.append({"name": f"{spec['file']}_LOD{lod}", "primitives": [prim]})
        nodes.append({"name": f"{spec['file']}_LOD{lod}", "mesh": lod})
    doc = {
        "asset": {"version": "2.0", "generator": "Khaaos Run tools/flora/gerar_flora_glb.py"},
        "scene": 0,
        "scenes": [{"name": spec["file"], "nodes": [0]}],  # LOD1+ fora da cena
        "nodes": nodes, "meshes": gltf_meshes,
        "materials": [{"name": f"{spec['file']}-pbr", "doubleSided": True,
                       "alphaMode": "MASK", "alphaCutoff": 0.35,
                       "pbrMetallicRoughness": {
                           "baseColorTexture": {"index": 0},
                           "metallicFactor": 0.0, "roughnessFactor": 0.92}}],
        "textures": [{"source": 0, "sampler": 0}],
        "images": [{"mimeType": "image/png", "bufferView": img_view,
                    "name": f"{spec['file']}-atlas"}],
        "samplers": [{"magFilter": 9729, "minFilter": 9987,
                      "wrapS": 10497, "wrapT": 10497}],
        "bufferViews": views, "accessors": accessors,
        "buffers": [{"byteLength": offset}],
        "extras": {"world": spec["world"], "species": spec["name"],
                   "origin": "ground-center", "units": "meters", "up": "Y"},
    }
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * ((-len(js)) % 4)
    binb = b"".join(bin_parts)
    total = 12 + 8 + len(js) + 8 + len(binb)
    return (struct.pack("<III", 0x46546C67, 2, total)
            + struct.pack("<II", len(js), 0x4E4F534A) + js
            + struct.pack("<II", len(binb), 0x004E4942) + binb)


def main(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    manifest = []
    for spec in SPECIES:
        atlas = make_atlas(spec, spec["seed"])
        meshes = [build_tree(spec, lod) for lod in range(3)]
        glb = write_glb(spec, meshes, atlas)
        tris = [len(m.idx) // 3 for m in meshes]
        dims = [round(max(p[k] for p in meshes[0].pos) - min(p[k] for p in meshes[0].pos), 2)
                for k in range(3)]
        for lod, t in enumerate(tris):
            assert t <= BUDGETS["tris"][lod], f"{spec['file']} LOD{lod} {t} tris > orçamento"
        assert len(glb) <= BUDGETS["bytes"], f"{spec['file']} {len(glb)} B > orçamento"
        path = os.path.join(out_dir, spec["file"] + ".glb")
        with open(path, "wb") as fh:
            fh.write(glb)
        entry = {"file": spec["file"] + ".glb", "world": spec["world"],
                 "species": spec["name"], "bytes": len(glb), "tris": tris,
                 "dims_m": dims, "sha256": hashlib.sha256(glb).hexdigest()}
        manifest.append(entry)
        print(f"{entry['file']}: {len(glb)} B tris={tris} dims={dims} "
              f"sha={entry['sha256'][:12]}")
    with open(os.path.join(out_dir, "flora-glb-manifest.json"), "w") as fh:
        json.dump({"budgets": BUDGETS, "species": manifest}, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return manifest


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
