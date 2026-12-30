import { light, upload } from './gl.js';
import { clamp, mix, rise } from './mesh.js';

export const chance = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth lumps between 0 and 1. */
export const lumps = (x, z) => {
  const i = Math.floor(x), j = Math.floor(z), u = rise(0, 1, x - i), v = rise(0, 1, z - j);
  return mix(mix(chance(i, j), chance(i + 1, j), u), mix(chance(i, j + 1), chance(i + 1, j + 1), u), v);
};
/** A growing list of triangles. */
export class Heap {
  constructor() { this.p = []; this.n = []; this.col = []; this.mat = []; }
  point(p, n, c, m = [-1, 0]) { this.p.push(...p); this.n.push(...n); this.col.push(...c); this.mat.push(...m); }
  /** Takes over all of another heap, moved by x, y, z. */
  add(other, x = 0, y = 0, z = 0) { const { p } = other; for (let i = 0; i < p.length; i += 3) this.p.push(p[i] + x, p[i + 1] + y, p[i + 2] + z); for (const k of ['n', 'col', 'mat']) for (const v of other[k]) this[k].push(v); }
  /** Trees far off, with few triangles. */
  spruce(x, y, z, tall, colour, turn) {
    const N = 6;
    for (const [low, high, r] of [[0.08, 0.55, 0.20], [0.34, 0.80, 0.15], [0.6, 1, 0.10]]) for (let i = 0; i < N; i++) {
      const [a, b] = [i, i + 1].map((k) => turn + k * 2 * Math.PI / N), m = (a + b) / 2, at = (t) => [x + Math.cos(t) * r * tall, y + low * tall, z + Math.sin(t) * r * tall];
      const dark = colour.map((v) => v * 0.62); this.point(at(a), [Math.cos(a) * 0.8, 0.55, Math.sin(a) * 0.8], dark); this.point(at(b), [Math.cos(b) * 0.8, 0.55, Math.sin(b) * 0.8], dark); this.point([x, y + high * tall, z], [Math.cos(m) * 0.6, 0.8, Math.sin(m) * 0.6], colour);
    }
  }
  /** glow: shines by itself. */
  tri(a, b, c, n, colour, glow = false) { for (const q of [a, b, c]) this.point(q, n, colour, glow ? [-2, 0] : undefined); }
  quad(a, b, c, d, n, colour, glow) { this.tri(a, b, c, n, colour, glow); this.tri(a, c, d, n, colour, glow); }
  /** A wall facing the road, from x to X and y to Y, at depth z. */
  wall(x, X, y, Y, z, colour, glow) { this.quad([x, y, z], [X, y, z], [X, Y, z], [x, Y, z], [0, 0.15, 0.99], colour, glow); }
  /** A level surface. */
  floor(x, X, y, z, Z, colour) { this.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, 1, 0], colour); }
  /** A box; only the sides that the eye can see. */
  box(x, X, y, Y, z, Z, colour) { const dark = colour.map((v) => v * 0.8); this.wall(x, X, y, Y, Z, colour); this.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], [-1, 0.1, 0], dark); this.floor(x, X, Y, z, Z, colour); }
  /** A bar from a to b, square, r thick to each side. */
  bar(a, b, r, colour) {
    const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1, u = d.map((v) => v / l), s = Math.hypot(u[0], u[1]) > 0.2 ? [-u[1], u[0], 0] : [1, 0, 0], sl = Math.hypot(...s), S = s.map((v) => v / sl), T = [u[1] * S[2] - u[2] * S[1], u[2] * S[0] - u[0] * S[2], u[0] * S[1] - u[1] * S[0]];
    const at = (p, i, j) => p.map((v, k) => v + r * (i * S[k] + j * T[k]));
    for (const [i, j, I, J] of [[1, 1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, -1, -1]]) { const n = S.map((v, k) => (v * (i + I) + T[k] * (j + J)) / 2); this.quad(at(a, i, j), at(b, i, j), at(b, I, J), at(a, I, J), n, colour); }
  }
  /** A board w wide, its middle at x, z. off: how far it is turned from the rider's way to the side, degrees: 0 faces him, 90 the side of the road where the eye is. edge: it is square and shows how thick it is. uv: its place on the sheet of signs. */
  board(x, z, w, [y0, y1], [u0, v0, u1, v1], off = 90, edge = false) {
    const s = Math.sin(off * Math.PI / 180), c = Math.cos(off * Math.PI / 180), n = [-c, 0.1, s], at = (i, y) => [x + s * w * (i - 0.5), y, z + c * w * (i - 0.5)];
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) this.point(at(i, j ? y1 : y0), n, [1, 1, 1], [i ? u1 : u0, j ? v0 : v1]);
    if (!edge) return;
    const e = at(1, 0), b = [e[0] + 0.03 * c, 0, e[2] - 0.03 * s]; this.quad([e[0], y0, e[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [e[0], y1, e[2]], [s, 0, c], [0.1, 0.11, 0.12]); // its edge
  }
  /** A round post. */
  post(x, y0, y1, z, r, colour, lean = 0) {
    const N = 7;
    for (let i = 0; i < N; i++) {
      const [a, b] = [i, i + 1].map((k) => [Math.cos(k * 2 * Math.PI / N), Math.sin(k * 2 * Math.PI / N)]), at = ([c, s], y) => [x + c * r + (y === y1 ? lean : 0), y, z + s * r];
      const q = [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]]; for (const [d, y] of q) this.point(at(d, y), [d[0], 0, d[1]], colour);
    }
  }
  /** A round thing lying along the road. */
  pipe(x, X, y, z, r, colour) { const N = 10, dark = colour.map((v) => v * 0.25); for (let i = 0; i < N; i++) { const [a, b] = [i, i + 1].map((k) => [Math.sin(k * 2 * Math.PI / N), Math.cos(k * 2 * Math.PI / N)]), at = (u, d, f = 1) => [u, y + d[0] * r * f, z + d[1] * r * f]; this.quad(at(x, a), at(X, a), at(X, b), at(x, b), [0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2], colour); this.tri([x + 0.004, y, z], at(x + 0.004, a), at(x + 0.004, b), [-1, 0, 0], colour); this.tri([x, y, z], at(x, a, 0.78), at(x, b, 0.78), [-1, 0, 0], dark); } }
  /** A lump: a stone or a heap. rough: how uneven, 0..1. */
  lump(x, y, z, r, tall, colour, rough, seed, glow = false, N = 8, M = 5) {
    const at = (i, j) => {
      const a = (i % N) * 2 * Math.PI / N, b = j / M * Math.PI * 0.62, k = r * (1 + rough * (chance(seed + (i % N), j + (j === 0 ? 0 : 3)) - 0.5) * (j ? 1 : 0)), s = Math.sin(b);
      return [Math.cos(a) * s * k, Math.cos(b) * k * tall, Math.sin(a) * s * k];
    };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const q = at(i + u, j + v), l = Math.hypot(q[0], q[1] / tall, q[2]) || 1, dark = 0.62 + 0.38 * clamp(q[1] / (r * tall) + 0.35, 0, 1);
      this.point([x + q[0], y + q[1], z + q[2]], [q[0] / l, q[1] / l / tall, q[2] / l], colour.map((c) => c * dark), glow ? [-2, 0] : undefined);
    }
  }
  /** A cone. cut: how much of its top is missing, 0..1. */
  cone(x, y, z, r, tall, colour, cut = 0) { const N = 10; for (let i = 0; i < N; i++) { const [a, b] = [i, i + 1].map((k) => [Math.cos(k * 2 * Math.PI / N), Math.sin(k * 2 * Math.PI / N)]), n = [(a[0] + b[0]) / 2, 0.25, (a[1] + b[1]) / 2], at = ([c, s], k) => [x + c * r * (1 - k), y + tall * k, z + s * r * (1 - k)]; this.quad(at(a, 0), at(b, 0), at(b, cut || 1), at(a, cut || 1), n, colour); } }
  /** A pine with drooping rows of branches. */
  pine(x, y, z, tall, seed) {
    const N = 15, rows = 6, bark = light('#5b4331'), young = light('#67874a'), old = light('#28483a');
    this.post(x, y - 0.1, y + tall * 0.3, z, tall * 0.022, bark);
    for (let k = 0; k < rows; k++) {
      const y0 = y + tall * (0.12 + 0.138 * k), top = y0 + tall * (0.29 - 0.018 * k), wide = tall * (0.215 - 0.031 * k), turn = seed + k * 1.3;
      const rim = (i) => { const a = turn + i * 2 * Math.PI / N, r = wide * (i & 1 && i < N - 1 ? 0.78 : 1) * (0.9 + 0.2 * chance(seed + (i % N), k)); return [x + Math.cos(a) * r, y0 - wide * 0.2 * chance(seed + (i % N), k + 9), z + Math.sin(a) * r, a]; };
      for (let i = 0; i < N; i++) {
        const a = rim(i), b = rim(i + 1), tip = 0.12 + 0.07 * k, up = (q) => [Math.cos(q[3]) * 0.84, 0.54, Math.sin(q[3]) * 0.84], m = (a[3] + b[3]) / 2, c = (f) => old.map((v, j) => mix(v, young[j], f));
        this.point(a.slice(0, 3), up(a), c(tip + 0.35 * chance(seed + i, k + 20))); this.point(b.slice(0, 3), up(b), c(tip + 0.35 * chance(seed + i + 1, k + 20))); this.point([x, top, z], [Math.cos(m) * 0.6, 0.8, Math.sin(m) * 0.6], c(0.05 + 0.06 * k));
        this.tri(b.slice(0, 3), a.slice(0, 3), [x, y0 + tall * 0.05, z], [0, -0.3, 0.9], old.map((v) => v * 0.6)); // seen from below
      }
    }
  }
  /**
   * A crown of leaves around x, y, z: half as wide and as high as w and h say. It is one closed skin over a big ball and smaller ones around it, dark where
   * they meet and below. N, M: how finely it is cut, around and from top to bottom.
   */
  leaves(x, y, z, w, h, colour, seed, N, M) {
    const balls = [[0, 0, 0, 0.66]], K = 11;
    for (let i = 0; i < K; i++) { const up = 1 - 1.55 * (i + 0.5) / K, r = Math.sqrt(1 - up * up), a = i * 2.4 + seed, d = 0.58 + 0.12 * chance(seed, i); balls.push([Math.cos(a) * r * d, up * d, Math.sin(a) * r * d, 0.32 + 0.13 * chance(seed, i + 20)]); }
    const reach = (d) => { let sum = 0; for (const [a, b, c, r] of balls) { const m = a * d[0] + b * d[1] + c * d[2], q = r * r - (a * a + b * b + c * c) + m * m; if (q > 0) sum += Math.exp(24 * (m + Math.sqrt(q))); } return Math.log(sum) / 24; }; // how far the skin is from the middle, rounded where balls meet
    const skin = []; for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const b = Math.PI * j / M, a = 2 * Math.PI * (i + 0.5 * (j & 1)) / N + seed, d = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)], r = reach(d); skin.push({ p: [x + d[0] * r * w, y + d[1] * r * h * (d[1] < 0 ? 0.8 : 1), z + d[2] * r * w], r, up: d[1], d }); }
    const at = (i, j) => skin[clamp(j, 0, M) * N + ((i % N) + N) % N];
    for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) {
      const q = at(i, j), e = at(i + 1, j).p.map((v, k) => v - at(i - 1, j).p[k]), f = at(i, j + 1).p.map((v, k) => v - at(i, j - 1).p[k]), n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]], l = Math.hypot(...n) || 1, s = n[0] * q.d[0] + n[1] * q.d[1] + n[2] * q.d[2] < 0 ? -1 : 1;
      q.n = j === 0 || j === M ? q.d : n.map((v, k) => 0.75 * s * v / l + 0.25 * q.d[k]); const light = (0.42 + 0.72 * rise(0.70, 0.98, q.r)) * (0.62 + 0.45 * rise(-0.7, 0.8, q.up)); q.c = colour.map((v, k) => v * light * (k === 0 ? 0.9 + 0.2 * rise(0, 1, q.up) : 1));
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const o = j & 1, [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + o, j + 1), at(i + o - 1, j + 1)]; for (const q of [a, b, o ? c : c, a, c, d]) this.point(q.p, q.n, q.c, [-3, 0]); }
  }
  /** A broadleaf tree. fine: 0 far off, 1 at some distance, 2 near. Its kind comes from the seed: round, wide, or slender with a pale trunk. */
  leafy(x, y, z, tall, seed, colour, fine = 2) {
    const kind = chance(seed, 41), slim = kind > 0.72, wide = kind < 0.3, bark = slim ? light('#b9b4a6') : light('#5a4839'), w = tall * (slim ? 0.21 : wide ? 0.37 : 0.31), h = tall * (slim ? 0.36 : wide ? 0.27 : 0.32), mid = y + tall - h * 0.98, c = slim ? colour.map((v, k) => v * [1.25, 1.15, 1.0][k]) : colour;
    const N = [7, 11, 20][fine], M = [4, 7, 13][fine], r = tall * (slim ? 0.013 : 0.021);
    if (fine === 0) this.wall(x - r * 1.3, x + r * 1.3, y - 0.6, mid, z, bark);
    else {
      this.trunk(x, y - 0.4, mid, z, r * 1.25, r * 0.6, bark, fine === 2 ? 8 : 5); if (fine === 2 && !slim) for (let i = 0; i < 3; i++) { const a = seed + i * 2.1, from = mix(y + tall * 0.24, mid, 0.25 + 0.2 * i); this.bar([x, from, z], [x + Math.cos(a) * w * 0.5, mid - h * 0.15, z + Math.sin(a) * w * 0.4], r * 0.38, bark); }
      if (slim && fine === 2) for (let i = 0; i < 6; i++) { const q = y + tall * (0.05 + 0.05 * i); this.wall(x - r * 0.7, x + r * (chance(seed, i) - 0.3), q, q + 0.025 * (1 + chance(i, seed)), z + r * 1.26, light('#3a3632')); }
    }
    this.leaves(x, mid, z, w, h, c, seed, N, M);
  }
  /** A round trunk, r thick below and s above. */
  trunk(x, y, Y, z, r, s, colour, N) { for (let i = 0; i < N; i++) { const [a, b] = [i, i + 1].map((k) => [Math.cos(k * 2 * Math.PI / N), Math.sin(k * 2 * Math.PI / N)]), at = (d, q, u) => [x + d[0] * u, q, z + d[1] * u]; for (const [d, q, u] of [[a, y, r], [b, y, r], [b, Y, s], [a, y, r], [b, Y, s], [a, Y, s]]) this.point(at(d, q, u), [d[0], 0.05, d[1]], colour); } }
  bush(x, y, z, r, seed, colour) { this.leaves(x, y + r * 0.5, z, r * 1.35, r * 0.95, colour, seed, 14, 9); }
  pack(gl) { return this.p.length ? upload(gl, { p: [this.p, 3], n: [this.n, 3], col: [this.col, 3], mat: [this.mat, this.mat.length / (this.p.length / 3)] }) : null; }
}
