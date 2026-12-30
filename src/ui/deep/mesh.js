/**
 * Turns shapes into meshes. A shape is a function that gives the distance to its surface, less than 0 inside, m.
 */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
/** 0 below a, 1 above b, smooth between. */
export const rise = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** The smaller of two, rounded over k: joins two shapes. */
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** The larger of two, rounded over k: cuts one shape with another. */
export const smax = (a, b, k) => -smin(-a, -b, k);
/** An ellipsoid at c with radii r. */
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const X = (x - cx) / rx,
    Y = (y - cy) / ry,
    Z = (z - cz) / rz,
    q = Math.sqrt(X * X + Y * Y + Z * Z);
  const g = Math.sqrt((X / rx) ** 2 + (Y / ry) ** 2 + (Z / rz) ** 2);
  return g < 1e-6 ? -Math.min(rx, ry, rz) : (q * (q - 1)) / g;
};
/** A rod from a to b that gets from radius r1 to r2. */
export const cap = (x, y, z, a, b, r1, r2) => {
  const bx = b[0] - a[0],
    by = b[1] - a[1],
    bz = b[2] - a[2],
    px = x - a[0],
    py = y - a[1],
    pz = z - a[2],
    t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(r1, r2, t);
};
/** Lumps between -1 and 1. */
export const noise = (x, y, z) => Math.sin(x * 1.7 + 3 * Math.sin(y * 0.9 + z * 1.3)) * Math.sin(y * 1.3 + 2 * Math.sin(z * 1.1 + x * 0.7)) * Math.sin(z * 1.9 + x * 0.4 + 1);

/**
 * The surface of a shape as a mesh, by surface nets. box: x, y, z from and to; h: width of the grid. Parts thinner than two steps get lost.
 */
export function mesh(sdf, box, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((box[i + 3] - box[i]) / h) + 2),
    [nx, ny, nz] = n,
    D = new Float32Array(nx * ny * nz),
    id = (i, j, l) => i + nx * (j + ny * l),
    S = 5;
  // Blocks that the surface cannot touch are filled with one value
  for (let l = 0; l < nz; l += S)
    for (let j = 0; j < ny; j += S)
      for (let i = 0; i < nx; i += S) {
        const m = sdf(box[0] + (i + 2) * h, box[1] + (j + 2) * h, box[2] + (l + 2) * h),
          far = Math.abs(m) > S * h * 1.35 + 0.006,
          l1 = Math.min(nz, l + S),
          j1 = Math.min(ny, j + S),
          i1 = Math.min(nx, i + S);
        for (let c = l; c < l1; c++) for (let b = j; b < j1; b++) for (let a = i; a < i1; a++) D[id(a, b, c)] = far ? m : sdf(box[0] + a * h, box[1] + b * h, box[2] + c * h);
      }
  const V = new Int32Array(nx * ny * nz).fill(-1),
    pos = [],
    tri = [];
  for (let l = 0; l < nz - 1; l++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let c = 0,
          X = 0,
          Y = 0,
          Z = 0;
        const at = (a, b, q) => D[id(i + a, j + b, l + q)];
        for (let e = 0; e < 12; e++) {
          const ax = e >> 2,
            u = e & 1,
            v = (e >> 1) & 1,
            A = ax == 0 ? [0, u, v] : ax == 1 ? [u, 0, v] : [u, v, 0],
            Bq = [...A];
          Bq[ax] = 1;
          const a = at(...A),
            b = at(...Bq);
          if (a < 0 === b < 0) continue;
          const t = a / (a - b);
          c++;
          X += A[0] + (ax == 0 ? t : 0);
          Y += A[1] + (ax == 1 ? t : 0);
          Z += A[2] + (ax == 2 ? t : 0);
        }
        if (c) {
          V[id(i, j, l)] = pos.length / 3;
          pos.push(box[0] + (i + X / c) * h, box[1] + (j + Y / c) * h, box[2] + (l + Z / c) * h);
        }
      }
  const quad = (a, b, c, d, f) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    f ? tri.push(a, b, c, a, c, d) : tri.push(a, c, b, a, d, c);
  };
  for (let l = 1; l < nz - 1; l++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = D[id(i, j, l)] < 0;
        if (a !== D[id(i + 1, j, l)] < 0) quad(V[id(i, j - 1, l - 1)], V[id(i, j, l - 1)], V[id(i, j, l)], V[id(i, j - 1, l)], a);
        if (a !== D[id(i, j + 1, l)] < 0) quad(V[id(i - 1, j, l - 1)], V[id(i - 1, j, l)], V[id(i, j, l)], V[id(i, j, l - 1)], a);
        if (a !== D[id(i, j, l + 1)] < 0) quad(V[id(i - 1, j - 1, l)], V[id(i, j - 1, l)], V[id(i, j, l)], V[id(i - 1, j, l)], a);
      }
  const nor = new Float32Array(pos.length),
    e = h * 0.5;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]],
      a = sdf(x + e, y, z) - sdf(x - e, y, z),
      b = sdf(x, y + e, z) - sdf(x, y - e, z),
      c = sdf(x, y, z + e) - sdf(x, y, z - e),
      L = Math.hypot(a, b, c) || 1;
    nor[i] = a / L;
    nor[i + 1] = b / L;
    nor[i + 2] = c / L;
  }
  return { pos, nor, tri };
}
