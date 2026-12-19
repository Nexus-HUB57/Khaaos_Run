// Khaaos Run — lanterna do Packbag (pedido do Lucas, 2026-12-18 noite):
// "Devemos criar o botão lanterna no Packbag... para que em ambiente escuro
// ele tenha um feixe de luz iluminando a sua frente... num perímetro
// triangular."
//
// Desenho leve para o celular fraco (a medida do projeto):
// - UMA SpotLight real (ilumina chão, parede, fauna e loot à frente),
//   sem sombra em nenhum preset — sombra de spot é o custo caro, e o
//   feixe triangular já lê o perímetro;
// - UM cone translúcido aditivo com fade por vértice (o triângulo visível
//   do feixe), 28 segmentos = 28 triângulos, 1 draw call;
// - desligada por padrão e invisível = custo zero (nem draw, nem luz no
//   shader); ligada = +1 draw / +28 tris, dentro das margens da Fase 11
//   sem tocar em marco, colisor ou budget de mundo (a lanterna não entra
//   no buildScene medido pelo gate — é equipamento do jogador local).
//
// Online: só o jogador local acende a própria lanterna (sem replicação
// neste slice — replicar p/ remotos é decisão futura do Lucas, junto com
// bots/fauna reagirem ao feixe). Módulo injetável/headless-safe: o THREE
// entra por parâmetro, a matemática é pura e testável sem GPU.

export const FLASHLIGHT_HOTKEY = 'l'; // desktop: L liga/desliga (F é gloo)

export const FLASHLIGHT = Object.freeze({
  rangeM: 24,          // alcance útil do feixe
  halfAngleRad: 0.34,  // ~19,5° — cone total ~39°, triângulo legível
  penumbra: 0.5,       // borda suave da luz real (o cone marca o perímetro)
  intensity: 50,       // candela (luz física r155+): ~2,3 a 10 m, ~0,9 a 24 m
  decay: 1.3,          // queda mais gentil que o físico puro (2) p/ leitura
  color: '#ffe6b8',    // branco quente de lanterna tática
  coneSegments: 28,    // 56 tris abertos — teto estrutural no teste
  coneOpacity: 0.16,
  shoulderOffsetM: 0.28, // nasce no ombro direito, não no centro da mira
  forwardOffsetM: 0.3,   // à frente do corpo (não ilumina o próprio avatar)
  dropM: 0.12,           // um palmo abaixo do olho, como lanterna de peito
});

// Direção do feixe a partir do yaw/pitch do jogador — MESMA convenção da
// câmera TPS/FPS do main3d (fx=-sin(yaw)·cos(pitch) etc.): o triângulo
// aponta para onde o jogador olha, inclusive mirando p/ cima/baixo.
export function flashlightForward(yaw = 0, pitch = 0) {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cp,
  };
}

// Perímetro triangular no fim do alcance: largura do círculo do feixe a
// `rangeM` (o triângulo que o jogador vê no chão/parede).
export function flashlightFootprintM(rangeM = FLASHLIGHT.rangeM, halfAngleRad = FLASHLIGHT.halfAngleRad) {
  return 2 * Math.tan(halfAngleRad) * rangeM;
}

// Custo estrutural máximo com a lanterna ligada (gate do teste; desligada
// é zero). Draws/tris entram nas margens da Fase 11 sem re-pin de budget.
export const FLASHLIGHT_COST = Object.freeze({
  drawCalls: 1,
  triangles: FLASHLIGHT.coneSegments, // cone aberto: 1 tri por segmento
  lights: 1,
  shadowMaps: 0,
});

export function createFlashlight({ THREE } = {}) {
  if (!THREE) throw new Error('createFlashlight: THREE é obrigatório');
  const { rangeM, halfAngleRad } = FLASHLIGHT;
  const radius = Math.tan(halfAngleRad) * rangeM;

  const group = new THREE.Group();
  group.name = 'packbagFlashlight';
  group.visible = false; // nasce desligada: custo zero até o jogador acender

  const spot = new THREE.SpotLight(
    FLASHLIGHT.color, FLASHLIGHT.intensity, rangeM,
    halfAngleRad, FLASHLIGHT.penumbra, FLASHLIGHT.decay,
  );
  spot.castShadow = false; // sem sombra em nenhum preset (Low é a medida)
  spot.position.set(0, 0, 0);
  spot.target.position.set(0, 0, -rangeM);
  group.add(spot);
  group.add(spot.target);

  // Cone do feixe: ápice na origem, base a rangeM no eixo -Y local; o
  // quaternion gira -Y para a direção do olhar a cada update. Fade por
  // vértice (ápice claro → base preta): com blending aditivo, preto é
  // invisível — o triângulo nasce forte no jogador e morre no alcance,
  // sem shader customizado nem textura.
  const geo = new THREE.ConeGeometry(radius, rangeM, FLASHLIGHT.coneSegments, 1, true);
  geo.translate(0, -rangeM / 2, 0);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, -pos.getY(i) / rangeM));
    const k = Math.pow(1 - t, 1.6) * 0.55;
    colors[i * 3] = k; colors[i * 3 + 1] = k * 0.9; colors[i * 3 + 2] = k * 0.68;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const cone = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: FLASHLIGHT.coneOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  }));
  cone.name = 'packbagFlashlightBeam';
  cone.frustumCulled = false; // 1 draw: nunca some por bounding sphere
  cone.renderOrder = 9;
  cone.userData.noCamBlock = true; // feixe nunca puxa a câmera TPS
  group.add(cone);

  const axis = new THREE.Vector3(0, -1, 0);
  const dir = new THREE.Vector3(0, 0, -1);
  let on = false;

  const api = {
    group,
    spot,
    cone,
    get on() { return on; },
    set(next) {
      on = !!next;
      group.visible = on;
      return on;
    },
    toggle() { return api.set(!on); },
    // Segue o jogador local: origem no ombro, alvo à frente do olhar.
    // Morto/espectador/desligada: grupo invisível (custo zero).
    update({ x = 0, y = 0, z = 0, yaw = 0, pitch = 0, eyeHeight = 1.62, alive = true } = {}) {
      if (!on || !alive) { group.visible = false; return false; }
      const f = flashlightForward(yaw, pitch);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw); // direita do jogador
      group.position.set(
        x + rx * FLASHLIGHT.shoulderOffsetM + f.x * FLASHLIGHT.forwardOffsetM,
        y + eyeHeight - FLASHLIGHT.dropM + f.y * FLASHLIGHT.forwardOffsetM,
        z + rz * FLASHLIGHT.shoulderOffsetM + f.z * FLASHLIGHT.forwardOffsetM,
      );
      dir.set(f.x, f.y, f.z).normalize();
      spot.target.position.copy(dir).multiplyScalar(rangeM);
      cone.quaternion.setFromUnitVectors(axis, dir);
      group.visible = true;
      return true;
    },
  };
  return Object.freeze(api);
}
