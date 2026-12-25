import { DEEP } from './terrain.js';

/**
 * What the rider sees and does about it on his own.
 * Awareness is how far ahead he looks, in metres. Experience (0..1) is what he knows to do with what he sees:
 * a novice only brakes, an expert hops what he can and brakes for the rest. With no awareness neither helps.
 */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;

/** Experience at which each skill appears. */
export const SKILL = { grip: 0.25, knees: 0.4, hills: 0.5, hop: 0.6 };
const HOP = { press: 0.32, crouch: 0.65, rest: 0.4 }; // s before the obstacle's middle that he jumps; s of crouch before that; s to recover after
const STEEP = 0.17; // slope he slows down for, about 10 degrees
const WHOLE = 10;   // m he has to look ahead to see a hill as a hill
const CRAWL = 1.3;  // m/s

export const skillsOf = (experience) => Object.keys(SKILL).filter((k) => experience >= SKILL[k]);

export class Judgement {
  constructor(sim) { this.sim = sim; this.plan = null; this.notice = null; this.jump = null; }

  /** Highest speed at which he trusts himself to roll over an obstacle. */
  #rollSpeed(kind, size) {
    const { cfg } = this.sim, S = cfg.suspension, trust = mix(0.6, 1.1, cfg.rider.experience);
    if (kind === 'puddle') return trust * 0.55 / (size + 0.02);
    if (kind === 'snow') return trust * 0.9 / (size + 0.06);
    if (kind === 'ramp') return trust * 1.2 / size; // it throws the wheel into the air
    const most = 0.45 * cfg.wheel.radius + (S.type === 'rigid' ? 0 : S.travel); // the height at which even crawling fails
    return trust * 9 * (1 - size / most);
  }

  /** Highest speed at which he can land a hop: small and rigid wheels are harder to land. */
  get #hopSpeed() { const { cfg } = this.sim; return cfg.suspension.type === 'rigid' ? 27 * cfg.wheel.radius : 42 * cfg.wheel.radius; }

  /** Can he hop it at speed v? Holes need speed to get across, the rest needs height. */
  #canHop(o, v) {
    const { experience } = this.sim.cfg.rider;
    if (experience < SKILL.hop || o.kind === 'ramp' || o.kind === 'bumps' || o.kind === 'cobbles' || v < 1.5) return false;
    const skill = (experience - SKILL.hop) / (1 - SKILL.hop);
    if (o.kind === 'kerb' && o.rise < 0) return false; // a drop is rolled off
    if (o.kind === 'hole' || o.kind === 'pothole') return o.to - o.from < Math.min(v * 0.26, mix(0.6, 1.2, skill));
    return o.size <= mix(0.05, 0.12, skill);
  }

  /** The nearest stretch of a climb, up to `far` metres ahead, with too little grip to drive up: { d, name } or null. */
  #slippery(x, far) {
    const { terrain } = this.sim;
    for (let d = 0; d < far; d += 0.5) {
      const slope = terrain.hills(x + d + 0.5) - terrain.hills(x + d - 0.5);
      if (slope < 0.1) continue;
      const real = terrain.surfaceAt(x + d), s = real.seen ?? real;
      if (s.mu < 1.1 * slope) return { d, name: s.name === 'mud' ? 'muddy' : s.name === 'ice' ? 'icy' : 'slippery' };
    }
    return null;
  }

  /** What he does right now: { cap, floor, crouch, extend }, limits for the lean, rad, and what the legs do on their own. */
  look() {
    if (!this.plan || this.sim.steps % 20 === 0) this.plan = this.#judge(); // 50 times a second is plenty for a human
    return this.plan;
  }

  #judge() {
    const { sim } = this, { cfg, terrain, speed: v } = sim, { experience: skill, awareness } = cfg.rider, I = sim.input;
    const plan = { cap: Infinity, floor: -Infinity, crouch: 0, extend: false };
    this.notice = null;
    if (awareness <= 0 || v < 0.5 || I.hard) { this.jump = null; return plan; }
    const x = sim.wheel.x, r = cfg.wheel.radius, brake = mix(1.5, 2.8, skill); // m/s2 he is comfortable with
    const slowTo = (speed, at, what) => {
      // The speed from which he can still brake in time, and the lean that keeps him on that curve.
      const room = Math.max(0, at - x - r - 0.3 * v), now = Math.sqrt(speed * speed + 2 * brake * room);
      const cap = 0.14 * (now - v) - (room > 0 && v > speed ? brake / 9.81 : 0);
      if (cap < plan.cap) { plan.cap = cap; if (cap < 0.02 && v > speed * 0.9) this.notice = `Braking for ${what}`; }
    };

    // Obstacles, nearest first.
    let clear = -Infinity; // where he is back in balance after the previous one
    const seen = terrain.features(x - 6, x + awareness).items.filter((o) => o.to > x - r && o.from < x + awareness && !terrain.hides(o));
    const high = 3 * awareness; // what hangs at eye level is noticed from further away
    const above = terrain.features(x - 3, x + high).overhead.filter((o) => o.to > x - 0.3 && o.from < x + high);
    for (const o of seen) {
      const size = Math.max(...o.pts.map((p) => Math.abs(p[1]))), name = o.kind === 'bumps' ? 'a row of bumps' : o.kind === 'cobbles' ? 'cobbles' : `a ${o.kind}`;
      const it = { kind: o.kind, from: o.from, to: o.to, size, rise: o.rise }, onto = o.kind === 'slab' || o.kind === 'kerb';
      const mid = onto ? o.from : (o.from + o.to) / 2;
      const time = (mid - x) / Math.max(v, 0.5), mine = this.jump === o.from;
      const roof = above.some((a) => a.from < mid + 3 && a.to > mid - 0.7 * v - 1); // no jumping under a sign
      const jumpable = !roof && !I.crouch && !I.extend && this.#canHop(it, v);
      if (mine || (jumpable && v < 1.08 * this.#hopSpeed && time > HOP.press + 0.35 && mid - clear > v * (HOP.press + HOP.crouch))) {
        if (time > HOP.press) slowTo(this.#hopSpeed, mid - v * (HOP.press + HOP.crouch), name);
        clear = mid + v * HOP.rest + (onto ? o.to - o.from : 0);
        if (time < HOP.press + HOP.crouch) {
          this.jump = o.from;
          if (time > HOP.press) plan.crouch = 1; else if (time > HOP.press - 0.12) plan.extend = true;
          if (time > -0.3) { plan.cap = Math.min(plan.cap, 0.06); this.notice = `Hopping ${onto ? 'onto ' : 'over '}${name}`; }
        }
        continue;
      }
      if (o.to < x) continue;
      let safe = Math.max(CRAWL, this.#rollSpeed(o.kind, size));
      if (jumpable && time > HOP.press + 0.35) safe = Math.max(safe, Math.min(4, this.#hopSpeed)); // too fast, or too close to the one before: slow down and there is time to hop
      slowTo(safe, o.from, name);
      if (time < 1) plan.cap = Math.min(plan.cap, 0.05); // meet it upright
      if (skill >= SKILL.knees && x > o.from - v * 0.4 - r) plan.crouch = Math.max(plan.crouch, 0.35);
      clear = o.to + v * HOP.rest;
    }

    // Duck under signs and branches. Anyone who sees one does.
    for (const o of above) {
      const name = `a ${o.kind === 'sign' ? 'road sign' : 'branch'}`, time = (o.from - x) / Math.max(v, 0.5);
      slowTo(mix(3, 8, skill), o.from - 0.5, name);
      if (time < 0.9 && o.to > x - 0.3) { plan.crouch = 1; plan.extend = false; this.notice = `Ducking under ${name}`; }
    }

    // Puddles, snow and tall grass: he sees how far they reach and guesses the depth, but not what lies underneath.
    const covers = terrain.features(x - r, x + awareness).patches.filter((p) => p.cover && p.to > x && p.from < x + awareness);
    for (const p of covers) if (p.cover !== 'grass') slowTo(Math.max(2, this.#rollSpeed(p.cover === 'snow' ? 'snow' : 'puddle', p.depth)), p.from, p.cover === 'snow' ? 'snow' : 'a puddle');

    if (skill >= SKILL.hills && awareness >= WHOLE) {
      const trap = this.#slippery(x, awareness);
      if (trap && trap.d > 0 && trap.d < 2.5 * v) this.notice = `The climb ahead is ${trap.name}: too slow and the tyre spins, too fast and the motor gives up`;
      for (let d = 0; d < awareness; d += 2) {
        const slope = (terrain.hills(x + d + 2) - terrain.hills(x + d)) / 2;
        // A climb with a slippery stretch takes a run-up, and how much is up to the player.
        if (trap && slope > 0 && d < trap.d + 2) continue;
        if (Math.abs(slope) > STEEP) slowTo(Math.max(3, 9 - 25 * (Math.abs(slope) - STEEP)), x + d, slope > 0 ? 'a steep climb' : 'a steep descent');
      }
    }
    if (skill >= SKILL.grip) {
      // On slippery ground, and just before it, he asks for no more push than the tyre can pass on.
      for (let d = 0; d <= Math.min(awareness, 2.5 * v); d += 0.5) {
        const real = terrain.surfaceAt(x + d), s = d > 0 ? real.seen ?? real : real; // what is hidden he feels once he is on it
        // On a slope part of the grip already goes into holding the hill. What is left limits his lean.
        // Where nothing is left he leans back and lets the run-up carry him.
        const slope = Math.atan(terrain.hills(x + d + 0.5) - terrain.hills(x + d - 0.5)), hill = Math.abs(slope) > 0.08 ? Math.sin(slope) : 0;
        const spare = 0.75 * s.mu * Math.cos(slope) - Math.max(0, hill);
        if (s.mu >= 0.6) { if (hill > 0 && d < 1) plan.cap = Math.min(plan.cap, Math.max(spare, 0.03)); continue; }
        if (d > 0.5 && hill <= 0 && (s.mu < 0.45 || !s.grain)) slowTo(cfg.suspension.type === 'rigid' ? 4.5 : 7.5, x + d, s.name);
        if (d > v) continue;
        const cap = Math.min(hill > 0 ? spare : Infinity, s.roll + 0.2 * s.mu + sim.wade.force / (9.81 * (cfg.euc.mass + cfg.rider.mass))); // enough to get through
        plan.floor = Math.max(plan.floor, hill > 0 ? -0.75 * s.mu * Math.cos(slope) - hill : hill < 0 ? Math.min(0, -0.75 * s.mu - hill) : -0.3 * s.mu);
        if (s.soft > DEEP && v < 4) plan.floor = Math.max(plan.floor, 0); // he knows better than to slow down where the wheel digs in
        if (cap < plan.cap) { plan.cap = cap; if (real !== terrain.main) this.notice ??= s.soft > DEEP ? `Keeping a steady speed in the ${s.name}` : `Easing off on ${s.name}`; }
      }
    }
    plan.cap = Math.max(plan.cap, plan.floor, -cfg.euc.leanBack, -0.3);
    return plan;
  }
}
