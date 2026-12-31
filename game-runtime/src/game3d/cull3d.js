// Khaaos Run — Task 70 — POLÍTICA de culling por distância (pura, testável).
// Perfil real (sonda em jogo): 3759 meshes, ~1100 draw calls, 89% dos meshes
// além de 80 m — a cena é draw-call bound (98k tris é irrelevante; o custo é
// o submit por mesh). Este módulo decide QUEM pode ser escondido a que raio;
// o main3d executa o passe (throttle 250 ms) sobre a cena real.
// Regras de segurança: avatares/loot/grenadas/em-voo nunca (tag noCull
// propagada na raiz); céu/montanhas nunca (altura ≥ landmarkY); shells
// (casco dos prédios — skyline) só além de shellM; props de solo além de
// propM; grama além de grassM. Histerese evita piscar na fronteira.
export const CULL = Object.freeze({
  propM: 110,            // props de solo (crates/pedras/bushes anônimos)
  shellM: 320,           // casco dos prédios (landmark urbano — fog domina além)
  shellDetailM: 150,     // Reteste 08-12 — DETALHE das shells (vidros, batentes,
                         // folhas de porta): some antes do casco — o casco (skyline)
                         // fica visível até shellM; só o detalhe fino some
  grassM: 90,            // tufos de grama (decoração rasteira)
  landmarkY: 18,         // acima disso = céu/montanhas — NUNCA cull
  hysteresisM: 8,        // folga p/ REABRIR: escondido só volta em
                         // raio−8; visível esconde no raio (não pisca)
  passMs: 250,           // período do passe (4 Hz — custo O(n) barato)
  chunkCellM: 100,       // Missão CIGKV E1 — célula de chunking ≤100 m
  chunkRadiusCigkvM: 135, // dia claro + névoa mais fraca do jogo: prop
                         // pipocando a 110 m é visível; chunk aguenta 135 m
                         // dentro do orçamento (medido low seed CIGKV-3D-01:
                         // instâncias visíveis no spawn 404 ≥400, draws
                         // 353/439 spawn/centro ≤450, tris visíveis
                         // 42,5k/50,9k — centro era 138,6k sem chunking)
});

/** Política de chunking de campos instanciados por mundo (Missão CIGKV E1).
 * O bug: campo InstancedMesh vive na origem; o cull mede até a origem e
 * esconde o campo INTEIRO a >110 m do centro (CIGKV low no spawn: 96 de
 * 4.363 instâncias visíveis, 2,2%). Fatiar em células com posição real +
 * esfera da nuvem (cloudCull: visível se a instância mais próxima está no
 * raio) devolve o dressing ao spawn e corta tris no centro.
 * Barburhen/Priadus mantêm célula 150/sem nuvem por ora: já estouram o
 * orçamento de draws no spawn low (846/587 medidos) e célula 100+nuvem
 * piora o spawn deles (draws 922/638, tris 76k/101k medidos) — migrar
 * exige re-orçamento próprio, fora desta frente. Ganham mesmo assim a
 * esfera de frustum por célula e a exclusão dos campos dinâmicos. */
export function chunkPolicyFor(scenarioId) {
  switch (scenarioId) {
    case 'CIGKV': return { cellSize: CULL.chunkCellM, cullRadiusM: CULL.chunkRadiusCigkvM, cloudCull: true };
    case 'Ckesalth':
    case 'Arukheea': return { cellSize: CULL.chunkCellM, cullRadiusM: CULL.propM, cloudCull: true };
    case 'Barburhen':
    case 'Priadus': return { cellSize: 150, cullRadiusM: CULL.propM, cloudCull: false };
    default: return null;
  }
}

/** Raio de culling para um mesh, ou null quando NUNCA deve ser escondido.
 * name: (parent.name || name) como o passe resolve; worldY: altura mundial.
 * shellDetail: mesh marcado userData.shellDetail (detalhe fino de shell —
 * vidro, batente, folha de porta) usa shellDetailM, menor que shellM. */
export function cullRadiusFor({ name = '', worldY = 0, shellM = CULL.shellM, shellDetail = false, shellDetailM = CULL.shellDetailM, overrideM = null } = {}) {
  if (!Number.isFinite(worldY) || worldY >= CULL.landmarkY) return null; // céu/montanhas
  // E1 — chunk instanciado pode carregar raio próprio (userData.cullRadiusM,
  // ex.: 135 m no CIGKV); override inválido cai na regra por nome.
  if (Number.isFinite(overrideM) && overrideM > 0) return overrideM;
  const n = String(name);
  // Fase 12: o raio das shells pode vir escalado com o mundo (716 m no CIGKV).
  // Reteste 08-12: o detalhe fino das shells usa shellDetailM (335 m no CIGKV 5×).
  if (n.startsWith('shell:')) return shellDetail ? shellDetailM : shellM;
  if (/grass/i.test(n)) return CULL.grassM;
  return CULL.propM;
}

/** Marca a subárvore de uma RAIZ como isenta (avatares, armas, em-voo,
 * decals). Idempotente; conta os nós marcados NOVOS (p/ testes). */
