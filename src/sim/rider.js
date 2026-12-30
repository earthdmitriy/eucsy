import { Body } from '../physics/body.js';
import { Pin, Muscle, AngleLimit } from '../physics/constraints.js';
import { momentum } from '../physics/world.js';
import { figure } from './figure.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const approach = (v, to, step) => v + clamp(to - v, -step, step);

/**
 * Segment lengths as a share of body height and masses as a share of body mass,
 * close to standard anthropometric tables. `com` is measured from the lower joint
 * (from the shoulder for the arms), as a share of segment length. `wide` is the width seen from the front, m, of a rider of average build.
 */
const SEG = {
  foot: { len: 0.152, m: 0.0145, wide: 0.1 }, // per leg
  shin: { len: 0.246, m: 0.0465, com: 0.57, wide: 0.11 },
  thigh: { len: 0.245, m: 0.1, com: 0.57, wide: 0.15 },
  torso: { len: 0.29, m: 0.497, com: 0.5, wide: 0.36 },
  head: { len: 0.15, m: 0.081, com: 0.6, wide: 0.17 },
  upperArm: { len: 0.172, m: 0.028, com: 0.44, wide: 0.1 }, // per arm
  forearm: { len: 0.2, m: 0.022, com: 0.55, wide: 0.08 },    // forearm and hand
};
/** Leaning back: how far the trunk folds, rad; how fast it goes down and comes up, rad/s; how far back the hands fly, rad; and how little he may still lean forward, rad, before he starts. */
const FOLD = { hips: 0.3, down: 4, up: 1.5, hands: 1, from: 0.08 };
const WHOLE = Object.entries(SEG).reduce((s, [k, p]) => s + p.m * (k === 'torso' || k === 'head' ? 1 : 2), 0);
const ANKLE_H = 0.07;
const ZED = 1.5;    // steered by the pointer, the trunk tilts this much for every rad of the shin: that leaves one pose for each place of the chest
const CHEST = 0.7;  // the point the pointer holds, as a share of the trunk from the hips
export const ANKLE_X = -0.055; // ankle sits behind the axle so the foot is centred on it
export const ANKLE_MAX = 35 * Math.PI / 180; // his shin leans no further over a flat foot: then the heel would leave the pedal

/** How far the arms swing forward for a given crouch, rad. */
const armReach = (c) => 1.3 * Math.max(0, c - 0.1);

/**
 * Jointed rider. Two legs and two arms are separate bodies.
 * Angles: body.a = 0 means the segment points up (arms: hangs down); a forward tilt f is a = -f.
 * All control is by joint torque.
 */
