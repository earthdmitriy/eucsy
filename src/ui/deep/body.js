import { outlines } from '../../sim/figure.js';
import { cap, clamp, ell, mix, rise, smin } from './mesh.js';

const N = 80; // cross-sections of each part
/** Width, depth in front and depth behind of a part at t. */
export const sample = (L, t) => {
  const f = clamp((t - L.lo) / (L.hi - L.lo), 0, 1) * N,
    i = Math.min(N - 1, f | 0),
    u = f - i;
  return [0, 1, 2].map((q) => L.sides[q][i] + (L.sides[q][i + 1] - L.sides[q][i]) * u);
};
/** Distance to a lofted limb: from A along unit axis a with length len; side s, ahead n. */
function dl(L, len, x, y, z, A, a, s, n) {
  const px = x - A[0],
    py = y - A[1],
    pz = z - A[2],
    T = px * a[0] + py * a[1] + pz * a[2],
    t = T / len,
    f = clamp((t - L.lo) / (L.hi - L.lo), 0, 1) * N,
    i = Math.min(N - 1, f | 0),
    u = f - i,
    g = (q) => q[i] + (q[i + 1] - q[i]) * u;
  const X = px * n[0] + py * n[1] + pz * n[2],
    Z = px * s[0] + py * s[1] + pz * s[2],
    w = g(L.sides[0]),
    d = X > 0 ? g(L.sides[1]) : g(L.sides[2]),
    q = Math.hypot(X / d, Z / w),
    gr = Math.hypot(X / d / d, Z / w / w);
  let r = gr < 1e-6 ? -Math.min(d, w) : (q * (q - 1)) / gr;
  const over = Math.max(L.lo * len - T, T - L.hi * len, 0);
  return over > 0 ? (r > 0 ? Math.hypot(r, over) : Math.max(r, over)) : r;
}
/** The body that is drawn, from the same figure that rides (sim/figure.js). Rest pose: hips at 0, x ahead, y up, z to his right, arms spread by 45 degrees. */
export function grow({ height: H, mass, muscle: m, woman }) {
  const F = outlines({ height: H, mass, muscle: m, woman }, N),
    L = F.parts,
    f = F.fat,
    thin = F.thin,
    w = woman ? 1 : 0;
  const k = H / 1.78,
    len = { shin: 0.246 * H, thigh: 0.245 * H, torso: 0.29 * H, upper: 0.172 * H, fore: 0.2 * H, foot: 0.152 * H, head: 0.15 * H };
  const hz = 0.092 * k * (1 + 0.05 * w) + 0.006 * f,
    sz = (0.176 + 0.02 * m + 0.002 * f - 0.02 * w) * k * (0.9 + 0.1 * thin),
    sy = len.torso - 0.05,
    c45 = Math.SQRT1_2;
  // The head stands where his height says; the neck has what is left. face: where the chin begins; nape: where the head turns on the neck
  const hk = k ** 0.35 * (1 - 0.045 * w),
    face = len.torso + (len.head - 0.267 * hk) * 0.9 + (0.069 * H - 0.088) * 0.9,
    nape = face + 0.075 * hk;
  return { H, k, hk, face, nape, len, L, m, f, thin, woman: w, hz, sz, sy, arm: (s) => ({ A: [0, sy, s * sz], a: [0, -c45, s * c45], s: [0, c45, s * c45], n: [1, 0, 0] }) };
}

/** The bare body. part: 't' trunk, 'l' legs, 'a' arms. */
export function parts(B) {
  const { L, len, k, f, m, woman } = B,
    U = [0, 1, 0],
    S = [0, 0, 1],
    X = [1, 0, 0],
    t0 = [0, 0, 0];
  const trunk = (x, y, z) => {
    const az = Math.abs(z);
    let d = dl(L.trunk, len.torso, x, y, z, t0, U, S, X);
    const sh = ell(x, y, az, -0.004, B.sy - 0.002, B.sz - 0.012 * k, (0.055 + 0.014 * m + 0.007 * f) * k, (0.058 + 0.014 * m + 0.006 * f) * k, (0.056 + 0.014 * m + 0.007 * f) * k);
    d = smin(d, sh, 0.075 * k);
    d = smin(d, cap(x, y, az, [-0.02 * k, len.torso * 1.05, 0.03 * k], [-0.014 * k, B.sy + 0.004 * k, B.sz - 0.035 * k], (0.028 + 0.008 * m + 0.004 * f) * k, (0.034 + 0.007 * m) * k), 0.06 * k); // shoulders to neck
    if (m > 0.7 && !woman) d = smin(d, ell(x, y, az, 0.062 * k + 0.01 * m, len.torso * 0.735, 0.068 * k, (0.052 + 0.01 * m) * k, 0.058 * k, 0.082 * k), 0.03 * k); // chest
    if (woman) d = smin(d, ell(x, y, az, 0.058 * k, len.torso * 0.665, 0.062 * k, 0.055 * k, 0.052 * k, 0.056 * k), 0.045 * k);
    d = smin(
      d,
      ell(
        x,
        y,
        az,
        -0.038 * k - 0.005 * f,
        -0.035 * k,
        0.064 * k + 0.006 * f,
        (0.057 + 0.003 * m + (0.003 + 0.012 * woman) * f + 0.013 * woman) * k,
        (0.07 + 0.008 * woman + (0.01 + 0.011 * woman) * f) * k,
        (0.068 + (0.01 + 0.009 * woman) * f + 0.003 * woman) * k,
      ),
      0.05 * k,
    ); // seat
    return d;
  };
  const leg = (x, y, z) => {
    const az = Math.abs(z);
    return Math.min(1, smin(dl(L.thigh, len.thigh, x, y, az, [0, -len.thigh, B.hz], U, S, X), dl(L.shin, len.shin, x, y, az, [0, -len.thigh - len.shin, B.hz], U, S, X), 0.006 * k));
  };
  const arm = (x, y, z) => {
    const q = B.arm(1),
      az = Math.abs(z);
    const E = [0, 1, 2].map((i) => q.A[i] + q.a[i] * len.upper);
    return smin(dl(L.upperArm, len.upper, x, y, az, q.A, q.a, q.s, q.n), dl(L.forearm, len.fore, x, y, az, E, q.a, q.s, q.n), 0.006 * k);
  };
  return {
    trunk,
    leg,
    arm,
    along: (x, y, z) => {
      const q = B.arm(1);
      return (y - q.A[1]) * q.a[1] + (Math.abs(z) - q.A[2]) * q.a[2];
    },
  };
}