export function propagateNoCull(root) {
  if (!root?.userData) return 0;
  let n = 0;
  const walk = (o) => {
    if (!o?.userData) return;
    if (!o.userData.noCull) { o.userData.noCull = true; n++; }
    for (const c of o.children ?? []) walk(c);
  };
  walk(root);
  return n;
}

/** Distância EFETIVA câmera→mesh usando a bounding sphere do mesh:
 * dist = max(0, dist(câmera, centro_mundo) − raio). Para meshes GRANDES
 * (terreno 440 m na escala 1× — 984 m no CIGKV 5× — centrado na origem, domo do céu, shells) o centro pode
 * estar além do raio de cull COM o jogador EM CIMA do mesh — a distância ao
 * centro sozinha esconde o chão inteiro (regressão T70: "mundo preto").
 * Câmera dentro da esfera ⇒ 0 ⇒ nunca culled. */
export function cullEffectiveDist({ camX = 0, camY = 0, camZ = 0, cx = 0, cy = 0, cz = 0, r = 0 } = {}) {
  const dx = cx - camX, dy = cy - camY, dz = cz - camZ;
  const rad = Math.max(0, Number(r) || 0);
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) return 0; // defensivo: nunca cull
  return Math.max(0, Math.hypot(dx, dy, dz) - rad);
}

/** Decisão de visibilidade com HISTERESE (auditoria flora 2026-12-31):
 * quem está VISÍVEL esconde em dist ≥ raio; quem está ESCONDIDO só reabre
 * em dist < raio − folga. Na banda [raio−folga, raio) o estado anterior
 * persiste — com o sinal invertido (reabrir em raio+folga) o passe de
 * 250 ms alternava visível/escondido a cada ciclo em [raio, raio+folga)
 * (flicker 110–118 m no prop). A folga fica DENTRO do raio: o raio de
 * desaparição canônico (e os orçamentos de draws medidos nele, ex.:
 * Priadus low spawn ≤500) não muda; segurar visível até raio+folga
 * custou +13 draws medidos nesse spawn (513) e estouraria o pin.
 * baseVisible false nunca é forçado a true (esconderijos do jogo). */
export function cullDecide({ dist = 0, radius = null, baseVisible = true, hidden = false } = {}) {
  if (!baseVisible) return false;
  if (radius == null) return true;
  const d = Math.max(0, dist);
  return hidden ? d < radius - CULL.hysteresisM : d < radius;
}

// ---------- Fase 2.3 — recuo da câmera TPS/espectador (puro, testável) ----------
// O raycast parte do olho e puxa a câmera para `blocked.distance − .3` ao
// atingir qualquer Box/Cylinder — com piso de 0,5 m. Qualquer poste/caixa a
// menos de 0,8 m atrás do olho grudava a câmera NA CABEÇA (reprodução ao
// vivo: partidas 3–5 do reteste da PR #447, no spawn). Regra nova:
//   • hits a menos de nearM (0,9 m) do olho são IGNORADOS — a câmera já
//     passou por eles (são o próprio equipamento do jogador ou clutter
//     colado); puxar a câmera para a frente deles a enfia na cabeça;
//   • o recuo mínimo é minM (1,2 m) — a câmera nunca senta dentro da cabeça.
// Sem hits válidos a câmera fica no alvo (len). Só Box/Cylinder bloqueiam
// (mesma gramática do main3d — paredes/caixas/postes, nunca o chão/plano).
export function cameraBlockDistance({ hits = [], len = 0 } = {}) {
  const NEAR_M = 0.9, MIN_M = 1.2;
  // primeiro bloqueador VÁLIDO: Box/Cylinder além do campo próximo (um hit
  // colado é ignorado, mas o próximo atrás dele ainda bloqueia).
  const blocked = (hits ?? []).find((h) =>
    (h?.object?.geometry?.type === 'BoxGeometry' || h?.object?.geometry?.type === 'CylinderGeometry')
    && h.distance > NEAR_M);
  if (!blocked || !(blocked.distance < len)) return len;
  return Math.max(MIN_M, blocked.distance - 0.3);
}

// ---------- câmera TPS deitado (veredito Lucas 2026-12-21) ----------
// "Rastejamento fantasma: só fica a mochila": a câmera TPS deitado ficava
// na altura do corpo (olho 0,6 m, 4,4 m atrás, olhar horizontal) — o corpo
// deitado, alinhado ao eixo da câmera, lia como pilha foreshortened e a
// mochila tapava tronco/cabeça/braços. Deitado, a câmera SOBE e recua um
// pouco: o comprimento inteiro do corpo lê na tela. lookLift parcial
// mantém a mira perto do eixo (pitch visual pequeno, sem quebrar o ADS).
export function tpsProneCamera({ prone = false, ads = false } = {}) {
  if (!prone) return { dist: ads ? 2.2 : 4.4, lift: 0, lookLift: 0, shoulder: 1 };
  // shoulder: fração do offset lateral (.75 m) — deitado o corpo centra
  // no quadro (retrato estreito jogava o avatar p/ a esquerda e só a
  // mochila laranja lia: veredito Lucas 2026-12-21 18:54).
  if (ads) return { dist: 3.0, lift: .52, lookLift: .24, shoulder: .22 };
  return { dist: 5.0, lift: 1.05, lookLift: .5, shoulder: .32 };
}
