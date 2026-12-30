/**
 * The figure of a rider, worked out from height, weight, muscle and sex: how thick each part is, what it weighs and how strong
 * the legs are. Fat is not set: it is what is missing from the weight. The tables are cross-sections in cm of a man of 178 cm:
 * place along the part | width, depth in front, depth behind | what muscle, fat and being a woman add to these three.
 * How a figure is made and changed: specs/004-visuals/characters.md.
 */
const TABLES = {
  trunk: [
    [-0.24, 8.6, 7, 7, 0, 0, 0.3, 2, 1.5, 1.4, 0.5, 0, 1.2],
    [-0.1, 15.6, 9.6, 9, 0.2, 0, 0.3, 3.6, 2, 2, 1.1, -0.4, 2],
    [0.05, 16.8, 10, 10.4, 0.2, 0, 0.4, 5, 5, 2.2, 1, -0.8, 0.8],
    [0.2, 15.8, 9.8, 9.6, 0.2, 0, 0.3, 6, 15, 2, -0.6, -1, -0.6],
    [0.36, 14.2, 9.6, 8.8, 0.5, 0.2, 0.8, 6.2, 16, 2.2, -1.9, -1.4, -1],
    [0.52, 14.7, 10.4, 9.9, 2.2, 0.8, 1.4, 5.6, 10, 2.8, -2, -1, -1.2],
    [0.68, 15.8, 11.4, 11, 3.2, 2.4, 2, 4.4, 5.6, 2.8, -1.8, 1, -1.4],
    [0.82, 15.6, 10.2, 10.6, 3, 2.4, 2.4, 3.4, 3.6, 2.8, -1.6, 0.3, -1.5],
    [0.93, 11.6, 7.4, 9, 1.8, 1, 2, 2.4, 2, 2.8, -1.4, -0.6, -1.4],
    [1.02, 7, 6, 7.2, 1.9, 1, 1.9, 2.6, 2.2, 3, -1, -0.8, -1.1],
    [1.12, 5.8, 5.5, 6.2, 1.4, 1, 1.4, 2.2, 2.3, 2.4, -1, -0.8, -1],
    [1.35, 5.6, 5.6, 6.2, 1, 0.9, 1.1, 1.3, 1.7, 1.5, -1, -0.8, -1],
  ],
  thigh: [
    [0, 5.6, 6, 5.4, 0.5, 0.6, 0.3, 1.2, 1.1, 1.2, -0.3, -0.3, -0.3],
    [0.15, 5.9, 6.2, 5.8, 1, 1.4, 0.6, 1.6, 1.4, 1.6, -0.2, -0.2, -0.2],
    [0.4, 7.1, 7.5, 7, 1.6, 2.2, 1.5, 2.7, 2.4, 2.6, 0.1, -0.2, 0],
    [0.7, 8.3, 8.6, 8.6, 1.7, 2.2, 2, 3.6, 3.2, 3.5, 0.5, 0, 0.4],
    [0.92, 8.6, 9, 7.7, 1.1, 1.4, 0.6, 4, 3.4, 2.6, 0.9, 0, 1.3],
    [1.1, 7.8, 8.4, 7, 0.6, 0.8, 0.3, 3.6, 3, 2, 0.8, 0, 1.4],
  ],
  shin: [
    [-0.05, 3.5, 3.7, 4, 0.1, 0.1, 0.2, 0.5, 0.5, 0.6, -0.3, -0.3, -0.3],
    [0.2, 3.8, 3.8, 4.2, 0.3, 0.2, 0.6, 0.8, 0.6, 0.9, -0.3, -0.3, -0.3],
    [0.5, 5.1, 4.5, 6, 0.9, 0.5, 1.5, 1.4, 0.9, 1.6, -0.3, -0.3, -0.3],
    [0.7, 5.7, 4.9, 6.8, 1.2, 0.6, 1.9, 1.6, 1, 1.8, -0.3, -0.3, -0.3],
    [0.88, 5.5, 5.4, 5.8, 0.7, 0.5, 0.9, 1.3, 1, 1.4, -0.3, -0.3, -0.3],
    [1.02, 5.5, 5.9, 5.3, 0.4, 0.5, 0.3, 1.1, 1, 1.1, -0.3, -0.3, -0.3],
  ],
  upperArm: [
    [-0.05, 5.4, 5.6, 5.6, 1.2, 1.4, 1.2, 1.5, 1.4, 1.5, -0.9, -0.9, -0.9],
    [0.25, 5, 5.2, 5.2, 1.9, 2.4, 2.4, 2, 1.8, 2.1, -0.8, -0.8, -0.8],
    [0.5, 4.7, 5, 4.9, 1.7, 2.7, 2.6, 1.9, 1.6, 2, -0.8, -0.9, -0.8],
    [0.8, 4.2, 4.2, 4.2, 0.8, 0.9, 1, 1.3, 1.2, 1.4, -0.7, -0.7, -0.7],
    [1.03, 4.2, 3.9, 4.1, 0.5, 0.4, 0.5, 1, 0.9, 1, -0.7, -0.6, -0.7],
  ],
  forearm: [
    [-0.03, 4.2, 4, 4.1, 0.5, 0.5, 0.5, 1, 0.9, 1, -0.7, -0.6, -0.7],
    [0.18, 4.5, 4.6, 4.4, 1.1, 1.3, 1.1, 1.1, 1, 1.1, -0.8, -0.8, -0.8],
    [0.42, 3.8, 4, 3.8, 0.8, 0.9, 0.8, 0.8, 0.8, 0.8, -0.6, -0.6, -0.6],
    [0.68, 2.9, 2.4, 2.4, 0.3, 0.2, 0.2, 0.4, 0.3, 0.3, -0.4, -0.3, -0.3],
    [0.74, 2.8, 2.2, 2.2, 0.3, 0.2, 0.2, 0.4, 0.3, 0.3, -0.4, -0.3, -0.3],
  ],
};
const LENGTH = { trunk: 0.29, thigh: 0.245, shin: 0.246, upperArm: 0.172, forearm: 0.2 }; // share of the height
const DENSITY = 1010; // kg/m3
const HEAD = 0.0042, FOOT = 0.0011, HAND = 0.0004, SHOULDERS = 0.0022; // m3
const USED = 0.33; // how much of the strength that carrying his own fat needs his legs have grown by
export const AVERAGE = { height: 1.78, mass: 75, muscle: 0.35, woman: false };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Where fat goes: on a man to the trunk, on a woman to hips and thighs. */
function fatAt(part, at, w) {
  if (part === 'trunk') return mix(mix(0.5, 1.12, smooth(0, 0.2, at)), mix(1.55, 0.55, smooth(0.05, 0.4, at)), w);
  return part === 'thigh' ? mix(0.8, 1.5, w * smooth(0, 0.5, at)) : part === 'upperArm' ? mix(1, 1.1, w) : 1;
}

