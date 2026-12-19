// Khaaos Run — PLANO PURO das trincheiras do CIGKV (sem THREE).
// Módulo próprio no game-pack-02: trenches3d/worldmarks3d (pack-02)
// consomem o visual; colliders3d/districtsPlan/naturePlan (pack-01)
// consomem colliders e a reserva de corredor — import 01→02 é o sentido
// já existente (officerVillagePlan), sem ciclo de chunks (build-chunks).
/**
 * TRINCHEIRAS DO CIGKV (ordem de Lucas 2026-12-17, Frente B — cânone RTF:
 * Campo de Instrução de Guerra / enclave fortificado cyber-militar sobre
 * ruínas; Proving Grounds com emboscadas e zonas seguras de ataque).
 * Plano PURO (sem THREE) do sistema de trincheiras: 6 linhas em zigzag
 * (travessas — o traçado quebrado é a gramática militar clássica: nenhum
 * trecho reto longo p/ enfilada), cada uma com parapeito frontal com
 * sacos de areia, parados traseiro mais baixo, revestimento de tábuas,
 * degrau de tiro interno, duckboards, terra escavada (spoil) à frente e
 * acesso traseiro com escada no meio da linha + extremidades abertas.
 *
 * Posicionamento tático (não enfeite): flanco da radial centro→Proving
 * cobrindo a aproximação sem fechar a via; linha do perímetro norte do
 * Proving; perímetro oeste (Pátio e Parque), leste (Urbano) e acesso sul
 * do desembarque — o perímetro inteiro povoado com identidade CIGKV
 * (refino de Lucas 2026-12-17), não só o centro. A linha do acesso sul
 * fica a ~81 m do spawn (centro), ponta oeste a ~12 m da rota norte e
 * dentro do raio de cull (80 m + esfera) já no desembarque: Lucas não
 * achou as trincheiras em 2026-12-18 porque a posição anterior (64,246)
 * estava a ~110 m do spawn, 36° fora do eixo e cullada na chegada —
 * cobertura do acesso tem de ser encontrável na rota, não só existir.
 * Nenhuma linha cruza via
 * (≥12 m do eixo), terminal ZEX (≥30 m), spawn de bot (≥50 m) ou o
 * corredor spawn→centro; extremidades abertas + acesso traseiro + vault
 * sobre o parapeito (1,18 m ≤ VAULT_MAX 1,25) = entrar/sair sem travar e
 * sem fechar rota de bot.
 *
 * Orçamento low-end (lei G100, sem FPS de aparelho): a família é fundida
 * por material em 3 draws por linha e CULLÁVEL por linha (raio próprio
 * 80 m — perfil baixo de 1,18 m; linhas espaçadas >196 m entre centros,
 * logo no máximo UMA linha visível por pose = família visível ≤3 draws
 * em qualquer pose, e o centro/spawn não pagam pelas linhas distantes).
 * Gramática de planos texturizados (precedente F5): família inteira
 * ≤600 tris, dentro da margem da seed apertada (555) ao teto Low 182k.
 * Zero PointLight novo. Luz fim de tarde dourado (#556) prevalece; trem
 * no CIGKV, sem portal.
 *
 * Limitação declarada: o terreno do runtime não tem corte de heightfield,
 * logo a "escavação" é lida por piso escuro rebaixado visualmente +
 * parapeito/parados erguidos + spoil — o jogador fica ATRÁS de cobertura
 * real de 1,18 m (collider + LOS), não abaixo do nível do terreno.
 * Coordenadas no mundo 5× atual (spawn (0,335), bound ±441).
 */
const SQRT1_2 = Math.SQRT1_2;

// Perfil transversal (metros, v = distância do eixo da linha, + = frente):
// interior 2,2 m livres; parapeito frontal base 1,1–2,5 crista 1,18 m;
// parados traseiro base −1,1–−2,3 crista 0,92 m; degrau de tiro 0,45 m.
export const CIGKV_TRENCH_PROFILE = Object.freeze({
  halfInterior: 1.1,        // meia-largura livre do fosso
  frontBase: 2.5,           // pé externo do parapeito frontal
  frontCrestIn: 1.55,       // crista frontal (lado interno)
  frontCrestOut: 2.05,      // crista frontal (lado externo)
  frontH: 1.18,             // altura do parapeito (cobertura + vault)
  rearBase: -2.3,           // pé externo do parados traseiro
  rearCrestIn: -1.5,
  rearCrestOut: -1.95,
  rearH: 0.92,
  fireStepH: 0.45,          // degrau de tiro interno (pisável)
  fireStepIn: 0.55,         // borda interna do degrau de tiro
  spoilOut: 3.5,            // terra escavada à frente (pé do monte)
  spoilH: 0.38,
  accessHalf: 1.2,          // meia-largura do vão de acesso traseiro
  cullRadiusM: 80,          // cull por linha (perfil baixo; ver cabeçalho)
  reserveM: 4.6,            // reserva anti-scatter a partir do eixo
});

