import { momentum } from '../physics/world.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const G = 9.81;

/** Leg strength on foot, N·m per leg. Running out of these is what ends a fast run. */
const LIMIT = { ankle: 200, knee: 300, hip: 280 };
const SLOW = 0.9; // below this the runner balances instead of running, m/s

/** Coming to rest on a slope. from, full: speeds, m/s; bend: m; sink: m per slope; hold: 1/s; learn: 1/s2; most: m/s2. */
const BRACE = { from: 1.8, full: 1.1, bend: 0.1, sink: 0.25, hold: 6, learn: 5, most: 5 };

/** Gait constants, found by a search over many exits from the wheel. This set is for flat ground and moderate speed. */
const FLAT = {
  reach: 0.536,          // furthest a foot is aimed ahead of the body, m
  first: 1.11,          // the same for the first step off the wheel
  tuck: 0.252, firstT: 0.152, // first step when the feet have fallen behind: how high it is carried, m, and its time, s
  slack: 0.0567,        // how much lower than now the hip may be at touchdown, m
  swing: 0.359, swingV: 0.0266, swingMin: 0.162, // swing time, s: base, less per m/s, shortest
  lean: 0.128, leanV: 0.0387, // trunk lean, rad: base, less per m/s
  kTilt: 335, dTilt: 22.8,   // trunk balance, N·m per rad and per rad/s
  float: 0.000708, floatMax: 0.111, // time in the air between steps, s per m/s, longest
  end: 0.3, leave: 0.521, // how far behind a foot stops pushing and lifts off, m
  crest: 1.42,              // how firmly the body is lifted back to running height, 1/s
  leap: 1.28,              // upward speed of the jump off the pedals, m/s
};
/** For slopes, and for leaving upright at more than 17 km/h. */
const HILL = { ...FLAT, reach: 1.2, first: 0.45, slack: 0.274, swing: 0.286, swingV: 0.0312, float: 0.0083, end: 0.307, leave: 0.402, crest: 2.17 };
/** For leaving at more than 13 km/h with the feet already trailing behind. */
const FAST = { reach: 0.157, first: 1.94, tuck: 0.382, firstT: 0.152, slack: 0.0488, swing: 0.341, swingV: 0.0352, swingMin: 0.191, lean: 0.0889, leanV: 0.0276, kTilt: 335, dTilt: 20.5, float: 0.000517, floatMax: 0.107, end: 0.238, leave: 0.521, crest: 0.874, leap: 1.04 };

/**
 * The rider on foot after leaving the wheel: runs the speed off, stands, or dives onto the hands.
 *
 * Joint torques do the work, with some outside help below 31 km/h (see `help`). The standing leg works out what push from the ground would keep the
 * body up and the trunk level, and turns that push into ankle, knee and hip torques. The push always
 * passes close to the centre of mass, so a foot planted ahead slows the runner down. The other leg
 * swings to the next foothold.
 */
export class Runner {
  constructor(rider, terrain) {
    Object.assign(this, { r: rider, terrain, state: 'leap', t: 0, still: 0, steps: 0, gait: {} });
    const c = momentum(rider.bodies);
    this.dir = Math.sign(c.vx) || 1;
    this.exit = Math.abs(c.vx);
    // The one deliberate cheat in the simulator: an outside hand steadies the runner. Full help up to
    // 25 km/h, none from 31 km/h, where the outcome is left to the legs alone.
    this.help = clamp((8.6 - this.exit) / 1.6, 0, 1);
    this.tipping = (c.x - rider.legs[0].foot.x) * this.dir > 0.14; // the feet already trail behind
    this.legs = rider.legs.map((l, i) => ({ l, mode: 'stance', t: 0, from: null, i }));
    for (const l of rider.legs) {
      Object.assign(l.knee, { kp: 600, kd: 20, max: LIMIT.knee, gain: 1, brace: 1 });
      Object.assign(l.hip, { kp: 900, kd: 36, max: LIMIT.hip, gain: 1, brace: 1 });
      Object.assign(l.ankle, { kp: 90, kd: 5, max: 60, gain: 1, brace: 1 });
    }
  }

