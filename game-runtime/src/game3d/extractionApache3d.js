// Khaaos Run — APACHE DE RESGATE DE ARUKHEEA (Lucas 2026-12-26).
//
// Arukheea aposenta o drone do resgate final: quem retira o operativo é o
// Apache forjado (Forge #32, mesmo apache.glb dos slots estacionados).
// Um Apache por operativo em canal, guincho lateral + cabo + cinta +
// subida pendurado (apachePose pura em extraction3d.js).
//
// Rotor em voo: o GLB tem o rotor em malha única fundida (não gira) —
// hélice parada em voo lê como brinquedo. Sem re-forjar: disco de blur
// translúcido + pás procedurais girando sobre o mastro escondem o rotor
// fundido quando em voo; estacionado (slots) segue como está. Se o disco
// não convencer no G100, re-forja com rotor separado é frente própria.
//
// Fallback honesto: o helicóptero de ataque procedural nasce visível e o
// canal NUNCA espera o GLB — se o asset não pousar a tempo, o resgate
// acontece com o fallback + cabo (nunca drone em Arukheea). O main
// pré-carrega o GLB quando a fase abre e aplica o clone quando pousa.
//
// Custo: fallback fundido por material (~12 draws); GLB LOD0 3.454 tris
// por instância. Teto de Apaches visíveis simultâneos (Low: 2) — além do
// teto a aeronave some mas cabo/cinta/downwash seguem: o canal e a regra
// não mudam. Sem colisor: não bloqueia tiro, não é alvo nem arma.
// THREE entra por parâmetro (padrão extractionDrone3d): testável headless.

