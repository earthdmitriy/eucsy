import { Body } from '../physics/body.js';
import { Pin, RailRow } from '../physics/constraints.js';

const STOP_K = 300000, STOP_C = 1500;

/**
 * Where the axle may travel inside the body, as a path p(s). s is compression along the
 * path: 0 = fully extended, travel = bottomed out. Coordinates are relative to the
 * axle position at 30% sag, x forward, y up.
 *
 * `turn` is how far the axle turns inside the body per metre of travel. On a single
 * lever the axle is clamped to the lever and turns with it; sliders and four-bar links
 * keep it parallel to the body.
 */
export function suspensionPath(type, travel, R = 0.25, top = 0.46) {
  const sag = travel * 0.3;
  if (type === 'linear' || type === 'rigid') {
    return {
      sag, turn: 0, pivot: null,
      locate: (x, y) => ({ s: y + sag, err: x, nx: 1, ny: 0, tx: 0, ty: 1 }),
      at: (s) => ({ x: 0, y: s - sag }),
      leverage: () => 1, progress: (s) => s, shock: () => null,
    };
  }
  const side = type === 'leading' ? -1 : 1;       // +1: pivot ahead of the axle
  const L = Math.max((type === 'fourbar' ? 0.88 : 0.76) * R, travel / 0.85); // levers scale with the wheel
  const a0 = 0.25;                                // lever drop at sag, rad
  const px = side * L * Math.cos(a0), py = L * Math.sin(a0);
  const at = (s) => { const a = a0 - (s - sag) / L; return { x: px - side * L * Math.cos(a), y: py - L * Math.sin(a) }; };
  // Shock runs from the lever up to the shell; its geometry sets the leverage curve.
  const mount = { x: px - side * 0.03, y: 0.67 * top };
  const lug = (s) => { const p = at(s); return { x: px + 0.75 * (p.x - px), y: py + 0.75 * (p.y - py) }; };
  const len = (s) => { const q = lug(s); return Math.hypot(mount.x - q.x, mount.y - q.y); };
  const ratio = (s) => (len(s - 1e-4) - len(s + 1e-4)) / 2e-4;
  const r0 = ratio(sag), l0 = len(sag);
  return {
    sag, turn: type === 'fourbar' ? 0 : -side / L, pivot: { x: px, y: py }, at,
    locate(x, y) {
      const dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
      const nx = dx / d, ny = dy / d;
      const a = Math.atan2(-ny, -side * nx);
      return { s: sag + (a0 - a) * L, err: d - L, nx, ny, tx: side * ny, ty: -side * nx };
    },
    leverage: (s) => ratio(s) / r0,
    progress: (s) => sag + (l0 - len(s)) / r0,    // shock stroke, scaled to wheel travel at sag
    shock: (s) => ({ a: lug(s), b: mount }),
  };
}

/**
 * Joins wheel and chassis. Spring and damper are explicit forces, the path is a hard constraint.
 *
 * `axle` is the body the motor pushes against. On a single lever it is a rigid body of its
 * own (lever + axle + motor stator), pinned to the shell at the pivot and to the wheel at
 * the hub, so motor torque works the suspension and bumps turn the axle, with no extra
 * terms. Otherwise the axle cannot turn in the shell, and the chassis itself takes the torque.
 */
export class Suspension {
  constructor(chassis, wheel, cfg, { comY, top }, R, world) {
    Object.assign(this, { chassis, wheel, cfg, comY });
    this.path = suspensionPath(cfg.type, cfg.travel, R, top);
    this.axle = chassis;
    this.pins = null;
    if (this.path.turn) {
      const { pivot: P } = this.path, m = cfg.leverMass;
      wheel.m -= m; wheel.im = 1 / wheel.m; // the stator is part of the quoted wheel mass
      this.axle = new Body('lever', m, cfg.leverInertia, wheel.x, wheel.y);
      world.bodies.push(this.axle);
      this.pins = [new Pin(chassis, P.x, P.y - comY, this.axle, P.x, P.y), new Pin(this.axle, 0, 0, wheel, 0, 0)];
    }
    this.rail = new RailRow(chassis, wheel);
    this.lock = new RailRow(chassis, wheel);
    this.s = this.path.sag; this.v = 0;
  }

  pre(dt) {
    const { chassis: B, wheel: W, path } = this;
    const dx = W.x - B.x, dy = W.y - B.y;
    const q = path.locate(B.c * dx + B.s * dy, -B.s * dx + B.c * dy + this.comY);
    const w = (x, y) => [B.c * x - B.s * y, B.s * x + B.c * y];
    const [nx, ny] = w(q.nx, q.ny), [tx, ty] = w(q.tx, q.ty);
    this.s = q.s;
    if (this.pins) for (const p of this.pins) p.pre(dt);
    else this.rail.prepare(dt, q.err, nx, ny, dx, dy, 0, 0);
    if (this.cfg.type === 'rigid') {
      this.lock.prepare(dt, q.s - path.sag, tx, ty, dx, dy, 0, 0);
      this.v = 0;
      return;
    }
    this.v = (W.vx - B.vx + B.w * dy) * tx + (W.vy - B.vy - B.w * dx) * ty;
    const { stiffness: k, damping: c, travel } = this.cfg;
    const lev = path.leverage(q.s);
    let f = -lev * k * path.progress(q.s) - lev * lev * c * (this.v > 0 ? 0.8 : 1.4) * this.v;
    if (q.s > travel) f -= Math.max(0, STOP_K * (q.s - travel) + STOP_C * this.v);
    if (q.s < 0) f += Math.max(0, -STOP_K * q.s - STOP_C * this.v);
    const p = f * dt;
    W.impulse(p * tx, p * ty, 0, 0);
    B.impulse(-p * tx, -p * ty, dx, dy);
  }

  /** Axle angle inside the shell, rad. Zero at 30% sag, always zero without a single lever. */
  get axleAngle() { return this.axle.a - this.chassis.a; }

  solve() {
    if (this.pins) { for (const p of this.pins) p.solve(); return; }
    this.rail.solve();
    if (this.cfg.type === 'rigid') this.lock.solve();
  }
}