  update(dt, contacts) {
    const { r, terrain } = this;
    this.t += dt;
    const c = this.com = r.com = momentum(r.bodies);
    const ground = terrain.height(c.x), h = c.y - ground, v = c.vx;
    this.slope = (terrain.height(c.x + 0.4) - terrain.height(c.x - 0.4)) / 0.8;
    const hill = this.tipping ? 0 : clamp(Math.max(Math.abs(this.slope) / 0.05, this.exit > 4.8 ? 1 : 0), 0, 1);
    const base = this.tipping && this.exit > 3.6 ? FAST : FLAT;
    for (const k in base) this.gait[k] = base[k] + (HILL[k] - base[k]) * hill;
    this.rise = c.vy - v * this.slope; // speed away from the ground
    if (this.state === 'dive' || this.state === 'limp') return this.#dive(dt, contacts, h);

    const tilt = -r.torso.a; // forward positive
    if (h < (this.help > 0.5 ? 0.35 : 0.62) || Math.abs(tilt) > (this.help > 0.5 ? 2 : this.t < 0.6 ? 1.5 : 1.25)) { this.state = 'dive'; this.t = 0; return this.#dive(dt, contacts, h); }

    if (this.state === 'leap') {
      // Push off from the pedals with both feet, for as long as the legs have length to give.
      const knee = r.legs[0].thigh.a - r.legs[0].shin.a;
      if (this.t < 0.18 && this.rise < this.gait.leap && knee > 0.1 && (this.t < 0.03 || contacts.pedals > 100)) { this.#push(dt, this.legs, c, h, v, tilt, 2.1 * G); this.#arms(tilt, v); return; }
      this.state = 'run';
      // One leg steps down and forward while the other trails: the trunk then has nothing to react to.
      this.legs.forEach((s) => { s.mode = s.i ? 'trail' : 'swing'; s.t = 0; s.from = null; s.first = !s.i; });
    }
    const on = this.legs.map((_, i) => contacts.feet[i] > 20);
    this.#schedule(dt, on, v, c);
    const stance = this.legs.filter((s) => s.mode === 'stance');
    this.#push(dt, stance, c, h, v, tilt);
    for (const s of this.legs) if (s.mode !== 'stance') this.#swing(s, c, v);
    this.#arms(tilt, v, !stance.length || this.t < 0.5);

    if (this.help) this.#steady(dt, h, v, tilt, stance.length);
    this.#brace(dt, v, stance.length);

    this.still = Math.abs(v) < 0.25 && Math.abs(this.rise) < 0.2 && stance.length === 2 ? this.still + dt : 0;
    if (this.still > 0.4) this.state = 'stood';
    else if (this.state === 'stood' && Math.abs(v) > 0.6) this.state = 'run';
  }

  /** 0 while he runs, 1 when he has all but stopped on a slope. Level ground needs none of it. */
  #settling(v) { return clamp((BRACE.from - Math.abs(v)) / (BRACE.from - BRACE.full), 0, 1) * clamp(Math.abs(this.slope) / 0.1, 0, 1); }

  /**
   * On a slope every step of a standing man ends a little lower, and he would walk backwards down the hill for ever.
   * Once he is nearly stopped the outside hand holds him there, whatever the speed was that he left the wheel at.
   */
  #brace(dt, v, feet) {
    if (!feet) return;
    const k = this.#settling(v);
    if (!k) { this.leant = 0; return; }
    this.leant = clamp((this.leant ?? 0) + BRACE.learn * v * dt, -BRACE.most, BRACE.most); // the longer he keeps sliding, the firmer
    const slow = -clamp(BRACE.hold * v + this.leant, -BRACE.most, BRACE.most) * k;
    for (const b of this.r.bodies) b.vx += slow * dt;
  }

  /** Outside help: keeps the body from sinking, levels the trunk and takes off a little speed. */
  #steady(dt, h, v, tilt, feet) {
    const { r, help } = this;
    const up = clamp(90 * (0.92 - h) - 13 * this.rise, 0, 2.2 * G) * help;
    const slow = feet ? -clamp(1.5 * v, -1.6, 1.6) * help : 0;
    for (const b of r.bodies) { b.vy += up * dt; b.vx += slow * dt; }
    r.torso.w += clamp(500 * (tilt - 0.05) - 70 * r.torso.w, -260, 260) * help * dt * r.torso.ii;
  }

