import { light } from './gl.js';
import { chance, Heap, lumps } from './heap.js';
import { mix, rise } from './mesh.js';

/** Patterns of the ground, by number, as the land program in gl.js knows them. */
export const LOOKS = { road: 0, rock: 1, gravel: 2, trail: 3, meadow: 4, sand: 5, 'damp sand': 5, mud: 6, ice: 7, dirt: 8, cobbles: 9, wood: 10, concrete: 11, hole: 12, stone: 13, street: 14 };

const LEAF = ['#5a7a3c', '#6f8c42', '#4c7040', '#7d9447'].map(light), BARK = light('#5b4331'), METAL = light('#59656d'), WOOD = light('#8a6a4c'), STONE = light('#8a867d'), PALE = light('#d9d4c6'), GLASS = light('#3d4c57'), LAMP = [1.0, 0.82, 0.48], RED = light('#b8402f'), WHITE = light('#e9e6dc'), YELLOW = light('#d2a02e'), DARK = light('#2b3136');
const PAINT = ['#b98a6a', '#c9b48c', '#8d9aa3', '#a86f5c', '#b9b7ab', '#7f9384'].map(light), HAZY = [0.5, 0.58, 0.66];
const pick = (list, f) => list[Math.min(list.length - 1, Math.floor(f * list.length))];
const times = (c, f) => c.map((v) => v * f), far = (c, f) => c.map((v, i) => mix(v, HAZY[i], f));
const wrap = (k, n) => ((k % n) + n) % n;

/** Unevenness of the land beside the road, m over the lie of the road. */
const wild = (high) => (x, z) => 0.05 * rise(1.2, 1.8, -z) * (lumps(x * 1.7, z * 1.9) - 0.2) + high * rise(1.6, 4, -z) * (0.75 * lumps(x * 0.21 + 3, z * 0.3) + 0.12 * lumps(x * 0.9, z));
const OPEN = [-14, -11.5, -9.5, -8, -6.7, -5.6, -4.7, -3.9, -3.1, -2.3, -1.75];

/** Tufts of grass and small stones beside the road. */
function low(c, n = 50) {
  for (let i = 0; i < n; i++) {
    const { H, x0, k } = c, z = -1.32 - 1.9 * chance(i, k + 7), x = x0 + 8 * chance(i, k * 5 + 2), y = c.y(x, z), r = chance(i, k + 31);
    if (r < 0.13) { H.lump(x, y - 0.01, z, 0.03 + 0.05 * chance(i, k + 4), 0.75, STONE, 0.6, i + k * 9); continue; }
    const g = pick(TUFTS, chance(i, 5)), tall = 0.05 + 0.09 * r;
    for (let b = -1; b <= 1; b++) H.tri([x + b * 0.018 - 0.008, y - 0.01, z], [x + b * 0.018 + 0.008, y - 0.01, z], [x + b * 0.045 + 0.02 * r, y + tall * (b ? 0.8 : 1), z], [0.1, 0.4, 0.8], times(g, 0.8 + 0.2 * r));
  }
}
const TUFTS = ['#6f8843', '#83944e', '#a29f5a', '#5d793a'].map(light);

/** Things of the open country: n of them, each a tree, a bush or a stone. trees, bushes: shares; the rest are stones. */
function grow(c, n, trees, bushes, pine) {
  const { H, x0, k } = c;
  for (let i = 0; i < n; i++) {
    const seed = k * 17 + i * 5 + 3, x = x0 + (i + 0.15 + 0.7 * chance(seed, 1)) * 8 / n, z = -2.5 - 2.1 * chance(seed, 2), kind = chance(seed, 3), y = c.y(x, z), tall = pine.low + pine.more * chance(seed, 4);
    if (kind < trees) { if (chance(seed, 8) < pine.share) { H.pine(x, y, z, tall, seed); c.shadow(x, z, tall, tall * 0.17, 0.5); } else { H.leafy(x, y, z, tall, seed, pick(LEAF, chance(seed, 6))); c.shadow(x, z, tall, tall * 0.28, 0.5); } }
    else if (kind < trees + bushes) { const r = 0.26 + 0.2 * chance(seed, 5); H.bush(x, y, z, r, seed, light('#4f6b3a')); c.shadow(x, z, r * 1.6, r * 1.2, 0.45); }
    else { const r = 0.2 + 0.35 * chance(seed, 6); H.lump(x, y - r * 0.15, z, r, 0.7, STONE, 0.6, seed); c.shadow(x, z, r, r, 0.4); }
  }
}
/** Taller trees farther back, at most 14 m from the road. pine: share of pines. */
function stand(c, n, pine, more = 0, from = -5.4) {
  for (let i = 0; i < n; i++) {
    const seed = c.k * 41 + i * 13 + 700, x = c.x0 + 8 * (i + chance(seed, 1)) / n, z = from - (13.4 + from) * chance(seed, 2), y = c.y(x, z), tall = 1.9 - 0.32 * z + 1.6 * chance(seed, 4) + more;
    if (chance(seed, 8) < pine) { c.H.pine(x, y, z, tall, seed); c.shadow(x, z, tall, tall * 0.17, 0.45); } else { c.H.leafy(x, y, z, tall, seed, pick(LEAF, chance(seed, 6))); c.shadow(x, z, tall, tall * 0.28, 0.45); }
  }
}
const NEEDLE = ['#3f5c3e', '#4a6844', '#36523d'].map(light);
/** Woods between two depths of a piece of land, in groups. n: how many trees at most; pine: share of pines; thick: 0..1, how closed. */
function woods(c, n, z0, z1, pine, thick, low = 6, more = 6) {
  const { H, x0, long, k, y } = c;
  for (let i = 0; i < n; i++) {
    const seed = k * 53 + i * 7.3 + 11, x = x0 + long * chance(seed, 1), z = mix(z0, z1, chance(seed, 2)); if (lumps(x / 22 + 5, z / 22) > 0.25 + 0.75 * thick) continue;
    const h = y(x, z), tall = low + more * chance(seed, 4) ** 1.5; c.dot(x, z, tall * 0.22);
    if (chance(seed, 8) < pine) { if (z > -34) H.pine(x, h - 0.2, z, tall, seed); else H.spruce(x, h - 0.3, z, tall, pick(NEEDLE, chance(seed, 6)), seed); } else H.leafy(x, h, z, tall * 0.9, seed, pick(LEAF, chance(seed, 6)), z > -26 ? 2 : z > -90 ? 1 : 0);
  }
}
const wood = (pine, thick, low, more) => ({ mid(c) { c.later((q) => woods(q, 70, -15, -110, pine, thick, low, more)); }, far(c) { for (let i = 0; i < 4; i++) c.later((q) => woods({ ...q, k: q.k + i * 0.37 }, 120, -115, -560, pine, thick, low + 1, more)); } });

