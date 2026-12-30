import { light, upload } from './gl.js';
import { chance, Heap, lumps } from './heap.js';
import { clamp, mix, rise } from './mesh.js';
import { LOOKS, PLACES } from './places.js';
import { jokeOn } from './signs.js';

export const LONG = 8; // m of road in one piece
const STEP = 0.25, EDGE = -1.4, WAY = 1.1, DEEP = 26; // m along the road between two samples of the land; where road and land meet; half of the width that he rides on, in front of it the ground is cut; how far down the cut goes
const SIDE = -1.45, TURNED = 25; // where the signs stand; how far low signs are turned away from the rider's way, so that the eye can read them, degrees
/** Colours of what he rides on, by surface, and of obstacles by kind: [pattern, colour]. */
const GROUND = { rock: '#99948a', road: '#74777a', gravel: '#a39a88', trail: '#7f6a57', meadow: '#7e9450', 'damp sand': '#c2a870', dirt: '#6d5240', sand: '#cbb488', mud: '#5f4a34', ice: '#b9dcea' };
const THING = { log: ['wood', '#7a5233'], ramp: ['wood', '#b08a5a'], rock: ['stone', '#7d7a74'], slab: ['concrete', '#bcb7aa'], kerb: ['concrete', '#c9c5b8'], hole: ['hole', '#4a4139'], pothole: ['hole', '#4a4641'], cobbles: ['cobbles', '#8d8a86'] };
const COVER = { snow: 1, water: 2, grass: 3 };

/** How uneven soft ground is beside the line of the wheel, m. It is soft, so it does not change the ride. */
const SOFT = { sand: 0.06, 'damp sand': 0.04, mud: 0.055, dirt: 0.05, trail: 0.03, gravel: 0.03, meadow: 0.03 };
const ROWS = [-1.1, -0.98, -0.86, -0.75, -0.64, -0.54, -0.44, -0.35, -0.26, -0.17, -0.08, 0.08, 0.17, 0.26, 0.35, 0.44, 0.54, 0.64, 0.75, 0.86, 0.98, 1.1]; // depths at which it is sampled, m
/** Shape of soft ground, about -1..1. Mud has two ruts of cars, sand has ripples. */
const shape = {
  sand: (x, z) => 0.7 * lumps(x * 1.5, z * 2.1) - 0.35 + 1.5 * (lumps(x * 3.6, z * 4.4 + 3) - 0.5) + 0.25 * Math.sin(x * 17 + z * 5 + 5 * lumps(x * 0.8, z * 1.5)),
  mud: (x, z) => { let h = 0.7 * (lumps(x * 3.1, z * 4) - 0.5) + 0.4 * (lumps(x * 8, z * 9) - 0.5); for (const [m, k] of [[0.55, 1], [-0.62, 5]]) { const d = (z - m - 0.10 * (lumps(x * 0.5, k) - 0.5)) / 0.11; h += -1.0 * Math.exp(-d * d) + 0.65 * Math.exp(-((Math.abs(d) - 1.7) ** 2) * 1.6); } return h; },
  other: (x, z) => 0.8 * (lumps(x * 2.3, z * 3) - 0.45) + 1.4 * (lumps(x * 5.5, z * 6.5) - 0.5),
};
/** What the road is made of where nothing else lies: [pattern, colour]. */
export const mainGround = (terrain) => [LOOKS[terrain.main.name] ?? 0, light(GROUND[terrain.main.name] ?? GROUND.road)];