// Linha: centro + normal frontal (para onde o parapeito "olha"); o eixo
// é a perpendicular. Zigzag: 4 pontos, passo 12 m no eixo, travessa
// ±1,6 m na frontal — 3 trechos de ~12,4 m, linha total ~37 m.
const line = (id, name, role, x, z, fx, fz) => Object.freeze({
  id, name, role,
  center: Object.freeze({ x, z }),
  front: Object.freeze({ x: fx, z: fz }),
});

export const CIGKV_TRENCH_PLAN = Object.freeze({
  profile: CIGKV_TRENCH_PROFILE,
  lines: Object.freeze([
    // flanco SE da radial centro→Proving, frontal p/ a via/aproximação
    line('proving-flank', 'Trincheira do flanco do Proving',
      'cobertura da aproximação centro→Proving Grounds sem fechar a radial',
      155, -133, -SQRT1_2, -SQRT1_2),
    // perímetro norte do Proving (borda do setor, r≈406)
    line('proving-perimeter', 'Trincheira do perímetro norte',
      'posto do perímetro norte do Proving Grounds, frontal p/ fora',
      236, -330, 0, -1),
    // perímetro oeste do Pátio, perto do ZEX-03 sem encostar nele
    line('patio-perimeter', 'Trincheira do perímetro oeste (Pátio)',
      'cobertura da borda oeste do Pátio de Armamento / ZEX-03',
      -306, -144, -1, 0),
    // perímetro oeste do Parque (mata/ruína), frontal p/ fora
    line('parque-perimeter', 'Trincheira do perímetro oeste (Parque)',
      'cobertura da borda oeste do Parque Abandonado',
      -330, 134, -0.94, -0.34),
    // perímetro leste do Urbano, entre ZEX-14 e ZEX-10
    line('urbano-perimeter', 'Trincheira do perímetro leste',
      'cobertura da borda leste do Urbano Denso / ZEX-14 e ZEX-10',
      300, 120, 1, 0),
    // acesso sul: flanco leste do corredor do desembarque, frontal p/ sul,
    // visível do spawn e a ~12 m da rota norte (encontrável, sem fechar)
    line('acesso-sul', 'Trincheira do acesso sul',
      'cobertura do acesso do desembarque (trem) sem fechar o corredor',
      30, 260, 0, 1),
  ]),
});

/** Pontos do zigzag de uma linha (4 pontos, 3 trechos). */
export function trenchLinePoints(l) {
  const axis = { x: -l.front.z, z: l.front.x };
  const steps = [[-18, 1.6], [-6, -1.6], [6, 1.6], [18, -1.6]];
  return steps.map(([s, o]) => ({
    x: l.center.x + axis.x * s + l.front.x * o,
    z: l.center.z + axis.z * s + l.front.z * o,
  }));
}

/** Trechos de uma linha: [{ax,az,bx,bz,ux,uz,len,front}] (u = ao longo). */
export function trenchSegments(l) {
  const pts = trenchLinePoints(l);
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x, dz = pts[i + 1].z - pts[i].z;
    const len = Math.hypot(dx, dz);
    segs.push({
      ax: pts[i].x, az: pts[i].z, bx: pts[i + 1].x, bz: pts[i + 1].z,
      ux: dx / len, uz: dz / len, len, front: l.front, index: i,
    });
  }
  return segs;
}

/** Ponto de um trecho: s ao longo (0..len), v transversal (+ = frente). */
export function trenchSegPoint(seg, s, v) {
  return {
    x: seg.ax + seg.ux * s + seg.front.x * v,
    z: seg.az + seg.uz * s + seg.front.z * v,
  };
}

/** Distância de (x,z) ao eixo de qualquer linha (reserva anti-scatter). */
export function trenchAxisDistance(x, z) {
  let best = Infinity;
  for (const l of CIGKV_TRENCH_PLAN.lines) {
    for (const seg of trenchSegments(l)) {
      const dx = seg.bx - seg.ax, dz = seg.bz - seg.az;
      const t = Math.max(0, Math.min(1,
        ((x - seg.ax) * dx + (z - seg.az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - (seg.ax + dx * t), z - (seg.az + dz * t)));
    }
  }
  return best;
}