function lamp(c, x, z, tall) {
  const { H } = c, y = c.y(x, z), on = c.L.lit > 0;
  H.post(x, y - 0.1, y + tall, z, 0.045, METAL); H.bar([x, y + tall, z], [x + 0.12, y + tall, z + 0.7], 0.03, METAL);
  H.box(x + 0.02, x + 0.26, y + tall - 0.07, y + tall, z + 0.55, z + 0.95, METAL); if (on) H.wall(x + 0.03, x + 0.25, y + tall - 0.13, y + tall - 0.06, z + 0.96, LAMP, true);
  c.shadow(x, z, tall * 0.6, 0.12, 0.35); if (on) c.pool(x + 0.14, z + 0.9, 2.6);
}
/** Is it level enough here for something w wide that is made to stand level? */
const level = (c, x, z, w) => Math.abs(c.y(x + w, z) - c.y(x, z)) < 0.05 * w;
function bench(c, x, z) { if (!level(c, x, z, 1.5)) return; const { H } = c, y = Math.max(c.y(x, z), c.y(x + 1.5, z)); for (const u of [0.1, 1.3]) H.box(x + u, x + u + 0.07, y - 0.12, y + 0.42, z, z + 0.4, METAL); for (let i = 0; i < 3; i++) H.box(x, x + 1.5, y + 0.42, y + 0.46, z + 0.14 * i, z + 0.12 + 0.14 * i, WOOD); for (const h of [0.6, 0.76]) H.box(x, x + 1.5, y + h, y + h + 0.1, z - 0.04, z, WOOD); c.shadow(x + 0.7, z + 0.2, 0.5, 0.6, 0.4); }
/** A car seen from its side, 4.3 m long. z: its near side. */
function car(G, x, z, paint, lit, y = 0) {
  const H = new Heap();
  const top = [[0, 0.36], [0.02, 0.72], [0.22, 0.86], [0.85, 0.93], [1.4, 1.40], [2.65, 1.43], [3.35, 0.96], [4.1, 0.84], [4.28, 0.62], [4.28, 0.36]], glass = [[1.02, 0.95], [1.47, 1.33], [2.60, 1.36], [3.12, 0.96]], back = z - 1.75;
  for (let i = 0; i < top.length; i++) {
    const [a, b] = [top[i], top[(i + 1) % top.length]], n = [a[1] - b[1], b[0] - a[0], 0], l = Math.hypot(...n) || 1, pane = i === 3 || i === 5;
    H.tri([x + 2.1, 0.6, z], [x + a[0], a[1], z], [x + b[0], b[1], z], [0, 0.2, 0.98], paint);
    if (i < top.length - 1) H.quad([x + a[0], a[1], z], [x + b[0], b[1], z], [x + b[0], b[1], back], [x + a[0], a[1], back], n.map((v) => v / l), pane ? GLASS : paint);
  }
  H.quad([x + glass[0][0], glass[0][1], z + 0.02], [x + glass[3][0], glass[3][1], z + 0.02], [x + glass[2][0], glass[2][1], z + 0.02], [x + glass[1][0], glass[1][1], z + 0.02], [0, 0.4, 0.9], GLASS); H.wall(x + 2.0, x + 2.08, 0.94, 1.36, z + 0.03, paint);
  H.wall(x + 0.05, x + 4.25, 0.36, 0.46, z + 0.02, DARK); H.wall(x + 2.02, x + 2.04, 0.5, 0.93, z + 0.02, times(paint, 0.6)); H.wall(x + 1.75, x + 1.95, 0.8, 0.83, z + 0.02, times(paint, 0.5));
  H.wall(x + 0.02, x + 0.2, 0.68, 0.8, z + 0.03, RED, lit); H.wall(x + 4.05, x + 4.26, 0.62, 0.75, z + 0.03, lit ? LAMP : WHITE, lit);
  for (const u of [0.85, 3.42]) for (const [a, b, near] of [[z - 0.22, z + 0.04, true], [back - 0.02, back + 0.22, false]]) for (let i = 0; i < 14; i++) { // four wheels, 25 cm wide
    const [p, q] = [i, i + 1].map((t) => [Math.cos(t * Math.PI / 7), Math.sin(t * Math.PI / 7)]), at = (e, d, f) => [x + u + e[0] * f, 0.33 + e[1] * f, d]; H.quad(at(p, a, 0.33), at(q, a, 0.33), at(q, b, 0.33), at(p, b, 0.33), [p[0], p[1], 0], times(DARK, 0.7));
    H.tri([x + u, 0.33, b], at(p, b, 0.33), at(q, b, 0.33), [0, 0.2, 0.98], DARK); if (near) { H.tri([x + u, 0.33, z + 0.055], at(p, z + 0.055, 0.2), at(q, z + 0.055, 0.2), [0, 0.2, 0.98], light('#a9b0b3')); H.tri([x + u, 0.33, z + 0.03], at(p, z + 0.03, 0.4), at(q, z + 0.03, 0.4), [0, 0.2, 0.98], times(DARK, 0.4)); }
  }
  const tail = (y0, y1, a, b, p, on) => H.quad([x - 0.012, y0, a], [x - 0.012, y0, b], [x + 0.012, y1, b], [x + 0.012, y1, a], [-1, 0.1, 0], p, on); tail(0.56, 0.69, z - 0.36, z - 0.06, RED, lit); tail(0.56, 0.69, back + 0.06, back + 0.36, RED, lit); tail(0.46, 0.56, z - 1.12, z - 0.64, WHITE); H.quad([x, 0.36, back], [x + 4.28, 0.36, back], [x + 4.28, 0.36, z], [x, 0.36, z], [0, -1, 0], times(DARK, 0.5));
  G.add(H, 0, y, 0);
}
/** A window; some shine in the evening. */
function pane(c, x, y, z, w, h, seed) { const on = chance(seed, 77) < c.L.lit; c.H.wall(x - 0.07, x + w + 0.07, y - 0.07, y + h + 0.07, z + 0.02, PALE); c.H.wall(x, x + w, y, y + h, z + 0.03, on ? times(LAMP, 0.75) : GLASS, on); }

