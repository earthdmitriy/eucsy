/** Fixed-step world: forces, then constraint impulses, then positions. */
export class World {
  constructor({ gravity = 9.81, iterations = 20 } = {}) {
    this.gravity = gravity;
    this.iterations = iterations;
    this.bodies = [];
    this.constraints = []; // objects with pre(dt) and solve()
    this.collectors = [];  // (dt) => constraints that exist for this step only
  }

  step(dt) {
    const g = this.gravity * dt;
    for (const b of this.bodies) b.vy -= g;
    for (const c of this.constraints) c.pre(dt);
    const extra = [];
    for (const collect of this.collectors) collect(dt, extra);
    for (let i = 0; i < this.iterations; i++) {
      for (const c of this.constraints) c.solve();
      for (const c of extra) c.solve();
    }
    for (const b of this.bodies) b.integrate(dt);
  }
}

/** Mass, centre of mass, momentum and angular momentum about the centre of mass. */
export function momentum(bodies) {
  let m = 0, x = 0, y = 0, px = 0, py = 0;
  for (const b of bodies) { m += b.m; x += b.m * b.x; y += b.m * b.y; px += b.m * b.vx; py += b.m * b.vy; }
  x /= m; y /= m;
  const vx = px / m, vy = py / m;
  let L = 0;
  for (const b of bodies) L += b.I * b.w + b.m * ((b.x - x) * (b.vy - vy) - (b.y - y) * (b.vx - vx));
  return { m, x, y, vx, vy, px, py, L };
}