/** The cross-section of one part as smooth curves: places from lo to hi, and a function that gives width, depth in front and depth behind there, m. */
function curves(name, height, { muscle, fat, thin, woman }) {
  const rows = TABLES[name], k = height / 1.78, w = woman ? 1 : 0;
  const at = (r, i) => {
    const f = name === 'trunk' && i === 1 && fat > 0.8 ? 0.8 + 0.3 * (fat - 0.8) : fat; // a belly grows more slowly the bigger it is
    return Math.max(0.8, r[1 + i] * thin + muscle * r[4 + i] + f * fatAt(name, r[0], w) * r[7 + i] + w * r[10 + i]) * k / 100;
  };
  return {
    lo: rows[0][0], hi: rows.at(-1)[0],
    at(t) {
      let i = 0;
      while (i < rows.length - 2 && rows[i + 1][0] < t) i++;
      const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(rows.length - 1, i + 2)], h = c[0] - b[0], u = (t - b[0]) / h;
      return [0, 1, 2].map((q) => {
        const B = at(b, q), C = at(c, q), m = a === b ? C - B : (C - at(a, q)) / (c[0] - a[0]) * h, n = d === c ? C - B : (at(d, q) - B) / (d[0] - b[0]) * h;
        return (2 * u ** 3 - 3 * u * u + 1) * B + (u ** 3 - 2 * u * u + u) * m + (3 * u * u - 2 * u ** 3) * C + (u ** 3 - u * u) * n;
      });
    },
  };
}

