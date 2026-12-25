/** Rigid body in the plane. x right, y up, angle counter-clockwise, SI units. */
export class Body {
  constructor(name, m, I, x = 0, y = 0, a = 0) {
    this.name = name;
    this.m = m; this.I = I;
    this.im = m > 0 ? 1 / m : 0;
    this.ii = I > 0 ? 1 / I : 0;
    this.x = x; this.y = y; this.a = a;
    this.vx = 0; this.vy = 0; this.w = 0;
    this.c = Math.cos(a); this.s = Math.sin(a);
  }

  /** Local point to world. */
  toWorld(lx, ly) {
    return { x: this.x + this.c * lx - this.s * ly, y: this.y + this.s * lx + this.c * ly };
  }

  /** Impulse (px, py) at world offset (rx, ry) from the centre of mass. */
  impulse(px, py, rx, ry) {
    this.vx += px * this.im;
    this.vy += py * this.im;
    this.w += (rx * py - ry * px) * this.ii;
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.a += this.w * dt;
    this.c = Math.cos(this.a);
    this.s = Math.sin(this.a);
  }
}

/** Stand-in for the ground: infinite mass, never moves. */
export const GROUND = new Body('ground', 0, 0);
