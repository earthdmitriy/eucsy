import { BONES, bone, CHASSIS, COUNT, WHEEL } from './body.js';
import { clamp, rise } from './mesh.js';
import { SHELL } from './wheel.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], long = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const half = (a, b) => unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
/** Three axes of a part that lies along a: ahead, along, to the side. */
const frame = (a, side = [0, 0, 1]) => { const d = dot(side, a), s = unit([side[0] - a[0] * d, side[1] - a[1] * d, side[2] - a[2] * d]); return [cross(a, s), a, s]; };
const UP = frame([0, 1, 0]), FEET = SHELL + 0.068; // m from the middle to the middle of a foot
const BACK = [0.27, 0.31, 0.42]; // hips, belly and chest as shares of the trunk

/**
 * Hangs the drawn body on the bodies of the simulation: one matrix of 3 x 4 numbers for each bone. The simulation knows no sideways,
 * so knees and elbows get some here. What else is only seen and not ridden: the back and the neck bend, and the arms hang lower.
 */
export class Pose {
  constructor() { this.m = new Float32Array(COUNT * 12); this.off = 0; } // off: 0 on the wheel .. 1 on foot

  /** Bone b: the point from with the axes rest goes to the point to with the axes now, stretched along itself. */
  #set(b, rest, from, now, to, stretch = 1) {
    const { m } = this;
    for (let r = 0; r < 3; r++) {
      const at = b * 12 + r * 4;
      let shift = to[r];
      for (let k = 0; k < 3; k++) { const v = now[0][r] * rest[0][k] + stretch * now[1][r] * rest[1][k] + now[2][r] * rest[2][k]; m[at + k] = v; shift -= v * from[k]; }
      m[at + 3] = shift;
    }
  }

  /** sim: the ride; B: the body from grow(); dt: s since the last picture. */
  update(sim, B, dt = 0) {
    const R = sim.rider, L = B.len, end = (b, at) => { const p = b.toWorld(0, at); return [p.x, p.y]; };
    this.off = clamp(this.off + (sim.fallen ? dt : -dt) * 3, 0, 1);
    const hip = end(R.torso, R.torso.lo), tilt = -R.torso.a, bent = clamp(tilt + (R.legs[0].thigh.a + R.legs[1].thigh.a) / 2, 0, 1.7);
    // The back: hips tilt less than the chest. Both ends stay where the simulation has them.
    const e = 0.3 * rise(0.15, 1.5, bent) * (0.7 + 0.3 * tilt), raw = [tilt - e * 1.25, tilt - e * 0.15, tilt + e * 0.95], pts = [[0, 0]];
    raw.forEach((a, i) => pts.push([pts[i][0] + Math.sin(a) * BACK[i], pts[i][1] + Math.cos(a) * BACK[i]]));
    const [ex, ey] = pts[3], k = L.torso / Math.hypot(ex, ey), turn = Math.atan2(ex, ey) - tilt, c = Math.cos(turn), s = Math.sin(turn);
    const at = pts.map(([x, y]) => [hip[0] + k * (x * c - y * s), hip[1] + k * (x * s + y * c)]), lean = raw.map((a) => a - turn), up = (a) => [Math.sin(a), Math.cos(a), 0], back = lean.map((a) => frame(up(a)));
    BACK.forEach((part, i) => this.#set(i, UP, [0, BACK.slice(0, i).reduce((a, b) => a + b, 0) * L.torso, 0], back[i], [...at[i], 0], k / L.torso));

    // The neck leans half way between back and head, and the head keeps looking ahead.
    const face = clamp(-R.head.a * 0.6, -0.35, 0.4), neck = lean[2] * 0.52 + face * 0.48, low = L.torso * 0.96, tall = B.nape - low, base = [at[3][0] - Math.sin(lean[2]) * (L.torso - low), at[3][1] - Math.cos(lean[2]) * (L.torso - low)];
    this.#set(BONES.indexOf('neck'), UP, [0, low, 0], frame(up(neck)), [...base, 0]);
    this.#set(BONES.indexOf('head'), UP, [0, B.nape, 0], frame(up(face)), [base[0] + Math.sin(neck) * tall, base[1] + Math.cos(neck) * tall, 0]);

    const feet = FEET + (B.hz * 0.9 - FEET) * this.off;
    R.legs.forEach((l, i) => {
      const side = i ? 1 : -1, b = (n) => bone(n, i), H = [...hip, side * B.hz * 1.02], K = [...end(l.thigh, l.thigh.lo), side * (feet + 0.012 + 0.012 * B.f)], A = [...end(l.shin, l.shin.lo), side * feet];
      const t = sub(H, K), q = sub(K, A), thigh = frame(unit(t)), shin = frame(unit(q)), knee = [0, -L.thigh, side * B.hz], ankle = [0, -L.thigh - L.shin, side * B.hz];
      this.#set(b('thigh'), UP, knee, thigh, K, long(t) / L.thigh); this.#set(b('shin'), UP, ankle, shin, A, long(q) / L.shin);
      this.#set(b('kneeJ'), UP, knee, frame(half(thigh[1], shin[1])), K); this.#set(b('hipJ'), UP, [0, 0, side * B.hz], frame(half(thigh[1], back[0][1])), H);
      this.#set(b('foot'), UP, ankle, frame([-Math.sin(l.foot.a), Math.cos(l.foot.a), 0]), A);
    });

    // The arms start where the shoulders have moved to with the back.
    const rise0 = B.sy - (1 - BACK[2]) * L.torso, shoulder = [at[2][0] + Math.sin(lean[2]) * rise0, at[2][1] + Math.cos(lean[2]) * rise0];
    R.arms.forEach((arm, i) => {
      const side = i ? 1 : -1, b = (n) => bone(n, i), Q = B.arm(side), from = end(arm.upper, arm.upper.lo), a = arm.upper.a, f = arm.fore.a, held = i && sim.holding;
      // Straight ahead, as the simulation holds them, they look like a sleepwalker's. Swinging or holding on, they stay as they are.
      const ease = held ? 0 : 0.42 * (1 - rise(1.5, 2.2, Math.abs(a))), a1 = a * (1 - ease) - 0.1 * ease * Math.min(1, Math.max(0, a) * 2), f1 = f - (a - a1) * 0.55;
      const out = held ? 0 : 0.21 + 0.05 * B.m + 0.13 * B.f + 0.5 * ease * rise(0.3, 1.1, a), flat = Math.cos(out * 0.7), wide = B.sz + out * L.upper;
      const S = [...shoulder, side * B.sz], E = [shoulder[0] + Math.sin(a1) * L.upper * flat, shoulder[1] - Math.cos(a1) * L.upper * flat, side * (held ? B.sz * 0.75 : wide)];
      let H = [E[0] + Math.sin(f1) * L.fore, E[1] - Math.cos(f1) * L.fore, side * (B.sz + out * L.upper * 0.8)];
      if (held) { const h = end(arm.fore, arm.fore.hi); H = [h[0], h[1], 0.03]; E[0] += end(arm.fore, arm.fore.lo)[0] - from[0] - Math.sin(a) * L.upper; }
      const u = sub(E, S), w = sub(H, E), upper = frame(unit(u)), fore = frame(unit(w)), rest = frame(Q.a), along = (d) => [0, 1, 2].map((j) => Q.A[j] + Q.a[j] * d);
      this.#set(b('upper'), rest, Q.A, upper, S, long(u) / L.upper); this.#set(b('fore'), rest, along(L.upper), fore, E, long(w) / L.fore); this.#set(b('elbowJ'), rest, along(L.upper), frame(half(upper[1], fore[1])), E);
      this.#set(b('hand'), rest, along(L.upper + L.fore * 0.72), frame(unit([fore[1][0] + 0.1, fore[1][1] + 0.05, fore[1][2]])), [0, 1, 2].map((j) => E[j] + w[j] * 0.72));
      // The shoulder itself turns half as far as the arm.
      const C = back[2], own = C.map((v) => dot(upper[1], v)), mid = half(own, rest[1]);
      this.#set(b('shoulderJ'), rest, Q.A, frame(unit([0, 1, 2].map((r) => C[0][r] * mid[0] + C[1][r] * mid[1] + C[2][r] * mid[2])), C[2]), S);
    });

    for (const [n, body] of [[WHEEL, sim.wheel], [CHASSIS, sim.chassis]]) {
      const x = Math.cos(body.a), y = Math.sin(body.a);
      this.#set(n, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0, 0, 0], [[x, y, 0], [-y, x, 0], [0, 0, 1]], [body.x, body.y, 0]);
    }
    return this.m;
  }

  /** Where a point of the resting body is now, if bone b carries it. */
  carry(b, [x, y, z]) { const { m } = this, a = b * 12; return [0, 4, 8].map((r) => m[a + r] * x + m[a + r + 1] * y + m[a + r + 2] * z + m[a + r + 3]); }
}