/** A house of the far side: front at z = 0, w wide, d deep. */
function house(G, x, w, d, floors, seed, share, z = 0, y = 0) {
  const H = new Heap();
  const p = PAINT[wrap(seed * 5, 6)], office = chance(seed, 2) < 0.22, sloped = !office && chance(seed, 3) < 0.45, FL = 3.1, base = 4, top = base + floors * FL, X = x + w, side = times(p, 0.74), trim = times(PALE, 0.9), dark = times(p, 0.5);
  const on = (i) => chance(seed + i * 1.7, 77) < share, glow = times(LAMP, 0.7);
  H.box(x, X, -2, top, -d, 0, p); // the left side is seen too, so it gets windows as well
  const front = (a, b, y, Y, i, z = 0) => { const o = on(i); H.wall(a - 0.12, b + 0.12, y - 0.12, Y + 0.12, z + 0.04, trim); H.wall(a, b, y, Y, z + 0.06, o ? glow : GLASS, o); H.wall((a + b) / 2 - 0.04, (a + b) / 2 + 0.04, y, Y, z + 0.08, trim); if (!o) H.wall(a, b, Y - 0.35, Y, z + 0.07, times(GLASS, 0.6)); };
  const left = (z, Z, y, Y, i) => { const o = on(i), q = (e, a, b, c, C, k, g) => H.quad([x - e, c, a], [x - e, c, b], [x - e, C, b], [x - e, C, a], [-1, 0.1, 0], k, g); q(0.04, z - 0.12, Z + 0.12, y - 0.12, Y + 0.12, times(trim, 0.8)); q(0.06, z, Z, y, Y, o ? glow : times(GLASS, 0.8), o); };
  const n = Math.max(3, Math.round(w / 2.9)), step = w / n, m = Math.max(2, Math.round(d / 3.4)), deep = d / m;
  for (let f = 0; f < floors; f++) {
    const y = base + f * FL;
    if (office) { H.wall(x + 0.3, X - 0.3, y + 0.5, y + 2.7, 0.05, GLASS); for (let i = 0; i <= n * 2; i++) H.wall(x + 0.3 + i * (w - 0.6) / (n * 2) - 0.05, x + 0.3 + i * (w - 0.6) / (n * 2) + 0.05, y + 0.5, y + 2.7, 0.07, trim); for (let i = 0; i < n * 2; i++) if (on(f * 40 + i)) H.wall(x + 0.4 + i * (w - 0.6) / (n * 2), x + 0.2 + (i + 1) * (w - 0.6) / (n * 2), y + 0.55, y + 2.65, 0.06, glow, true); }
    else for (let i = 0; i < n; i++) {
      const a = x + (i + 0.5) * step - 0.62, balcony = chance(seed, 4) < 0.6 && (i === 1 || i === n - 2); front(a, a + 1.24, y + (balcony ? 0.15 : 0.85), y + 2.45, f * 40 + i);
      if (balcony) { H.box(a - 0.5, a + 1.74, y - 0.05, y + 0.1, 0, 1.1, trim); H.wall(a - 0.5, a + 1.74, y + 0.95, y + 1.05, 1.1, DARK); for (let b = 0; b <= 8; b++) H.wall(a - 0.5 + b * 0.27, a - 0.44 + b * 0.27, y + 0.1, y + 0.95, 1.1, DARK); }
    }
    for (let i = 0; i < m; i++) left(-(i + 0.5) * deep - 0.6, -(i + 0.5) * deep + 0.6, y + 0.85, y + 2.45, f * 40 + i + 20);
  }
  // The ground floor: shops, or windows and a door
  H.box(x - 0.05, X, base - 0.35, base - 0.05, -0.1, 0.22, trim); const shops = chance(seed, 5) < 0.6;
  for (let i = 0; i < n; i++) {
    const a = x + i * step + 0.25, b = x + (i + 1) * step - 0.25;
    if (i === (n >> 1)) { H.wall(a + 0.3, b - 0.3, 0, 2.7, 0.05, trim); H.wall(a + 0.45, b - 0.45, 0, 2.5, 0.08, light('#54392b')); continue; }
    if (!shops) { front(a + 0.35, b - 0.35, 1.0, 2.7, 900 + i); continue; }
    const o = share > 0 && on(950 + i) || share > 0.45; H.wall(a, b, 0.4, 3.1, 0.05, o ? glow : GLASS, o); H.wall(a, b, 0, 0.4, 0.06, dark); H.wall((a + b) / 2 - 0.05, (a + b) / 2 + 0.05, 0.4, 3.1, 0.07, trim); H.wall(a + 0.2, a + 0.9, 0.5, 1.2 + 0.7 * chance(seed, i), 0.06, times(PAINT[wrap(i + seed, 6)], 0.6));
    const s = ['#a5473d', '#3f6f63', '#c08a3a', '#44617f'].map(light)[wrap(seed + (i >> 1), 4)]; H.quad([a - 0.1, 2.75, 1.3], [b + 0.1, 2.75, 1.3], [b + 0.1, 3.4, 0.06], [a - 0.1, 3.4, 0.06], [0, 0.8, 0.6], s); H.wall(a - 0.1, b + 0.1, 2.55, 2.75, 1.3, times(s, 0.7));
  }
  for (let i = 0; i < m; i++) left(-(i + 0.5) * deep - 0.6, -(i + 0.5) * deep + 0.6, 1.1, 2.7, 980 + i);
  // The roof
  if (sloped) {
    const roof = ['#8f5442', '#6a5a58', '#5b646c'].map(light)[wrap(Math.floor(chance(seed, 6) * 9), 3)], h = 3.4, mid = -d / 2; H.quad([x - 0.4, top - 0.1, 0.5], [X + 0.4, top - 0.1, 0.5], [X + 0.4, top + h, mid], [x - 0.4, top + h, mid], [0, 0.85, 0.53], roof); H.tri([x, top, -d], [x, top, 0], [x, top + h - 0.1, mid], [-1, 0.1, 0], side); H.wall(x - 0.4, X + 0.4, top - 0.35, top - 0.1, 0.5, trim);
    for (let i = 0; i < n - 1; i += 2) { const a = x + (i + 1) * step - 0.7; H.box(a, a + 1.4, top + 0.4, top + 1.9, -3, -1.0, p); H.wall(a + 0.2, a + 1.2, top + 0.6, top + 1.6, -0.97, on(990 + i) ? glow : GLASS, on(990 + i)); H.box(a - 0.15, a + 1.55, top + 1.9, top + 2.05, -3, -0.85, roof); }
    H.box(X - 2.6, X - 1.6, top + h - 1.6, top + h + 0.9, mid - 1.2, mid - 0.2, light('#8a5a48'));
  } else { H.box(x - 0.25, X + 0.25, top, top + 0.55, -d, 0.3, trim); H.box(x + w * 0.2, x + w * 0.2 + 3, top + 0.5, top + 2.6, -d * 0.7, -d * 0.35, side); H.box(x + w * 0.62, x + w * 0.62 + 1.6, top + 0.5, top + 1.5, -d * 0.6, -d * 0.35, METAL); H.bar([x + w * 0.8, top, -d / 2], [x + w * 0.8, top + 4, -d / 2], 0.05, METAL); }
  G.add(H, 0, y, z);
}
/** A tall house of the back rows, with few triangles. */
function tower(H, x, w, d, floors, seed, share, z, y) {
  const p = PAINT[wrap(seed * 5, 6)], top = y + floors * 3.2 + 2, n = Math.round(w / 3), m = Math.round(d / 3.6);
  H.box(x, x + w, y - 2, top, z - d, z, p); H.box(x + w * 0.3, x + w * 0.6, top, top + 2.4, z - d * 0.7, z - d * 0.3, times(p, 0.8)); H.box(x - 0.2, x + w + 0.2, top, top + 0.5, z - d, z + 0.2, times(PALE, 0.9));
  for (let f = 0; f < floors; f++) {
    const a = y + 2 + f * 3.2; let on = false, from = 0; // windows of one kind side by side are one long strip, cut by the wall between them
    for (let i = 0; i <= n; i++) { const lit = chance(seed + i * 3 + f * 17, 77) < share; if (i === n || (i && lit !== on)) { H.wall(x + (from + 0.18) * w / n, x + (i - 0.18) * w / n, a + 0.6, a + 2.2, z + 0.06, on ? times(LAMP, 0.6) : GLASS, on); from = i; } on = lit; }
    H.quad([x - 0.06, a + 0.6, z - d + 0.8], [x - 0.06, a + 0.6, z - 0.8], [x - 0.06, a + 2.2, z - 0.8], [x - 0.06, a + 2.2, z - d + 0.8], [-1, 0.1, 0], times(GLASS, 0.8));
  }
  for (let i = 1; i < n; i++) H.wall(x + i * w / n - 0.5, x + i * w / n + 0.5, y + 2, top - 0.4, z + 0.1, p); for (let i = 1; i < m; i++) { const q = z - i * d / m; H.quad([x - 0.1, y + 2, q - 0.6], [x - 0.1, y + 2, q + 0.6], [x - 0.1, top - 0.4, q + 0.6], [x - 0.1, top - 0.4, q - 0.6], [-1, 0.1, 0], times(p, 0.78)); }
}
/** Streets of the city behind the lawn: a street with cars, houses whose fronts stand at depth F, and two rows of taller ones behind them. */
export function streets(c, F) {
  const { x0, long, k, flat: y, L } = c, share = L.lit, r = (i) => chance(k * 3.7 + i, 41), X = x0 + long, w = 14 + 5 * r(1), gap = r(2) < 0.35 ? 9 : 2.5, x = x0 + 1;
  c.later(({ H }) => {
    const walk = light('#a9a598'), way = light('#6b6f73');
    H.floor(x0, X, y + 0.13, F, F + 5, walk); H.wall(x0, X, y - 0.02, y + 0.13, F + 5, PALE); H.floor(x0, X, y + 0.02, F + 5, F + 16, way); for (let i = 0; i < 7; i++) H.floor(x0 + i * 6.3, x0 + i * 6.3 + 3, y + 0.05, F + 10.2, F + 10.5, WHITE);
    H.floor(x0, X, y + 0.13, F + 16, F + 18.5, walk); H.wall(x0, X, y - 0.3, y + 0.13, F + 18.5, PALE); H.floor(x0, X, y + 0.03, F - 60, F - 14, way);
    for (let i = 0; i < 5; i++) { const u = x0 + 3 + i * 8.6; if (r(20 + i) < 0.7) H.leafy(u, y + 0.13, F + 3.4, 6 + 2 * r(30 + i), k * 9 + i, pick(LEAF, r(40 + i)), 1); else { H.post(u, y, y + 6, F + 4, 0.08, METAL); H.box(u - 0.2, u + 0.4, y + 5.9, y + 6.1, F + 3.6, F + 5, METAL); if (share) H.wall(u - 0.15, u + 0.35, y + 5.75, y + 5.95, F + 5.02, LAMP, true); } }
    const at = (i) => CARS[Math.floor(r(i) * CARS.length)];
    for (let i = 0; i < 6; i++) if (r(50 + i) < 0.72) car(H, x0 + 1.2 + i * 7.1 + 1.4 * r(60 + i), F + 7, at(70 + i), false, y + 0.02);
    for (let i = 0; i < 2; i++) if (r(80 + i) < 0.55) car(H, x0 + 6 + i * 21 + 6 * r(90 + i), F + 13.6, at(95 + i), share > 0, y + 0.02);
  });
  c.later(({ H }) => house(H, x, w, 11 + 3 * r(3), 3 + Math.floor(3 * r(4)), k * 7 + 1, share, F, y + 0.13));
  c.later(({ H }) => house(H, x + w + gap, long - w - gap - 3 - 4 * r(5), 10 + 4 * r(6), 3 + Math.floor(3 * r(7)), k * 7 + 4, share, F, y + 0.13));
  c.later(({ H }) => {
    tower(H, x0 + 2 + 5 * r(8), 17, 14, 7 + Math.floor(3 * r(9)), k * 7 + 9, share, F - 34, y); tower(H, x0 + 27, 13, 13, 6 + Math.floor(5 * r(10)), k * 7 + 12, share, F - 38, y);
    tower(H, x0 + 4 + 8 * r(11), 20, 18, 11 + Math.floor(7 * r(12)), k * 7 + 15, share, F - 80, y); if (r(13) < 0.6) tower(H, x0 + 30, 12, 12, 15 + Math.floor(8 * r(14)), k * 7 + 17, share, F - 90, y);
  });
}
const CITY = -52; // m, where the houses of the city begin
const CARS = ['#9c3b34', '#3f5f7c', '#d5d3cb', '#2f3438', '#8a9094', '#b78f3c', '#4c6b57'].map(light);