/** The ground from a to b as the simulation has it: every point of it, what lies there, and what covers it. */
export function profile(terrain, a, b) {
  const { items } = terrain.features(a, b), list = [];
  terrain.forSegments(a, b, (ax, ay, bx, by, surface) => {
    const from = Math.max(a, ax), to = Math.min(b, bx); if (to - from < 1e-6) return;
    const at = (x) => ay + (by - ay) * (x - ax) / (bx - ax), m = (from + to) / 2, item = items.find((o) => m > o.from && m < o.to && THING[o.kind]) ?? items.find((o) => m > o.from && m < o.to), name = surface.ground ?? surface.name;
    const slope = item ? (by - ay) / (bx - ax) : (terrain.lie(m + 0.2) - terrain.lie(m - 0.2)) / 0.4, cover = terrain.coverAt(m), kind = COVER[cover?.cover] ?? 0;
    let [look, colour] = item && THING[item.kind] ? THING[item.kind] : [name, GROUND[name] ?? GROUND.road];
    if (kind === 3) [look, colour] = ['meadow', GROUND.meadow]; // from above there is only grass
    const top = (x) => terrain.coverAt(clamp(x, m - (m - from) * 0.999, m + (to - m) * 0.999))?.top ?? -99;
    const soft = item || (kind && kind !== 3) ? 0 : SOFT[name] ?? 0;
    list.push({ from, to, soft, name: item ? '' : name, y0: at(from), y1: at(to), slope, look: LOOKS[look] ?? 0, colour, dark: item?.kind === 'bumps' ? 0.55 : 1, kind, t0: kind ? top(from) : 0, t1: kind ? top(to) : 0 });
  });
  return list;
}

