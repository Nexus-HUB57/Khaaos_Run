// Khaaos Run — DRONE MILITAR DE EXTRAÇÃO (veredito do Lucas 2026-12-22:
// "melhora aquele drone, parece que os jogadores são abduzidos").
//
// O drone do #587 era uma caixa de 1,5 m com 4 discos brilhantes girando
// no próprio eixo — disco voador. Este é um drone pesado de guincho:
// fuselagem alongada de 3,4 m com nariz, espinha, barriga com tambor de
// guincho e bola sensora; 4 braços com pods de motor, pás girando dentro
// de disco de blur escuro (não brilhante); luzes de navegação reais
// (vermelho bombordo, verde estibordo, strobe branco na cauda); esquis de
// pouso; cabo de aço grosso com bloco de gancho; cinta de extração que
// abraça o operativo; e downwash de poeira no chão sob a pairagem.
//
// Custo: geometria estática FUNDIDA por material (merge próprio, sem
// dependência nova) — o drone inteiro fica em ~10 draws / ~2,5k tris,
// só existe durante o canal de 4 s e não entra no buildScene medido
// pelo gate da Fase 11 (equipamento de evento, como a lanterna).
// THREE entra por parâmetro (padrão flashlight3d): testável headless.

export const DRONE_VISUAL = Object.freeze({
  lengthM: 3.4,        // fuselagem nariz→cauda
  rotorSpanM: 4.6,     // ponta a ponta dos rotores
  cableRadiusM: 0.035, // cabo de aço legível a 20 m (antes: 0,03 fino e claro)
  maxDraws: 12,
  maxTris: 3200,
});