function city(c) {
  const { H, x0, k, y: Y } = c; lamp(c, x0 + 2, -2.3, 4);
  for (let i = 0; i < 1; i++) { // a tree or a bush on the lawn
    const seed = k * 23 + i * 7, x = x0 + (i + 0.2 + 0.6 * chance(seed, 1)) * 8, z = -6.5 - 6.9 * chance(seed, 2), kind = chance(seed, 3), tall = 1.8 - 0.32 * z + 1.5 * chance(seed, 4);
    if (kind < 0.42) { H.leafy(x, Y(x, z), z, tall, seed, pick(LEAF, chance(seed, 6))); c.shadow(x, z, tall, tall * 0.28, 0.45); } else if (kind < 0.8) { H.bush(x, Y(x, z), z, 0.32 + 0.2 * chance(seed, 5), seed, light('#4f6b3a')); c.shadow(x, z, 0.6, 0.5, 0.4); }
  }
  const set = wrap(k, 4), x = x0 + 4.4;
  if (set === 0) bench(c, x, -3.9); else if (set === 2) { const y = Y(x, -4); H.box(x, x + 0.34, y, y + 0.68, -4.1, -3.78, light('#4d5f55')); H.box(x - 0.03, x + 0.37, y + 0.68, y + 0.74, -4.13, -3.75, DARK); c.shadow(x + 0.2, -3.9, 0.7, 0.3, 0.4); }
  else if (set === 3) for (let i = 0; i < 16; i++) { const u = x0 + 0.4 + i * 0.32, y = Y(u, -4.95); H.lump(u, y, -4.95, 0.26 + 0.05 * chance(i, k), 0.95, times(light('#4f6b3a'), 0.85 + 0.35 * chance(i, k + 3)), 0.25, i + k); }
  else { const y = Y(x, -4.1); H.box(x, x + 2.2, y, y + 0.34, -4.25, -3.7, light('#a49c8d')); for (let i = 0; i < 22; i++) { const u = x + 0.1 + 2 * chance(i, k), z = -4.15 + 0.4 * chance(i, k + 1); H.lump(u, y + 0.38, z, 0.06 + 0.04 * chance(i, 2), 1, ['#c9503f', '#e0b13c', '#d9d4c6', '#8a5a9a', '#5f7d43', '#5f7d43'].map(light)[i % 6], 0.2, i); } }
}