/** The level of the country around a road, m: as low as its lowest place, or lower. */
const levels = new WeakMap(), level = (terrain, place) => { if (!levels.has(terrain)) levels.set(terrain, terrain.laid.reduce((a, b) => Math.min(a, b), 0)); return levels.get(terrain) - place.drop; };
/** Height of the land at x along the road and z in front of it: near the road it follows the road, farther behind it is that of the country, with hills. */
export function country(terrain, place) {
  const G = level(terrain, place), [from, to] = place.out;
  return (x, z) => {
    const f = rise(from, to, -z), hill = place.roll && z < -40 ? place.roll * rise(40, 420, -z) * (1.5 * lumps(x / 210 + 9, z / 190) + 0.45 * lumps(x / 67, z / 60 + 4) - 0.55) : 0;
    return (f < 1 ? (terrain.lie(x) + place.lie(x, z)) * (1 - f) : 0) + (G + hill) * f;
  };
}
/** What lies farther behind the road. MID: up to 112 m, FAR: up to the horizon. rows: depths at which it is sampled, m; step: the same along the road. */
export const MID = { name: 'mid', long: 40, step: 4, rows: [-112, -90, -72, -58, -47, -38, -31, -25, -20, -16, -13] };
export const FAR = { name: 'far', long: 320, step: 20, rows: [-2600, -1600, -1100, -760, -540, -400, -310, -240, -190, -150, -122, -106] };
export const lengthOf = (band, place) => (band === MID ? place.long ?? band.long : band.long);
/** Piece k of the land of a band, as steps: each makes a part of it, as lists of triangles. */
export function bandSteps({ terrain, cfg }, band, k, L) {
  const place = PLACES[cfg.scene.place] ?? PLACES.hills, long = lengthOf(band, place), x0 = k * long, y = country(terrain, place), N = Math.round(long / band.step), step = long / N, { rows } = band;
  const point = (i, j) => { const x = x0 + i * step, z = rows[j], e = band === MID ? 0.5 : 6, sx = (y(x + e, z) - y(x - e, z)) / (2 * e), sz = (y(x, z + e) - y(x, z - e)) / (2 * e), l = Math.hypot(sx, 1, sz); return [[x, y(x, z) - (j === rows.length - 1 ? 0.25 : 0), z], [-sx / l, 1 / l, -sz / l]]; };
  const empty = () => ({ land: new Heap(), things: new Heap(), soft: { p: [], col: [], mat: [] } }), steps = [() => {
    const made = empty(); for (let i = 0; i < N; i++) for (let j = 0; j < rows.length - 1; j++) for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) made.land.point(...point(i + u, j + v), [0, 0, 0], [0, 0, 0]); return made;
  }];
  const shade = (soft) => (x, z, r) => { if (z < -220) return; const h = y(x, z) + 0.05; for (let i = 0; i < 6; i++) for (const [a, q] of [[0, 0], [i, 1], [i + 1, 1]]) { const t = a * Math.PI / 3, X = x + r * 0.6 + Math.cos(t) * r * 1.7 * q, Z = z + Math.sin(t) * r * q; soft.p.push(X, q ? y(X, Z) + 0.06 : h, Z); soft.col.push(0.03, 0.04, 0.06, L.night ? 0.25 : 0.5); soft.mat.push(Math.cos(t) * q, Math.sin(t) * q); } }; // under a tree
  const c = { x0, long, k: k + terrain.seed % 997, y, flat: level(terrain, place), L, later: (work) => steps.push(() => { const made = empty(); work({ ...c, H: made.things, dot: shade(made.soft) }); return made; }) };
  place[band.name]?.(c); return steps;
}
/** One piece of the land with all that stands on it, as lists of triangles. goal: the finish, m, or null; L: the light; say: gives the words for a key. */
export function landParts(sim, k, signs, goal, L, say) {
  const { terrain } = sim, x0 = k * LONG, pale = ['gravel', 'rock', 'damp sand', 'sand'].includes(terrain.main.name), place = PLACES[sim.cfg.scene.place] ?? PLACES.hills, zs = [...place.cuts, EDGE], N = LONG / STEP;
  const land = new Heap(), H = new Heap(), soft = { p: [], col: [], mat: [] }, colours = {}, light2 = (c, f) => (colours[c + f] ??= light(c).map((v) => v * f));
  const y = country(terrain, place), grid = [];
  for (let i = -1; i <= N + 1; i++) { const x = x0 + i * STEP; grid.push(zs.map((z) => [x, y(x, z), z])); }
  const normal = (i, j) => { const a = grid[Math.max(0, i - 1)][j], b = grid[Math.min(N + 2, i + 1)][j], c = grid[i][Math.max(0, j - 1)], d = grid[i][Math.min(zs.length - 1, j + 1)], sx = (b[1] - a[1]) / (b[0] - a[0]), sz = (d[1] - c[1]) / (d[2] - c[2]), l = Math.hypot(sx, 1, sz); return [-sx / l, 1 / l, -sz / l]; };
  const none = [0, 0, 0];
  for (let i = 1; i <= N; i++) for (let j = 0; j < zs.length - 1; j++) for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) land.point(grid[i + u][j + v], normal(i + u, j + v), none, [0, 0, 0, 1]);
  const edge = (x) => { const f = (x - x0) / STEP + 1, i = clamp(Math.floor(f), 0, N + 1); return mix(grid[i].at(-1)[1], grid[i + 1].at(-1)[1], f - i); };

  // A dark line where something solid stands on the road, so that it is seen in time
  for (const o of terrain.features(x0, x0 + LONG).items) if (o.kind !== 'cobbles' && !terrain.hides(o)) for (const [x, way] of [[o.from, -1], [o.to, 1]]) {
    if (x < x0 || x >= x0 + LONG) continue;
    const X = x + way * 0.13, at = (u, z, m) => { soft.p.push(u, terrain.height(u) + 0.012, z); soft.col.push(0.02, 0.02, 0.03, 0.62); soft.mat.push(m, 0); };
    for (const [u, z, m] of [[x, -WAY, 0], [X, -WAY, 1], [x, WAY, 0], [x, WAY, 0], [X, -WAY, 1], [X, WAY, 1]]) at(u, z, m);
  }
  // How far it is to the end of what lies here, or to something solid, m. of: only ends of patches, as seen from inside the patch
  const near = terrain.features(x0 - 1, x0 + LONG + 1), ends = [...near.patches, ...near.items].flatMap((o) => [o.from, o.to]), border = (x, of) => {
    if (of === undefined) return ends.reduce((d, e) => Math.min(d, Math.abs(x - e)), 1);
    const p = near.patches.find((o) => !o.cover && x > o.from - 1e-6 && x < o.to + 1e-6 && (o.surface.ground ?? o.surface.name) === of); return p && of !== terrain.main.name ? Math.min(1, x - p.from, p.to - x) : 1;
  };
  for (const q of profile(terrain, x0, x0 + LONG)) {
    const c = light2(q.look === LOOKS.stone && !pale ? '#c4bca9' : q.look === LOOKS.stone ? '#55524d' : q.colour, q.dark), l = Math.hypot(1, q.slope), n = [-q.slope / l, 1 / l, 0], e0 = edge(q.from), e1 = edge(q.to);
    const L0 = q.to - q.from, cuts = q.soft ? Math.max(1, Math.ceil(L0 / 0.09)) : 1, zs2 = q.soft ? ROWS : [-WAY, WAY], form = shape[q.name] ?? (q.name === 'damp sand' ? shape.sand : shape.other);
    const base = (x) => mix(q.y0, q.y1, (x - q.from) / L0), front = (z) => rise(0.08, 0.28, Math.abs(z)) * (1 - 0.3 * rise(0.86, WAY, z));
    /** The road at x: its points and normals from behind to the front, and how far the end of the patch is. */
    const column = (x) => {
      const w = border(x, q.name), h = base(x), at = (z, y, m) => [[x, y, z], m]; if (!q.soft) return { x, w, list: zs2.map((z) => at(z, h, n)) };
      const e = 0.03, f = q.soft * Math.min(1, border(x) / 0.35), up = zs2.map((z) => f * front(z) * form(x, z)), ahead = zs2.map((z) => f * front(z) * form(x + e, z));
      return { x, w, list: zs2.map((z, k) => { const a = Math.max(0, k - 1), b = Math.min(zs2.length - 1, k + 1), sx = -n[0] / n[1] + (ahead[k] - up[k]) / e, sz = (up[b] - up[a]) / (zs2[b] - zs2[a]), l = Math.hypot(sx, 1, sz); return at(z, h + up[k], [-sx / l, 1 / l, -sz / l]); }) };
    };
    for (let i = 0, A = column(q.from); i < cuts; i++) {
      const B = column(i === cuts - 1 ? q.to : q.from + (i + 1) * L0 / cuts), { list: P } = A, { list: Q } = B, on = (C, [p, m], v = 1) => land.point(p, m, c, [v, 0, q.look, C.w]), off = (C) => on(C, [[C.x, edge(C.x), EDGE], n], 0);
      off(A); on(A, P[0]); off(B); off(B); on(A, P[0]); on(B, Q[0]);
      for (let k = 0; k < P.length - 1; k++) { on(A, P[k]); on(A, P[k + 1]); on(B, Q[k]); on(B, Q[k]); on(A, P[k + 1]); on(B, Q[k + 1]); }
      if (q.soft && !q.kind) for (const [C, low] of [[A, 0], [A, 1], [B, 0], [B, 0], [A, 1], [B, 1]]) { const g = C.list.at(-1)[0][1]; land.point([C.x, low ? g - DEEP : g, WAY], [g, g, 0], c, [0, 1, q.look, 1]); }
      A = B;
    }
    if (q.soft && !q.kind) continue;
    // The cut: the height of the ground and of the cover travel along, the program in gl.js does the rest
    const t0 = q.kind ? Math.max(q.y0, q.t0) : q.y0, t1 = q.kind ? Math.max(q.y1, q.t1) : q.y1, more = q.kind === 3 ? 0.07 : 0;
    for (const [x, g, t, low] of [[q.from, q.y0, t0, 0], [q.from, q.y0, t0, 1], [q.to, q.y1, t1, 0], [q.to, q.y1, t1, 0], [q.from, q.y0, t0, 1], [q.to, q.y1, t1, 1]]) land.point([x, low ? g - DEEP : t + more, WAY], [g, t, q.kind], c, [0, 1, q.look, 1]);
    if (q.kind === 1 || q.kind === 2) { // the top of snow or water
      const s = (q.t1 - q.t0) / (q.to - q.from), d = Math.hypot(1, s), m = [-s / d, 1 / d, 0], back = q.kind === 1 ? [e0 + 0.004, e1 + 0.004] : [q.t0, q.t1];
      for (const [z, Z, a, b] of [[EDGE, -1.2, ...back], [-1.2, WAY, q.t0, q.t1]]) for (const p of [[q.from, a, z], [q.from, q.t0, Z], [q.to, b, z], [q.to, b, z], [q.from, q.t0, Z], [q.to, q.t1, Z]]) land.point(p, m, none, [0, -1, q.kind, 1]);
    }
  }
  for (const p of terrain.features(x0, x0 + LONG).patches) if (p.cover === 'grass') { // blades that hide the ground
    const a = Math.max(p.from, x0), b = Math.min(p.to, x0 + LONG), tones = ['#7f9c54', '#5f7d3e', '#93a95e'].map(light), snowed = sim.cfg.terrain.snow;
    for (let i = Math.ceil(a * 110); i < b * 110; i++) {
      const x = i / 110, z = -1.35 + 2.42 * chance(i, 1), g = terrain.height(x), h = p.top(x) - g; if (h < 0.02) continue;
      const tall = h * (0.85 + 0.35 * chance(i, 2)), c = tones[i % 3].map((v) => v * (0.75 + 0.4 * chance(i, 3))), lean = (chance(i, 4) - 0.5) * 0.14;
      for (const s of [-0.03, 0, 0.03]) H.tri([x + s - 0.012, g, z], [x + s + 0.012, g, z], [x + s * 2 + lean, g + tall * (s ? 0.85 : 1), z], [0.1, snowed ? 0.7 : 0.4, 0.8], c);
    }
  }

  /** The shadow of something tall, lying on the ground. */
  const limit = -13.8, { sun } = L, dusk = L.night ? 0.5 : clamp(L.SUN[0] / 2.5, 0.25, 1);
  const spot = (x, z, long, wide, a, colour, share) => {
    const M = 14, at = (t, r) => { const u = Math.cos(t) * long * r, v = Math.sin(t) * wide * r, X = x + u * Math.cos(a) - v * Math.sin(a), Z = clamp(z + u * Math.sin(a) + v * Math.cos(a), limit, WAY); return [X, (Z > EDGE ? mix(terrain.height(X), edge(clamp(X, x0, x0 + LONG)), clamp((-WAY - Z) / 0.3, 0, 1)) : y(X, Z)) + 0.03, Z]; };
    for (let i = 0; i < M; i++) for (const [t, r] of [[0, 0], [i, 0.5], [i + 1, 0.5], [i, 0.5], [i, 1], [i + 1, 1], [i, 0.5], [i + 1, 1], [i + 1, 0.5]]) { const q = t * 2 * Math.PI / M; soft.p.push(...at(q, r)); soft.col.push(...colour, share); soft.mat.push(Math.cos(q) * r, Math.sin(q) * r); }
  };
  const shadow = (x, z, tall, wide, dark) => { const f = 0.62 * tall / sun[1], dx = -sun[0] * f / 2, dz = -sun[2] * f / 2; spot(x + dx, z + dz, Math.hypot(dx, dz) + wide, wide, Math.atan2(dz, dx), [0.03, 0.04, 0.06], dark * dusk); };
  const pool = (x, z, r) => spot(x, z, r, r * 0.8, 0, [1, 0.80, 0.45], L.night ? 0.34 : 0.14); // light on the ground
  place.put({ H, x0, k: k + terrain.seed % 997, y, L, shadow, pool }); // every road has its own trees and houses

  // Signs: distance, a warning before a slope, the finish, and what hangs low
  const here = (x) => x >= x0 && x < x0 + LONG, wood = light('#6d5946'), metal = light('#59656d'), under = (x) => y(x, SIDE);
  for (let x = Math.ceil(x0 / 10) * 10; here(x); x += 10) { const h = under(x); H.post(x, h - 0.1, h + 0.8, SIDE, 0.022, wood); H.board(x, SIDE + 0.03, 0.5, [h + 0.56, h + 0.81], signs.distance(x, say('hud.m'))); }
  for (const p of terrain.pieces) {
    const x = p.from - 9; if ((p.degrees < 8 && p.degrees > -15) || !here(x)) continue;
    const h = under(x); H.post(x, h - 0.1, h + 1.5, SIDE, 0.026, metal); H.board(x, SIDE + 0.035, 0.88, [h + 1.35, h + 2.15], signs.slope(p.degrees));
  }
  if (goal !== null && here(goal)) {
    const h = under(goal), uv = signs.finish(), [u0, v0, u1, v1] = uv;
    for (const d of [-0.95, 0.95]) H.post(goal + d, under(goal + d) - 0.1, h + 2.95, SIDE, 0.03, metal);
    H.board(goal, SIDE + 0.04, 1.9, [h + 2.45, h + 2.9], uv);
    const at = (d, z) => [goal + d, (terrain.coverAt(goal + d)?.top ?? terrain.height(goal + d)) + 0.008, z]; // and a line across the road
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) H.point(at(i ? 0.22 : -0.22, j ? -WAY : WAY), [0, 0.45, 0.89], [1, 1, 1], [j ? u1 : u0, i ? v0 : v1]);
  }
  for (const o of terrain.features(x0, x0 + LONG).overhead) {
    if (!here(o.from)) continue;
    const m = (o.from + o.to) / 2, g = under(m);
    if (o.kind === 'sign') { // turned to the rider, and just as long as the simulation has it
      const [key, kind] = jokeOn(sim, o), wide = (o.to - o.from) / Math.sin(TURNED * Math.PI / 180), z = -0.45, top = o.y + 0.62, back = z - wide * 0.45, b = m - 0.21;
      H.post(b, g - 0.1, top + 0.24, SIDE, 0.04, metal); H.bar([b, top + 0.2, SIDE], [m + 0.2, top + 0.2, z + 0.42], 0.028, metal); // a post, an arm, two hangers
      for (const d of [-0.4, 0.4]) H.bar([m + d * 0.42 + 0.02, top + 0.2, z + d * 0.9], [m + d * 0.42 + 0.02, top - 0.03, z + d * 0.9], 0.012, metal);
      H.board(m, z, wide, [o.y, top], signs.board(kind, say(`joke.${key}`)), TURNED, true); shadow(m, back, 1.4, 0.12, 0.4);
    }
    else {
      const t = o.to + 0.45, z = -2.0, h = o.y - o.sag, bark = light('#5b4331'), leaf = light('#5b7a40'), b = under(t);
      H.bar([t, b - 0.2, z], [t + 0.05, o.y + 1.7, z], 0.12, bark); for (const [dx, dy, r] of [[-0.4, 1.5, 0.6], [0.35, 1.7, 0.65], [0, 2.1, 0.6]]) H.lump(t + dx, o.y + dy, z, r, 0.95, leaf, 0.25, m + dx);
      H.bar([t, h + 0.45, z], [o.to, h + 0.05, -0.5], 0.05, bark); H.bar([o.to, h + 0.05, -0.5], [o.from, o.y + 0.045, 0.15], 0.04, bark);
      for (let i = 0; i < 7; i++) { const f = i / 6; H.lump(mix(o.from, o.to, f), mix(o.y, h, f) + 0.13 + 0.05 * (i & 1), mix(0.15, -0.5, f) - 0.05, 0.10 + 0.05 * chance(i, m), 0.8, leaf.map((v) => v * (0.8 + 0.1 * (i % 4))), 0.35, m + i); }
      shadow(t, z, 3, 0.7, 0.4);
    }
  }
  return { land, things: H, soft, place };
}

/** Such lists on the graphics card. */
export function pack(gl, { land, things, soft }) {
  const parts = { land: land.pack(gl), things: things.pack(gl), soft: soft.p.length ? upload(gl, { p: [soft.p, 3], col: [soft.col, 4], mat: [soft.mat, 2] }) : null };
  return { ...parts, free() { for (const p of Object.values(parts)) p?.free(); } };
}
