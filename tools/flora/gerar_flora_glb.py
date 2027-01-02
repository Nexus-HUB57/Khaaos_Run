#!/usr/bin/env python3
"""Biblioteca GLB de flora do Khaaos Run — gerador determinístico (offline).

Uma árvore-herói + uma espécie de sub-bosque + uma de solo por mundo
(ciclo 2, 2027-01-01: camada de presença que faltava — veredito G100
"sem presença da flora respectiva"; ciclo 3, 2027-01-02: estrato do
solo, o que o jogador vê aos pés; nomes de sub-bosque/solo são proposta
da biblioteca, não cânone novo), cadeia LOD0/LOD1/LOD2 num único .glb por
espécie (nodes `<nome>_LOD<n>`, fora da cena os LOD1+ — mesmo contrato de
`extractGltfLods` em assets3d.js), 1 material PBR alpha-MASK double-sided,
atlas embutido (512² herói, 256² sub-bosque: casca | massa foliar sólida |
cluster de folhas com alpha). Origem no chão (y=0, centro da base), Y-up, 1 unidade = 1 m.
Ciclo 5 (2027-01-02): atlas em 3 camadas (fundo escuro + folhas menores/
mais numerosas + destaque de ponta, cobertura alpha medida ≥70% em todas
as espécies), casca com fissuras nítidas/nós/musgo em manchas, PNG em
paleta de 256 cores (alpha binário preservado) e cards de copa dobrados
na diagonal com normais por triângulo — mesmo nº de tris, gates intactos.
Ciclo 6 (2027-01-02): densifica só as espécies mais esparsas dentro dos
gates (palmeira herói, palmeira-anã, samambaia gigante, acácia) — mais
frondes em 3 camadas de coroa, folíolos mais largos/longos, cards a mais
na acácia; as outras 11 espécies saem byte-idênticas ao ciclo 5.
Ciclo 7 (2027-01-02): retenção de silhueta no LOD2 (o que o Low vê de
longe) das 3 frondosas — medido por IoU da máscara alpha LOD2×LOD0 em
4 yaws, palmeira/palmeira-anã/samambaia retinham só 0,38–0,44 de IoU
(área 0,43–0,57 do LOD0), as piores da biblioteca; fita/folíolo mais
largos e longos só no LOD2 compensa o nº menor de frondes sem tocar
LOD0/LOD1 nem os gates; as outras 12 espécies byte-idênticas ao ciclo 6.

Orçamentos (gate, não meta): herói LOD0 ≤ 4.500 tris, LOD1 ≤ 1.600,
LOD2 ≤ 550, arquivo ≤ 500 KB; sub-bosque (plantado em maior número quando
a troca vier) LOD0 ≤ 1.800, LOD1 ≤ 700, LOD2 ≤ 260, arquivo ≤ 220 KB;
solo (o estrato mais numeroso do plantio futuro) LOD0 ≤ 1.100,
LOD1 ≤ 480, LOD2 ≤ 200, arquivo ≤ 200 KB — a
floresta é instanciada (Priadus Low ~246 árvores);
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
    S = spec.get("atlas", 512)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = img.load()
    bark, bark_dark = spec["bark"], spec["bark_dark"]
    solid = spec["leaf_dark"]
    rings = spec.get("rings", False)
    moss = spec.get("moss")
    # nós da casca: centros determinísticos em uv da faixa de casca
    knots = [(rng.uniform(0.08, 0.92), rng.uniform(0.05, 0.95)) for _ in range(7)]
    for y in range(S):
        v = y / S
        for x in range(int(S * BARK_U[1])):
            u = x / (S * BARK_U[1])
            fiss = 0.5 + 0.5 * math.sin(u * 110 + math.sin(v * 26) * 3.2 + math.sin(u * 29) * 2.2)
            fiss = fiss ** 1.6  # fissuras mais nítidas/estreitas (ciclo 5)
            plate = 0.5 + 0.5 * math.sin(v * (170 if rings else 58) + math.sin(u * 46) * 1.6)
            plate = plate ** (2.2 if rings else 1.4)
            n = rng.random() * 0.035 - 0.0175
            if rings:  # palmeira: anéis horizontais mandam, fibra é textura
                f = 0.32 + 0.68 * plate * (0.55 + 0.45 * fiss)
            elif spec.get("dry"):  # Ckesalth seco: placa clara, fenda escura
                f = 0.22 + 0.85 * fiss * (0.30 + 0.70 * plate)
            else:
                f = 0.30 + 0.70 * fiss * (0.38 + 0.62 * plate)
            c = _lerp(bark_dark, bark, max(0.0, min(1.0, f + n)))
            for ku, kv in knots:  # anéis concêntricos ao redor do nó
                du, dv = (u - ku) * 0.9, (v - kv) * 2.4
                d2 = du * du + dv * dv
                if d2 < 0.012:
                    ring = 0.5 + 0.5 * math.sin(math.sqrt(d2) * 260)
                    c = _lerp(c, bark_dark, 0.55 * (1 - d2 / 0.012) * (0.4 + 0.6 * ring))
            if moss and v > 0.45:
                # musgo em manchas (campo de baixa frequência), não salpico:
                # Barburhen/Priadus retomados, legível de longe e comprime.
                field = (math.sin(u * 17 + v * 9) + math.sin(v * 23 - u * 7)
                         + math.sin((u + v) * 31)) / 3
                if field > 0.18:
                    c = _lerp(c, moss, min(0.8, (field - 0.18) * 1.5)
                              * min(1.0, (v - 0.45) * 2.2))
            px[x, y] = (int(c[0] * 255), int(c[1] * 255), int(c[2] * 255), 255)
        for x in range(int(S * SOLID_U[0]), int(S * SOLID_U[1])):
            u = x / S
            # massa interna mosqueada (profundidade atrás dos cards)
            mottle = (math.sin(u * 173 + v * 67) + math.sin(v * 211 - u * 97)) / 2
            n = rng.random() * 0.05 - 0.025
            c = tuple(max(0.0, min(1.0, solid[i] * (0.66 + 0.20 * (0.5 + 0.5 * mottle) + n)))
                      for i in range(3))
            px[x, y] = (int(c[0] * 255), int(c[1] * 255), int(c[2] * 255), 255)
    # ruído por pixel não comprime em PNG: borra casca/massa (ciclo 5:
    # 1.5 em vez de 2.2 — fissura/nó/anéis sobrevivem mais nítidos).
    left = img.crop((0, 0, int(S * SOLID_U[1]), S)).filter(ImageFilter.GaussianBlur(1.5))
    img.paste(left, (0, 0))
    # Cluster de folhas em 3 camadas (ciclo 5). O ciclo 4 media cobertura
    # alpha real de 33–75% (o comentário dizia ~78%): copa sumia no mip.
    # Fundo escuro em manchas + folhas menores/mais numerosas + grão claro
    # levam a cobertura medida a ≥70% em todas as espécies (manifesto),
    # sem virar retângulo sólido — os furos seguem irregulares.
    d = ImageDraw.Draw(img)
    x0, x1 = int(S * LEAF_U[0]), S
    leaf_len = spec.get("leaf_len", 46) * S / 1024
    # contagens normalizadas pela área da folha: cobertura ~constante
    # entre espécies de folha grande (palmeira) e pequena (acácia seca)
    k = max(0.55, min(2.3, (48 / spec.get("leaf_len", 46)) ** 2))

    def leaf(cx, cy, L, W, col, vein=True, tip=False):
        ang = rng.uniform(0, math.tau)
        ca, sa = math.cos(ang), math.sin(ang)
        pts = []
        for j in range(9):  # elipse apontada (folha), não retângulo
            a = j / 8 * math.tau
            ex, ey = math.cos(a) * L / 2, math.sin(a) * W / 2 * (1 - abs(math.cos(a)) * 0.35)
            pts.append((cx + ex * ca - ey * sa, cy + ex * sa + ey * ca))
        d.polygon(pts, fill=col)
        if vein:  # nervura central
            vein_c = tuple(int(c * 0.68) for c in col[:3]) + (255,)
            d.line([(cx - ca * L / 2, cy - sa * L / 2),
                    (cx + ca * L / 2, cy + sa * L / 2)], fill=vein_c, width=1)
        if tip:  # destaque de ponta: luz na extremidade da folha
            hi = tuple(min(255, int(c * 1.32 + 10)) for c in col[:3]) + (255,)
            tx, ty = cx + ca * L * 0.34, cy + sa * L * 0.34
            r = max(1.0, L * 0.08)
            d.ellipse([tx - r, ty - r, tx + r, ty + r], fill=hi)

    def col_of(t):
        c = _lerp(spec["leaf_dark"], spec["leaf_light"], t)
        if spec.get("dry") and rng.random() < 0.35:
            c = _lerp(c, (0.55, 0.45, 0.22), 0.6)
        return (int(c[0] * 255), int(c[1] * 255), int(c[2] * 255), 255)

    # camada 0: fundo escuro (profundidade + cobertura p/ o mip)
    dark = tuple(c * 0.52 for c in spec["leaf_dark"])
    if spec.get("dry"):
        dark = _lerp(dark, (0.30, 0.24, 0.12), 0.5)
    dark_col = (int(dark[0] * 255), int(dark[1] * 255), int(dark[2] * 255), 255)
    for _ in range(int(190 * k)):
        L = leaf_len * rng.uniform(1.25, 1.95)
        leaf(rng.uniform(x0, x1), rng.uniform(0, S), L,
             L * rng.uniform(0.48, 0.62), dark_col, vein=False)
    # camada 1: folhas médias, menores e mais numerosas que o ciclo 4
    for _ in range(int(1150 * k)):
        L = leaf_len * rng.uniform(0.45, 0.95)
        leaf(rng.uniform(x0, x1), rng.uniform(0, S), L,
             L * rng.uniform(0.30, 0.42), col_of(rng.random() ** 1.25),
             vein=True, tip=rng.random() < 0.4)
    # camada 2: folhas pequenas claras (grão fino + luz)
    for _ in range(int(850 * k)):
        L = leaf_len * rng.uniform(0.26, 0.50)
        leaf(rng.uniform(x0, x1), rng.uniform(0, S), L,
             L * rng.uniform(0.32, 0.45), col_of(0.45 + 0.55 * rng.random()),
             vein=False, tip=rng.random() < 0.55)
    # PNG em paleta de 256 cores (ciclo 5): o alpha do atlas é binário
    # (0/255), então a paleta preserva a máscara exata e corta ~60% dos
    # bytes do atlas RGBA — é o que paga os vértices da dobra dos cards
    # sem tocar nos gates. Sem dither (determinístico, sem ruído novo).
    q = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE,
                     dither=Image.Dither.NONE)
    buf = io.BytesIO()
    q.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def alpha_coverage(atlas_png):
    """Fração opaca da faixa do cluster de folhas (medida, não estimada):
    é o que decide se o alpha-MASK sobrevive ao mip de longe."""
    img = Image.open(io.BytesIO(atlas_png)).convert("RGBA")
    S = img.size[0]
    leaf = img.crop((int(S * LEAF_U[0]), 0, S, S))
    hist = leaf.getchannel("A").histogram()
    return sum(hist[128:]) / (leaf.size[0] * leaf.size[1])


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


def blob(m, center, radii, seed, detail=1, u_region=None):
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
        reg = u_region or SOLID_U
        u = reg[0] + 0.02 + (v[0] * 0.5 + 0.5) * (reg[1] - reg[0] - 0.04)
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
        u0 = rng.uniform(LEAF_U[0] + 0.02, LEAF_U[1] - 0.30)
        v0 = rng.uniform(0.02, 0.68)
        du, dv = 0.28, 0.30
        corners = [(-0.5, -0.34), (0.5, -0.34), (0.44, 0.38), (-0.44, 0.38)]
        uvs = [(u0, v0 + dv), (u0 + du, v0 + dv), (u0 + du, v0), (u0, v0)]
        pts = [tuple(p[k] + (ax[k] * cx + ay[k] * cy) * s for k in range(3))
               for cx, cy in corners]
        # Dobra real ao longo da diagonal 0–2 (ciclo 5): os dois cantos
        # fora da diagonal sobem +0,16·s na normal (diagonal = vale), então
        # os 2 tris deixam de ser coplanares e inclinam em sentidos
        # opostos — a copa ganha volume/sombreamento sem custo de tris
        # (segue 2/card). Sinais opostos dariam torção, não dobra (normais
        # quase iguais, medido). Normais por triângulo (vértices da
        # diagonal duplicados, um por tri): card plano com normal única
        # lia como papelão sob luz rasante.
        fold = 0.16 * s
        pts[1] = tuple(pts[1][k] + n[k] * fold for k in range(3))
        pts[3] = tuple(pts[3][k] + n[k] * fold for k in range(3))

        def tri_normal(a, b, c):
            e1 = tuple(pts[b][k] - pts[a][k] for k in range(3))
            e2 = tuple(pts[c][k] - pts[a][k] for k in range(3))
            tn = _norm(_cross(e1, e2))
            if sum(tn[k] * n[k] for k in range(3)) < 0:
                tn = tuple(-c for c in tn)
            return tn

        for a, b, c in ((0, 1, 2), (0, 2, 3)):
            tn = tri_normal(a, b, c)
            ids = [m.vert(pts[i], tn, uvs[i]) for i in (a, b, c)]
            m.tri(*ids)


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



def frond(m, rng, origin, angle, length, lift, width, segs, dry=False,
          leaflet_pairs=0, droop=0.85, leaflet_len_f=0.40, leaflet_w=0.05):
    """Fronde em fita arqueada (raque) + folíolos separados em V.

    Ciclo 2: a fita sozinha lia como lâmina sólida; folíolos são quads
    estreitos inclinados p/ frente/baixo a partir da raque, com UV de
    folhas — silhueta de pena, nunca cone/lâmina cheia. Frondes secas
    (saia) usam UV de casca e não ganham folíolo."""
    side = (-math.sin(angle), 0, math.cos(angle))
    fwd = (math.cos(angle), 0, math.sin(angle))
    n = _norm((fwd[0] * 0.4, 1.0, fwd[2] * 0.4))
    u0 = rng.uniform(LEAF_U[0] + 0.03, LEAF_U[1] - 0.34) if not dry else 0.02
    pts = []
    for i in range(segs + 1):
        t = i / segs
        horiz = length * t * 0.92
        y = origin[1] + length * (math.sin(lift) * t - droop * t * t)
        pts.append((origin[0] + fwd[0] * horiz, y, origin[2] + fwd[2] * horiz))
    prev = None
    for i, q in enumerate(pts):
        t = i / segs
        w = width * math.sin(math.pi * min(1.0, t * 1.15)) + 0.015
        uv_l = (u0, t) if not dry else (0.02, t)
        uv_r = (u0 + 0.30, t) if not dry else (0.24, t)
        va = m.vert(tuple(q[k] - side[k] * w for k in range(3)), n, uv_l)
        vb = m.vert(tuple(q[k] + side[k] * w for k in range(3)), n, uv_r)
        if prev:
            m.quad(prev[0], prev[1], vb, va)
        prev = (va, vb)
    if dry or not leaflet_pairs:
        return
    for j in range(leaflet_pairs):
        t = 0.18 + 0.78 * (j / max(1, leaflet_pairs - 1)) if leaflet_pairs > 1 else 0.5
        # ponto na raque (interpolação dos segmentos)
        fi = t * segs
        i0 = min(segs - 1, int(fi))
        fr = fi - i0
        base = tuple(pts[i0][k] + (pts[i0 + 1][k] - pts[i0][k]) * fr for k in range(3))
        # envelope sem zero nas pontas: sin(pi*min(1,t*1.1)) zerava no
        # último par (t~0,96) e gerava folíolo degenerado (554 tris na
        # biblioteca do ciclo 4, medido) — ciclo 5 corrige a curva.
        llen = length * leaflet_len_f * math.sin(math.pi * (0.12 + 0.76 * t)) * rng.uniform(0.85, 1.1)
        for sgn in (-1, 1):
            tip = tuple(base[k] + side[k] * sgn * llen + fwd[k] * llen * 0.38
                        + (0, -llen * 0.30, 0)[k] for k in range(3))
            bw = leaflet_w  # meia-largura do folíolo ao longo da raque
            a = m.vert(tuple(base[k] - fwd[k] * bw for k in range(3)), n, (u0 + 0.02, t))
            b = m.vert(tuple(base[k] + fwd[k] * bw for k in range(3)), n, (u0 + 0.10, t))
            c = m.vert(tuple(tip[k] + fwd[k] * bw * 0.4 for k in range(3)), n, (u0 + 0.10, min(1.0, t + 0.22)))
            d = m.vert(tuple(tip[k] - fwd[k] * bw * 0.4 for k in range(3)), n, (u0 + 0.02, min(1.0, t + 0.22)))
            m.quad(a, b, c, d)


def build_palm(m, rng, spec, lod, sides):
    # tronco curvo anelado ~7 m, coroa densificada nos ciclos 2 e 4 (a v2
    # era a espécie mais esparsa: 518 tris LOD0; o ciclo 3 mediu 1.536):
    # mais frondes/folíolos em V, copa assimétrica (lado do vento costeiro
    # mais longo), saia seca curta e mais cocos — mesmo gate herói.
    pts = []
    for i in range(7):
        t = i / 6
        pts.append((0.85 * t * t, 7.8 * t, 0.12 * math.sin(t * 2)))
    tube(m, pts, 0.30, 0.17, sides + 2, v_repeat=7, ring_bump=0.05)
    for k in range(5):
        a = k / 5 * math.tau
        tube(m, [(math.cos(a) * 0.18, 0.35, math.sin(a) * 0.18),
                 (math.cos(a) * 0.62, 0.02, math.sin(a) * 0.62)], 0.11, 0.05, 4)
    crown = (pts[-1][0], 7.85, pts[-1][2])
    blob(m, crown, (0.52, 0.42, 0.52), spec["seed"] + 5, detail=1 if lod == 0 else 0)
    for k in range([12, 8, 2][lod]):  # cocos (ciclo 7: LOD2 4→2, invisíveis de longe, pagam frondes)
        a = k / 12 * math.tau + rng.uniform(0, 0.6)
        rr = 0.30 + 0.16 * (k % 2)
        blob(m, (crown[0] + math.cos(a) * rr, crown[1] - 0.40 - 0.14 * (k % 3),
                 crown[2] + math.sin(a) * rr),
             (0.15, 0.18, 0.15), spec["seed"] + k, detail=0, u_region=BARK_U)
    # Ciclo 6: a prova v6 mostrava a copa ainda rala/fina (2.468 tris
    # LOD0 de um gate de 4.500). Mais frondes/folíolos e fita mais larga,
    # coroa em 3 camadas (alta curta, média, baixa longa e caída) p/ a
    # massa ocupar volume em vez de leque plano — gate herói intacto.
    fronds = [64, 36, 23][lod]  # ciclo 7: LOD2 20→23 frondes
    dry_n = [10, 6, 4][lod]  # ciclo 7: saia seca LOD2 5→4 (proporção do LOD0)
    segs = [6, 5, 4][lod]
    leaflets = [10, 6, 2][lod]
    for f in range(fronds):
        dry = f >= fronds - dry_n
        a = f / fronds * math.tau + rng.uniform(-0.15, 0.15)
        # assimetria costeira determinística: frondes a favor do vento
        # (cos a > 0) mais longas/altas, contra o vento mais curtas —
        # copa com direção, nunca leque simétrico de clone.
        wind = 1.0 + 0.16 * math.cos(a)
        tier = f % 3  # camada da coroa: 0 alta, 1 média, 2 baixa
        if dry:
            length = rng.uniform(3.4, 4.3) * wind * 0.38
            lift = rng.uniform(-0.72, -0.45)
            droop = 0.5
        else:
            length = rng.uniform(*[(3.0, 3.7), (3.5, 4.3), (3.7, 4.6)][tier]) * wind
            lift = rng.uniform(*[(0.98, 1.32), (0.66, 0.96), (0.34, 0.64)][tier]) \
                + 0.08 * math.cos(a)
            droop = [0.55, 0.68, 0.82][tier]
        # Ciclo 7: só no LOD2 a fita/folíolo alarga e alonga (20 frondes
        # contra 64 do LOD0 retinham 0,45 da área da silhueta) — massa
        # de longe sem custo de tris; LOD0/LOD1 intactos.
        far = lod == 2
        frond(m, rng, crown, a, length * (1.06 if far and not dry else 1.0),
              lift, 0.11 if dry else (0.78 if far else 0.54), segs,
              dry=dry, leaflet_pairs=0 if dry else leaflets, droop=droop,
              leaflet_len_f=0.58 if far else 0.48,
              leaflet_w=0.115 if far else 0.08)


# ---------------------------------------------------------- sub-bosque ----
# Camada de presença (1,0–2,2 m): identidade do arquétipo do mundo em
# escala de arbusto — nunca esfera/blob genérico. LOD enxuto porque o
# plantio futuro é em número maior que o herói.
UNDER_LOD = [(5, 1.0, 1.0), (4, 0.40, 1.3), (3, 0.15, 1.9)]  # lados, cards, tam.


def build_understory(spec, lod):
    rng = random.Random(spec["seed"] + lod * 131)
    sides, card_f, card_s = UNDER_LOD[lod]
    m = Mesh()
    kind = spec["kind"]
    if kind == "fern":
        crown = (0, 0.32, 0)
        blob(m, crown, (0.30, 0.24, 0.30), spec["seed"] + 3, detail=0)
        tube(m, [(0, 0, 0), (0.05, 0.34, 0)], 0.13, 0.09, sides)
        # Ciclo 6: era a mais leve do sub-bosque (770 tris LOD0 de um
        # gate de 1.800) — mais frondes em camadas, folíolos mais
        # largos/longos e mais cards no centro, gate intacto.
        n_fronds = [26, 16, 14][lod]  # ciclo 7: LOD2 11→14 frondes
        for f in range(n_fronds):
            a = f / n_fronds * math.tau + rng.uniform(-0.2, 0.2)
            tier = f % 3  # 0 alta curta, 1 média, 2 baixa longa
            length = rng.uniform(*[(1.5, 1.95), (1.75, 2.25), (1.95, 2.45)][tier])
            lift = rng.uniform(*[(0.95, 1.30), (0.70, 1.05), (0.45, 0.80)][tier])
            # Ciclo 7: LOD2 com fita/folíolo mais largos e longos
            # (11 frondes retinham 0,57 da área do LOD0).
            far = lod == 2
            frond(m, rng, crown, a, length * (1.05 if far else 1.0), lift,
                  0.50 if far else 0.34, [5, 4, 3][lod],
                  leaflet_pairs=[8, 4, 2][lod],
                  droop=[0.45, 0.55, 0.68][tier],
                  leaflet_len_f=0.55 if far else 0.44,
                  leaflet_w=0.105 if far else 0.07)
        leaf_cards(m, rng, (0, 0.62, 0), (0.85, 0.40, 0.85),
                   int(spec["cards"] * card_f), spec["card_size"] * card_s)
        return _ground(m)
    if kind == "dwarf_palm":
        # muda em touceira: 3 troncos curtos anelados inclinados p/ fora,
        # coroas de frondes com folíolos — presença costeira sem virar herói.
        for si, (h, lean_a) in enumerate([(1.45, 0.4), (1.05, 2.5), (0.72, 4.4)]):
            top = (math.cos(lean_a) * h * 0.30, h, math.sin(lean_a) * h * 0.30)
            # Ciclo 7: no LOD2 o tronco vai a 3 lados (invisível de
            # longe) e paga 1 par de folíolos por fronde — era a única
            # frondosa com ZERO folíolo no LOD2 (área 0,43 do LOD0).
            tube(m, [(0, 0, 0), (top[0] * 0.45, h * 0.55, top[2] * 0.45), top],
                 0.075, 0.05, sides + 1 if lod < 2 else sides,
                 v_repeat=4, ring_bump=0.06)
            blob(m, top, (0.24, 0.19, 0.24), spec["seed"] + si, detail=0)
            # Ciclo 6: coroa rala nas 3 hastes (1.182 tris LOD0 de um
            # gate de 1.800) — mais frondes em camadas e folíolos mais
            # largos/longos por haste, gate de sub-bosque intacto.
            n_fronds = [13, 9, 6][lod]
            for f in range(n_fronds):
                a = f / n_fronds * math.tau + rng.uniform(-0.2, 0.2) + si
                dry = f >= n_fronds - 2
                tier = f % 3  # 0 alta curta, 1 média, 2 baixa longa
                if dry:
                    length, lift, droop = rng.uniform(1.05, 1.45) * 0.42, -0.6, 0.66
                else:
                    length = rng.uniform(*[(0.95, 1.25), (1.10, 1.45), (1.20, 1.55)][tier])
                    lift = rng.uniform(*[(0.85, 1.15), (0.60, 0.90), (0.40, 0.65)][tier])
                    droop = [0.55, 0.66, 0.78][tier]
                far = lod == 2
                frond(m, rng, top, a, length * (1.05 if far and not dry else 1.0),
                      lift, 0.07 if dry else (0.52 if far else 0.34),
                      [5, 4, 3][lod], dry=dry,
                      leaflet_pairs=0 if dry else [7, 3, 1][lod], droop=droop,
                      leaflet_len_f=0.55 if far else 0.46,
                      leaflet_w=0.10 if far else 0.07)
            if lod == 0:
                for k in range(3):
                    a = k / 3 * math.tau + si
                    blob(m, (top[0] + math.cos(a) * 0.17, top[1] - 0.24,
                             top[2] + math.sin(a) * 0.17),
                         (0.08, 0.10, 0.08), spec["seed"] + 20 + si * 3 + k, detail=0, u_region=BARK_U)
        return _ground(m)
    # shrub / thorn: caules múltiplos da base, raminhos, copa de cards
    # descentralizada (2–3 centros) — silhueta irregular, não esfera.
    n_stems = spec["stems"] if lod < 2 else max(4, spec["stems"] - 3)
    tops = []
    for k in range(n_stems):
        a = k / n_stems * math.tau + rng.uniform(-0.35, 0.35)
        lean = spec["lean"] * rng.uniform(0.6, 1.25)
        h = spec["stem_h"] * rng.uniform(0.75, 1.12)
        top = (math.cos(a) * lean, h, math.sin(a) * lean)
        mid = (math.cos(a) * lean * 0.4 + rng.uniform(-0.08, 0.08), h * 0.52,
               math.sin(a) * lean * 0.4 + rng.uniform(-0.08, 0.08))
        tube(m, [(math.cos(a) * 0.10, 0, math.sin(a) * 0.10), mid, top],
             spec["stem_r"], spec["stem_r"] * 0.45, sides, v_repeat=2)
        tops.append(top)
        # raminhos nus saindo da copa (identidade ghostwood/seca; no
        # temperado são curtos e cobertos)
        for _ in range([3, 2, 0][lod] if kind == "thorn" else [2, 1, 0][lod]):
            ta = a + rng.uniform(-0.9, 0.9)
            tl = rng.uniform(0.35, 0.75) * (0.95 if kind == "thorn" else 0.8)
            tip = (top[0] + math.cos(ta) * tl, top[1] + rng.uniform(0.05, 0.42),
                   top[2] + math.sin(ta) * tl)
            tube(m, [top, tip], spec["stem_r"] * 0.4, 0.008, 3)
    cy, radii = spec["canopy_y"], spec["canopy_r"]
    if lod < 2:
        blob(m, (0, cy, 0), tuple(r * 0.44 for r in radii), spec["seed"] + 7, detail=1)
    centers = [(0, cy, 0),
               (radii[0] * 0.55, cy + radii[1] * 0.45, radii[2] * 0.3),
               (-radii[0] * 0.5, cy + radii[1] * 0.25, -radii[2] * 0.45)]
    per = int(spec["cards"] * card_f / len(centers))
    for c in centers:
        leaf_cards(m, rng, c, tuple(r * 0.78 for r in radii), per,
                   spec["card_size"] * card_s)
    for top in tops:  # tufos nas pontas dos caules (não só no centro)
        if rng.random() < spec.get("bare", 0.0):
            continue
        leaf_cards(m, rng, top, (0.34, 0.26, 0.34),
                   max(3, int(26 * card_f)), spec["card_size"] * 0.85 * card_s)
    for _ in range(int(spec.get("strands", 0) * (1 if lod == 0 else 0.4))):
        a = rng.uniform(0, math.tau)
        strand(m, rng, (math.cos(a) * radii[0] * rng.uniform(0.5, 0.95),
                        cy + radii[1] * 0.3, math.sin(a) * radii[2] * rng.uniform(0.5, 0.95)),
               rng.uniform(0.45, 0.95), width=0.07)
    return _ground(m)

# ---------------------------------------------------------------- solo ----
# Estrato do solo (ciclo 3): 0,5–1,0 m, o que o jogador vê aos pés e o
# que denuncia presença de perto no Low. Identidade por arquétipo, nunca
# "grama genérica": tufo temperado, tapete de musgo com cogumelos,
# folhagem larga tropical, capim seco com sementes, grama de duna.
# Lâmina = fita afunilada arqueada (3 segmentos, UV de folhas); LOD troca
# número por largura p/ a massa não sumir de longe.


def blade(m, rng, base, angle, height, width, lean):
    """Lâmina de capim: sobe afunilando e arqueia p/ fora (não é cone
    nem card retângulo — a ponta cai, como capim real sob o próprio peso)."""
    fwd = (math.cos(angle), 0, math.sin(angle))
    side = (-math.sin(angle), 0, math.cos(angle))
    n = _norm((fwd[0] * 0.5, 0.8, fwd[2] * 0.5))
    u0 = rng.uniform(LEAF_U[0] + 0.03, LEAF_U[1] - 0.10)
    prev = None
    for i in range(4):
        t = i / 3
        bend = lean * height * t * t
        q = (base[0] + fwd[0] * bend, base[1] + height * (t - 0.28 * lean * t * t),
             base[2] + fwd[2] * bend)
        w = width * (1 - t * 0.85) + 0.004
        va = m.vert(tuple(q[k] - side[k] * w for k in range(3)), n, (u0, 1 - t))
        vb = m.vert(tuple(q[k] + side[k] * w for k in range(3)), n, (u0 + 0.06, 1 - t))
        if prev:
            m.quad(prev[0], prev[1], vb, va)
        prev = (va, vb)
    return prev  # ponta (p/ semente do capim seco)


def build_ground(spec, lod):
    rng = random.Random(spec["seed"] + lod * 131)
    m = Mesh()
    kind = spec["kind"]
    # fração de elementos por LOD; largura compensa a queda de número
    frac = [1.0, 0.45, 0.18][lod]
    widen = [1.0, 1.45, 2.1][lod]
    if kind in ("grass", "drygrass", "dune"):
        n_blades = int(spec["blades"] * frac)
        clumps = spec.get("clumps", 1)
        centers = [(0.0, 0.0)] if clumps == 1 else [
            (math.cos(k / clumps * math.tau) * spec["patch_r"] * 0.55,
             math.sin(k / clumps * math.tau) * spec["patch_r"] * 0.55)
            for k in range(clumps)]
        for i in range(n_blades):
            cx, cz = centers[i % len(centers)]
            a = rng.uniform(0, math.tau)
            rr = spec["patch_r"] * math.sqrt(rng.random()) * (0.45 if clumps > 1 else 1.0)
            base = (cx + math.cos(a) * rr, 0, cz + math.sin(a) * rr)
            # lâmina nasce inclinada p/ fora do centro do tufo
            out = math.atan2(base[2], base[0]) if rr > 0.05 else a
            tip = blade(m, rng, base, out + rng.uniform(-0.7, 0.7),
                        spec["blade_h"] * rng.uniform(0.65, 1.15),
                        spec["blade_w"] * widen, spec["lean"] * rng.uniform(0.6, 1.3))
            if kind == "drygrass" and lod == 0 and i % 11 == 0:
                # espiga de sementes na ponta (UV de casca, tom seco)
                px = (m.pos[tip[0]][0] + m.pos[tip[1]][0]) / 2
                py = (m.pos[tip[0]][1] + m.pos[tip[1]][1]) / 2
                pz = (m.pos[tip[0]][2] + m.pos[tip[1]][2]) / 2
                blob(m, (px, py + 0.05, pz), (0.035, 0.09, 0.035),
                     spec["seed"] + i, detail=0, u_region=BARK_U)
        # tufos baixos de folha p/ fechar a base (sem eles vê-se o chão
        # entre lâminas de cima — presença vazada)
        leaf_cards(m, rng, (0, spec["blade_h"] * 0.32, 0),
                   (spec["patch_r"] * 0.85, spec["blade_h"] * 0.30,
                    spec["patch_r"] * 0.85),
                   int(spec.get("base_cards", 40) * frac), 0.34 * widen)
        return _ground(m)
    if kind == "broadleaf":
        # folhagem rasteira tropical: folhas largas arqueadas saindo de
        # centros baixos + cards p/ fechar; nunca lâmina de capim.
        n_leaves = int(spec["leaves"] * frac)
        for i in range(n_leaves):
            a = i / max(1, n_leaves) * math.tau * 7 + rng.uniform(-0.4, 0.4)
            rr = spec["patch_r"] * 0.35 * math.sqrt(rng.random())
            origin = (math.cos(a) * rr, 0.10 + rng.uniform(0, 0.16),
                      math.sin(a) * rr)
            frond(m, rng, origin, a, rng.uniform(0.8, 1.15),
                  rng.uniform(0.45, 0.8), 0.22 * widen, [4, 3, 3][lod],
                  leaflet_pairs=[3, 2, 0][lod], droop=0.95)
        blob(m, (0, 0.16, 0), (0.42, 0.20, 0.42), spec["seed"] + 3, detail=0)
        leaf_cards(m, rng, (0, 0.26, 0), (0.85, 0.18, 0.85),
                   int(70 * frac), 0.42 * widen)
        return _ground(m)
    # moss: tapete de musgo (montículos achatados) + cogumelos de haste e
    # chapéu + lâminas ralas — chão de floresta fantasma, não grama.
    n_mounds = max(3, int(9 * frac)) if lod else 9
    for k in range(n_mounds):
        a = k / n_mounds * math.tau + rng.uniform(-0.3, 0.3)
        rr = spec["patch_r"] * rng.uniform(0.15, 0.8)
        blob(m, (math.cos(a) * rr, 0.02, math.sin(a) * rr),
             (rng.uniform(0.34, 0.52), rng.uniform(0.10, 0.17),
              rng.uniform(0.34, 0.52)), spec["seed"] + k, detail=0)
    n_fungi = [15, 7, 3][lod]
    for k in range(n_fungi):
        a = rng.uniform(0, math.tau)
        rr = spec["patch_r"] * math.sqrt(rng.random()) * 0.9
        bx, bz = math.cos(a) * rr, math.sin(a) * rr
        h = rng.uniform(0.14, 0.34)
        tube(m, [(bx, 0, bz), (bx + rng.uniform(-0.03, 0.03), h, bz)],
             0.028, 0.02, 4, u_region=BARK_U, v_repeat=1)
        # chapéu achatado (blob escalado, UV de casca pálida do atlas)
        blob(m, (bx, h + 0.02, bz), (rng.uniform(0.09, 0.16), 0.055,
             rng.uniform(0.09, 0.16)), spec["seed"] + 40 + k, detail=0,
             u_region=BARK_U)
    for _ in range([70, 31, 8][lod]):
        a = rng.uniform(0, math.tau)
        rr = spec["patch_r"] * math.sqrt(rng.random())
        blade(m, rng, (math.cos(a) * rr, 0, math.sin(a) * rr),
              a + rng.uniform(-0.6, 0.6), rng.uniform(0.22, 0.42),
              0.02 * widen, rng.uniform(0.5, 1.0))
    return _ground(m)


SPECIES = [
    dict(tier="hero", file="flora-cigkv-platano", world="CIGKV", name="Plátano de guerra",
         kind="tree", seed=11, trunk_h=3.1, trunk_r=0.36, lean=0.08, branches=6,
         spread=0.62, rise=0.8, branch_len=2.1, canopy_y=6.1,
         canopy_r=(2.55, 1.45, 2.55), cards=520, card_size=0.95, roots=5,
         bark=(0.52, 0.46, 0.38), bark_dark=(0.30, 0.26, 0.20),
         leaf_dark=(0.09, 0.27, 0.08), leaf_light=(0.36, 0.54, 0.19), leaf_len=48),
    dict(tier="hero", file="flora-barburhen-carvalho", world="Barburhen", name="Carvalho retomado pelo musgo",
         kind="tree", seed=22, trunk_h=3.8, trunk_r=0.48, lean=0.55, branches=7,
         spread=0.78, rise=0.42, branch_len=2.0, canopy_y=6.6, bspread=0.75, up=0.12,
         canopy_r=(2.6, 1.1, 2.6), cards=380, card_size=0.9, roots=6, bare=0.35,
         strands=22, moss=(0.36, 0.46, 0.30),
         bark=(0.36, 0.29, 0.22), bark_dark=(0.18, 0.15, 0.12),
         leaf_dark=(0.07, 0.20, 0.08), leaf_light=(0.28, 0.42, 0.16), leaf_len=42),
    dict(tier="hero", file="flora-priadus-figueira", world="Priadus", name="Figueira estranguladora",
         kind="tree", seed=33, trunk_h=4.6, trunk_r=0.72, lean=0.05, branches=7,
         spread=0.85, rise=0.55, branch_len=2.6, canopy_y=8.6,
         canopy_r=(3.2, 1.7, 3.2), cards=380, card_size=1.05, roots=7,
         buttress=True, aerial_roots=True, strands=10, moss=(0.20, 0.38, 0.20),
         bark=(0.42, 0.36, 0.30), bark_dark=(0.22, 0.19, 0.16),
         leaf_dark=(0.05, 0.24, 0.09), leaf_light=(0.30, 0.56, 0.22), leaf_len=54),
    dict(tier="hero", file="flora-ckesalth-acacia", world="Ckesalth", name="Acácia guarda-sol",
         kind="tree", seed=44, trunk_h=2.6, trunk_r=0.34, lean=0.30, branches=6,
         spread=0.9, rise=0.38, branch_len=1.9, canopy_y=5.1, bspread=0.6, up=0.18,
         canopy_r=(3.0, 0.7, 3.0), cards=440, card_size=0.9, roots=5, bare=0.2, dry=True,
         bark=(0.40, 0.30, 0.20), bark_dark=(0.22, 0.16, 0.11),
         leaf_dark=(0.16, 0.28, 0.10), leaf_light=(0.45, 0.52, 0.24), leaf_len=34),
    dict(tier="hero", file="flora-arukheea-palmeira", world="Arukheea", name="Palmeira costeira",
         kind="palm", seed=55, rings=True,
         bark=(0.50, 0.42, 0.32), bark_dark=(0.30, 0.25, 0.19),
         leaf_dark=(0.08, 0.30, 0.12), leaf_light=(0.38, 0.60, 0.24), leaf_len=66),
]

# Sub-bosque (ciclo 2): 1 espécie por mundo, identidade do arquétipo em
# escala de presença. Nomes = proposta da biblioteca (não cânone novo).
UNDERSTORY = [
    dict(tier="understory", file="flora-cigkv-moita", world="CIGKV",
         name="Moita de plátano jovem", kind="shrub", seed=111, atlas=256,
         stems=8, stem_h=1.0, stem_r=0.05, lean=0.68, canopy_y=0.92,
         canopy_r=(1.05, 0.55, 1.05), cards=350, card_size=0.52, bare=0.1,
         bark=(0.52, 0.46, 0.38), bark_dark=(0.30, 0.26, 0.20),
         leaf_dark=(0.09, 0.27, 0.08), leaf_light=(0.38, 0.56, 0.20), leaf_len=44),
    dict(tier="understory", file="flora-barburhen-arbusto-musgo", world="Barburhen",
         name="Arbusto de musgo fantasma", kind="shrub", seed=122, atlas=256,
         stems=7, stem_h=1.1, stem_r=0.055, lean=0.85, canopy_y=0.98,
         canopy_r=(1.0, 0.48, 1.0), cards=215, card_size=0.5, bare=0.45,
         strands=26, moss=(0.36, 0.46, 0.30),
         bark=(0.36, 0.29, 0.22), bark_dark=(0.18, 0.15, 0.12),
         leaf_dark=(0.07, 0.20, 0.08), leaf_light=(0.28, 0.42, 0.16), leaf_len=40),
    dict(tier="understory", file="flora-priadus-samambaia", world="Priadus",
         name="Samambaia gigante", kind="fern", seed=133, atlas=256,
         cards=96, card_size=0.55, moss=(0.20, 0.38, 0.20),
         bark=(0.42, 0.36, 0.30), bark_dark=(0.22, 0.19, 0.16),
         leaf_dark=(0.05, 0.24, 0.09), leaf_light=(0.32, 0.58, 0.24), leaf_len=58),
    dict(tier="understory", file="flora-ckesalth-arbusto-espinhoso", world="Ckesalth",
         name="Arbusto espinhoso seco", kind="thorn", seed=144, atlas=256,
         stems=9, stem_h=0.9, stem_r=0.042, lean=0.72, canopy_y=0.86,
         canopy_r=(0.95, 0.42, 0.95), cards=195, card_size=0.46, bare=0.35,
         dry=True,
         bark=(0.40, 0.30, 0.20), bark_dark=(0.22, 0.16, 0.11),
         leaf_dark=(0.16, 0.28, 0.10), leaf_light=(0.45, 0.52, 0.24), leaf_len=32),
    dict(tier="understory", file="flora-arukheea-palmeira-ana", world="Arukheea",
         name="Palmeira-anã costeira", kind="dwarf_palm", seed=155, atlas=256,
         rings=True,
         bark=(0.50, 0.42, 0.32), bark_dark=(0.30, 0.25, 0.19),
         leaf_dark=(0.08, 0.30, 0.12), leaf_light=(0.38, 0.60, 0.24), leaf_len=60),
]

# Solo (ciclo 3): 1 espécie por mundo, identidade do arquétipo aos pés
# do jogador. Nomes = proposta da biblioteca (não cânone novo).
GROUND = [
    dict(tier="ground", file="flora-cigkv-capim", world="CIGKV",
         name="Tufo de capim temperado", kind="grass", seed=211, atlas=256,
         blades=150, blade_h=0.55, blade_w=0.030, lean=0.55, patch_r=0.85,
         base_cards=44,
         bark=(0.52, 0.46, 0.38), bark_dark=(0.30, 0.26, 0.20),
         leaf_dark=(0.09, 0.27, 0.08), leaf_light=(0.40, 0.58, 0.20), leaf_len=40),
    dict(tier="ground", file="flora-barburhen-musgo-solo", world="Barburhen",
         name="Tapete de musgo e cogumelos", kind="moss", seed=222, atlas=256,
         patch_r=0.95, moss=(0.36, 0.46, 0.30),
         bark=(0.72, 0.66, 0.55), bark_dark=(0.45, 0.40, 0.32),
         leaf_dark=(0.10, 0.26, 0.10), leaf_light=(0.34, 0.48, 0.20), leaf_len=36),
    dict(tier="ground", file="flora-priadus-folhagem-solo", world="Priadus",
         name="Folhagem rasteira tropical", kind="broadleaf", seed=233, atlas=256,
         leaves=44, patch_r=1.05, moss=(0.20, 0.38, 0.20),
         bark=(0.42, 0.36, 0.30), bark_dark=(0.22, 0.19, 0.16),
         leaf_dark=(0.05, 0.24, 0.09), leaf_light=(0.34, 0.60, 0.24), leaf_len=58),
    dict(tier="ground", file="flora-ckesalth-capim-seco", world="Ckesalth",
         name="Capim seco dourado", kind="drygrass", seed=244, atlas=256,
         blades=126, blade_h=0.72, blade_w=0.024, lean=0.8, patch_r=0.9,
         base_cards=26, dry=True,
         bark=(0.62, 0.50, 0.30), bark_dark=(0.40, 0.31, 0.18),
         leaf_dark=(0.30, 0.32, 0.12), leaf_light=(0.62, 0.56, 0.26), leaf_len=30),
    dict(tier="ground", file="flora-arukheea-grama-duna", world="Arukheea",
         name="Grama de duna costeira", kind="dune", seed=255, atlas=256,
         blades=168, blade_h=0.62, blade_w=0.026, lean=1.05, patch_r=1.0,
         clumps=5, base_cards=30,
         bark=(0.50, 0.42, 0.32), bark_dark=(0.30, 0.25, 0.19),
         leaf_dark=(0.10, 0.32, 0.20), leaf_light=(0.42, 0.62, 0.38), leaf_len=44),
]

SPECIES = SPECIES + UNDERSTORY + GROUND

BUDGETS = {"tris": [4500, 1600, 550], "bytes": 500_000}
UNDERSTORY_BUDGETS = {"tris": [1800, 700, 260], "bytes": 220_000}
GROUND_BUDGETS = {"tris": [1100, 480, 200], "bytes": 200_000}
BUDGET_BY_TIER = {"hero": BUDGETS, "understory": UNDERSTORY_BUDGETS,
                  "ground": GROUND_BUDGETS}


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
        "extras": {"world": spec["world"], "species": spec["name"], "tier": spec["tier"],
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
        build = {"understory": build_understory, "ground": build_ground}.get(
            spec["tier"], build_tree)
        meshes = [build(spec, lod) for lod in range(3)]
        glb = write_glb(spec, meshes, atlas)
        tris = [len(m.idx) // 3 for m in meshes]
        dims = [round(max(p[k] for p in meshes[0].pos) - min(p[k] for p in meshes[0].pos), 2)
                for k in range(3)]
        budget = BUDGET_BY_TIER[spec["tier"]]
        for lod, t in enumerate(tris):
            assert t <= budget["tris"][lod], f"{spec['file']} LOD{lod} {t} tris > orçamento"
        assert len(glb) <= budget["bytes"], f"{spec['file']} {len(glb)} B > orçamento"
        path = os.path.join(out_dir, spec["file"] + ".glb")
        with open(path, "wb") as fh:
            fh.write(glb)
        entry = {"file": spec["file"] + ".glb", "world": spec["world"], "tier": spec["tier"],
                 "species": spec["name"], "bytes": len(glb), "tris": tris,
                 "dims_m": dims, "alpha_coverage": round(alpha_coverage(atlas), 4),
                 "sha256": hashlib.sha256(glb).hexdigest()}
        manifest.append(entry)
        print(f"{entry['file']}: {len(glb)} B tris={tris} dims={dims} "
              f"alpha={entry['alpha_coverage']:.3f} sha={entry['sha256'][:12]}")
    with open(os.path.join(out_dir, "flora-glb-manifest.json"), "w") as fh:
        json.dump({"budgets": BUDGETS, "understory_budgets": UNDERSTORY_BUDGETS,
                   "ground_budgets": GROUND_BUDGETS,
                   "species": manifest}, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return manifest


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