/** A family house: front at depth z, 9 to 11 m wide, with a porch, shutters and a roof of tiles. */
function villa(c, x, z, seed, plain) {
  const H = new Heap(), w = 9 + 2 * chance(seed, 1), d = 7.5, two = chance(seed, 2) < 0.45, share = c.L.lit, p = ['#cdbf9f', '#b9c4c0', '#cda993', '#bfc6a4', '#d8d2c2', '#a9b7bf'].map(light)[wrap(Math.floor(seed), 6)], roof = ['#8f5442', '#5f5a63', '#7a5a45', '#4f5d63'].map(light)[wrap(Math.floor(chance(seed, 3) * 9), 4)], shut = ['#4c6b57', '#3f5f7c', '#7d4a3a', '#6d6d6a'].map(light)[wrap(Math.floor(chance(seed, 4) * 9), 4)], top = two ? 5.9 : 3.2, h = 2.8, m = -d / 2, side = times(p, 0.78);
  const on = (i) => chance(seed + i * 1.3, 77) < share, glow = times(LAMP, 0.7);
  H.box(0, w, 0, top, -d, 0, p); H.box(-0.05, w + 0.05, -2, 0.35, -d, 0.05, STONE); H.tri([0, top, -d], [0, top, 0], [0, top + h - 0.15, m], [-1, 0.1, 0], side);
  H.quad([-0.45, top - 0.35, 0.7], [w + 0.45, top - 0.35, 0.7], [w + 0.45, top + h, m], [-0.45, top + h, m], [0, 0.8, 0.6], roof); H.wall(-0.45, w + 0.45, top - 0.5, top - 0.3, 0.7, WHITE); H.quad([-0.46, top - 0.5, 0.7], [-0.46, top - 0.3, 0.7], [-0.46, top + h + 0.05, m], [-0.46, top + h - 0.2, m], [-1, 0, 0], WHITE);
  if (!plain) for (let i = 1; i < 9; i++) { const f = i / 9, y = mix(top - 0.35, top + h, f), q = mix(0.7, m, f); H.quad([-0.45, y, q + 0.012], [w + 0.45, y, q + 0.012], [w + 0.45, y + 0.06, q], [-0.45, y + 0.06, q], [0, 0.8, 0.6], times(roof, 0.72)); } // rows of tiles
  const win = (a, y, i, W = 1.2, T = 1.3) => { const o = on(i); H.wall(a - 0.09, a + W + 0.09, y - 0.09, y + T + 0.09, 0.04, WHITE); H.wall(a, a + W, y, y + T, 0.06, o ? glow : GLASS, o); H.wall(a + W / 2 - 0.035, a + W / 2 + 0.035, y, y + T, 0.08, WHITE); H.wall(a, a + W, y + T * 0.62, y + T * 0.62 + 0.05, 0.08, WHITE); H.box(a - 0.15, a + W + 0.15, y - 0.17, y - 0.09, 0, 0.16, PALE); if (plain) return; for (const u of [a - 0.48, a + W + 0.12]) { H.wall(u, u + 0.36, y - 0.05, y + T + 0.05, 0.07, shut); for (let q = 0; q < 6; q++) H.wall(u + 0.04, u + 0.32, y + 0.08 + q * 0.21, y + 0.12 + q * 0.21, 0.08, times(shut, 0.65)); } };
  const flank = (q, y, i) => { const o = on(i), f = (e, a, b, l, t, k, g) => H.quad([-e, l, a], [-e, l, b], [-e, t, b], [-e, t, a], [-1, 0.1, 0], k, g); f(0.03, q - 0.09, q + 1.09, y - 0.09, y + 1.39, times(WHITE, 0.8)); f(0.05, q, q + 1, y, y + 1.3, o ? glow : times(GLASS, 0.8), o); };
  const door = w * 0.42; win(1.1, 1.05, 1); win(door + 2.3, 1.05, 2); if (w > 10) win(w - 1.9, 1.05, 3, 0.9); if (two) for (let i = 0; i < 3; i++) win(1.1 + i * (w - 3.4) / 2, 3.85, 5 + i); for (const q of [-2.4, -5.8]) { flank(q, 1.05, 11 + q); if (two) flank(q, 3.85, 21 + q); }
  H.wall(door - 0.1, door + 1.15, 0.3, 2.65, 0.05, WHITE); H.wall(door, door + 1.05, 0.35, 2.5, 0.08, times(shut, 0.8)); H.wall(door + 0.25, door + 0.8, 1.7, 2.25, 0.1, share ? glow : GLASS, share > 0); // the door, with a porch and steps
  H.box(door - 0.7, door + 1.75, 0, 0.32, 0, 1.6, STONE); H.box(door - 0.4, door + 1.45, -0.1, 0.16, 1.6, 2.0, STONE); for (const u of [door - 0.6, door + 1.6]) H.box(u, u + 0.1, 0.3, 2.75, 1.4, 1.5, WHITE); H.quad([door - 0.85, 2.7, 1.75], [door + 1.9, 2.7, 1.75], [door + 1.9, 3.15, 0], [door - 0.85, 3.15, 0], [0, 0.9, 0.4], roof); H.wall(door - 0.85, door + 1.9, 2.55, 2.72, 1.75, WHITE);
  H.box(w * 0.74, w * 0.74 + 0.8, top + 0.9, top + h + 0.9, m - 0.1, m + 0.7, light('#8a5a48')); H.box(w * 0.74 - 0.07, w * 0.74 + 0.87, top + h + 0.9, top + h + 1.02, m - 0.17, m + 0.77, STONE);
  const y = Math.min(c.y(x, z), c.y(x + w, z)) + 0.05; c.H.add(H, x, y, z); return [w, y];
}