  #foot(s) { const f = s.l.foot, p = f.toWorld(s.mode === 'stance' ? clamp(-0.02 + s.t * 0.5, -0.02, 0.07) : 0, -0.035); return p; }

  /** Decide which legs carry and which swing. */
  #schedule(dt, on, v, c) {
    const slow = Math.abs(v) < SLOW;
    for (const s of this.legs) {
      s.t += dt;
      const other = this.legs[1 - s.i], fx = this.#foot(s).x - c.x;
      if (s.mode === 'trail') {
        if (on[s.i]) { s.mode = 'stance'; s.t = 0; this.steps++; } else if (other.mode === 'stance') { s.mode = 'swing'; s.t = 0; s.from = null; }
      } else if (s.mode === 'swing') {
        if (on[s.i] && s.t > 0.09) { s.mode = 'stance'; s.t = 0; s.first = false; this.steps++; }
      } else {
        const behind = -fx * this.dir, stretched = this.#length(s) > 0.985;
        const next = other.mode === 'stance' && other.t > 0.02 && other.t < s.t;
        // Lift off once the other foot has landed, or when this one trails too far.
        const leave = slow ? Math.abs(fx) > 0.45 && next : behind > this.gait.leave || (next && behind > -0.05) || (stretched && behind > 0.1) || (!on[s.i] && s.t > 0.06 && this.#foot(s).y - this.terrain.height(this.#foot(s).x) > 0.03);
        if (leave) { s.mode = 'swing'; s.t = 0; s.from = null; }
      }
    }
    // Slow but not balanced: take a catching step with the rear foot.
    if (slow && this.legs.every((s) => s.mode === 'stance')) {
      const catchX = c.x + v * 0.31, xs = this.legs.map((s) => this.#foot(s).x);
      const lo = Math.min(...xs) - 0.05, hi = Math.max(...xs) + 0.09;
      if (catchX < lo || catchX > hi) {
        const far = this.legs[Math.abs(xs[0] - catchX) > Math.abs(xs[1] - catchX) ? 0 : 1];
        far.mode = 'swing'; far.t = 0; far.from = null;
      }
    }
    if (Math.abs(v) > 0.5) this.dir = Math.sign(v);
  }

  #length(s) {
    const H = this.r.torso.toWorld(0, this.r.torso.lo), A = s.l.shin.toWorld(0, s.l.shin.lo);
    return Math.hypot(H.x - A.x, H.y - A.y) / (this.r.len.thigh + this.r.len.shin);
  }