// Funde geometrias primitivas (com matriz) numa só — posição/normal/uv.
function mergeGeoms(THREE, parts) {
  let total = 0;
  const cooked = parts.map(({ geo, m }) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (m) g.applyMatrix4(m);
    total += g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let off = 0;
  for (const g of cooked) {
    pos.set(g.attributes.position.array, off * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, off * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2);
    off += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

const M4 = (THREE, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
};

/**
 * Constrói o drone. Retorna { group, update(pose, t) } — update posiciona
 * cabo/gancho/cinta/rotores/luzes/downwash a partir da pose pura
 * (dronePose). O grupo fica na posição do drone; cabo e cinta descem em
 * coordenadas locais (y negativo) até o operativo.
 */
export function buildExtractionDrone(THREE, { accent = '#ffb52e', low = false } = {}) {
  const group = new THREE.Group();
  group.name = 'extractionDrone';
  const hullMat = new THREE.MeshStandardMaterial({ color: '#33383f', roughness: 0.62, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1d2024', roughness: 0.8, metalness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.5, metalness: 0.25 });

  const seg = low ? 8 : 12;
  // Fuselagem fundida: casco octogonal alongado, nariz, cauda, espinha,
  // barriga, braços, pods, esquis — 1 draw.
  const hullParts = [
    // casco principal (cilindro deitado, achatado)
    { geo: new THREE.CylinderGeometry(0.52, 0.46, 2.5, seg), m: M4(THREE, 0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.78) },
    // nariz cônico
    { geo: new THREE.CylinderGeometry(0.16, 0.5, 0.85, seg), m: M4(THREE, 0, -0.02, -1.62, Math.PI / 2, 0, 0, 1, 1, 0.8) },
    // cauda afilada
    { geo: new THREE.CylinderGeometry(0.44, 0.2, 0.8, seg), m: M4(THREE, 0, 0.04, 1.6, Math.PI / 2, 0, 0, 1, 1, 0.75) },
    // espinha dorsal + caixa de aviônicos
    { geo: new THREE.BoxGeometry(0.44, 0.2, 1.7), m: M4(THREE, 0, 0.42, 0.1) },
    { geo: new THREE.BoxGeometry(0.3, 0.16, 0.5), m: M4(THREE, 0, 0.56, -0.55) },
    // barriga / compartimento do guincho
    { geo: new THREE.BoxGeometry(0.62, 0.34, 1.1), m: M4(THREE, 0, -0.42, 0.05) },
    // estabilizadores da cauda (V)
    { geo: new THREE.BoxGeometry(0.06, 0.5, 0.42), m: M4(THREE, -0.3, 0.28, 1.85, 0, 0, 0.5) },
    { geo: new THREE.BoxGeometry(0.06, 0.5, 0.42), m: M4(THREE, 0.3, 0.28, 1.85, 0, 0, -0.5) },
  ];
  const rotorAt = [[-1.55, -1.25], [1.55, -1.25], [-1.55, 1.25], [1.55, 1.25]];
  for (const [rx, rz] of rotorAt) {
    // braço diagonal casco→pod
    const len = Math.hypot(rx, rz) - 0.3;
    const yaw = Math.atan2(rx, rz);
    hullParts.push({
      geo: new THREE.BoxGeometry(0.16, 0.13, len),
      m: M4(THREE, rx * 0.58, 0.18, rz * 0.58, 0, yaw, 0),
    });
    // pod do motor
    hullParts.push({
      geo: new THREE.CylinderGeometry(0.17, 0.2, 0.34, seg),
      m: M4(THREE, rx, 0.22, rz),
    });
  }
  // esquis de pouso + montantes
  for (const sx of [-0.62, 0.62]) {
    hullParts.push({ geo: new THREE.CylinderGeometry(0.045, 0.045, 2.1, 6), m: M4(THREE, sx, -0.95, 0, Math.PI / 2) });
    for (const sz of [-0.7, 0.7]) {
      hullParts.push({ geo: new THREE.BoxGeometry(0.07, 0.55, 0.07), m: M4(THREE, sx * 0.85, -0.68, sz, 0, 0, sx > 0 ? -0.35 : 0.35) });
    }
  }
  const hull = new THREE.Mesh(mergeGeoms(THREE, hullParts), hullMat);
  hull.name = 'droneHull';
  group.add(hull);

  // Faixas de resgate (laranja internacional de SAR) no nariz e na cauda.
  const stripe = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.CylinderGeometry(0.53, 0.51, 0.34, seg), m: M4(THREE, 0, 0, -1.05, Math.PI / 2, 0, 0, 1, 1, 0.79) },
    { geo: new THREE.CylinderGeometry(0.36, 0.3, 0.3, seg), m: M4(THREE, 0, 0.03, 1.45, Math.PI / 2, 0, 0, 1, 1, 0.76) },
  ]), accentMat);
  stripe.name = 'droneStripe';
  group.add(stripe);

  // Tambor do guincho + bola sensora (fundidos, material escuro).
  const belly = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.CylinderGeometry(0.24, 0.24, 0.44, seg), m: M4(THREE, 0, -0.62, 0.05, 0, 0, Math.PI / 2) },
    { geo: new THREE.SphereGeometry(0.21, seg, Math.max(6, seg - 4)), m: M4(THREE, 0, -0.48, -1.25) },
  ]), darkMat);
  belly.name = 'droneWinch';
  group.add(belly);

  // Rotores: disco de blur ESCURO translúcido (instanciado, 1 draw) +
  // pás reais girando (instanciadas, 1 draw). Nada de disco brilhante.
  const blurGeo = new THREE.CircleGeometry(0.78, low ? 18 : 26);
  const blurMat = new THREE.MeshBasicMaterial({
    color: '#14161a', transparent: true, opacity: 0.34,
    depthWrite: false, side: THREE.DoubleSide,
  });
  const blur = new THREE.InstancedMesh(blurGeo, blurMat, 4);
  blur.name = 'rotorBlur';
  const bladeGeo = mergeGeoms(THREE, [
    { geo: new THREE.BoxGeometry(1.5, 0.025, 0.11), m: M4(THREE) },
    { geo: new THREE.BoxGeometry(0.11, 0.025, 1.5), m: M4(THREE) },
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 0.12, 8), m: M4(THREE) },
  ]);
  const blades = new THREE.InstancedMesh(bladeGeo, darkMat, 4);
  blades.name = 'rotorBlades';
  group.add(blur, blades);

  // Luzes de navegação: bombordo vermelho, estibordo verde, strobe cauda.
  const navLights = [];
  const navSpec = [
    ['navPort', '#ff2a1e', -1.55, 0.1, -1.25],
    ['navStarboard', '#22ff66', 1.55, 0.1, -1.25],
    ['navStrobe', '#ffffff', 0, 0.32, 1.98],
  ];
  for (const [name, color, x, y, z] of navSpec) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 6),
      new THREE.MeshBasicMaterial({ color }),
    );
    s.name = name;
    s.position.set(x, y, z);
    group.add(s);
    navLights.push(s);
  }

  // Cabo de aço + bloco do gancho + cinta de extração (desce ao operativo).
  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(DRONE_VISUAL.cableRadiusM, DRONE_VISUAL.cableRadiusM, 1, 6),
    new THREE.MeshStandardMaterial({ color: '#4a4f57', roughness: 0.45, metalness: 0.8 }),
  );
  cable.name = 'cable';
  group.add(cable);

  const hook = new THREE.Group();
  hook.name = 'hookBlock';
  const hookMesh = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.BoxGeometry(0.2, 0.3, 0.14), m: M4(THREE) },
    { geo: new THREE.TorusGeometry(0.11, 0.035, 6, 12), m: M4(THREE, 0, -0.24, 0) },
  ]), accentMat);
  hook.add(hookMesh);
  group.add(hook);

  // Cinta: duas alças diagonais + assento — abraça o operativo no engate.
  const harness = new THREE.Group();
  harness.name = 'harness';
  const strapMat = new THREE.MeshStandardMaterial({ color: '#c8541e', roughness: 0.85, metalness: 0.05 });
  const straps = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.BoxGeometry(0.09, 1.15, 0.03), m: M4(THREE, -0.3, -0.55, 0, 0, 0, 0.42) },
    { geo: new THREE.BoxGeometry(0.09, 1.15, 0.03), m: M4(THREE, 0.3, -0.55, 0, 0, 0, -0.42) },
    { geo: new THREE.BoxGeometry(0.09, 1.15, 0.03), m: M4(THREE, 0, -0.55, -0.3, -0.42, 0, 0) },
    { geo: new THREE.BoxGeometry(0.09, 1.15, 0.03), m: M4(THREE, 0, -0.55, 0.3, 0.42, 0, 0) },
    // assento da cinta sob o operativo
    { geo: new THREE.BoxGeometry(0.52, 0.07, 0.4), m: M4(THREE, 0, -1.08, 0) },
  ]), strapMat);
  harness.add(straps);
  group.add(harness);

  // Downwash: poeira soprada no chão sob a pairagem (Points, 1 draw).
  const dustCount = low ? 60 : 110;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount * 2);
  for (let i = 0; i < dustCount; i++) {
    dustSeed[i * 2] = (i * 2.399963) % (Math.PI * 2); // ângulo áureo determinístico
    dustSeed[i * 2 + 1] = ((i * 37) % 100) / 100;      // fase 0..1
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: '#c9b18c', size: 0.42, transparent: true, opacity: 0,
    depthWrite: false, sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.name = 'downwash';
  dust.frustumCulled = false;
  group.add(dust);

  const dummy = new THREE.Object3D();
  let rotorAngle = 0;

  function update(pose, t = 0, dt = 1 / 60) {
    // Rotores giram de verdade (pás), blur acompanha a carga.
    rotorAngle += dt * 55 * (pose.rotor ?? 1);
    for (let i = 0; i < 4; i++) {
      const [rx, rz] = rotorAt[i];
      dummy.position.set(rx, 0.42, rz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      blur.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(0, rotorAngle * (i % 2 ? -1 : 1) + i * 0.8, 0);
      dummy.updateMatrix();
      blades.setMatrixAt(i, dummy.matrix);
    }
    blur.instanceMatrix.needsUpdate = true;
    blades.instanceMatrix.needsUpdate = true;
    blurMat.opacity = 0.2 + 0.18 * Math.min(1.2, pose.rotor ?? 1);

    // Strobe pisca (duplo flash), nav lights constantes.
    const strobe = navLights[2];
    const ph = t % 1.4;
    strobe.visible = ph < 0.06 || (ph > 0.16 && ph < 0.22);

    // Cabo do tambor (y=-0,62) até o gancho no peito do operativo
    // (y local = -pose.cable); a ponta acompanha o balanço atrasado do
    // operativo, então o cabo inclina como pêndulo de verdade.
    const cableLen = Math.max(0.15, pose.cable ?? 0.7);
    const hookX = (pose.actorSwayX ?? 0) - (pose.swayX ?? 0) * 0.35;
    const hookZ = (pose.actorSwayZ ?? 0) - (pose.swayZ ?? 0) * 0.35;
    hook.position.set(hookX, -cableLen, hookZ);
    const from = new THREE.Vector3(0, -0.62, 0);
    const to = hook.position.clone();
    const dir = to.clone().sub(from);
    cable.scale.y = Math.max(0.1, dir.length());
    cable.position.copy(from).add(to).multiplyScalar(0.5);
    cable.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), dir.normalize(),
    );
    harness.position.set(hookX, hook.position.y - 0.12, hookZ);
    harness.visible = (pose.harnessK ?? 0) > 0.03;
    const hk = Math.max(0.001, pose.harnessK ?? 0);
    harness.scale.set(hk, hk, hk);

    // Downwash: partículas nascem sob o drone e são sopradas p/ fora no
    // chão (y local = -droneY + altura da poeira). Opacidade pela pose.
    const dw = pose.downwash ?? 0;
    dustMat.opacity = 0.5 * dw;
    dust.visible = dw > 0.03;
    if (dust.visible) {
      const groundY = -(pose.droneY ?? 7);
      for (let i = 0; i < dustCount; i++) {
        const ang = dustSeed[i * 2] + t * 0.7;
        const life = (dustSeed[i * 2 + 1] + t * 0.55) % 1;
        const r = 0.8 + life * 5.2;
        dustPos[i * 3] = Math.cos(ang) * r;
        dustPos[i * 3 + 1] = groundY + 0.15 + life * 1.1 * dw;
        dustPos[i * 3 + 2] = Math.sin(ang) * r;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
  }

  update({ cable: 0.7, harnessK: 0, rotor: 1, downwash: 0, droneY: 18 }, 0);
  return { group, update, parts: { hull, cable, hook, harness, blur, blades, dust, navLights } };
}

/** Mede draws/tris reais do drone construído (prova de custo). */
export function measureDrone(THREE, opts) {
  const { group } = buildExtractionDrone(THREE, opts);
  let draws = 0, tris = 0;
  group.traverse((o) => {
    if (o.isMesh || o.isPoints) {
      draws++;
      const geo = o.geometry;
      const n = geo.index ? geo.index.count : geo.attributes.position.count;
      tris += o.isPoints ? 0 : (n / 3) * (o.isInstancedMesh ? o.count : 1);
    }
  });
  return { draws, tris: Math.round(tris) };
}