export class Rider {
  shinMax = ANKLE_MAX; // the furthest his shins lean forward, rad. Front pads may stop them earlier
  constructor(cfg, world, pedalX, pedalY, axleX, pedal = { rear: -1, front: 1 }) {
    this.cfg = cfg;
    const H = cfg.height, M = cfg.mass;
    this.len = Object.fromEntries(Object.entries(SEG).map(([k, s]) => [k, s.len * H]));
    const build = Math.sqrt(M / (H * H) / 23.7); // how much wider than average: weight for his height
    this.wide = Object.fromEntries(Object.entries(SEG).map(([k, s]) => [k, s.wide * build]));
    // His own body moves weight between the parts and makes him stronger or weaker. The average rider has just the shares above.
    const F = this.figure = figure({ height: H, mass: M, muscle: cfg.muscle, woman: cfg.sex === 'woman' });
    const parts = Object.entries(SEG).map(([k, s]) => [k, s.m * F.share[k], k === 'torso' || k === 'head' ? 1 : 2]), whole = parts.reduce((s, [, m, n]) => s + m * n, 0) / WHOLE;
    this.mass = Object.fromEntries(parts.map(([k, m]) => [k, m / whole * M]));
    this.middle = { ...Object.fromEntries(Object.entries(SEG).map(([k, s]) => [k, s.com])), torso: clamp(SEG.torso.com * F.middle, 0.35, 0.62) };
    this.strength = F.strength; this.tone = F.tone; this.drive = F.strength / F.tone; // he stands by tone, but jumps by strength
    this.bodies = []; this.muscles = []; this.joints = [];
    this.lean = 0; this.leanTarget = 0; this.crouch = 0.1; this.straight = 0; this.upright = 0; this.load = cfg.mass * 9.81;
    this.limp = false; this.swing = 0; this.fold = 0;
    this.pose = this.#solvePose(0.1, 0);

    const seg = (name, key, x, y, f, up = 1) => {
      const L = this.len[key], m = this.mass[key], at = this.middle[key], d = at * L * up;
      const b = new Body(name, m, m * L * L / 11, x + Math.sin(f) * d, y + Math.cos(f) * d, -f);
      b.len = L; b.wide = this.wide[key]; b.lo = -at * L * up; b.hi = (1 - at) * L * up; // proximal and distal ends on local y
      this.bodies.push(b);
      return b;
    };
    const pin = (A, ax, ay, B, bx, by) => { const p = new Pin(A, ax, ay, B, bx, by); this.joints.push(p); return p; };
    const muscle = (A, B, p) => { const m = new Muscle(A, B, p); this.muscles.push(m); return m; };
    const limit = (A, B, lo, hi) => this.joints.push(new AngleLimit(A, B, lo, hi));

    const { shin, thigh, torso } = this.pose;
    const ankle = { x: axleX + ANKLE_X, y: pedalY + ANKLE_H };
    const knee = { x: ankle.x + Math.sin(shin) * this.len.shin, y: ankle.y + Math.cos(shin) * this.len.shin };
    const hip = { x: knee.x + Math.sin(thigh) * this.len.thigh, y: knee.y + Math.cos(thigh) * this.len.thigh };

    this.legs = [-1, 1].map((side) => {
      const L = this.len.foot, m = this.mass.foot;
      const foot = new Body('foot', m, m * L * L / 8, axleX, pedalY + 0.035, 0);
      foot.len = L; foot.wide = this.wide.foot; foot.heel = -L * 0.44; foot.toe = L * 0.56; foot.side = side;
      foot.back = Math.max(foot.heel, pedal.rear); foot.front = Math.min(foot.toe, pedal.front); // the part of the sole on the pedal
      this.bodies.push(foot);
      const s = seg('shin', 'shin', ankle.x, ankle.y, shin);
      const t = seg('thigh', 'thigh', knee.x, knee.y, thigh);
      pin(foot, ANKLE_X, ANKLE_H - 0.035, s, 0, s.lo);
      pin(s, 0, s.hi, t, 0, t.lo);
      limit(foot, s, -0.7, 0.7);
      limit(s, t, 0, 2.5);
      return {
        foot, shin: s, thigh: t,
        ankle: muscle(foot, s, { kp: 30 * this.tone, kd: 6 * this.tone, max: 120 * this.strength }),
        knee: muscle(s, t, { kp: 450 * this.tone, kd: 32 * this.tone, max: 330 * this.strength }),
      };
    });

    this.torso = seg('torso', 'torso', hip.x, hip.y, torso);
    for (const l of this.legs) {
      pin(l.thigh, 0, l.thigh.hi, this.torso, 0, this.torso.lo);
      l.hip = muscle(l.thigh, this.torso, { kp: 900 * this.tone, kd: 60 * this.tone, max: 280 * this.strength });
      limit(l.thigh, this.torso, -2.4, 0.35);
    }
    const sh = this.torso.toWorld(0, this.torso.hi);
    this.head = seg('head', 'head', sh.x, sh.y, torso * 0.3);
    pin(this.torso, 0, this.torso.hi, this.head, 0, this.head.lo);
    // The table counts no neck between trunk and head. What is missing to his height is only added to where the head ends.
    this.head.hi += H - ANKLE_H - (this.len.shin + this.len.thigh + this.len.torso + this.len.head);
    this.neck = muscle(this.torso, this.head, { kp: 90 * this.tone, kd: 5 * this.tone, max: 50 * this.tone });
    limit(this.torso, this.head, -0.7, 1.3);

    const shoulderY = this.torso.hi - 0.05;
    const S = this.torso.toWorld(0, shoulderY);
    this.arms = [-1, 1].map((side) => {
      const f = 0.12 * side;
      const u = seg('upperArm', 'upperArm', S.x, S.y, f, -1);
      const E = u.toWorld(0, u.hi);
      const w = seg('forearm', 'forearm', E.x, E.y, f, -1);
      pin(this.torso, 0, shoulderY, u, 0, u.lo);
      pin(u, 0, u.hi, w, 0, w.lo);
      limit(u, w, -0.05, 2.5);
      return {
        side, upper: u, fore: w,
        shoulder: muscle(this.torso, u, { kp: 45, kd: 5, max: 30 }),
        elbow: muscle(u, w, { kp: 30, kd: 2, max: 25 }),
      };
    });
    world.bodies.push(...this.bodies);
    world.constraints.push(...this.muscles, ...this.joints);
    this.totalMass = this.bodies.reduce((s, b) => s + b.m, 0);
  }