function suburb(c) {
  const { H, x0, k, y: Y } = c;
  if (wrap(k, 4) !== 2) for (let i = 0; i < 27; i++) { const x = x0 + i * 0.296, g = Y(x, -2.6); H.box(x, x + 0.1, g - 0.05, g + 0.72, -2.62, -2.6, WHITE); if (i % 3 === 0) for (const h of [0.2, 0.52]) H.quad([x, g + h, -2.63], [x + 0.888, Y(x + 0.888, -2.6) + h, -2.63], [x + 0.888, Y(x + 0.888, -2.6) + h + 0.07, -2.63], [x, g + h + 0.07, -2.63], [0, 0.1, 1], times(WHITE, 0.85)); }
  else { const x = x0 + 1.6; H.bush(x, Y(x, -2.7), -2.7, 0.4, k, light('#4f6b3a')); H.bush(x + 3, Y(x + 3, -2.8), -2.8, 0.34, k + 5, light('#5b7a40')); }
  if (wrap(k, 3) === 1) lamp(c, x0 + 5.9, -2.1, 3.6);
  for (let i = 0; i < 2; i++) { // the garden
    const seed = k * 19 + i * 5, x = x0 + 8 * chance(seed, 1), z = -4 - 6.5 * chance(seed, 2), kind = chance(seed, 3), tall = 1.6 - 0.3 * z + chance(seed, 4);
    if (kind < 0.45) { H.leafy(x, Y(x, z), z, tall, seed, pick(LEAF, chance(seed, 6))); c.shadow(x, z, tall, tall * 0.28, 0.45); } else if (kind < 0.8) { H.bush(x, Y(x, z), z, 0.4 + 0.2 * chance(seed, 5), seed, light('#4f6b3a')); c.shadow(x, z, 0.6, 0.5, 0.4); }
    else for (let j = 0; j < 16; j++) { const u = x + 1.6 * chance(j, seed), v = z + 0.7 * chance(j, seed + 1); H.lump(u, Y(u, v) + 0.12, v, 0.08 + 0.05 * chance(j, 2), 1, ['#c9503f', '#e0b13c', '#d9d4c6', '#8a5a9a', '#5f7d43', '#5f7d43'].map(light)[j % 6], 0.2, j); }
  }
  low(c, 26);
}
/** Gardens with houses, a street behind them with cars, and the houses on its other side. */
const gardens = {
  mid(c) {
    const { x0, long, k, y: Y } = c, n = 3, lot = long / n;
    for (let i = 0; i < n; i++) c.later((q) => {
      const { H } = q;
      const x = x0 + i * lot + 1.2, seed = k * 3 + i, [w] = villa(q, x, -19 - 2 * chance(seed, 5), seed, false), g = x + w + 0.5; // a drive with a car, and a path to the door
      const strip = (u, U, z, Z, p) => { for (let q = 0; q < 4; q++) { const [a, b] = [mix(z, Z, q / 4), mix(z, Z, (q + 1) / 4)]; H.quad([u, Y(u, a) + 0.04, a], [U, Y(U, a) + 0.04, a], [U, Y(U, b) + 0.04, b], [u, Y(u, b) + 0.04, b], [0, 1, 0], p); } }; strip(x + w * 0.42, x + w * 0.42 + 1.1, -17.5, -12.6, light('#a9a598'));
      if (chance(seed, 7) < 0.6) car(H, g - 1.6, -17, CARS[Math.floor(chance(seed, 8) * CARS.length)], false, Y(g, -18) + 0.05);
      H.leafy(x + w + 1.6, Y(x + w, -27), -27, 7 + 2 * chance(seed, 9), seed * 7, pick(LEAF, chance(seed, 6)));
      villa(q, x + 2, -52, seed + 50, true); if (chance(seed, 10) < 0.7) H.leafy(x - 0.5, Y(x, -47), -47, 7 + 2 * chance(seed, 11), seed, pick(LEAF, chance(seed, 12)), 1);
      villa(q, x - 1, -84, seed + 90, true);
    });
    c.later((q) => { woods(q, 26, -31, -35, 0.25, 0.8, 5, 4); woods(q, 40, -92, -112, 0.4, 0.8, 7, 5); });
    c.later(({ H }) => { for (let i = 0; i < 4; i++) { const u = x0 + i * long / 4, U = u + long / 4, h = Y(u, -40) + 0.12, g = Y(U, -40) + 0.12; H.quad([u, h, -36], [U, g, -36], [U, g, -43], [u, h, -43], [0, 1, 0], light('#6b6f73')); if (chance(k, i) < 0.5) car(H, u + 2, -37.5, CARS[Math.floor(chance(k, i + 9) * CARS.length)], c.L.lit > 0, h); } });
  },
  far(c) { for (let i = 0; i < 4; i++) c.later((q) => woods({ ...q, k: q.k + i * 0.37 }, 100, -115, -520, 0.4, 0.65, 7, 6)); },
};

