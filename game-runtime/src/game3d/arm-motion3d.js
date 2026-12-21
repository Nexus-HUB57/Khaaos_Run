// Khaaos Run — controle assíncrono de braços em gameplay.
// Sem THREE: determinístico, testável e barato por ator.

export const ARM_MOTION_DEFAULTS = Object.freeze({
  rightShoulder: 22,
  leftShoulder: 17,
  rightElbow: 24,
  leftElbow: 19,
});

const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createArmMotionState() {
  const joint = () => ({ x: 0, y: 0, z: 0, v: { x: 0, y: 0, z: 0 } });
  return {
    initialized: false,
    right: { shoulder: joint(), elbow: joint() },
    left: { shoulder: joint(), elbow: joint() },
  };
}

function spring(joint, axis, target, dt, omega, limit = 3) {
  const h = clamp(finite(dt, 1 / 60), 1 / 240, 0.1);
  const w = Math.max(1, finite(omega, 18));
  // Integração semi-implícita de mola criticamente amortecida. O erro converge
  // sem snap, e o substep evita instabilidade quando o frame sofre hitch.
  const steps = Math.max(1, Math.ceil(h / (1 / 60)), Math.ceil(h * w * 2)); // substep ∝ omega: mola dura não explode
  const step = h / steps;
  for (let i = 0; i < steps; i++) {
    const a = (target - joint[axis]) * w * w - joint.v[axis] * 2 * w;
    joint.v[axis] += a * step;
    joint[axis] += joint.v[axis] * step;
  }
  joint[axis] = clamp(joint[axis], -limit, limit);
  joint.v[axis] = clamp(joint.v[axis], -w * limit * 2, w * limit * 2);
  return joint[axis];
}

export function stepArmMotion(state, target, dt = 1 / 60, rates = ARM_MOTION_DEFAULTS) {
  const s = state ?? createArmMotionState();
  const t = target ?? {};
  const r = t.right ?? {}, l = t.left ?? {};
  const rr = { ...ARM_MOTION_DEFAULTS, ...(rates ?? {}) };
  for (const side of ['right', 'left']) {
    const src = side === 'right' ? r : l;
    const dst = s[side];
    for (const joint of ['shoulder', 'elbow']) {
      const srcJoint = src[joint] ?? {};
      const dstJoint = dst[joint];
      const prefix = side === 'right' ? 'right' : 'left';
      const rate = rr[`${prefix}${joint[0].toUpperCase()}${joint.slice(1)}`] ?? 18;
      for (const axis of ['x', 'y', 'z']) {
        const value = finite(srcJoint[axis], 0);
        if (!s.initialized) dstJoint[axis] = value;
        else spring(dstJoint, axis, value, dt, rate);
      }
    }
  }
  s.initialized = true;
  return s;
}

export function resetArmMotion(state) {
  if (!state) return createArmMotionState();
  state.initialized = false;
  for (const side of ['right', 'left']) for (const joint of ['shoulder', 'elbow']) {
    for (const axis of ['x', 'y', 'z']) {
      state[side][joint][axis] = 0;
      state[side][joint].v[axis] = 0;
    }
  }
  return state;
}

export function armMotionSnapshot(state) {
  const s = state ?? createArmMotionState();
  return {
    right: {
      shoulder: { x: s.right.shoulder.x, y: s.right.shoulder.y, z: s.right.shoulder.z },
      elbow: { x: s.right.elbow.x, y: s.right.elbow.y, z: s.right.elbow.z },
    },
    left: {
      shoulder: { x: s.left.shoulder.x, y: s.left.shoulder.y, z: s.left.shoulder.z },
      elbow: { x: s.left.elbow.x, y: s.left.elbow.y, z: s.left.elbow.z },
    },
  };
}