  /** Turn the wanted ground push into joint torques of the carrying legs. */
  #push(dt, stance, c, h, v, tilt, boost = 0) {
    const { r } = this, M = r.totalMass;
    for (const s of stance) { s.l.knee.gain = 0.04; s.l.hip.gain = 0.04; s.l.ankle.gain = 0.1; s.l.knee.target = s.l.thigh.a - s.l.shin.a; s.l.hip.target = r.torso.a - s.l.thigh.a; s.l.ankle.target = s.l.shin.a - s.l.foot.a; }
    if (!stance.length) return;
    const lean = clamp(-this.gait.leanV * v, -0.25, 0.25) + this.gait.lean; // lean back against the speed
    const upright = this.gait.kTilt * (tilt - lean) - this.gait.dTilt * r.torso.w; // wanted torque about the centre of mass, backward positive
    const P = stance.map((s) => this.#foot(s));
    const speed = Math.abs(v), tall = r.cfg.height * 0.54 - this.#settling(v) * Math.min(BRACE.bend, BRACE.sink * Math.abs(this.slope)); // on a slope the lower foot needs a longer reach
    let up;
    if (speed > 1.6 && stance.length === 1) {
      // Running: leave the ground with enough lift for the next leg to come through.
      const left = Math.max(0.035, ((P[0].x - c.x) * this.dir + this.gait.end) / speed);
      const lift = G * clamp(this.gait.float * speed, 0, this.gait.floatMax) / 2 + this.gait.crest * (tall - h);
      up = G + clamp((lift - this.rise) / left, -G, 2.4 * G);
    } else up = G + 90 * (tall - h) - 14 * this.rise;
    if (boost) up = boost;
    const Fz = M * clamp(up, 0.2 * G, 3.2 * G);

    // Share the load so that the combined push acts where balance needs it.
    let share = [1];
    if (stance.length === 2) {
      const settle = speed < SLOW ? c.x - (P[0].x + P[1].x) / 2 : 0; // stand over the middle of the feet
      const want = c.x + v * 0.42 + settle, d = P[1].x - P[0].x;
      const k = Math.abs(d) < 0.03 ? 0.5 : clamp((want - P[0].x) / d, 0, 1);
      share = [1 - k, k];
    }
    stance.forEach((s, i) => {
      const N = Fz * share[i];
      const Fx = clamp((upright * share[i] - (P[i].x - c.x) * N) / h, -0.75 * N, 0.75 * N);
      const l = s.l, hip = r.torso.toWorld(0, r.torso.lo), knee = l.thigh.toWorld(0, l.thigh.lo), ankle = l.shin.toWorld(0, l.shin.lo);
      const joint = (J, up_, down, lim) => {
        const q = clamp((P[i].x - J.x) * N - (P[i].y - J.y) * Fx, -lim, lim) * dt;
        up_.w += q * up_.ii; down.w -= q * down.ii;
      };
      joint(ankle, l.shin, l.foot, LIMIT.ankle);
      joint(knee, l.thigh, l.shin, LIMIT.knee);
      joint(hip, r.torso, l.thigh, LIMIT.hip);
    });
  }

  /** Swing a foot to the next foothold. */
  #swing(s, c, v) {
    const { terrain } = this, l = s.l;
    const A = l.shin.toWorld(0, l.shin.lo);
    s.from ??= { x: A.x - c.x, y: A.y - terrain.height(A.x) };
    const speed = Math.abs(v), T = s.first ? this.gait.firstT : speed < SLOW ? 0.24 : clamp(this.gait.swing - this.gait.swingV * speed, this.gait.swingMin, this.gait.swing), k = s.t / T;
    // 0.31 * v is where a foot has to land to stop a body of this height. Fast runners cannot reach
    // it, so they need several steps.
    const stop = 0.31 * v, reach = Math.min(s.first ? this.gait.first : this.gait.reach, 0.27 + 0.06 * speed);
    let to = clamp(stop, -reach, reach);
    const other = this.legs[1 - s.i];
    if (speed < SLOW && other.mode === 'stance') to = stop + (this.#foot(other).x - c.x > stop ? -0.2 : 0.2); // stop between the feet
    if (s.mode === 'trail') return this.#pose(s, c.x - 0.3 * this.dir, terrain.height(c.x) + 0.3);
    const x = c.x + s.from.x + (to - s.from.x) * smooth(k * 1.1);
    const gy = terrain.height(x), late = clamp(-s.from.x * this.dir / 0.25, 0, 1) * (s.first ? 1 : 0),
      lift = s.first ? this.gait.tuck * late : 0.1 + 0.02 * Math.min(speed, 6);
    const y = gy + 0.07 + (s.from.y - 0.07) * (1 - smooth(s.first ? (k - 0.6 * late) / (1 - 0.6 * late) : k)) + lift * Math.sin(Math.PI * clamp(k, 0, 1)) - 0.5 * Math.max(0, k - 1);
    // Do not reach further than the leg can touch down from this hip height: landing early beats landing far.
    const { r } = this, H = r.torso.toWorld(0, r.torso.lo), L = r.len.thigh + r.len.shin - 0.01;
    const far = Math.sqrt(Math.max(0.03, L * L - Math.max(0, H.y - gy - this.gait.slack) ** 2));
    this.#pose(s, H.x + clamp(x - H.x, -far, far), y);
  }