export const APACHE_VISUAL = Object.freeze({
  lengthM: 8.4,         // mesmo comprimento normalizado dos slots (#703)
  rotorDiameterM: 7.1,  // Ø do rotor principal (blur + pás)
  cableRadiusM: 0.045,  // cabo de aço legível de longe
  maxDraws: 16,         // fallback + rotor + cabo/cinta/downwash/luzes
  maxTris: 5200,        // fallback procedural (o GLB é 3.454 tris LOD0)
  maxVisibleLow: 2,     // teto de aeronaves visíveis no Low (G100)
  maxVisible: 4,        // teto nos demais presets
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

// Origem do grupo = centro da aeronave pairando; rodas ~1,05 m abaixo,
// mastro do rotor ~1,22 m acima (GLB normalizado p/ 8,4 m tem ~2,2 m de
// altura). Guincho lateral a estibordo, como resgate de verdade.
const WINCH = Object.freeze({ x: 0.78, y: -0.75, z: 0.4 });
const ROTOR_Y = 1.22;

/**
 * Constrói o Apache de resgate. Retorna { group, update(pose, t, dt),
 * applyGlbModel(model, targetLength), setAircraftVisible(v),
 * isGlbApplied(), parts } — update posiciona cabo/gancho/cinta/rotor/
 * luzes/downwash a partir da pose pura (apachePose). O grupo fica na
 * posição da aeronave; cabo e cinta descem em coordenadas locais até o
 * operativo. Frente = +Z (mesma convenção do GLB forjado).
 */
export function buildExtractionApache(THREE, { low = false } = {}) {
  const group = new THREE.Group();
  group.name = 'extractionApache';
  const aircraft = new THREE.Group();
  aircraft.name = 'apacheAircraft';
  group.add(aircraft);

  const hullMat = new THREE.MeshStandardMaterial({ color: '#3a3f36', roughness: 0.68, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e2126', roughness: 0.8, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#16202a', roughness: 0.25, metalness: 0.6 });
  const seg = low ? 8 : 12;

  // --- Fallback procedural: helicóptero de ataque (frente +Z) ---
  const fallback = new THREE.Group();
  fallback.name = 'apacheFallback';
  const hullParts = [
    // fuselagem alongada e achatada, nariz afilado p/ +Z
    { geo: new THREE.CylinderGeometry(0.42, 0.72, 3.6, seg), m: M4(THREE, 0, 0, 0.9, Math.PI / 2, 0, 0, 1, 1, 0.82) },
    { geo: new THREE.CylinderGeometry(0.72, 0.55, 1.6, seg), m: M4(THREE, 0, 0.05, -1.55, Math.PI / 2, 0, 0, 1, 1, 0.85) },
    // convés de motores + mastro
    { geo: new THREE.BoxGeometry(1.15, 0.5, 1.9), m: M4(THREE, 0, 0.62, -0.35) },
    { geo: new THREE.CylinderGeometry(0.14, 0.18, 0.55, 8), m: M4(THREE, 0, 1.0, -0.35) },
    // cauda longa + estabilizador + deriva
    { geo: new THREE.CylinderGeometry(0.16, 0.34, 3.1, seg), m: M4(THREE, 0, 0.18, -3.55, Math.PI / 2) },
    { geo: new THREE.BoxGeometry(1.9, 0.08, 0.55), m: M4(THREE, 0, 0.42, -4.55) },
    { geo: new THREE.BoxGeometry(0.1, 1.15, 0.8), m: M4(THREE, 0, 0.75, -4.95, -0.18) },
    // asas curtas (stub wings) + pods de foguete
    { geo: new THREE.BoxGeometry(3.4, 0.12, 0.75), m: M4(THREE, 0, -0.05, -0.25) },
    { geo: new THREE.CylinderGeometry(0.24, 0.24, 1.25, seg), m: M4(THREE, -1.55, -0.32, -0.25, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.24, 0.24, 1.25, seg), m: M4(THREE, 1.55, -0.32, -0.25, Math.PI / 2) },
    // trem de pouso: pernas + rodas (pivô visual ~-1,05)
    { geo: new THREE.BoxGeometry(0.12, 0.75, 0.12), m: M4(THREE, -0.62, -0.72, 0.75, 0, 0, 0.25) },
    { geo: new THREE.BoxGeometry(0.12, 0.75, 0.12), m: M4(THREE, 0.62, -0.72, 0.75, 0, 0, -0.25) },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 0.2, seg), m: M4(THREE, -0.78, -1.02, 0.75, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 0.2, seg), m: M4(THREE, 0.78, -1.02, 0.75, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.14, seg), m: M4(THREE, 0, -0.85, -4.6, 0, 0, Math.PI / 2) },
  ];
  const hull = new THREE.Mesh(mergeGeoms(THREE, hullParts), hullMat);
  hull.name = 'apacheHull';
  fallback.add(hull);

  // Cockpit tandem envidraçado + bola sensora sob o nariz + canhão de queixo.
  const canopy = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.SphereGeometry(0.55, seg, Math.max(6, seg - 4)), m: M4(THREE, 0, 0.38, 1.95, 0, 0, 0, 0.82, 0.78, 1.55) },
    { geo: new THREE.SphereGeometry(0.48, seg, Math.max(6, seg - 4)), m: M4(THREE, 0, 0.55, 0.95, 0, 0, 0, 0.8, 0.75, 1.3) },
  ]), glassMat);
  canopy.name = 'apacheCanopy';
  const chin = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.SphereGeometry(0.3, seg, Math.max(6, seg - 4)), m: M4(THREE, 0, -0.42, 2.55) },
    { geo: new THREE.CylinderGeometry(0.07, 0.09, 0.95, 8), m: M4(THREE, 0, -0.68, 2.15, Math.PI / 2 + 0.25) },
  ]), darkMat);
  chin.name = 'apacheSensor';
  fallback.add(canopy, chin);

  // Rotor de cauda do fallback (gira no update; o GLB traz o seu fundido).
  const tailRotor = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.BoxGeometry(0.04, 1.7, 0.16), m: M4(THREE) },
    { geo: new THREE.BoxGeometry(0.04, 0.16, 1.7), m: M4(THREE) },
  ]), darkMat);
  tailRotor.name = 'apacheTailRotor';
  tailRotor.position.set(-0.14, 0.85, -4.95);
  fallback.add(tailRotor);
  aircraft.add(fallback);

  // Slot do GLB forjado (clone aplicado pelo main quando o asset pousa).
  const glbSlot = new THREE.Group();
  glbSlot.name = 'apacheGlbSlot';
  aircraft.add(glbSlot);

  // Tambor do guincho lateral (estibordo) — visível com fallback e GLB.
  const winch = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.BoxGeometry(0.34, 0.4, 0.62), m: M4(THREE, WINCH.x - 0.12, WINCH.y + 0.18, WINCH.z) },
    { geo: new THREE.CylinderGeometry(0.2, 0.2, 0.3, seg), m: M4(THREE, WINCH.x, WINCH.y, WINCH.z, 0, 0, Math.PI / 2) },
  ]), new THREE.MeshStandardMaterial({ color: '#c8541e', roughness: 0.7, metalness: 0.25 }));
  winch.name = 'apacheWinch';
  aircraft.add(winch);

  // Rotor principal em voo: blur escuro translúcido + 4 pás girando sobre
  // o mastro — esconde o rotor fundido do GLB e lê como voo de verdade.
  const rotorR = APACHE_VISUAL.rotorDiameterM / 2;
  // Blur com borda desvanecida (alpha radial): disco sólido de borda dura
  // lê como prato; o desvanecimento lê como pá em rotação. Sem DOM
  // (headless), cai p/ opacidade baixa uniforme.
  let blurAlpha = null;
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const ctx = cv.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, '#b3b3b3');
    grad.addColorStop(0.72, '#808080');
    grad.addColorStop(0.94, '#1a1a1a');
    grad.addColorStop(1, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    blurAlpha = new THREE.CanvasTexture(cv);
  }
  const blurMat = new THREE.MeshBasicMaterial({
    color: '#14161a', transparent: true, opacity: 0.4,
    alphaMap: blurAlpha, depthWrite: false, side: THREE.DoubleSide,
  });
  const rotorBlur = new THREE.Mesh(new THREE.CircleGeometry(rotorR, low ? 24 : 36), blurMat);
  rotorBlur.name = 'apacheRotorBlur';
  rotorBlur.rotation.x = -Math.PI / 2;
  rotorBlur.position.set(0, ROTOR_Y, -0.35);
  const rotorBlades = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.BoxGeometry(APACHE_VISUAL.rotorDiameterM, 0.035, 0.3), m: M4(THREE) },
    { geo: new THREE.BoxGeometry(0.3, 0.035, APACHE_VISUAL.rotorDiameterM), m: M4(THREE) },
    { geo: new THREE.CylinderGeometry(0.2, 0.24, 0.22, 10), m: M4(THREE) },
  ]), darkMat);
  rotorBlades.name = 'apacheRotorBlades';
  rotorBlades.position.set(0, ROTOR_Y + 0.06, -0.35);
  aircraft.add(rotorBlur, rotorBlades);

  // Luzes de navegação: bombordo vermelho, estibordo verde, strobe cauda.
  const navLights = [];
  const navSpec = [
    ['navPort', '#ff2a1e', -1.18, -0.02, -0.25],
    ['navStarboard', '#22ff66', 1.18, -0.02, -0.25],
    ['navStrobe', '#ffffff', 0, 1.35, -5.05],
  ];
  for (const [name, color, x, y, z] of navSpec) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshBasicMaterial({ color }),
    );
    s.name = name;
    s.position.set(x, y, z);
    aircraft.add(s);
    navLights.push(s);
  }

  // Cabo de aço + bloco do gancho + cinta de extração (desce ao operativo).
  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(APACHE_VISUAL.cableRadiusM, APACHE_VISUAL.cableRadiusM, 1, 6),
    new THREE.MeshStandardMaterial({ color: '#4a4f57', roughness: 0.45, metalness: 0.8 }),
  );
  cable.name = 'cable';
  group.add(cable);

  const hook = new THREE.Group();
  hook.name = 'hookBlock';
  const hookMesh = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.BoxGeometry(0.24, 0.36, 0.17), m: M4(THREE) },
    { geo: new THREE.TorusGeometry(0.13, 0.04, 6, 12), m: M4(THREE, 0, -0.29, 0) },
  ]), new THREE.MeshStandardMaterial({ color: '#e86a17', roughness: 0.5, metalness: 0.25 }));
  hook.add(hookMesh);
  group.add(hook);

  const harness = new THREE.Group();
  harness.name = 'harness';
  const strapMat = new THREE.MeshStandardMaterial({ color: '#c8541e', roughness: 0.85, metalness: 0.05 });
  const straps = new THREE.Mesh(mergeGeoms(THREE, [
    { geo: new THREE.BoxGeometry(0.09, 1.15, 0.03), m: M4(THREE, -0.3, -0.55, 0, 0, 0, 0.42) },
    { geo: new THREE.BoxGeometry(0.09, 1.15, 0.03), m: M4(THREE, 0.3, -0.55, 0, 0, 0, -0.42) },
    { geo: new THREE.BoxGeometry(0.09, 1.15, 0.03), m: M4(THREE, 0, -0.55, -0.3, -0.42, 0, 0) },
    { geo: new THREE.BoxGeometry(0.09, 1.15, 0.03), m: M4(THREE, 0, -0.55, 0.3, 0.42, 0, 0) },
    { geo: new THREE.BoxGeometry(0.52, 0.07, 0.4), m: M4(THREE, 0, -1.08, 0) },
  ]), strapMat);
  harness.add(straps);
  group.add(harness);

  // Downwash: areia/poeira soprada no chão sob a pairagem (Points, 1 draw).
  const dustCount = low ? 90 : 150;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount * 2);
  for (let i = 0; i < dustCount; i++) {
    dustSeed[i * 2] = (i * 2.399963) % (Math.PI * 2);
    dustSeed[i * 2 + 1] = ((i * 37) % 100) / 100;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: '#d8c49c', size: 0.42, transparent: true, opacity: 0,
    depthWrite: false, sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.name = 'downwash';
  dust.frustumCulled = false;
  group.add(dust);

  let rotorAngle = 0;
  let glbApplied = false;

  function update(pose, t = 0, dt = 1 / 60) {
    // Pás giram de verdade; blur acompanha a carga. Rotor de cauda idem.
    rotorAngle += dt * 38 * (pose.rotor ?? 1);
    rotorBlades.rotation.y = rotorAngle;
    tailRotor.rotation.x = rotorAngle * 4.2;
    blurMat.opacity = 0.36 + 0.1 * Math.min(1.25, pose.rotor ?? 1);

    const strobe = navLights[2];
    const ph = t % 1.4;
    strobe.visible = ph < 0.06 || (ph > 0.16 && ph < 0.22);

    // Cabo do guincho lateral até o gancho no peito do operativo (y local
    // = -pose.cable): inclina como pêndulo, ponta no balanço atrasado dele.
    const cableLen = Math.max(0.15, pose.cable ?? 0.9);
    const hookX = (pose.actorSwayX ?? 0) - (pose.swayX ?? 0) * 0.35;
    // hookBack: na saída o operativo atrasa atrás da aeronave (pêndulo)
    const hookZ = (pose.actorSwayZ ?? 0) - (pose.swayZ ?? 0) * 0.35 - (pose.hookBack ?? 0);
    hook.position.set(hookX, -cableLen, hookZ);
    const from = new THREE.Vector3(WINCH.x, WINCH.y, WINCH.z);
    const to = hook.position.clone();
    const dir = to.clone().sub(from);
    cable.scale.y = Math.max(0.1, dir.length());
    cable.position.copy(from).add(to).multiplyScalar(0.5);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    harness.position.set(hookX, hook.position.y - 0.12, hookZ);
    harness.visible = (pose.harnessK ?? 0) > 0.03;
    const hk = Math.max(0.001, pose.harnessK ?? 0);
    harness.scale.set(hk, hk, hk);

    // Downwash forte e largo (aeronave pesada sobre areia da praia).
    const dw = pose.downwash ?? 0;
    dustMat.opacity = Math.min(0.5, 0.42 * dw);
    dust.visible = dw > 0.03;
    if (dust.visible) {
      const groundY = -(pose.vehicleY ?? pose.droneY ?? 13);
      for (let i = 0; i < dustCount; i++) {
        const ang = dustSeed[i * 2] + t * 0.55;
        const life = (dustSeed[i * 2 + 1] + t * 0.45) % 1;
        const r = 1.2 + life * 7.5;
        dustPos[i * 3] = Math.cos(ang) * r;
        dustPos[i * 3 + 1] = groundY + 0.15 + life * 1.5 * Math.min(1.25, dw);
        dustPos[i * 3 + 2] = Math.sin(ang) * r;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
  }

  // GLB pousou: normaliza p/ o comprimento do slot, centra e pendura com
  // as rodas ~1,05 m abaixo da origem; fallback some, rotor em voo (blur
  // + pás) e guincho/cabo/cinta seguem. Sem modelo: nada muda.
  function applyGlbModel(model, targetLength = APACHE_VISUAL.lengthM) {
    if (!model || glbApplied) return glbApplied;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const len = Math.max(size.x, size.z) || 1;
    const k = targetLength / len;
    model.scale.setScalar(k);
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x * k, -box.min.y * k - 1.05, -center.z * k);
    model.name = 'extraction-apache-glb';
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    glbSlot.add(model);
    fallback.visible = false;
    glbApplied = true;
    return true;
  }

  // Teto de aeronaves visíveis: além dele só a aeronave some — cabo,
  // cinta e downwash continuam e o canal segue idêntico.
  function setAircraftVisible(v) { aircraft.visible = !!v; }

  update({ cable: 0.9, harnessK: 0, rotor: 1, downwash: 0, vehicleY: 26 }, 0);
  return {
    group, update, applyGlbModel, setAircraftVisible,
    isGlbApplied: () => glbApplied,
    parts: {
      aircraft, fallback, glbSlot, hull, canopy, tailRotor, winch,
      rotorBlur, rotorBlades, cable, hook, harness, dust, navLights,
    },
  };
}

/** Mede draws/tris reais do fallback construído (prova de custo). */
export function measureApache(THREE, opts) {
  const { group } = buildExtractionApache(THREE, opts);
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
