import { Contact } from './constraints.js';
import { GROUND } from './body.js';

const BITE = 0.03; // s in which a tyre gets its grip back

/**
 * Contacts between one circle on a body and the terrain polyline.
 * A vertex only counts when the centre lies outside the span of both neighbouring
 * segments, so a wheel rolls over the joints of a flat polyline without feeling them.
 */
export class CircleGround {
  constructor(body, lx, ly, r, mat = {}) {
    Object.assign(this, { body, lx, ly, r, mat });
    this.pool = [];
    this.live = [];
    this.load = this.bite = 0; // N on the tyre now, and N its tread has got a hold for
    this.sunk = 0; // m the ground gives way under it
  }

  collide(terrain, dt) {
    const b = this.body;
    const cx = b.x + b.c * this.lx - b.s * this.ly;
    const cy = b.y + b.s * this.lx + b.c * this.ly + this.sunk;
    const prev = this.live;
    // Tread needs a moment under load to get a hold, but lets go at once. So a wheel that skips over stones has less
    // grip than its average load would give: more so at speed, less with a suspension or a fat tyre to keep it down.
    this.load = prev.reduce((s, c) => s + c.N.j, 0) / dt;
    this.bite = this.load < this.bite ? this.load : this.bite + (this.load - this.bite) * dt / BITE;
    this.live = [];
    if (cy - this.r > terrain.maxHeight(cx - this.r, cx + this.r)) { this.#release(prev); return this.live; }

    let before = false; // centre lies past the end of the previous segment
    terrain.forSegments(cx - this.r, cx + this.r, (x0, y0, x1, y1, surface) => {
      const ex = x1 - x0, ey = y1 - y0, len = Math.hypot(ex, ey);
      const ux = ex / len, uy = ey / len;
      const t = (cx - x0) * ux + (cy - y0) * uy;
      if (t >= 0 && t <= len) {
        const d = (cx - x0) * -uy + (cy - y0) * ux; // signed, positive above ground
        if (d < this.r && d > -0.3) this.#add(prev, dt, x0, this.r - d, -uy, ux, cx, cy, surface);
        before = false;
      } else if (t < 0) {
        if (before) {
          const dx = cx - x0, dy = cy - y0, d = Math.hypot(dx, dy);
          if (d < this.r && d > 1e-6 && dy > 0) this.#add(prev, dt, x0 + 0.5e-4, this.r - d, dx / d, dy / d, cx, cy, surface);
        }
        before = false;
      } else before = true;
    });
    this.#release(prev);
    return this.live;
  }

  #add(prev, dt, key, depth, nx, ny, cx, cy, surface) {
    let i = prev.findIndex((c) => c && Math.abs(c.key - key) < 1e-5);
    let c;
    if (i >= 0) { c = prev[i]; prev[i] = null; } else {
      c = this.pool.pop() ?? new Contact(GROUND, this.body);
      // Carry load over from the segment just left, so rolling stays smooth.
      i = prev.findIndex((p) => p && p.N.nx * nx + p.N.ny * ny > 0.98);
      if (i >= 0) { c.N.j = prev[i].N.j; c.T.j = prev[i].T.j; c.jr = prev[i].jr; prev[i].reset(); this.pool.push(prev[i]); prev[i] = null; }
    }
    c.key = key;
    const px = cx - nx * (this.r - depth), py = cy - this.sunk - ny * (this.r - depth);
    c.px = px; c.py = py; c.surface = surface;
    const m = this.mat;
    const edge = m.wheel && ny < 0.9 ? m.edge ?? 1 : 1; // a fat tyre wraps around a sharp edge instead of climbing it at once
    c.prepare(dt, depth, nx, ny, 0, 0, px - this.body.x, py - this.body.y, {
      k: (m.k ?? 60000) * edge, c: (m.c ?? 400) * edge,
      mu: m.wheel ? surface.mu * this.hold : m.mu ?? 0.6,
      roll: m.wheel ? surface.roll * this.r * (surface.roll > 0.03 ? m.float ?? 1 : 1) : 0,
    });
    this.live.push(c);
  }

  /** Share of the grip that is there, 0..1: all of it on smooth ground. */
  get hold() { return this.load > 1 ? this.bite / this.load : 1; }

  #release(list) {
    for (const c of list) if (c) { c.reset(); this.pool.push(c); }
  }

  /** Speed of the tread against the ground where it touches, m/s; positive when it turns faster than it rolls. Along the slope, and with the tyre squashed. */
  get slip() {
    let sum = 0, load = 0;
    for (const c of this.live) { sum += c.N.j * c.T.vel(); load += c.N.j; }
    return load > 0 ? sum / load : 0;
  }

  get force() { return this.live.reduce((s, c) => s + c.normalForce, 0); }
}