function works(c) {
  const { H, x0, k, y: Y } = c, set = wrap(k, 3);
  for (let i = 0; i < 4; i++) { // the fence of the site
    const a = x0 + i * 2, y = Math.min(Y(a, -4.9), Y(a + 2, -4.9)), p = times(light(i & 1 ? '#8aa0a8' : '#97a9ae'), 0.9); H.wall(a, a + 1.97, y - 0.2, y + 1.75, -4.9, p); for (let u = 0.2; u < 1.9; u += 0.3) H.wall(a + u, a + u + 0.05, y, y + 1.7, -4.88, times(p, 0.8)); H.post(a, y - 0.2, y + 1.9, -4.86, 0.035, METAL);
  }
  const x = x0 + 4, y = Y(x, -3.4);
  if (set === 0) { for (const [u, r] of [[0, 1.1], [0.9, 0.8], [-0.9, 0.7]]) H.lump(x + u, y - 0.15, -3.5, r, 0.85, times(light('#a98d63'), 0.9 + 0.2 * chance(k, u + 3)), 0.25, k * 3 + u, false, 12, 7); c.shadow(x, -3.5, 0.9, 1.3, 0.4); }
  else if (set === 1) for (let i = 0; i < 6; i++) { const row = i < 3 ? 0 : i < 5 ? 1 : 2, q = -3.9 + (i < 3 ? i : i < 5 ? i - 2.5 : 1) * 0.42, h = y + 0.2 + row * 0.36; H.pipe(x - 1.5, x + 1.5, h, q, 0.2, light('#a8a59c')); } // pipes for under the road
  else for (let j = 0; j < 3; j++) { const u = x - 2, h = Y(u + 1, -3.2) + j * 0.32; H.box(u, u + 2.4 - j * 0.4, h, h + 0.28, -3.9, -3, light('#b7ad98')); H.box(u + 3.2, u + 4.4 - j * 0.2, h, h + 0.28, -3.8, -2.9, light('#a36a4c')); }
  if (wrap(k, 4) === 1) digger(c, x0 + 1.5, -8.6); else if (wrap(k, 4) === 3) { H.lump(x, Y(x, -8) - 0.3, -8.2, 2.3, 0.95, light('#8f6f4e'), 0.22, k, false, 14, 8); H.lump(x + 2, Y(x, -8) - 0.3, -8.6, 1.7, 0.95, light('#866646'), 0.22, k + 3, false, 14, 8); } // behind the fence
  for (let i = 0; i < 4; i++) {
    const x = x0 + 0.6 + i * 2, y = Y(x, -1.7);
    if (chance(k * 5 + i, 4) < 0.45) { H.box(x - 0.15, x + 0.15, y - 0.02, y + 0.03, -1.85, -1.55, light('#c65c2c')); H.cone(x, y, -1.7, 0.11, 0.46, light('#d8622c')); H.cone(x, y + 0.2, -1.7, 0.078, 0.2, WHITE, 0.4); }
    else { for (const u of [0.1, 1.2]) H.box(x + u, x + u + 0.05, y - 0.05, y + 0.8, -1.74, -1.7, METAL); for (let s = 0; s < 6; s++) H.wall(x + s * 0.225, x + (s + 1) * 0.225, y + 0.55, y + 0.78, -1.68, s & 1 ? WHITE : RED); if (c.L.lit) { H.lump(x + 0.12, y + 0.86, -1.7, 0.06, 1, [1, 0.45, 0.08], 0, 1, true); c.pool(x + 0.12, -1.7, 0.9); } }
  }
  low(c, 12);
}

