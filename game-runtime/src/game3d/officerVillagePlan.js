// Khaaos Run — PLANO PURO da rua da vila dos oficiais do CIGKV (sem THREE).
// Módulo próprio no game-pack-02: worldmarks3d (pack-02) consome o plano
// sem importar districtsPlan (pack-01) — import 02→01 fecharia ciclo de
// chunks (teste build-chunks). districtsPlan re-exporta (API intacta) e
// colliders3d consome daqui também: uma SSOT só, sem cópia de coordenadas.
/**
 * VILA DOS OFICIAIS COMO RUA do CIGKV (cânone RTF, frente F5 2026-12-17 —
 * gap G6 da auditoria do cânone): plano PURO (sem THREE) da rua que as
 * referências da "Vila abandonada de Casas dos oficiais" definem — casas
 * térreas pastéis/vermelha ALINHADAS frente a frente, rua de lama com
 * poças espelhadas na via jogável, cercas remendadas de quintal e torre
 * de vigia de sucata no fim da rua. Antes: scatter aleatório no distrito
 * 3 (rotação livre, gap 14 m) — a referência nº 1 do RTF não era um lugar
 * atravessável.
 *
 * Refino de Lucas (2026-12-17): (1) as imagens são PARÂMETRO de qualidade
 * projetado/aprovado, não cópia literal — a rua aproxima o tier low do
 * parâmetro (lama+poças espelhadas sob a luz dourada #556, cercas
 * remendadas, torre de sucata) dentro do orçamento low-end; (2) PERÍMETRO
 * povoado — a rua nasce na borda SE do distrito 3 (285,285) e corre rumo
 * ao canto do mundo: última casa a ~(363,363), torre a ~(375,375) e lama
 * até ~(392,392), ancorando identidade do CIGKV em direção à borda do
 * setor (bound 441), não só no centro. Luz dourada prevalece; trem no
 * CIGKV, sem portal; escala humana #558 (casa 5×3,1×4 m, porta 2,15 m,
 * s 0,96–1,08 ⇒ porta ≥2,06 m).
 *
 * Consumido por: districtDressing (placement dirigido casas/cercas/lama,
 * acima), worldmarks3d (cercas contínuas + torre fundidas, família
 * ≤3 draws cullável) e colliders3d (pernas/plataforma/escada da torre e
 * postes do portão — casas já têm collider pelo dressing sólido).
 * Coordenadas no mundo 5× atual (spawn (0,335), bound ±441).
 */
const SQRT1_2 = Math.SQRT1_2;
export const CIGKV_OFFICER_VILLAGE_PLAN = Object.freeze({
  // eixo da rua: diagonal SE (45°) a partir da borda do distrito 3
  origin: Object.freeze({ x: 285, z: 285 }),
  dir: Object.freeze({ x: SQRT1_2, z: SQRT1_2 }),
  streetLength: 152,      // lama até t=152 ⇒ (392,392), 49 m do bound
  corridorHalf: 15,       // reserva anti-scatter (via + quintais + casas)
  houseOffset: 9.5,       // centro da casa a 9,5 m do eixo (frente a 7,5 m)
  fenceOffset: 6.4,       // linha de cerca de quintal
  // 10 casas do kit, 5 por lado, passo 24 m; `a` = variante do builder
  // (pastel a%3: 0 areia / 1 sálvia / 2 vermelha; a=1 é a ruína queimada
  // que fecha a rua antes da torre). Vermelha em destaque nos dois lados.
  houses: Object.freeze([
    Object.freeze({ t: 14, side: 9.5, s: 1.0, a: 2 }),
    Object.freeze({ t: 14, side: -9.5, s: 1.04, a: 0 }),
    Object.freeze({ t: 38, side: 9.5, s: 0.98, a: 4 }),
    Object.freeze({ t: 38, side: -9.5, s: 1.08, a: 5 }),
    Object.freeze({ t: 62, side: 9.5, s: 1.06, a: 6 }),
    Object.freeze({ t: 62, side: -9.5, s: 0.96, a: 7 }),
    Object.freeze({ t: 86, side: 9.5, s: 1.02, a: 8 }),
    Object.freeze({ t: 86, side: -9.5, s: 1.0, a: 9 }),
    Object.freeze({ t: 110, side: 9.5, s: 1.05, a: 11 }),
    Object.freeze({ t: 110, side: -9.5, s: 0.99, a: 1 }),
  ]),
  // 3 cercas baixas do kit como trechos de quintal na linha da via
  yardFences: Object.freeze([
    Object.freeze({ t: 26, side: 6.4, a: 0 }),
    Object.freeze({ t: 50, side: -6.4, a: 1 }),
    Object.freeze({ t: 74, side: 6.4, a: 2 }),
  ]),
  // via de lama contínua: 8 patches elípticos alongados no eixo (r 4,2,
  // sx 4,8 ⇒ ~40×~8 m por patch — alongado p/ a via seguir contínua
  // também no low, onde o prefixo por density mantém 6 de 8); as poças
  // espelhadas nascem do builder de patch (2 instâncias por patch).
  // rot alinha o eixo longo do disco ao eixo da rua (convenção do patch).
  mudLane: Object.freeze(Array.from({ length: 8 }, (_, i) => Object.freeze({
    t: 6 + i * 20, side: 0, r: 4.2, sx: 4.8, rot: -Math.PI / 4,
  }))),
  // torre de vigia de sucata fechando a rua, lado SW, de frente p/ a via
  tower: Object.freeze({ t: 128, side: -14, platformY: 5.2, footprint: 3.6 }),
  // portão de entrada da rua (postes remendados, t=0)
  gate: Object.freeze({ t: 0, halfSpan: 5.2, height: 4.0 }),
});

/** Ponto do plano da vila: t ao longo da rua, side perpendicular (+ = NE). */
export function cigkvVillagePoint(plan, t, side) {
  return {
    x: plan.origin.x + plan.dir.x * t - plan.dir.z * side,
    z: plan.origin.z + plan.dir.z * t + plan.dir.x * side,
  };
}
