import { COVERS, SURFACES, TREADS } from './config.js';
import { hashSeed, mulberry, noise1 } from './random.js';

const CHUNK = 40;   // metres
const GRID = 0.25;  // base sampling
const BEND = 3;     // metres over which one laid-out slope turns into the next
export const DEEP = 0.05;  // ground in which nobody gets on or slows down: a standing wheel sinks this far, m
const COBBLE = { length: 0.4, height: 0.018 };

const clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** Obstacle shapes: list of [dx, dy] added on top of the hills. `u()` is uniform 0..1, s is 0..1 size. */
const OBSTACLES = {
  slab(u, s) { const h = 0.03 + 0.09 * s, w = 1.5 + 3 * u(); return [[0, 0], [0.015, h], [w, h], [w + 0.015, 0]]; },
  ramp(u, s) { const h = 0.1 + 0.3 * s, w = 1.4 + u(); return [[0, 0], [w * 0.5, h * 0.4], [w, h], [w + 0.7, h], [w + 0.72, h * 0.75], [w + 2.2, 0]]; },
  log(u, s) { const r = 0.04 + 0.07 * s, p = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8); p.push([r + r * Math.cos(a), r * Math.sin(a)]); } return p; },
  rock(u, s) { const h = 0.04 + 0.08 * s, w = 0.25 + 0.35 * u(); return [[0, 0], [w * (0.15 + 0.1 * u()), h * (0.6 + 0.3 * u())], [w * (0.45 + 0.15 * u()), h], [w * 0.85, h * (0.4 + 0.3 * u())], [w, 0]]; },
  hole(u, s) { const h = 0.03 + 0.08 * s, w = 0.4 + 0.6 * u(); return [[0, 0], [0.06, -h], [w - 0.06, -h], [w, 0]]; },
  bumps(u, s) { const h = 0.02 + 0.05 * s, p = [[0, 0]]; for (let i = 0; i < 5; i++) p.push([i * 0.9 + 0.3, h], [i * 0.9 + 0.6, h * 0.4], [i * 0.9 + 0.9, 0]); return p; },
};
export const OBSTACLE_KINDS = Object.keys(OBSTACLES);

/** A broken patch of asphalt: 0.2 to 1.8 m long, 3 to 15 cm deep, steep edges and an uneven floor. */
function pothole(u, s) {
  const w = 0.2 + 1.6 * u() * u(), h = Math.min(0.03 + 0.12 * s * (0.5 + 0.7 * u()), 0.25 * w + 0.02), p = [[0, 0], [0.03, -h * (0.6 + 0.4 * u())]];
  const n = Math.max(1, Math.round(w / 0.25));
  for (let i = 1; i < n; i++) p.push([0.03 + (w - 0.06) * i / n, -h * (0.7 + 0.3 * u())]);
  return [...p, [w - 0.03, -h * (0.6 + 0.4 * u())], [w, 0]];
}

/**
 * Endless ground profile built lazily in chunks. Each chunk depends only on
 * (seed, options, chunk index), so the order of exploration does not matter.
 */
export class Terrain {
  constructor(opts) {
    this.opts = opts;
    this.seed = hashSeed(opts.seed);
    this.chunks = new Map();
    this.#lay(opts.track ?? []);
    const tread = opts.tread ?? TREADS.mixed;
    this.surfaces = {
      ...Object.fromEntries(['road', 'gravel', 'trail', 'meadow', 'stone', 'beach'].map((k) => {
        const s = SURFACES[k];
        return [k, { ...s, mu: s.mu * (opts.rain ? s.wet ?? 1 : 1) * (s.hard ? tread.hard : tread.soft), roll: s.roll + (s.hard ? tread.roll : 0) }];
      })),
      dirt: { ...SURFACES.dirt, mu: opts.dirtMu * (opts.rain ? SURFACES.dirt.wet : 1) * tread.soft },
      sand: { ...SURFACES.sand, mu: opts.sandMu * tread.soft },
      ice: { ...SURFACES.ice, mu: (opts.iceMu ?? SURFACES.ice.mu) * tread.ice },
      slush: { ...SURFACES.slush, mu: SURFACES.slush.mu * tread.soft },
      mud: { ...SURFACES.mud, mu: SURFACES.mud.mu * tread.soft },
    };
    this.main = this.surfaces[opts.ground] ?? this.surfaces.road;
    this.loose = tread.soft; this.wet = opts.rain ? SURFACES.road.wet : 1;
  }