  /** Area in m2 that a body part turns to the wind from direction (nx, ny): its length seen from there, and never less than its thickness. */
  area(b, nx, ny) {
    if (!b.wide) return 0; // not a part of him
    const across = b.toe === undefined ? Math.abs(b.c * nx + b.s * ny) : 0; // a limb lies along its own y axis; feet point into the wind
    return b.wide * (b.len * across + 0.6 * b.wide * (1 - across));
  }

  /** CoM offset from the ankle for given forward tilts; arms are lumped at the shoulders. */
  #com(shin, thigh, torso, reach) {
    const { len: l, mass: m } = this;
    const at = (f) => ({ x: Math.sin(f), y: Math.cos(f) });
    const s = at(shin), t = at(thigh), b = at(torso);
    const kx = s.x * l.shin, ky = s.y * l.shin, hx = kx + t.x * l.thigh, hy = ky + t.y * l.thigh;
    const top = 2 * (m.upperArm + m.forearm), arm = 0.6 * l.torso;
    let X = 0, Y = 0, M = 0;
    const add = (mm, x, y) => { X += mm * x; Y += mm * y; M += mm; };
    add(2 * m.foot, 0.055, -0.035);
    add(2 * m.shin, kx * SEG.shin.com, ky * SEG.shin.com);
    add(2 * m.thigh, kx + t.x * l.thigh * SEG.thigh.com, ky + t.y * l.thigh * SEG.thigh.com);
    add(m.torso, hx + b.x * l.torso * this.middle.torso, hy + b.y * l.torso * this.middle.torso);
    add(m.head, hx + b.x * (l.torso + l.head * 0.5), hy + b.y * (l.torso + l.head * 0.5));
    add(top, hx + b.x * arm + 0.3 * Math.sin(reach), hy + b.y * arm);
    return { x: X / M, y: Y / M };
  }

  /**
   * Tilts that crouch by c (0..1) and put the CoM at lean angle phi over the axle.
   * Shins follow the lean as far as the pads allow, the torso does the rest.
   */
  #solvePose(c, phi) {
    const shin = clamp(0.04 + 0.2 * c + phi, -0.14, 0.42);
    // Knees never lock: the standing bend stays at any lean, so the legs can always give.
    const thigh = shin - this.cfg.kneeBend * (1 - this.straight) - 0.015 - Math.max(0, 1.2 * (c - 0.1));
    const reach = armReach(c); // arms held out in front balance the hips going back
    let lo = -0.45, hi = 1.35;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2, p = this.#com(shin, thigh, mid, reach);
      if (p.x + ANKLE_X < Math.tan(phi) * (p.y + ANKLE_H)) lo = mid; else hi = mid;
    }
    return { shin, thigh, torso: (lo + hi) / 2 };
  }

  /**
   * One control tick.
   * lean: wanted CoM angle over the axle; crouch 0..1; swing -1/0/+1 (arm drive);
   * footing: { wheel, chassis, pedalY, planted, footLoad }.
   */
  update(dt, { lean, leanRate = 1.1, crouch, swing, crouchRate = 5, power = 1, straight = 0, brace = 1, hop, strength = 1, hold = null, back = false }, { wheel, chassis, pedalY, planted, most = Infinity, airborne = false, footLoad }) {
    const com = momentum(this.bodies);
    this.com = com;
    const h = Math.max(0.3, com.y - pedalY);
    const phi = Math.atan2(com.x - wheel.x, h);
    const rate = (com.vx - wheel.vx) / h;
    this.lean = phi; this.leanRate = rate;
    if (this.limp) return;

    this.leanTarget = approach(this.leanTarget, lean, leanRate * dt);
    this.straight = approach(this.straight, straight, 8 * dt);
    this.crouch = approach(this.crouch, crouch, crouchRate * dt);
    const p = this.pose = this.#solvePose(this.crouch, this.leanTarget);
    // In a jump the body comes up and the knees do the tucking.
    this.upright = approach(this.upright, hop === 'push' || hop === 'carry' ? 0.5 : 0, 8 * dt);
    p.torso += (Math.min(p.torso, 0.2) - p.torso) * this.upright;

    // Leaning back. Pushed by the ankles alone, the wheel would have to run ahead of the whole man. Instead he folds at the
    // hips and throws his hands back: trunk and arms turn one way, so the legs turn the other and carry the feet and
    // the wheel forward. The motor then moves little more than the wheel and the legs.
    const gap = planted && hop === 'none' && back ? clamp((phi - lean) / 0.2, 0, 1) * clamp(1 - phi / FOLD.from, 0, 1) : 0;
    this.fold = approach(this.fold, gap * FOLD.hips, (gap * FOLD.hips > this.fold ? FOLD.down : FOLD.up) * dt);
    p.torso += this.fold;

    // Ankles: hold the CoM at the wanted lean. The foot passes the reaction to the pedal.
    const g = 9.81, M = this.totalMass;
    let ankle = 0;
    if (planted) {
      const ax = this.legs[0].shin.toWorld(0, this.legs[0].shin.lo).x;
      // During a hop he steers by speed instead of position, so wheel and body leave the ground at the
      // same speed: pushing off with the weight on the heels, landing with it spread over the foot.
      const push = hop === 'push' || hop === 'carry', land = hop === 'reach' || hop === 'absorb';
      const share = push ? -1 : land ? 0.9 : 0; // how much of the extra load the ankle answers
      ankle = (M * g + share * (this.load - M * g)) * (com.x - ax) + (push ? 0 : 1900) * this.tone * (phi - this.leanTarget) + (land ? 825 : push ? 220 : 330) * this.tone * rate;
      // An ankle can only push as hard as the foot can carry: more would tip the foot over its
      // heel or toes. Beyond that the pads have to help.
      const foot = this.legs[0].foot;
      this.load += (footLoad - this.load) * Math.min(1, dt / 0.03);
      const F = Math.max(200, this.load);
      ankle = clamp(ankle, 0.6 * F * (foot.back - ANKLE_X), 0.9 * F * (foot.front - ANKLE_X)) / 2;
    }
    // In the air there is no ground to push against. The shell keeps its attitude by its own inertia and
    // the motor's reaction, and the legs only steady it. Pressing on as if standing would tip it over.
    ankle = clamp(ankle, -most / 2, most / 2); // coming down hard, his ankles give before they tip the pedals
    if (airborne) ankle = clamp(125 * chassis.a + 4 * chassis.w, -20, 20);
    this.ankleTorque = 2 * ankle;
    const upper = M - 2 * (this.mass.foot + this.mass.shin);
    for (const l of this.legs) {
      l.shin.w += ankle * dt * l.shin.ii;
      l.foot.w -= ankle * dt * l.foot.ii;
      l.ankle.gain = planted ? 3 : 8; // toes up, so the feet hook under the ankle pads
      l.ankle.target = l.shin.a - chassis.a; // keep the soles flat on the pedals
      // Soft knees with enough tone to carry the static load at the wanted bend: the load line
      // runs from axle to centre of mass, and its distance from the knee sets the torque.
      const hold = 0.5 * upper * g * (ANKLE_X + Math.sin(p.shin) * this.len.shin - Math.tan(this.leanTarget) * (ANKLE_H + Math.cos(p.shin) * this.len.shin));
      const knee = power > 1 ? power * this.drive * 2.4 : 1 + 1.4 * Math.max(0, this.crouch - 0.1) + 3 * this.straight; // hop hard, brace when low, lock when straight
      l.knee.rate = l.hip.rate = 0;
      l.knee.gain = knee;
      // Posture is corrected slowly, so the average bend holds while quick hits still flex the knee.
      const bend = l.thigh.a - l.shin.a;
      if (planted && power === 1 && brace === 1) l.trim = clamp((l.trim ?? 0) + (p.shin - p.thigh - bend) * 1.5 * dt, -0.15, 0.15);
      l.knee.target = p.shin - p.thigh + (l.trim ?? 0) - (planted ? hold / (l.knee.kp * knee) : 0);
      l.hip.target = p.thigh - p.torso;
      l.hip.gain = power > 1 ? power * this.drive : power;
      l.hip.max = 280 * strength * this.strength; l.knee.max = 330 * strength * this.strength;
      l.knee.brace = l.hip.brace = brace;
    }
    this.neck.target = p.torso * 0.75;

    // Arms: hang and balance, or spin. The shoulder torque pushes the torso the other way.
    this.swing = swing;
    for (const a of this.arms) {
      if (swing) {
        // Both arms push off together, then drift half a turn apart like a windmill,
        // so their weight balances out and only the reaction torque is felt.
        const gap = this.arms[1].upper.a - this.arms[0].upper.a;
        const wrap = Math.atan2(Math.sin(gap - Math.PI * swing), Math.cos(gap - Math.PI * swing));
        a.shoulder.speed = swing * this.cfg.armSpeed - clamp(2.5 * wrap, -5, 5) * a.side;
        a.shoulder.max = this.cfg.armTorque;
        a.elbow.target = 0.05;
      } else {
        const fling = gap > 0.3 && a.upper.a - this.torso.a > -FOLD.hands;
        a.shoulder.speed = fling ? -this.cfg.armSpeed : null;
        a.shoulder.max = fling ? this.cfg.armTorque : 30; a.elbow.max = 25;
        if (hold && a.side === hold.side) { this.#reachFor(a, hold); continue; }
        const want = this.torsoTilt() - 0.1 - 0.12 * a.side + armReach(this.crouch) + 0.6 * Math.abs(this.leanTarget) * a.side;
        const q = a.upper.a - this.torso.a;
        a.shoulder.target = want + Math.round((q - want) / (2 * Math.PI)) * 2 * Math.PI;
        a.elbow.target = 0.35 + 0.5 * this.crouch;
      }
    }
  }

  /** From the hips to the chest for a trunk tilt b. */
  #trunk(b) { const d = this.len.torso * CHEST; return { x: Math.sin(b) * d, y: Math.cos(b) * d }; }
  /** The chest, the point that the pointer holds, in the world. */
  get held() { const t = this.torso; return t.toWorld(0, t.lo + this.len.torso * CHEST); }

  /** Knee forward, hips back: thigh and trunk for a given shin and the chest at (x, y) from the ankle. */
  #two(shin, x, y) {
    const l = this.len, dx = x - Math.sin(shin) * l.shin, dy = y - Math.cos(shin) * l.shin, D = Math.hypot(dx, dy), A = Math.atan2(dx, dy);
    let b = 0.2, thigh = 0;
    for (let i = 0; i < 4; i++) {
      const e = this.#trunk(b), T = Math.hypot(e.x, e.y), off = b - Math.atan2(e.x, e.y), d = clamp(D, Math.abs(T - l.thigh) + 0.02, 0.9985 * (T + l.thigh));
      thigh = A - Math.acos(clamp((d * d + l.thigh ** 2 - T * T) / (2 * d * l.thigh), -1, 1));
      b = A + Math.acos(clamp((d * d + T * T - l.thigh ** 2) / (2 * d * T), -1, 1)) + off;
    }
    return { shin, thigh, torso: b };
  }

  /** The one pose with the ankles in place and the chest at (x, y) from them. */
  zed(x, y) {
    const N = this.rest ??= this.#solvePose(0.1, 0), f = (s) => this.#two(s, x, y).torso - N.torso - ZED * (s - N.shin);
    let lo = -0.14, hi = this.shinMax < ANKLE_MAX ? this.shinMax : ANKLE_MAX + 0.1; // a little beyond, so that the limit can be found
    if (f(lo) <= 0) hi = lo; else if (f(hi) >= 0) lo = hi;
    for (let i = 0; i < 14 && hi > lo; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    const p = this.#two((lo + hi) / 2, x, y), c = this.#com(p.shin, p.thigh, p.torso, 0.3);
    p.high = c.y; p.lean = Math.atan2(c.x + ANKLE_X, c.y + ANKLE_H);
    return p;
  }

  /** Where a pose really puts the chest, from the ankle, m. */
  chestOf(p) { const l = this.len, t = this.#trunk(p.torso); return { x: Math.sin(p.shin) * l.shin + Math.sin(p.thigh) * l.thigh + t.x, y: Math.cos(p.shin) * l.shin + Math.cos(p.thigh) * l.thigh + t.y }; }

  /**
   * One control tick with the chest pinned at (x, y) from the ankle. rush: 0..1, how fast he means to move. K: POINTER of the
   * simulator. swing: way the arms swing, dip: how far the pedals dropped in front, rad. most: what the motor can still give, N·m.
   */
  pull(dt, { x, y, rush, K, swing = 0, dip = 0 }, { wheel, chassis, pedalY, planted, airborne, footLoad, most }) {
    const com = momentum(this.bodies); this.com = com;
    const h = Math.max(0.3, com.y - pedalY), phi = Math.atan2(com.x - wheel.x, h), rate = (com.vx - wheel.vx) / h;
    this.lean = phi; this.leanRate = rate;
    if (this.limp) return;
    const old = this.pose, p = this.pose = this.zed(x, y), turn = (a, b) => clamp((a - b) / dt, -15, 15);
    this.kneeRate = (this.kneeRate ?? 0) + (turn(p.shin - p.thigh, old.shin - old.thigh) - (this.kneeRate ?? 0)) * Math.min(1, dt / 0.01);
    this.hipRate = (this.hipRate ?? 0) + (turn(p.thigh - p.torso, old.thigh - old.torso) - (this.hipRate ?? 0)) * Math.min(1, dt / 0.01);
    this.straight = this.upright = this.fold = 0; this.leanTarget = p.lean; this.crouch = clamp((p.shin - p.thigh - 0.14) / 1.4 + 0.1, 0, 1);
    const g = 9.81, M = this.totalMass, S = K.strength * this.strength;
    let ankle = 0;
    if (planted) {
      const ax = this.legs[0].shin.toWorld(0, this.legs[0].shin.lo).x, foot = this.legs[0].foot;
      this.load += (footLoad - this.load) * Math.min(1, dt / K.sense);
      ankle = (M * g + K.carry * (this.load - M * g)) * (com.x - ax) + K.ap * this.tone * (phi - this.leanTarget) + K.ad * this.tone * rate - K.heel * this.tone * dip; // pedals dropping in front: weight on the heels
      const F = Math.max(200, this.load);
      ankle = clamp(ankle, 0.6 * F * (foot.back - ANKLE_X), 0.9 * F * (foot.front - ANKLE_X)) / 2;
    }
    // What reaches the axle is what the motor has to answer. His weight stands ahead of the ankle, and that part is no load.
    const own = -ANKLE_X * Math.max(200, this.load) / 2;
    if (planted) ankle = clamp(ankle, own - most / 2, own + most / 2);
    if (airborne) ankle = clamp(125 * chassis.a + 4 * chassis.w, -20, 20);
    this.ankleTorque = 2 * ankle;
    const upper = M - 2 * (this.mass.foot + this.mass.shin);
    for (const l of this.legs) {
      l.knee.rate = this.kneeRate; l.hip.rate = this.hipRate;
      l.shin.w += ankle * dt * l.shin.ii; l.foot.w -= ankle * dt * l.foot.ii;
      l.ankle.gain = planted ? 3 : 8; l.ankle.target = l.shin.a - chassis.a;
      const hold = 0.5 * upper * g * (ANKLE_X + Math.sin(p.shin) * this.len.shin - Math.tan(p.lean) * (ANKLE_H + Math.cos(p.shin) * this.len.shin));
      const gain = K.soft + 1.4 * Math.max(0, this.crouch - 0.1) + K.stiff * rush;
      l.knee.gain = gain; l.hip.gain = 1 + K.hip * rush;
      l.knee.target = p.shin - p.thigh - (planted ? hold / (l.knee.kp * gain) : 0);
      l.hip.target = p.thigh - p.torso;
      l.hip.max = 280 * S; l.knee.max = 330 * S;
      l.knee.brace = l.hip.brace = K.brace;
    }
    this.neck.target = p.torso * 0.75;
    this.swing = swing;
    for (const a of this.arms) {
      if (swing) { this.#windmill(a, swing); continue; }
      a.shoulder.speed = null; a.shoulder.max = 30; a.elbow.max = 25; // hang and balance
      const want = this.torsoTilt() - 0.1 - 0.12 * a.side + armReach(this.crouch), q = a.upper.a - this.torso.a;
      a.shoulder.target = want + Math.round((q - want) / (2 * Math.PI)) * 2 * Math.PI; a.elbow.target = 0.35 + 0.5 * this.crouch;
    }
  }

  /** Arms swing: both push off together, then drift half a turn apart, so only the reaction torque is felt. */
  #windmill(a, swing) {
    const gap = this.arms[1].upper.a - this.arms[0].upper.a, wrap = Math.atan2(Math.sin(gap - Math.PI * swing), Math.cos(gap - Math.PI * swing));
    a.shoulder.speed = swing * this.cfg.armSpeed - clamp(2.5 * wrap, -5, 5) * a.side;
    a.shoulder.max = this.cfg.armTorque; a.elbow.target = 0.05;
  }

  /** Bends one arm so that the hand goes to a point in the world. */
  #reachFor(a, { x, y }) {
    const S = a.upper.toWorld(0, a.upper.lo), dx = x - S.x, dy = y - S.y, u = a.upper.len, w = a.fore.len;
    const D = clamp(Math.hypot(dx, dy), 0.1, 0.995 * (u + w));
    const out = Math.acos(clamp((u * u + D * D - w * w) / (2 * u * D), -1, 1)); // the elbow points back
    const want = Math.atan2(dx, -dy) - out - this.torso.a, q = a.upper.a - this.torso.a;
    a.shoulder.max = 60; a.elbow.max = 45;
    a.shoulder.target = want + Math.round((q - want) / (2 * Math.PI)) * 2 * Math.PI;
    a.elbow.target = Math.PI - Math.acos(clamp((u * u + w * w - D * D) / (2 * u * w), -1, 1));
  }

  torsoTilt() { return -this.torso.a; }

  /** Muscles let go after a fall; a little tone is left so limbs do not flail. */
  release() {
    this.limp = true;
    for (const m of this.muscles) { m.speed = null; m.max = Math.min(m.max, 12); m.kp = Math.min(m.kp, 12); m.kd = 1.5; m.gain = 1; m.target = m.B.a - m.A.a; }
  }
}