/** An excavator, 8 m long with its arm. x: its rear end, z: its near side. */
function digger(c, x, z) {
  const H = new Heap(), G = YELLOW, D = times(DARK, 0.8), back = -2.3, plate = (points, z0, z1, p) => { const m = points.reduce((s, q) => [s[0] + q[0] / points.length, s[1] + q[1] / points.length], [0, 0]); points.forEach((a, i) => { const b = points[(i + 1) % points.length], n = [a[1] - b[1], b[0] - a[0], 0], l = Math.hypot(...n) || 1; H.tri([...m, z1], [...a, z1], [...b, z1], [0, 0.2, 0.98], p); H.quad([...a, z1], [...b, z1], [...b, z0], [...a, z0], n.map((v) => v / l), times(p, 0.85)); }); }; // points go clockwise from below on the left
  for (const q of [0, back + 0.6]) { plate([[0.3, 0], [0, 0.4], [0.3, 0.8], [3.5, 0.8], [3.8, 0.4], [3.5, 0]], q - 0.55, q, D); for (let i = 0; i < 5; i++) H.pipe(0.45 + i * 0.7, 0.75 + i * 0.7, 0.36, q + 0.01, 0.02, METAL); }
  H.box(1.2, 2.6, 0.75, 1.0, back + 0.5, -0.4, D); plate([[0.1, 1.0], [-0.1, 1.5], [0.1, 2.1], [1.7, 2.15], [1.9, 1.0]], back + 0.15, -0.15, G); H.wall(0.3, 1.5, 1.25, 1.3, -0.13, D); H.wall(0.3, 1.5, 1.4, 1.45, -0.13, D); H.post(0.5, 2.1, 2.6, -1.0, 0.05, D);
  plate([[1.9, 1.0], [1.8, 2.95], [3.1, 2.95], [3.4, 2.0], [3.4, 1.0]], -1.25, -0.12, G); plate([[1.98, 1.95], [1.92, 2.8], [3.0, 2.8], [3.25, 2.0]], -0.12, -0.10, GLASS); H.wall(2.55, 2.62, 1.95, 2.8, -0.09, G); H.box(1.7, 3.2, 2.95, 3.05, -1.3, -0.08, D);
  plate([[2.9, 1.2], [3.7, 3.3], [4.9, 4.5], [5.3, 4.35], [4.2, 2.9], [3.5, 1.2]], -1.75, -1.45, G); plate([[4.75, 4.6], [5.15, 4.95], [6.9, 2.2], [6.5, 1.95]], -1.72, -1.48, times(G, 0.95)); H.bar([3.6, 1.7, -1.4], [4.5, 3.5, -1.4], 0.06, METAL); H.bar([4.4, 4.5, -1.4], [5.2, 4.8, -1.4], 0.05, METAL);
  plate([[6.0, 0.95], [6.35, 2.1], [7.0, 2.2], [7.15, 1.5], [6.7, 0.8]], -2.05, -1.15, D); c.H.add(H, x, Math.max(c.y(x, z), c.y(x + 3.8, z)) - 0.05, z);
}

/**
 * The places. side: pattern of the ground beside the road; cuts: depths at which the land near the road is sampled, m, from behind to the road;
 * lie(x, z): height there over the lie of the road, m; put(c): what stands there. Farther than 14 m behind the road:
 * out: from where to where the land leaves the lie of the road and becomes that of the country, m; drop: how far that lies below the lowest road, m; roll: how high its hills are, m;
 * mid(c), far(c): what stands up to 112 m, and beyond, in steps given to c.later; long: length of a piece of mid, m; sky: what the painted distance shows.
 */
export const PLACES = {
  hills: { side: 'meadow', cuts: OPEN, lie: wild(0.55), out: [6, 80], drop: 3, roll: 34, sky: 0, ...wood(0.85, 0.38, 5, 6), put(c) { stand(c, 1, 1); grow(c, 3, 0.5, 0.25, { low: 1.6, more: 1.4, share: 1 }); low(c); } },
  park: { side: 'meadow', cuts: OPEN, lie: wild(0.25), out: [6, 40], drop: 0.5, roll: 12, sky: 0, ...wood(0.12, 0.24, 6, 5), put(c) { if (chance(c.k, 3) < 0.4) stand(c, 1, 0.12, 0.8); grow(c, 2, 0.25, 0.5, { low: 2.2, more: 1.2, share: 0.12 }); low(c); if (wrap(c.k, 3) === 1) lamp(c, c.x0 + 1.2, -1.9, 3.2); if (wrap(c.k, 4) === 2) bench(c, c.x0 + 5, -2.4); } },
  mountains: { side: 'meadow', cuts: OPEN, lie: wild(0.6), out: [6, 90], drop: 6, roll: 36, sky: 1, ...wood(1, 0.45, 6, 8), put(c) { stand(c, 1, 1); grow(c, 4, 0.35, 0.15, { low: 1.6, more: 1.6, share: 1 }); low(c, 60); } },
  forest: { side: 'meadow', cuts: OPEN, lie: wild(0.45), out: [6, 80], drop: 3, roll: 30, sky: 2, ...wood(0.8, 0.95, 8, 8), put(c) { stand(c, 4, 0.8, 1.6, -4.4); grow(c, 4, 0.4, 0.35, { low: 1.8, more: 1.2, share: 0.8 }); low(c, 60); } },
  suburb: { side: 'meadow', cuts: OPEN, lie: wild(0.1), out: [6, 60], drop: 0.5, roll: 26, sky: 0, ...gardens, put: suburb },
  city: { side: 'street', cuts: [-14, -12, -10, -8, -6, -4.6, -3.4, -1.56, -1.52], lie: (x, z) => (z < -1.54 ? 0.13 : 0) + (z < -4.6 ? 0.12 * lumps(x * 0.4, z * 0.4) : 0), out: [6, 24], drop: 0, roll: 0, sky: 3, long: 44, put: city, mid(c) { c.later((q) => woods(q, 12, -15, -31, 0.1, 0.6, 5, 4)); streets(c, CITY); } },
  works: { side: 'dirt', cuts: [-14, -10, -7, -4.9, -4, -3.1, -2.3, -1.75], lie: wild(0.12), out: [6, 24], drop: 0, roll: 0, sky: 3, long: 44, put: works, mid(c) { c.later((q) => woods(q, 12, -15, -31, 0.1, 0.6, 5, 4)); streets(c, CITY); } },
};
