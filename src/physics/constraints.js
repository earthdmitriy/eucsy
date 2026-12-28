/**
 * Velocity constraints for a warm-started sequential-impulse solver.
 * Every constraint applies equal and opposite impulses, so internal joints and
 * muscles can never add momentum to the system.
 *
 * Springs are implicit ("soft constraints"): gamma and bias turn stiffness k and
 * damping c into a constraint that stays stable however stiff it gets.
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Pin joint: point la on A coincides with point lb on B. */
export class Pin {
  constructor(A, lax, lay, B, lbx, lby) {
    Object.assign(this, { A, B, lax, lay, lbx, lby, jx: 0, jy: 0 });
  }

  pre(dt) {
    const { A, B } = this;
    this.rax = A.c * this.lax - A.s * this.lay; this.ray = A.s * this.lax + A.c * this.lay;
    this.rbx = B.c * this.lbx - B.s * this.lby; this.rby = B.s * this.lbx + B.c * this.lby;
    const im = A.im + B.im;
    const k11 = im + A.ii * this.ray ** 2 + B.ii * this.rby ** 2;
    const k22 = im + A.ii * this.rax ** 2 + B.ii * this.rbx ** 2;
    const k12 = -A.ii * this.rax * this.ray - B.ii * this.rbx * this.rby;
    const det = 1 / (k11 * k22 - k12 * k12);
    this.i11 = k22 * det; this.i22 = k11 * det; this.i12 = -k12 * det;
    const beta = 0.2 / dt;
    this.bx = beta * (B.x + this.rbx - A.x - this.rax);
    this.by = beta * (B.y + this.rby - A.y - this.ray);
    A.impulse(-this.jx, -this.jy, this.rax, this.ray);
    B.impulse(this.jx, this.jy, this.rbx, this.rby);
  }

  solve() {
    const { A, B } = this;
    const cx = B.vx - B.w * this.rby - A.vx + A.w * this.ray + this.bx;
    const cy = B.vy + B.w * this.rbx - A.vy - A.w * this.rax + this.by;
    const px = -(this.i11 * cx + this.i12 * cy);
    const py = -(this.i12 * cx + this.i22 * cy);
    this.jx += px; this.jy += py;
    A.impulse(-px, -py, this.rax, this.ray);
    B.impulse(px, py, this.rbx, this.rby);
  }
}

/**
 * Muscle: torque-limited angular spring-damper on q = B.a - A.a.
 * With `speed` set it becomes a torque-limited velocity drive (arm swing).
 */
export class Muscle {
  constructor(A, B, { kp, kd, max, target = 0 }) {
    Object.assign(this, { A, B, kp, kd, max, target, rate: 0, gain: 1, brace: 1, speed: null, j: 0, dt: 0.001 });
  }

  pre(dt) {
    const { A, B } = this;
    this.lim = this.max * dt;
    if (this.speed !== null) {
      this.gamma = 0; this.bias = -this.speed;
    } else {
      const kp = this.kp * this.gain, kd = this.kd * this.gain * this.brace;
      this.gamma = 1 / (dt * (kd + dt * kp));
      this.bias = (B.a - A.a - this.target) * dt * kp * this.gamma - this.rate * kd / (kd + dt * kp); // damped against the speed he means to have
    }
    this.mass = 1 / (A.ii + B.ii + this.gamma);
    this.j = clamp(this.j, -this.lim, this.lim);
    A.w -= this.j * A.ii; B.w += this.j * B.ii;
    this.dt = dt;
  }

  solve() {
    const { A, B } = this;
    const old = this.j;
    const d = -this.mass * (B.w - A.w + this.bias + this.gamma * old);
    this.j = clamp(old + d, -this.lim, this.lim);
    const p = this.j - old;
    A.w -= p * A.ii; B.w += p * B.ii;
  }

  get torque() { return this.j / this.dt; }
}

/** Anatomical stop: keeps q = B.a - A.a inside [lo, hi]. */
export class AngleLimit {
  constructor(A, B, lo, hi, k = 2000, c = 20) {
    Object.assign(this, { A, B, lo, hi, k, c, j: 0, side: 0 });
  }

  pre(dt) {
    const { A, B } = this;
    const q = B.a - A.a;
    const side = q < this.lo ? 1 : q > this.hi ? -1 : 0;
    if (side !== this.side) this.j = 0;
    this.side = side;
    if (!side) return;
    const C = side > 0 ? q - this.lo : this.hi - q; // negative when violated
    this.gamma = 1 / (dt * (this.c + dt * this.k));
    this.bias = C * dt * this.k * this.gamma;
    this.mass = 1 / (A.ii + B.ii + this.gamma);
    A.w -= side * this.j * A.ii; B.w += side * this.j * B.ii;
  }