  /**
   * A road laid out by hand, on top of the random one: pieces [kind, metres, degrees, size] one after the other from x = 0.
   * kind: 'road' (the main ground, whatever it is), 'cobbles', a surface ('asphalt', 'stone', 'gravel', 'sand', 'dirt', 'mud', 'ice', ...), or a cover, alone or 'over' one: 'grass over ice';
   * 'roller': a smooth wave as long as the piece and `size` m high; or an obstacle ('log', 'rock', 'ramp', ...) of `size` 0..1 in its middle.
   * Random obstacles and patches keep off its steep pieces. After the last piece the road goes on level.
   */
  #lay(track) {
    let x = 0;
    this.pieces = track.map(([kind, length, degrees = 0, size = 0]) => ({ kind, size, from: x, to: x += length, degrees, slope: Math.tan(degrees / 57.296) }));
    this.laid = [0]; // height every GRID metres
    for (let i = 0; i * GRID < x + BEND; i++) this.laid.push(this.laid[i] + GRID * this.#slope((i + 0.5) * GRID));
    this.rollers = this.pieces.filter((p) => p.kind === 'roller');
  }

  #slope(x) {
    let s = 0, before = 0;
    for (const p of this.pieces) { s += (p.slope - before) * smooth((x - p.from) / BEND + 0.5); before = p.slope; }
    const end = this.pieces.at(-1);
    return end ? s - before * smooth((x - end.to) / BEND + 0.5) : 0;
  }

  /** Hills: the laid-out road and the random ones. */
  hills(x) {
    const k = Math.max(0, x / GRID), i = Math.floor(k), last = this.laid.length - 1;
    const laid = i >= last ? this.laid[last] : this.laid[i] + (this.laid[i + 1] - this.laid[i]) * (k - i);
    let wave = 0;
    for (const p of this.rollers) if (x > p.from && x < p.to) wave = p.size * (1 - Math.cos(2 * Math.PI * (x - p.from) / (p.to - p.from))) / 2;
    return laid + wave + this.#random(x);
  }

  /** Random hills. Flat before `flatStart`, then faded in. `maxSteep` is the steepest hill angle, degrees. */
  #random(x) {
    const r = this.opts.roughness, steep = this.opts.maxSteep ?? 27;
    const d = x - this.opts.flatStart;
    if (r <= 0 || steep <= 0 || d <= 0) return 0;
    const s = this.seed;
    // 27° is the old ceiling at roughness 1. Higher angles shorten the hills so they stay rideable in view.
    const w = Math.sqrt(Math.max(Math.tan(steep / 57.296) / Math.tan(27 / 57.296), 0.05));
    const bump = Math.min(1, steep / 7); // short roughness alone already reaches about 7°
    return smooth(d / 30) * (
      4.2 * r * r * w * noise1(s ^ 1, x / (45 / w))
      + 0.9 * r * w * noise1(s ^ 2, x / (15 / w))
      + bump * 0.1 * r * noise1(s ^ 3, x / 4)
      + bump * 0.014 * r * r * noise1(s ^ 4, x / 0.6));
  }

  /** Street level at the start of a chunk. A kerb inside the chunk leads to the next one. */
  #level(i) {
    const { roughness: r, kerbs, obstacles, flatStart } = this.opts;
    if (!kerbs || !obstacles || r <= 0 || i * CHUNK <= flatStart) return 0;
    const u = mulberry((this.seed ^ Math.imul(i + 50021, 0x9e3779b1)) >>> 0);
    return u() < 0.4 ? 0 : 0.03 + 0.1 * r * u();
  }

  chunk(i) {
    let c = this.chunks.get(i);
    if (!c) this.chunks.set(i, c = this.#build(i));
    return c;
  }

  #build(i) {
    const { roughness: r, obstacles, dirt, sand, flatStart } = this.opts;
    const x0 = i * CHUNK, x1 = x0 + CHUNK;
    const u = mulberry((this.seed ^ Math.imul(i + 7919, 0x85ebca6b)) >>> 0);
    const items = [];
    // A kerb: the ground changes level for good, up or down.
    const low = this.#level(i), high = this.#level(i + 1);
    let kerb = null;
    if (Math.abs(high - low) > 0.015) {
      const u2 = mulberry((this.seed ^ Math.imul(i + 70001, 0x27d4eb2f)) >>> 0), a = Math.max(x0 + 4, flatStart + 4);
      const x = a + (x1 - 4 - a) * u2();
      kerb = { kind: 'kerb', from: x, to: x + 0.015, rise: high - low, pts: [[x, 0], [x + 0.015, high - low]] };
    }
    const base = (x) => this.hills(x) + (kerb ? low + (high - low) * clamp((x - kerb.from) / 0.015) : low);
    const over = (x) => this.hills(x) + (kerb ? low + (high - low) * smooth((x - kerb.from + 1) / 2) : low); // snow and grass smooth a kerb out
    const steep = (a, b) => this.pieces.find((p) => Math.abs(p.degrees) > 8 && a < p.to + 3 && b > p.from - 3);
    if (r > 0 && obstacles) {
      const kinds = this.opts.potholes ? [...OBSTACLE_KINDS, 'pothole', 'pothole', 'pothole'] : OBSTACLE_KINDS;
      let x = Math.max(x0 + 2, flatStart + 4) + u() * 6;
      while (x < x1 - 8) {
        const kind = kinds[Math.floor(u() * kinds.length)];
        const size = Math.min(1, r * (0.5 + 0.6 * u()));
        const pts = (OBSTACLES[kind] ?? pothole)(u, size).map(([dx, dy]) => [x + dx, dy]);
        const to = pts.at(-1)[0];
        if (kerb && x < kerb.from + 2.5 && to > kerb.from - 2.5) { x = kerb.from + 2.6; continue; }
        const hill = steep(x, to);
        if (hill) { x = hill.to + 3.1; continue; }
        items.push({ kind, from: pts[0][0], to, pts });
        x = to + 6 + (1 - r) * 18 + u() * (6 + (1 - r) * 14);
      }
    }
    // Cobbles and surfaces of a laid-out road.
    const here = this.pieces.map((p) => ({ ...p, whole: p, from: Math.max(x0, p.from), to: Math.min(x1, p.to) })).filter((p) => p.to > p.from);
    for (const p of here.filter((q) => q.kind === 'cobbles')) {
      const pts = [], a = Math.ceil(p.from / COBBLE.length - 1e-6), b = Math.floor(p.to / COBBLE.length + 1e-6);
      for (let k = a; k < b; k++) pts.push([k * COBBLE.length, 0], [(k + 0.3) * COBBLE.length, COBBLE.height], [(k + 0.7) * COBBLE.length, COBBLE.height]);
      items.push({ kind: 'cobbles', from: a * COBBLE.length, to: b * COBBLE.length, pts: [...pts, [b * COBBLE.length, 0]] });
    }
    for (const p of here.filter((q) => OBSTACLES[q.kind])) {
      const { from, to } = p.whole, own = mulberry((this.seed ^ Math.round(from * 100)) >>> 0), pts = OBSTACLES[p.kind](own, p.size), at = (from + to - pts.at(-1)[0]) / 2;
      if (at < x0 || at + pts.at(-1)[0] > x1) continue; // it would not fit into this chunk
      items.push({ kind: p.kind, from: at, to: at + pts.at(-1)[0], pts: pts.map(([dx, dy]) => [at + dx, dy]) });
    }
    // Surface patches use their own stream, so toggling them leaves the profile alone.
    const patches = here.filter((p) => !['road', 'cobbles', 'roller'].includes(p.kind) && !OBSTACLES[p.kind]).map((p) => {
      const [a, b] = p.kind.split(' over ');
      const of = (k) => (k === 'asphalt' ? this.surfaces.road : this.surfaces[k] ?? this.main);
      if (!COVERS[a]) return { from: p.from, to: p.to, surface: of(a) };
      return { ...this.#lying(a, p.whole.from, p.whole.to, of(b), 0.8 * this.opts[a === 'grass' ? 'grassHeight' : 'snowDepth'], over), from: p.from, to: p.to };
    });
    const kinds = this.opts.patches <= 0 ? [] : [this.opts.rain && this.main.muddy && 'slush', this.opts.gravel && 'gravel', dirt && 'dirt', sand && 'sand', this.opts.ice && 'ice', this.opts.snow && 'snow', this.opts.water && 'water', this.opts.grass && 'grass'].filter(Boolean);
    const share = this.opts.patches, gaps = share === 0.3 ? 1 : (1 / share - 1) * 0.3 / 0.7;
    if (kinds.length) {
      const v = mulberry((this.seed ^ Math.imul(i + 104729, 0xc2b2ae35)) >>> 0);
      let x = Math.max(x0 + 1, flatStart - 5) + v() * 8 * gaps;
      while (x < x1 - 5) {
        const to = Math.min(x1 - 1, x + 3 + v() * 8);
        const kind = kinds[Math.floor(v() * kinds.length)], hill = steep(x, to);
        if (hill) { x = hill.to + 3.1; continue; }
        const p = COVERS[kind] ? this.#covered(kind, x, to, v, base, over) : { from: x, to, surface: this.surfaces[kind] };
        if (p) patches.push(p);
        x = to + (8 + v() * 16) * gaps; // patches are 7 m long on average
      }
    }

    const xs = [];
    for (let k = 0; k <= CHUNK / GRID; k++) {
      const x = x0 + k * GRID;
      if (!items.some((o) => x > o.from - 0.005 && x < o.to + 0.005 && o.kind !== 'slab' && o.kind !== 'ramp')) xs.push(x);
    }
    if (kerb) { items.push(kerb); items.sort((a, b) => a.from - b.from); }
    for (const o of items) for (const p of o.pts) xs.push(p[0]);
    const dip = (x) => patches.reduce((s, p) => s + (p.basin ? p.basin(x) : 0), 0);
    // Stones and roots of the ground itself: a jagged line, small enough to feel rather than to see.
    const inside = (x) => patches.find((p) => x >= p.from && x < p.to), ground = (x) => inside(x)?.surface ?? this.main;
    const seams = [x0, x1, ...patches.flatMap((p) => [p.from, p.to])];
    const grain = (x) => {
      const g = ground(x).grain;
      if (!g || items.some((o) => x > o.from - 0.02 && x < o.to + 0.02)) return 0;
      const k = Math.floor(x / g.long), f = x / g.long - k, at = (n) => noise1(this.seed ^ 5, n + 0.5) * g.high / 2;
      return (at(k) + (at(k + 1) - at(k)) * f) * smooth(Math.min(...seams.map((e) => Math.abs(x - e))) / 0.2);
    };
    for (const kind of new Set([this.main, ...patches.map((p) => p.surface)])) {
      if (!kind.grain) continue;
      for (let k = Math.ceil(x0 / kind.grain.long); k * kind.grain.long < x1; k++) {
        const x = k * kind.grain.long;
        if (ground(x) === kind && !items.some((o) => x > o.from - 0.02 && x < o.to + 0.02)) xs.push(x);
      }
    }
    xs.sort((a, b) => a - b);
    const X = [], Y = [];
    for (const x of xs) {
      if (X.length && x - X.at(-1) < 0.004) continue;
      X.push(x); Y.push(base(x) + this.#offset(items, x) - dip(x) + grain(x));
    }
    X[X.length - 1] = x1;
    Y[Y.length - 1] = this.hills(x1) + high; // both chunks agree at the seam
    // Patch edges get their own vertices, on the existing line so the ground does not move.
    for (const x of patches.flatMap((p) => [p.from, p.to])) {
      const k = X.findIndex((v) => v > x);
      if (k < 1 || x - X[k - 1] < 1e-6) continue;
      Y.splice(k, 0, Y[k - 1] + (Y[k] - Y[k - 1]) * (x - X[k - 1]) / (X[k] - X[k - 1]));
      X.splice(k, 0, x);
    }
    return { X, Y, items, patches, overhead: this.#overhead(i, x0, x1, base), over };
  }

  /** Snow or grass on the ground, or a puddle in a shallow basin, on whatever is underneath. */
  #covered(kind, from, to, v, base, over) {
    const { mixed, dirt, sand, ice, snowDepth, waterDepth, grassHeight } = this.opts;
    const under = [null, ...(mixed ? [dirt && 'dirt', sand && 'sand', ice && 'ice'] : [])].filter((k) => k === null || k);
    let ground = this.surfaces[under[Math.floor(v() * under.length)]] ?? this.main;
    const depth = { snow: snowDepth, water: waterDepth, grass: grassHeight }[kind] * (kind === 'grass' ? 0.6 + 0.4 * v() : 0.25 + 0.75 * v());
    const edge = (x) => smooth(Math.min(x - from, to - x) / Math.min(1.2, (to - from) / 3));
    if (kind === 'water') {
      const level = Math.min(base(from), base(to));
      if (Math.abs(base(from) - base(to)) > depth * 0.6) return null; // no puddles on a slope
      if (ground.name === 'dirt' || ground.muddy) ground = this.surfaces.mud;
      return { from, to, surface: this.#mix(ground, kind), cover: kind, depth, basin: (x) => (x > from && x < to ? edge(x) * (depth + base(x) - Math.min(base(x), level)) : 0), top: () => level };
    }
    return this.#lying(kind, from, to, ground, depth, over);
  }

  /** Snow or grass of some depth. It thins out at both ends and lies evenly over whatever it hides. */
  #lying(kind, from, to, ground, depth, over) {
    const edge = (x) => smooth(Math.min(x - from, to - x) / Math.min(1.2, (to - from) / 3));
    return { from, to, surface: this.#mix(ground, kind), cover: kind, depth, top: (x) => over(x) + depth * edge(x) };
  }

  /** Ground under a cover: the tyre rolls on the ground, but wet mud or packed snow in between costs grip. `seen` is what a rider can tell from above. */
  #mix(ground, cover) {
    const c = COVERS[cover], paved = !!ground.hard, { loose, wet } = this;
    const mu = cover === 'snow' ? Math.min(c.mu * loose, ground.mu * 1.3) : cover === 'grass' ? (paved ? c.mu * loose * wet : ground.mu) : ground.mu * (this.opts.rain ? 1 : ground.wet ?? 1); // a puddle is as slippery as rain
    return { ...ground, roll: cover === 'grass' ? Math.max(ground.roll, 0.025) : ground.roll, name: ground === this.main ? cover : `${cover} over ${ground.name}`, ground: ground.name, cover, mu, seen: { name: cover, mu: { snow: c.mu * loose, water: 0.6, grass: c.mu * loose }[cover], roll: 0.02 } };
  }

  /** Signs and branches that hang low enough to hit a standing rider's head. */
  #overhead(i, x0, x1, base) {
    const { overhead, flatStart } = this.opts, out = [];
    if (!overhead) return out;
    const u = mulberry((this.seed ^ Math.imul(i + 90001, 0x165667b1)) >>> 0);
    let x = Math.max(x0 + 2, flatStart + 6) + u() * 14;
    while (x < x1 - 3) {
      const hill = this.pieces.find((p) => Math.abs(p.degrees) > 8 && x < p.to + 3 && x > p.from - 5);
      if (hill) { x = hill.to + 3.1; continue; }
      const kind = u() < 0.5 ? 'sign' : 'branch', to = x + (kind === 'sign' ? 0.5 : 0.7 + 0.6 * u());
      let y = -Infinity;
      for (let k = x - 1; k <= to + 1; k += 0.25) y = Math.max(y, base(k));
      out.push({ kind, from: x, to, y: y + 1.82 - 0.28 * u(), sag: kind === 'branch' ? 0.12 * u() : 0 });
      x = to + 22 + 20 * u();
    }
    return out;
  }

  #offset(items, x) {
    for (const o of items) {
      if (o.kind === 'kerb' || x < o.from || x > o.to) continue;
      for (let k = 1; k < o.pts.length; k++) {
        const [ax, ay] = o.pts[k - 1], [bx, by] = o.pts[k];
        if (x <= bx) return bx === ax ? by : ay + (by - ay) * (x - ax) / (bx - ax);
      }
    }
    return 0;
  }

  /** The lie of the land at x: hills and the level of the street, without obstacles, holes and stones. For drawing what is beside the road. */
  lie(x) { return this.chunk(Math.floor(x / CHUNK)).over(x); }

  /** Snow or water over the ground at x: { cover, top } with the height of its surface, or null. */
  coverAt(x) {
    for (const p of this.chunk(Math.floor(x / CHUNK)).patches) if (p.cover && x >= p.from && x < p.to) return { cover: p.cover, top: p.top(x), surface: p.surface };
    return null;
  }

  /** What covers an obstacle so that it cannot be seen: 'snow', 'water', 'grass' or null. */
  hides(o) {
    // Of a long one only the near end matters, since the rest shows no more than level ground.
    const long = o.to - o.from > 1.5 && o.kind !== 'bumps' && o.kind !== 'cobbles', end = long ? o.from + 0.5 : o.to;
    let cover = null;
    for (const [x] of [[o.from - 0.02], ...o.pts, [end]]) {
      if (x > end + 1e-6) continue;
      const c = this.coverAt(x);
      if (!c || c.top < this.height(x) - 0.002) return null;
      cover ??= c.cover;
    }
    return cover;
  }

  /** The nearest place at or before x where a rider can get on: fairly level, with grip, and nothing in the way. */
  footing(x) {
    for (let at = x; at > 0; at -= 0.25) {
      const { items, overhead } = this.features(at - 1, at + 1.5), near = (o) => o.kind !== 'cobbles' && o.to > at - 0.6 && o.from < at + 1;
      const steep = Math.abs(this.hills(at + 0.5) - this.hills(at - 0.5));
      if (steep < 0.27 && this.surfaceAt(at).mu > 0.2 && !(this.surfaceAt(at).soft > DEEP) && !items.some(near) && !overhead.some(near)) return at;
    }
    return 0;
  }

  surfaceAt(x) {
    for (const p of this.chunk(Math.floor(x / CHUNK)).patches) if (x >= p.from && x < p.to) return p.surface;
    return this.main;
  }

  /** Visit every segment touching [a, b], left to right, plus one neighbour on each side. */
  forSegments(a, b, fn) {
    for (let i = Math.floor((a - 0.3) / CHUNK); i <= Math.floor((b + 0.3) / CHUNK); i++) {
      const { X, Y } = this.chunk(i);
      let lo = 0, hi = X.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] <= a - 0.3) lo = m; else hi = m; }
      for (let k = lo; k < X.length - 1 && X[k] <= b + 0.3; k++) fn(X[k], Y[k], X[k + 1], Y[k + 1], this.surfaceAt((X[k] + X[k + 1]) / 2));
    }
  }

  height(x) {
    const { X, Y } = this.chunk(Math.floor(x / CHUNK));
    let lo = 0, hi = X.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] <= x) lo = m; else hi = m; }
    return Y[lo] + (Y[hi] - Y[lo]) * (x - X[lo]) / (X[hi] - X[lo]);
  }

  maxHeight(a, b) {
    let h = Math.max(this.height(a), this.height(b));
    this.forSegments(a, b, (x0, y0, x1, y1) => { h = Math.max(h, y0, y1); });
    return h;
  }

  /** Obstacles, patches and things overhead near [a, b], for drawing. */
  features(a, b) {
    const items = [], patches = [], overhead = [];
    for (let i = Math.floor(a / CHUNK); i <= Math.floor(b / CHUNK); i++) {
      const c = this.chunk(i);
      items.push(...c.items); patches.push(...c.patches); overhead.push(...c.overhead);
    }
    return { items, patches, overhead };
  }
}