export const BONES = ['pelvis', 'belly', 'chest', 'neck', 'head'],
  SIDE = ['hipJ', 'thigh', 'kneeJ', 'shin', 'foot', 'shoulderJ', 'upper', 'elbowJ', 'fore', 'hand'];
export const bone = (n, s = -1) => (s < 0 ? BONES.indexOf(n) : 5 + s * SIDE.length + SIDE.indexOf(n));
export const WHEEL = 25;
export const CHASSIS = 26;
export const COUNT = 27;
/** Which bones carry a point: pairs of bone and weight. */
export function weights(B, P, p, name, hard) {
  const [x, y, z] = p,
    s = z > 0 ? 1 : 0,
    { len, k } = B,
    out = new Map(),
    put = (b, w) => {
      if (w > 0.004) out.set(b, (out.get(b) ?? 0) + w);
    };
  if (hard) {
    put(BONES.indexOf(hard == 'neck' ? 'neck' : hard), 1);
    if (hard == 'neck') {
      out.clear();
      const a = len.torso * 0.9,
        b = B.nape,
        t = rise(a, mix(a, b, 0.62), y),
        h = rise(mix(a, b, 0.55), b + 0.03 * k, y);
      put(2, 1 - t);
      put(3, t * (1 - h));
      put(4, t * h);
    }
    return out;
  }
  const chain = (c, W, lower, mid, upper, w) => {
    const t = clamp(c / W, -1, 1),
      a = rise(-1, 0, t),
      b = rise(0, 1, t);
    put(lower, w * (1 - a));
    put(mid, w * (a - b));
    put(upper, w * b);
  };
  const trunkW = (w) => {
    const t = y / len.torso,
      a = rise(0.1, 0.42, t),
      b = rise(0.4, 0.72, t),
      c = rise(0.94, 1.1, t);
    put(0, w * (1 - a));
    put(1, w * (a - b));
    put(2, w * (b - c));
    put(3, w * c);
  };
  let arm = 0;
  const q = P.along(x, y, z);
  if (['arms', 'gloves'].includes(name)) arm = 1;
  else if (name == 'top' || name == 'bare') {
    const dT = P.trunk(x, y, z),
      dA = P.arm(x, y, z);
    arm = rise(-0.045, 0.03, dT - dA) * rise(-0.03, 0.06, q);
  }
  if (arm > 0) {
    if (q < len.upper * 0.55) {
      const t = rise(-0.05 * k, 0.1 * k, q);
      if (name == 'arms') {
        put(bone('shoulderJ', s), 1 - t);
        put(bone('upper', s), t);
      } else {
        put(bone('shoulderJ', s), arm * (1 - t));
        put(bone('upper', s), arm * t);
      }
    } else if (q < len.upper + len.fore * 0.5) chain(len.upper - q, 0.075 * k, bone('fore', s), bone('elbowJ', s), bone('upper', s), arm);
    else {
      const h = rise(len.upper + len.fore * 0.64, len.upper + len.fore * 0.74, q);
      put(bone('fore', s), arm * (1 - h));
      put(bone('hand', s), arm * h);
    }
  }
  if (arm < 1) {
    const w = 1 - arm;
    if (name == 'bare' || y > 0.075) {
      trunkW(w);
    } else {
      const c = y + 0.02,
        t = rise(-0.13 * k, 0.075, c); // thigh .. hips
      const rw = 0.001 + 0.03 * rise(-0.17, -0.07, y),
        r = rise(-rw, rw, z),
        sides =
          y > -0.2
            ? [
                [1, r],
                [0, 1 - r],
              ]
            : [[s, 1]];
      if (y > -len.thigh * 0.6)
        for (const [q, u] of sides) {
          const a = clamp(t * 2, 0, 1),
            b = clamp(t * 2 - 1, 0, 1);
          put(bone('thigh', q), w * u * (1 - a));
          put(bone('hipJ', q), w * u * (a - b));
          if (b > 0) put(0, w * u * b);
        }
      else if (['shoes', 'soles'].includes(name)) put(bone('foot', s), w);
      else if (y > -len.thigh - len.shin * 0.6) chain(y + len.thigh, 0.075 * k, bone('shin', s), bone('kneeJ', s), bone('thigh', s), w);
      else put(bone('shin', s), w);
    }
  }
  return out;
}