  solve() {
    if (!this.side) return;
    const { A, B, side } = this;
    const old = this.j;
    this.j = Math.max(0, old - this.mass * (side * (B.w - A.w) + this.bias + this.gamma * old));
    const p = side * (this.j - old);
    A.w -= p * A.ii; B.w += p * B.ii;
  }
}

/** Single linear row along world direction n at given offsets; base for the rows below. */
class Row {
  constructor(A, B) { this.A = A; this.B = B; this.j = 0; }

  setup(nx, ny, rax, ray, rbx, rby) {
    this.nx = nx; this.ny = ny;
    this.rax = rax; this.ray = ray; this.rbx = rbx; this.rby = rby;
    const ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx;
    this.k = this.A.im + this.B.im + this.A.ii * ca * ca + this.B.ii * cb * cb;
  }

  vel() {
    const { A, B } = this;
    return (B.vx - B.w * this.rby - A.vx + A.w * this.ray) * this.nx
         + (B.vy + B.w * this.rbx - A.vy - A.w * this.rax) * this.ny;
  }

  apply(p) {
    const px = p * this.nx, py = p * this.ny;
    this.A.impulse(-px, -py, this.rax, this.ray);
    this.B.impulse(px, py, this.rbx, this.rby);
  }
}

/** Hard row that removes an error C along n (keeps the axle on its suspension path). */
export class RailRow extends Row {
  prepare(dt, C, ...geom) {
    this.setup(...geom);
    this.bias = 0.2 * C / dt;
    this.apply(this.j);
  }

  solve() {
    const p = -(this.vel() + this.bias) / this.k;
    this.j += p;
    this.apply(p);
  }
}

/** Dry friction along n with a fixed force limit (legs squeezing the shell). `share` 0..1 scales the limit in the +n direction. */
export class GripRow extends Row {
  prepare(dt, maxForce, share, ...geom) {
    this.setup(...geom);
    this.lim = maxForce * dt;
    this.top = share * this.lim;
    this.bias = 0;
    this.j = clamp(this.j, -this.lim, this.top);
    this.apply(this.j);
  }

  solve() {
    const old = this.j;
    this.j = clamp(old - (this.vel() + this.bias) / this.k, -this.lim, this.top);
    this.apply(this.j - old);
  }

  /** Also pull an offset C along n back to zero, at `rate` per second. */
  center(C, rate) { this.bias = C * rate; }
}

/**
 * One-sided compliant contact with Coulomb friction. n points from A to B.
 * `roll` adds rolling resistance: a torque on B opposing its spin, up to roll * N.
 */
export class Contact {
  constructor(A, B) {
    this.A = A; this.B = B;
    this.N = new Row(A, B); this.T = new Row(A, B);
    this.jr = 0; this.active = false; this.key = null; this.dt = 0.001;
  }

  reset() { this.N.j = this.T.j = this.jr = 0; this.active = false; }

  prepare(dt, depth, nx, ny, rax, ray, rbx, rby, { k, c, mu, roll = 0 }) {
    this.active = true; this.dt = dt; this.mu = mu; this.roll = roll; this.depth = depth;
    this.N.setup(nx, ny, rax, ray, rbx, rby);
    this.T.setup(-ny, nx, rax, ray, rbx, rby);
    this.gamma = 1 / (dt * (c + dt * k));
    this.bias = -depth * dt * k * this.gamma;
    this.N.apply(this.N.j);
    this.T.apply(this.T.j);
    this.B.w += this.jr * this.B.ii;
  }

  solve() {
    const { N, T, B } = this;
    let old = N.j;
    N.j = Math.max(0, old - (N.vel() + this.bias + this.gamma * old) / (N.k + this.gamma));
    N.apply(N.j - old);

    const f = this.mu * N.j;
    old = T.j;
    T.j = clamp(old - T.vel() / T.k, -f, f);
    T.apply(T.j - old);

    if (this.roll > 0) {
      const r = this.roll * N.j;
      old = this.jr;
      this.jr = clamp(old - B.w / B.ii, -r, r);
      B.w += (this.jr - old) * B.ii;
    }
  }

  get normalForce() { return this.active ? this.N.j / this.dt : 0; }
  get tangentForce() { return this.active ? this.T.j / this.dt : 0; }
}
