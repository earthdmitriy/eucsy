import { parts, sample } from './body.js';
import { cap, clamp, ell, mix, noise, rise, smax, smin } from './mesh.js';

/** What the riders wear, by their name in sim/presets.js; '' is the player's own rider. How to dress a new one: specs/004-visuals/characters.md. */
export const WEARS = {
  bob: {
    skin: '#cf9670',
    top: '#c8412c',
    top2: '#c8412c',
    sleeve: 0.75,
    hem: -0.1,
    ease: 0.011,
    loose: 1,
    fold: 0.004,
    trousers: '#2f4d6c',
    legs: 0.013,
    wrinkle: 0.0048,
    belt: '#2a2320',
    shoe: '#3a4047',
    sole: '#e9e6de',
    glove: '#22262b',
    helmet: '#f0ede4',
    hair: '#3a2a20',
    jaw: 1,
    pads: '#20242a',
    pack: '#51664c',
  },
  max: {
    skin: '#bd8765',
    top: '#23272d',
    top2: '#23272d',
    sleeve: 0,
    hem: 0.1,
    ease: 0.008,
    loose: 0,
    fold: 0.002,
    trousers: '#59604a',
    legs: 0.02,
    wrinkle: 0.0055,
    belt: '#26221d',
    shoe: '#2b2f34',
    sole: '#d9d4c8',
    glove: '#1d2125',
    helmet: '#17191c',
    hair: '#2b2019',
    beard: 'full',
    jaw: 1.9,
    pads: '#1b1e22',
  },
  boris: {
    skin: '#dba585',
    top: '#2f7f86',
    top2: '#e9e2cf',
    pattern: 1,
    sleeve: 0.8,
    hem: -0.1,
    ease: 0.012,
    loose: 1,
    fold: 0.004,
    trousers: '#a58e67',
    shorts: 0.86,
    legs: 0.02,
    wrinkle: 0.004,
    shoe: '#7a8087',
    sole: '#eeeae0',
    glove: '#2a2d31',
    helmet: '#d8452e',
    hair: '#6d6259',
    beard: 'moustache',
    jaw: 0.6,
    pads: '#24282d',
  },
  lena: {
    skin: '#d9a07c',
    top: '#e2574c',
    top2: '#f5efe6',
    pattern: 2,
    sleeve: 0.62,
    hem: -0.12,
    ease: 0.006,
    loose: 0.6,
    fold: 0.002,
    trousers: '#262b3a',
    legs: 0.003,
    wrinkle: 0.0014,
    shoe: '#f0ede6',
    sole: '#e2574c',
    glove: '#262b3a',
    helmet: '#f2efe8',
    hair: '#5a3420',
    jaw: 0.25,
    pads: '#e9e5dc',
  },
  '': {
    moto: 1,
    skin: '#8a7a6c',
    top: '#2c3238',
    top2: '#c3d034',
    pattern: 3,
    sleeve: 1.83,
    hem: -0.07,
    ease: 0.013,
    loose: 0.5,
    fold: 0.0035,
    trousers: '#2c3238',
    trousersPattern: 3,
    legs: 0.017,
    wrinkle: 0.0045,
    belt: '#1a1d21',
    shoe: '#1d2125',
    sole: '#3b4249',
    glove: '#1d2125',
    helmet: '#e4e6e4',
    accent: '#c3d034',
    plate: '#5f6a73',
    pads: '#5f6a73',
  },
};

// How coarse each mesh is, against the finest that makes sense. Smooth parts stand more than thin or sharp ones.
const COARSE = {
  top: 1.5,
  trousers: 1.7,
  arms: 1.8,
  bare: 1.9,
  calves: 1.9,
  neck: 1.7,
  head: 1.35,
  helmet: 1.45,
  hair: 1.5,
  gloves: 1.35,
  shoes: 1.5,
  soles: 1.4,
  knees: 1.5,
  pack: 1.9,
  belt: 1.2,
  boots: 1.6,
  chest: 1.5,
  spine: 1.5,
  shoulders: 1.6,
  elbows: 1.6,
  hips: 1.6,
  shins: 1.5,
  collar: 1.4,
  cuffs: 1.4,
  visor: 1.3,
};