/** The volume of one part, m3, its middle as a share of the length, and the depth from the side at its thickest, m. */
function part(name, height, shape) {
  const { lo, hi, at } = curves(name, height, shape), N = 80;
  let volume = 0, middle = 0, deep = 0;
  for (let j = 0; j < N; j++) {
    const t = mix(lo, hi, (j + 0.5) / N), [wide, front, back] = at(t), slice = Math.PI / 2 * wide * (front + back);
    volume += slice; middle += slice * t; deep = Math.max(deep, front + back);
  }
  return { volume: volume * (hi - lo) / N * LENGTH[name] * height, middle: middle / volume, deep };
}

function measure({ height, muscle, woman }, fat) {
  const shape = { muscle, woman, fat: Math.max(0, fat), thin: fat < 0 ? 1 + 0.32 * fat : 1 }, k3 = (height / 1.78) ** 3;
  const p = Object.fromEntries(Object.keys(TABLES).map((name) => [name, part(name, height, shape)]));
  const v = {
    foot: FOOT * k3, shin: p.shin.volume, thigh: 0.9 * p.thigh.volume,
    torso: 0.93 * p.trunk.volume + (SHOULDERS + 0.0012 * muscle) * k3 + 0.0012 * shape.fat,
    head: HEAD * k3, upperArm: 0.92 * p.upperArm.volume, forearm: p.forearm.volume + HAND * k3,
  };
  return { p, v, shape, volume: v.torso + v.head + 2 * (v.foot + v.shin + v.thigh + v.upperArm + v.forearm) };
}

/** Looks for the fat that makes him weigh what he does. */
function grow(body) {
  let lo = -1, hi = 6;
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (measure(body, m).volume * DENSITY < body.mass) lo = m; else hi = m; }
  const g = measure(body, (lo + hi) / 2), { height, muscle, woman } = body;
  // Force goes with the cross-section of the muscle, torque also with the length of the bones.
  const lean = part('thigh', height, { muscle, fat: 0, thin: g.shape.thin, woman: false });
  return { ...g, pull: lean.volume / height * (height / 1.78) * (woman ? 0.88 : 1) * (1 + USED * g.shape.fat) };
}

let average = null;
/**
 * How this body differs from the average one, everything as a ratio: share of the weight and thickness of each part, the middle of
 * the trunk, strength of the legs, and the tone it takes to hold him up. All of them are exactly 1 for the average rider.
 * fat: 0 for none; Boris has about 0.8. weight: what the figure weighs, kg.
 */
export function figure(body) {
  average ??= grow(AVERAGE);
  const g = grow(body), a = average, ratio = (f) => f(g) / f(a);
  const share = Object.fromEntries(Object.keys(g.v).map((n) => [n, ratio((q) => q.v[n] / q.volume)]));
  const deep = { torso: ratio((q) => q.p.trunk.deep), thigh: ratio((q) => q.p.thigh.deep), shin: ratio((q) => q.p.shin.deep), upperArm: ratio((q) => q.p.upperArm.deep), forearm: ratio((q) => q.p.forearm.deep) };
  return {
    share, deep, middle: ratio((q) => q.p.trunk.middle), strength: ratio((q) => q.pull), tone: body.mass * body.height / (AVERAGE.mass * AVERAGE.height),
    fat: g.shape.fat, thin: g.shape.thin, weight: g.volume * DENSITY,
  };
}

/** The same figure to be looked at: his fat and thinness, and each part as n + 1 cross-sections from lo to hi: { lo, hi, n, sides: [width, front, back] }, m. */
export function outlines(body, n = 80) {
  const { shape } = grow(body);
  return {
    ...shape,
    parts: Object.fromEntries(Object.keys(TABLES).map((name) => {
      const { lo, hi, at } = curves(name, body.height, shape), sides = [0, 1, 2].map(() => new Float32Array(n + 1));
      for (let j = 0; j <= n; j++) at(mix(lo, hi, j / n)).forEach((v, q) => { sides[q][j] = v; });
      return [name, { lo, hi, n, sides }];
    })),
  };
}