  /** Bend a free leg so that its ankle goes to (x, y). */
  #pose({ l }, x, y) {
    const { r } = this, L1 = r.len.thigh, L2 = r.len.shin, H = r.torso.toWorld(0, r.torso.lo);
    const dx = x - H.x, dy = Math.max(0.05, H.y - y), d = clamp(Math.hypot(dx, dy), 0.32, L1 + L2 - 0.008);
    const psi = Math.atan2(dx, dy);
    const al = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), be = Math.acos(clamp((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d), -1, 1));
    l.knee.gain = l.hip.gain = l.ankle.gain = 1;
    l.knee.target = al + be;
    l.hip.target = r.torso.a - (psi + al);
    l.ankle.target = l.shin.a - Math.atan(this.slope) - 0.1; // sole along the ground, toes slightly up
  }

  /** Arms swing against the legs. */
  #arms(tilt, v, light) {
    const { r } = this;
    // Off balance with little under the feet: windmill, so that the reaction levels the trunk.
    const off = tilt - r.torso.w * 0.1 + 0.03 * v;
    if (light && Math.abs(off) > 0.35) {
      for (const a of r.arms) { a.shoulder.speed = -Math.sign(off) * r.cfg.armSpeed; a.shoulder.max = r.cfg.armTorque; a.shoulder.gain = 1; a.elbow.target = 0.1; }
      return;
    }
    for (const a of r.arms) {
      const leg = this.legs[a.side > 0 ? 0 : 1].l;
      const amp = clamp(Math.abs(v) / 4, 0, 1);
      Object.assign(a.shoulder, { speed: null, max: 40, kp: 60, kd: 5, gain: 1 });
      const want = tilt + 0.05 + amp * 0.8 * clamp(leg.thigh.a - 0.15, -0.8, 0.8);
      const q = a.upper.a - r.torso.a;
      a.shoulder.target = want + Math.round((q - want) / (2 * Math.PI)) * 2 * Math.PI;
      Object.assign(a.elbow, { target: 0.25 + 1.1 * amp, kp: 30, kd: 2, max: 25, gain: 1 });
    }
  }

  /** Going down: reach for the ground with both hands, take the hit, then go limp. */
  #dive(dt, contacts, h) {
    const { r } = this;
    if (this.state === 'limp') return;
    if (contacts.hands > 20 || contacts.body > 20) this.hit = (this.hit ?? 0) + dt;
    if ((this.hit ?? 0) > 0.35 || this.t > 1.6) { r.release(); this.state = 'limp'; return; }
    const fwd = -r.torso.a > 0 ? 1 : -1;
    for (const a of r.arms) {
      Object.assign(a.shoulder, { speed: null, max: 90, kp: 160, kd: 12, gain: 1 });
      const want = -r.torso.a + fwd * (0.75 + 0.12 * a.side); // hands down and ahead, whatever the trunk does
      const q = a.upper.a - r.torso.a;
      a.shoulder.target = want + Math.round((q - want) / (2 * Math.PI)) * 2 * Math.PI;
      Object.assign(a.elbow, { target: 0.3, kp: 90, kd: 8, max: 60, gain: 1 });
    }
    for (const l of r.legs) {
      l.knee.gain = l.hip.gain = 0.12; l.ankle.gain = 0.3;
      l.knee.target = 0.6; l.hip.target = -0.4; l.ankle.target = 0;
    }
    r.neck.target = clamp(r.torso.a, -1, 1) * -0.4;
  }
}