/** All pieces of him and what he wears: { sdf, box, step, color, … }. */
export function pieces(B, o) {
  const P = parts(B),
    { k, len, f, m, woman } = B,
    H = B.H,
    LT = len.thigh,
    LL = LT + len.shin,
    out = [],
    add = (name, sdf, box, step, color, q = {}) => out.push({ name, sdf, box, step: step * (COARSE[name] ?? 1), color, ...q });
  const wZ = B.sz + (len.upper + len.fore) * 0.75,
    big = 0.24 * k + 0.09 * f;
  // Skin: arms and neck, legs under short trousers
  if (o.sleeve <= 0)
    add(
      'bare',
      (x, y, z) => Math.max(smin(P.trunk(x, y, z), P.arm(x, y, z), 0.05 * k), P.along(x, y, z) - (len.upper + len.fore * 0.74), len.torso * 0.5 - y - Math.max(0, Math.abs(z) - B.sz + 0.03) * 3),
      [-big, B.sy - (len.upper + len.fore) * 0.76, -wZ, big, len.torso * 1.05, wZ],
      0.0095,
      o.skin,
      { rough: 0.55 },
    );
  else if (!o.moto)
    add(
      'arms',
      (x, y, z) => Math.max(P.arm(x, y, z), P.along(x, y, z) - (len.upper + len.fore * 0.74), 0.02 - P.along(x, y, z)),
      [-0.13, B.sy - (len.upper + len.fore) * 0.76, -wZ, 0.14, B.sy + 0.12, wZ],
      0.0095,
      o.skin,
      { rough: 0.55 },
    );
  add('neck', (x, y, z) => Math.max(P.trunk(x, y, z), len.torso * (o.sleeve > 0 ? 0.9 : 1.02) - y), [-0.12, len.torso * 0.88, -0.13, 0.12, len.torso * 1.34, 0.13], 0.0095, o.moto ? o.glove : o.skin, {
    rough: 0.55,
    hard: 'neck',
  });
  if (o.shorts) add('calves', (x, y, z) => Math.max(P.leg(x, y, z), y + LT * 0.82, -LL + 0.02 - y), [-0.14, -LL, -0.28, 0.14, -LT * 0.8, 0.28], 0.0095, o.skin, { rough: 0.55 });
  // Top
  const lx = o.legs ?? 0.012,
    sleeve = o.sleeve * len.upper,
    ease = o.ease ?? 0.01;
  add(
    'top',
    (x, y, z) => {
      const q = P.along(x, y, z),
        t = y < 0.22 && o.sleeve > 0 ? smin(P.trunk(x, y, z), P.leg(x, y, z) - lx * rise(0.1, -0.35, y) + 0.03 * rise(0.05, 0.22, y), 0.04 * k) : P.trunk(x, y, z),
        a = smax(P.arm(x, y, z), q - sleeve, 0.012);
      let d = o.sleeve > 0 ? smin(t, a, 0.05 * k) : t;
      const low = rise(0.3, -0.05, y / len.torso),
        hang = o.sleeve > 0 ? rise(0.35, 1, q / Math.max(0.05, sleeve)) : 0;
      d -= ease + 0.012 * low * (o.loose ?? 1) + 0.011 * hang * (o.loose ?? 1);
      d +=
        (o.fold ?? 0.004) * noise(x * 17, y * (13 + 9 * low), z * 15) * (0.4 + 0.6 * low + 0.7 * hang) +
        (o.fold ?? 0.004) * 0.6 * Math.sin((y * 1.1 + Math.abs(z) * 0.5) * 62 + 4 * x) * rise(0.5, 0.1, y / len.torso) * rise(0.02, 0.12, Math.abs(z) - 0.02);
      d = smax(d, o.hem * len.torso - y + 0.01 * Math.sin(z * 9), 0.016);
      d = smax(d, y - len.torso * (o.sleeve > 0 ? 1.045 : 1.32) + x * (o.sleeve > 0 ? 0.35 : 0), 0.014);
      if (o.sleeve <= 0) d = smax(d, 0.088 * k - Math.hypot(z, (y - len.torso * 1.07) * (x > 0 ? 0.6 : 0.95)), 0.012);
      if (o.sleeve <= 0) {
        d = smax(d, Math.abs(z) - (B.sz - 0.04 * k) - Math.max(0, 0.62 * len.torso - y) * 1.2, 0.014);
      }
      return d;
    },
    [-big, o.hem * len.torso - 0.03, -(o.sleeve > 0 ? B.sz + sleeve * 0.8 + 0.08 : big), big + 0.03, len.torso * 1.12, o.sleeve > 0 ? B.sz + sleeve * 0.8 + 0.08 : big],
    0.0115,
    o.top,
    { rough: 0.9, pat: o.pattern ?? 0, color2: o.top2 },
  );
  // Trousers
  const end = o.shorts ? -LT * o.shorts : -LL + 0.045;
  add(
    'trousers',
    (x, y, z) => {
      const kn = (y + LT) / 0.12;
      let l = P.leg(x, y, z) - lx * rise(0.1, -0.35, y) - (o.shorts ? 0.018 * rise(-0.1, end, y) : 0);
      let d = smin(P.trunk(x, y, z) - (o.belt && o.sleeve <= 0 ? 0.017 : 0.004), l, 0.03 * k);
      const w = 0.7 * (o.wrinkle ?? 0.0045);
      d +=
        w * noise(x * 16, y * 24, z * 13) * rise(0.05, -0.2, y) +
        w * 0.55 * Math.sin(y * 62 + x * 26 + 2 * Math.sin(z * 26 + y * 9)) * Math.exp(-kn * kn) +
        w * 0.8 * Math.sin(y * 85 + x * 28 + 2 * Math.sin(z * 31)) * rise(end + 0.14, end + 0.02, y) * (o.shorts ? 0 : 1);
      d = smax(d, y - 0.17 * len.torso, 0.012);
      if (y < -0.06) d = smax(d, mix(-0.07, 0.003 + 0.02 * rise(-0.1, -0.3, y), rise(-0.06, -0.12, y)) - Math.abs(z), 0.012);
      return smax(d, end - y, 0.014);
    },
    [-0.21 - 0.05 * f, end - 0.02, -0.29 - 0.05 * f, 0.2 + 0.09 * f, 0.2 * len.torso + 0.02, 0.29 + 0.05 * f],
    0.0115,
    o.trousers,
    { rough: 0.88, pat: o.trousersPattern ?? 0, color2: o.accent },
  );
  if (o.belt)
    add('belt', (x, y, z) => Math.max(P.trunk(x, y, z) - (o.sleeve <= 0 ? 0.024 : 0.011), Math.abs(y - 0.14 * len.torso) - 0.017), [-big, 0.05, -big, big + 0.03, 0.14, big], 0.0095, o.belt, {
      rough: 0.5,
    });
  // Shoes: the ankle is .055 behind the middle of the foot. y from the sole
  const ay = -LL - 0.07,
    F = len.foot * 1.07,
    h0 = -0.055 + 0.055 - 0.0,
    heel = -len.foot * 0.44 + 0.055 - 0.006,
    toe = len.foot * 0.56 + 0.055 + 0.012,
    fw = (0.047 + 0.002 * f) * k;
  const last = (x) => {
    const t = (x - heel) / (toe - heel);
    return fw * (0.74 + 0.32 * rise(0.25, 0.72, t) - 0.05 * t);
  };
  const plan = (x, az, off = 0) => {
    const w = last(x) + off,
      cx = clamp(x, heel + w * 0.9, toe - w * 0.95);
    return Math.hypot(x - cx, az - B.hz - 0.004 * rise(heel, toe, x)) - w;
  };
  add(
    'soles',
    (x, y, z) => {
      const Y = y - ay;
      return Math.max(plan(x, Math.abs(z)), Math.abs(Y - 0.013 - 0.012 * rise(toe - 0.07, toe, x)) - 0.0135) - 0.002;
    },
    [heel - 0.03, ay - 0.01, -B.hz - 0.08, toe + 0.03, ay + 0.06, B.hz + 0.08],
    0.0065,
    o.sole ?? '#e9e6de',
    { rough: 0.7 },
  );
  add(
    'shoes',
    (x, y, z) => {
      const Y = y - ay - 0.022,
        az = Math.abs(z),
        t = (x - heel) / (toe - heel),
        top = mix(0.095, 0.034, rise(0.25, 0.82, t));
      let d = smax(plan(x, az, -0.003) + Math.max(0, Y) * 0.28, Y - top + (az - B.hz) ** 2 * 9, 0.03);
      d = Math.max(d, -Y - 0.004);
      d = smin(d, cap(x, y, az, [-0.006, ay + 0.06, B.hz], [-0.004, ay + 0.125, B.hz], 0.043 * k, 0.043 * k), 0.03);
      d = Math.max(d, Y - 0.105);
      return d + 0.0016 * Math.sin(x * 190) * rise(0.3, 0.45, t) * rise(0.8, 0.6, t) * rise(0.022, 0.01, Math.abs(az - B.hz));
    },
    [heel - 0.03, ay + 0.01, -B.hz - 0.09, toe + 0.03, ay + 0.15, B.hz + 0.09],
    0.0075,
    o.shoe,
    { rough: 0.65 },
  );
  // Gloves
  const q = B.arm(1),
    W = len.upper + len.fore * 0.72,
    hs = k * (1 + 0.07 * m - 0.1 * woman + 0.03 * f),
    at = (u, s, n) => [n, q.A[1] + q.a[1] * (W + u) + q.s[1] * s, q.A[2] + q.a[2] * (W + u) + q.s[2] * s];
  const Fg = [-1.5, -0.5, 0.5, 1.5].map((i, j) => {
    const L = [0.052, 0.063, 0.066, 0.056][j] * hs,
      x = i * 0.0185 * hs;
    return [at(0.082 * hs, -0.004, x), at(0.082 * hs + L * 0.55, -0.013, x * 1.03), at(0.082 * hs + L * 0.85, -0.036 * hs, x * 1.02)];
  });
  const Th = [at(0.02 * hs, -0.008, 0.03 * hs), at(0.062 * hs, -0.018, 0.055 * hs), at(0.095 * hs, -0.03, 0.054 * hs)];
  add(
    'gloves',
    (x, y, z) => {
      const az = Math.abs(z),
        dy = y - q.A[1],
        dz = az - q.A[2],
        u = dy * q.a[1] + dz * q.a[2] - W,
        s = dy * q.s[1] + dz * q.s[2];
      if (u < -0.09) return 0.1;
      let d = ell(u, s, x, 0.045 * hs, -0.002, 0, 0.062 * hs, 0.019 * hs, 0.044 * hs);
      d = smin(d, ell(u, s, x, -0.012, 0, 0, 0.05, 0.024 * hs, 0.031 * hs), 0.03);
      for (const g of Fg) {
        d = smin(d, Math.min(cap(x, y, az, g[0], g[1], 0.0105 * hs, 0.0098 * hs), cap(x, y, az, g[1], g[2], 0.0098 * hs, 0.0088 * hs)), 0.007);
      }
      d = smin(d, Math.min(cap(x, y, az, Th[0], Th[1], 0.0145 * hs, 0.012 * hs), cap(x, y, az, Th[1], Th[2], 0.012 * hs, 0.0095 * hs)), 0.012);
      return Math.max(d, -u - 0.045);
    },
    [-0.09, at(0.18 * hs, 0, 0)[1] - 0.03, -at(0.18 * hs, 0, 0)[2] - 0.04, 0.09, at(-0.05, 0, 0)[1] + 0.05, at(0.18 * hs, 0, 0)[2] + 0.04],
    0.0058,
    o.glove,
    { rough: 0.7, mirror: 1 },
  );
  // Head: y from the top of the trunk
  const { hk, face: y0 } = B,
    jw = woman ? Math.min(0.3, o.jaw ?? 1) : (o.jaw ?? 1),
    ff = Math.min(1.6, f);
  const head = (x, y, z) => {
    const X = x / hk - 0.012,
      Y = (y - y0) / hk,
      Z = Math.abs(z) / hk;
    let d = ell(X, Y, Z, -0.012, 0.172, 0, 0.099, 0.092, 0.076);
    d = smin(d, ell(X, Y, Z, 0.028, 0.118, 0, 0.06, 0.072, 0.054 + 0.006 * ff), 0.05);
    d = smin(d, ell(X, Y, Z, 0.045, 0.072, 0, 0.036 + 0.006 * jw, 0.024 + 0.004 * jw, 0.026 + 0.013 * jw + 0.008 * ff), 0.035); // face, chin
    d = smin(d, ell(X, Y, Z, 0.004, 0.092, 0.044 + 0.006 * jw, 0.036, 0.028, 0.014 + 0.005 * jw + 0.007 * ff), 0.03); // corner of the jaw
    if (ff > 0.3) d = smin(d, ell(X, Y, Z, 0.028, 0.055, 0, 0.045, 0.022 * ff, 0.045), 0.03); // double chin
    d = smin(d, ell(X, Y, Z, 0.07, 0.118, 0.03, 0.018, 0.017, 0.018 + 0.003 * ff), 0.025); // cheeks
    d = smin(d, cap(X, Y, Z, [0.083, 0.158, 0], [0.108, 0.12, 0], 0.007, 0.0125), 0.014);
    d = smin(d, ell(X, Y, Z, 0.096, 0.115, 0.009, 0.011, 0.008, 0.009), 0.008); // nose
    d = smin(d, ell(X, Y, Z, 0.082, 0.093, 0, 0.012, 0.006, 0.021), 0.008);
    d = smin(d, ell(X, Y, Z, 0.081, 0.083, 0, 0.011, 0.006, 0.018), 0.007); // lips
    d = smin(d, ell(X, Y, Z, 0.079, 0.163, 0.026, 0.012, 0.008, 0.024), 0.014);
    d = smax(d, -ell(X, Y, Z, 0.094, 0.146, 0.031, 0.018, 0.011, 0.017), 0.012); // brow, eyes
    d = smin(d, ell(X, Y, Z, -0.012, 0.136, 0.079, 0.018, 0.03, 0.009), 0.008);
    return d * hk;
  };
  // Full motorcycle gear: helmet, plates and boots, all laid over the suit
  function gear() {
    const mid = Math.max(0, ease),
      skin = (x, y, z) => (y < 0.22 ? smin(P.trunk(x, y, z), P.leg(x, y, z) + 0.03 * rise(0.05, 0.22, y), 0.04 * k) : P.trunk(x, y, z)),
      plate = (d, t, ...cuts) => {
        let r = Math.max(d - t, -(d - t + 0.034));
        for (const c of cuts) r = smax(r, c, 0.008);
        return r;
      };
    const shell = (X, Y, Z) => {
        let d = ell(X, Y, Z, -0.006, 0.168, 0, 0.142, 0.13, 0.118);
        d = smin(d, ell(X, Y, Z, 0.052, 0.088, 0, 0.098, 0.06, 0.08), 0.05);
        d = smin(d, ell(X, Y, Z, -0.01, 0.09, 0, 0.115, 0.075, 0.098), 0.05);
        return d;
      },
      eye = (X, Y, Z) => Math.max(Math.abs(Y - 0.153 - 0.1 * Math.max(0, 0.05 - X)) - 0.036, 0.028 - X);
    const big = [-0.2 * hk, y0 - 0.03, -0.17 * hk, 0.22 * hk, y0 + 0.34 * hk, 0.17 * hk],
      at = (f) => (x, y, z) => f(x / hk - 0.012, (y - y0) / hk, Math.abs(z) / hk, z / hk) * hk;
    add(
      'helmet',
      at((X, Y, Z) => {
        let d = shell(X, Y, Z);
        d = smax(d, 0.032 - Y + 0.1 * Math.max(0, -X), 0.012);
        d = smax(d, -eye(X, Y, Z), 0.008);
        return d;
      }),
      big,
      0.0074,
      o.helmet,
      { rough: 0.28, hard: 'head' },
    );
    add(
      'visor',
      at((X, Y, Z) => smax(shell(X, Y, Z) + 0.004, eye(X, Y, Z) - 0.005, 0.004)),
      big,
      0.0074,
      '#0d1217',
      { rough: 0.06, hard: 'head' },
    );
    add(
      'flash',
      at((X, Y, Z) => {
        const d = shell(X, Y, Z);
        return Math.max(d - 0.0045, -(d + 0.014), Math.abs(Z - 0.036) - 0.011, 0.12 - Y, X - 0.085);
      }),
      big,
      0.0062,
      o.accent,
      { rough: 0.4, hard: 'head' },
    );
    add(
      'collar',
      (x, y, z) => smax(Math.max(P.trunk(x, y, z) - 0.022, -(P.trunk(x, y, z) - 0.004)), Math.abs(y - len.torso * 1.05 + x * 0.3) - 0.022, 0.012),
      [-0.17, len.torso * 0.9, -0.17, 0.17, len.torso * 1.25, 0.17],
      0.0095,
      o.plate,
      { rough: 0.8, hard: 'neck' },
    );
    const T = len.torso,
      w = B.sz / 0.183;
    add(
      'chest',
      (x, y, z) => {
        const d = P.trunk(x, y, z) - mid,
          az = Math.abs(z);
        return plate(d, 0.025, 0.0 - x, (Math.hypot(az / (0.15 * w), (y - 0.65 * T) / (0.27 * T)) - 1) * 0.15, 0.005 - az) + 0.0015 * Math.sin(y * 85);
      },
      [-0.04, 0.3 * T, -0.2 * w, 0.3 + 0.12 * f, T, 0.2 * w],
      0.0095,
      o.plate,
      { rough: 0.5, on: 'top' },
    );
    add(
      'spine',
      (x, y, z) => {
        const d = skin(x, y, z) - mid,
          az = Math.abs(z);
        return plate(d, 0.028 + 0.004 * Math.sin(y * 80), x + 0.02, Math.hypot(az / (0.105 * w), Math.max(0, Math.abs(y - 0.52 * T) - 0.3 * T) / 0.07) * 0.1 - 0.1);
      },
      [-0.32 - 0.05 * f, 0.04 * T, -0.17 * w, 0, T, 0.17 * w],
      0.0095,
      o.plate,
      { rough: 0.5, on: 'top' },
    );
    const q = B.arm(1),
      E = [0, 1, 2].map((i) => q.A[i] + q.a[i] * len.upper),
      r = (0.086 + 0.012 * m + 0.01 * f) * k,
      both = (x, y, z) => smin(P.trunk(x, y, z), P.arm(x, y, z), 0.05 * k) - mid;
    add(
      'shoulders',
      (x, y, z) => {
        const az = Math.abs(z);
        return plate(both(x, y, z), 0.024, Math.hypot(x, y - q.A[1] - 0.012, az - q.A[2] - 0.045) - r);
      },
      [-0.14 * k - 0.03, q.A[1] - 0.12 * k, -q.A[2] - 0.2 * k, 0.14 * k + 0.03, q.A[1] + 0.14 * k, q.A[2] + 0.2 * k],
      0.0095,
      o.plate,
      { rough: 0.5, on: 'arms' },
    );
    add(
      'elbows',
      (x, y, z) => {
        const az = Math.abs(z);
        return plate(P.arm(x, y, z) - mid, 0.024, Math.hypot((x + 0.03) * 0.9, (y - E[1]) * 0.8, (az - E[2]) * 0.8) - 0.066 * k, x - 0.012);
      },
      [-0.15, E[1] - 0.11, -E[2] - 0.12, 0.05, E[1] + 0.11, E[2] + 0.12],
      0.0085,
      o.plate,
      { rough: 0.5, on: 'arms' },
    );
    add(
      'cuffs',
      (x, y, z) => {
        const u = P.along(x, y, z) - len.upper - len.fore * 0.63;
        return plate(P.arm(x, y, z) - mid, 0.016, Math.abs(u) - 0.03);
      },
      [-0.11, E[1] - 0.3, -E[2] - 0.32, 0.11, E[1] + 0.03, E[2] + 0.32],
      0.0085,
      o.accent,
      { rough: 0.6, on: 'arms' },
    );
    const leg = (x, y, z) => P.leg(x, y, z) - lx,
      kx = sample(B.L.shin, 1)[1] + lx;
    add(
      'hips',
      (x, y, z) => {
        const az = Math.abs(z);
        return plate(smin(P.trunk(x, y, z) - 0.004, leg(x, y, z), 0.03 * k), 0.017, Math.hypot(x / 0.075, (y + 0.07) / 0.085) * 0.08 - 0.08, B.hz + 0.03 - az);
      },
      [-0.12, -0.2, -0.32 - 0.06 * f, 0.13, 0.06, 0.32 + 0.06 * f],
      0.0095,
      o.plate,
      { rough: 0.5, on: 'trousers' },
    );
    add(
      'shins',
      (x, y, z) => {
        const az = Math.abs(z);
        return plate(leg(x, y, z), 0.019, Math.abs(y + LT + len.shin * 0.45) - len.shin * 0.27, Math.abs(az - B.hz) - 0.047 * k, 0.0 - x) + 0.001 * Math.sin(y * 120);
      },
      [-0.03, -LL + 0.05, -B.hz - 0.1, 0.17 + 0.03 * f, -LT - 0.03, B.hz + 0.1],
      0.0085,
      o.plate,
      { rough: 0.5 },
    );
    add(
      'boots',
      (x, y, z) => {
        const d = leg(x, y, z);
        return smax(smax(d - 0.012, y + LL - 0.27 * k, 0.012), -LL + 0.012 - y, 0.01) + 0.0018 * Math.sin(y * 150) * rise(0.01, 0.03, x);
      },
      [-0.15, -LL, -B.hz - 0.13, 0.15, -LL + 0.3 * k, B.hz + 0.13],
      0.0085,
      o.shoe,
      { rough: 0.55 },
    );
    add(
      'straps',
      (x, y, z) => {
        const u = Math.min(Math.abs(y + LL - 0.1 * k), Math.abs(y + LL - 0.18 * k));
        return Math.max(plate(leg(x, y, z), 0.019, u - 0.011), -0.02 - x);
      },
      [-0.05, -LL + 0.03, -B.hz - 0.13, 0.16, -LL + 0.24 * k, B.hz + 0.13],
      0.0085,
      o.plate,
      { rough: 0.4 },
    );
  }
  const hb = [-0.13 * hk, y0 + 0.02, -0.12 * hk, 0.15 * hk, y0 + 0.29 * hk, 0.12 * hk];
  if (o.moto) gear();
  else {
    add('head', head, hb, 0.0062, o.skin, { rough: 0.5, hard: 'head' });
    add(
      'helmet',
      (x, y, z) => {
        const X = x / hk - 0.012,
          Y = (y - y0) / hk,
          Z = z / hk,
          az = Math.abs(Z);
        let d = ell(X, Y, az, -0.014, 0.178, 0, 0.127, 0.112, 0.101);
        d = Math.abs(d + 0.011) - 0.011;
        d = smax(d, 0.166 - Y + 0.32 * -X * (X < 0 ? 0.42 : -0.1) - 0.03 * rise(0.0, -0.09, X) + 0 * az, 0.008);
        for (const u of [-0.052, 0, 0.052]) d = smax(d, -ell(X, Y, Z, 0.006, 0.272, u, 0.07, 0.026, 0.0085), 0.006);
        d = smin(d, Math.max(ell(X, Y, az, 0.092, 0.182, 0, 0.058, 0.013, 0.078), 0.05 - X), 0.012);
        return d * hk;
      },
      [-0.17 * hk, y0 + 0.09, -0.13 * hk, 0.18 * hk, y0 + 0.32 * hk, 0.13 * hk],
      0.0072,
      o.helmet,
      { rough: 0.3, hard: 'head' },
    );
    add(
      'straps',
      (x, y, z) => {
        const X = x / hk - 0.012,
          Y = (y - y0) / hk,
          Z = Math.abs(z) / hk;
        return (
          Math.max(
            head(x, y, z) / hk - 0.004,
            Math.min(Math.abs(X - 0.018 + 0.25 * (Y - 0.06)) - 0.0065, Math.abs(X + 0.03 + 0.55 * (Y - 0.1) - 0.02) - 0.005),
            Y - 0.19,
            0.045 - Y,
            0.03 - Z - (Y < 0.075 ? 1 : 0),
          ) * hk
        );
      },
      hb,
      0.0055,
      '#22262b',
      { rough: 0.8, hard: 'head' },
    );
    add(
      'glasses',
      (x, y, z) => {
        const X = x / hk - 0.012,
          Y = (y - y0) / hk,
          Z = Math.abs(z) / hk;
        let d = ell(X, Y, Z, -0.004, 0.15, 0, 0.107, 0.3, 0.0835);
        d = Math.abs(d) - 0.0035;
        const h = mix(0.0195, 0.007, rise(0.045, -0.01, X)) - 0.007 * rise(0.012, 0, Z);
        d = smax(d, Math.abs(Y - 0.15) - h, 0.004);
        return Math.max(d, -X - 0.012) * hk;
      },
      hb,
      0.005,
      o.glass ?? '#1a1f26',
      { rough: 0.12, hard: 'head' },
    );
    if (o.beard)
      add(
        'beard',
        (x, y, z) => {
          const X = x / hk - 0.012,
            Y = (y - y0) / hk,
            Z = Math.abs(z) / hk;
          return o.beard == 'moustache'
            ? ell(X, Y, Z, 0.094 - 0.35 * Z, 0.1025 - 0.2 * Z, 0.013, 0.013, 0.009, 0.027) * hk + 0.0012 * Math.sin(z * 900)
            : Math.max(
                head(x, y, z) / hk - 0.0045 - 0.0012 * Math.sin(X * 400) * Math.sin(Y * 300),
                Y - 0.105 - 0.6 * Math.max(0, 0.03 - X),
                Y > 0.0775 && Y < 0.099 && Z < 0.024 ? 0.01 : -1,
                -0.005 - X,
              ) * hk;
        },
        hb,
        0.0055,
        o.hair,
        { rough: 0.95, hard: 'head' },
      );
    if (o.hair)
      add(
        'hair',
        (x, y, z) => {
          const X = x / hk - 0.012,
            Y = (y - y0) / hk,
            Z = Math.abs(z) / hk;
          let d = Math.max(ell(X, Y, Z, -0.02, 0.165, 0, 0.101, 0.097, 0.081) - 0.002, X - 0.012 - 0.4 * (Y - 0.15), (woman ? 0.07 : 0.1) - Y);
          if (woman) {
            d = smin(d, cap(X, Y, Z, [-0.108, 0.13, 0], [-0.15, 0.1, 0], 0.02, 0.026), 0.02);
            d = smin(d, cap(X, Y, Z, [-0.15, 0.1, 0], [-0.165, -0.03, 0], 0.027, 0.011), 0.02);
          }
          return d * hk + 0.0014 * Math.sin(z * 420 + x * 160);
        },
        [-0.22 * hk, y0 - 0.07, -0.12 * hk, 0.08 * hk, y0 + 0.29 * hk, 0.12 * hk],
        0.0066,
        o.hair,
        { rough: 0.75, hard: 'head' },
      );
  }
  // Pads on the knees and wrists
  if (o.pads)
    add(
      'knees',
      (x, y, z) => {
        const az = Math.abs(z),
          Y = (y + LT + 0.008) / k;
        const kx = sample(B.L.shin, 1)[1] + lx;
        let d = smax(P.leg(x, y, z) - lx - 0.013, Math.hypot(Y * 0.92, ((az - B.hz) / k) * 1.15) - 0.085, 0.014);
        d = smax(d, 0.004 - x, 0.01);
        return smin(d, ell(x, y, az, kx + 0.002, -LT - 0.004, B.hz, 0.022, 0.05 * k, 0.04 * k), 0.008);
      },
      [-0.02, -LT - 0.13, -B.hz - 0.12, 0.2 + 0.03 * f, -LT + 0.12, B.hz + 0.12],
      0.0085,
      o.pads,
      { rough: 0.45 },
    );
  if (o.pack)
    add(
      'pack',
      (x, y, z) => {
        const c = [-(sample(B.L.trunk, 0.6)[2] + 0.045), len.torso * 0.56];
        const X = Math.abs(x - c[0] - 0.02 * Math.sin((y - c[1]) * 6) + 0.1 * Math.max(0, y - c[1])) - 0.036,
          Y = Math.abs(y - c[1]) - 0.145 * k,
          Z = Math.abs(z) - 0.095 * k;
        return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(0, Math.max(X, Y, Z)) - 0.03 + 0.003 * noise(x * 20, y * 16, z * 14);
      },
      [-0.42, -0.03, -0.19, 0.02, len.torso * 0.95, 0.19],
      0.011,
      o.pack,
      { rough: 0.85, hard: 'chest' },
    );
  return { list: out, P };
}
