import { Body } from '../physics/body.js';
import { GROUND } from '../physics/body.js';
import { Contact, GripRow } from '../physics/constraints.js';
import { CircleGround } from '../physics/ground.js';
import { World } from '../physics/world.js';
import { configure, defaults, derive, sinkForce, sinkStep, wadeForce } from './config.js';
import { Imu } from './imu.js';
import { BlackBox } from './incident.js';
import { Judgement } from './judgement.js';
import { line } from './line.js';
import { Balancer, motorLimits } from './motor.js';
import { ANKLE_MAX, ANKLE_X, Rider } from './rider.js';
import { Runner } from './runner.js';
import { Suspension } from './suspension.js';
import { Terrain } from './terrain.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const SHOE = { k: 35000, c: 600, mu: 1.2 }; // pedals have grip pins
const PAD = { k: 14000, c: 200, mu: 0.5 }; // per contact point, two per pad
const HOOK = { k: 120000, c: 900, mu: 0.8 };
/**
 * Crouch and jump. The rider squeezes the shell with his legs, so the feet stay on the pedals even when he drops
 * faster than he would fall. squeeze: leg grip as a multiple of the easy grip while riding. The effort suits the wheel:
 * values for a 16 kg and a 38 kg one, blended by weight. strength: extra muscle force; rate: how fast the legs
 * straighten, 1/s; power: how stiffly they follow; reach: vertical body speed, m/s, at which he stretches the legs for the landing.
 */
const HOP = {
  light: { strength: 0.95, rate: 6, power: 3.2, reach: 0.22, squeeze: 4.3 },
  heavy: { strength: 2.2, rate: 9, power: 5, reach: -0.65, squeeze: 5 },
};
/**
 * When the rider reacts, relaxes and jumps off: felt pedal tilt in rad (`ahead` s of its rate included),
 * patience in s, `topple`, the lean the body is heading for that no pedal can stop, `lean`, `leanOut`,
 * how far the body falls past the lean he wants before he reacts, or jumps, and `arms`, `armsLean`,
 * the earlier point where the arms start to swing.
 */
const REFLEX = { start: 0.13, end: 0.06, giveUp: 0.55, patience: 0.8, ahead: 0.06, topple: 1.2, back: 0.15, rate: 2, crouch: 0.2, sure: 0.1, lean: 0.14, leanOut: 0.3, arms: 0.07, armsLean: 0.06 };
/** Off the ground: from what time, s, it counts as a flight; how far he leans, rad, until `settle` s after landing, and for how long after it he fights for his balance harder than usual. */
const FLIGHT = { from: 0.2, settle: 0.3, lean: 0.15, fight: 0.6 };
const LEAN_RATE = 1.8; // rad/s, how fast the rider shifts his weight
/** Careful: Ctrl held. lean: share of the usual lean; rate: share of the usual lean rate; grip, motor: shares of the spare grip and pull; notice, start: how soon he heeds the pedals and the balance reflex; crouch: knees a little more bent than standing, still short of a jump. */
const CAREFUL = { lean: 0.55, rate: 0.5, grip: 0.55, motor: 0.55, notice: 0.008, start: 0.07, feel: 0.01, crouch: 0.2 };
const EASE = { from: 0.2, rate: 0.5, raised: 0.3 }; // leaning further out than this, rad, goes slower, rad/s, while the shins meet the pads; faster overloads the motor. raised: once the pedals have come up
/**
 * Riding by the pointer. The pointer holds his chest at a place measured from the anchor, the point where the tyre stands.
 * It is only a wish: he gets there as fast as a man can move, and no further than the pedals, the pads and the motor hold him.
 */
const POINTER = {
  // Lean limits
  follow: 12, close: 2.5, open: 1, // how the limits of the lean move: 1/s, and at most rad/s in and out
  lean: 0.48, // furthest lean, rad
  dare: 0.5, // how far he follows a pointer beyond the safe part, as a share
  ahead: 0.6, // how far ahead he reads the slope, s
  spare: 0.75, // share of the motor he may ask for going forward
  back: 0.5, // and braking
  toes: 1.02, // how much of the pedal in front of the axle carries him
  heels: 0.58, // and behind it
  legs: 130, // what his legs can press into the rear pads, N·m
  press: 0.12, // his shins press this far into the front pads, rad
  // Down a steep slope, see #holds
  steep: 0.4, // sine of the slope
  pad: 0.22, // lean with the shins on the rear pads, rad
  run: 0.05, // pointer this far ahead of standing, rad: he goes instead of braking
  settle: 1, // how fast he moves over, rad/s
  rise: 0.6, // and stands up for it, m/s
  // How the body follows
  near: 14, // 1/s
  vx: 3, // m/s
  ax: 15, // m/s2
  up: 2, // m/s
  down: 1.2, // m/s
  push: 9, // m/s2
  stop: 5, // m/s2
  drop: 4, // m/s2
  knee: 2.1, // his knees close no further, rad
  bow: 1.3, // nor does he bow his trunk deeper, rad
  bare: 1.65, // without pads: nothing holds him down there
  over: 0.1, // how far his legs reach past standing, m
  // A flick up and the jump
  calm: 0.8, // slower is no flick, m/s
  sharp: 2, // full flick, m/s
  spent: 0.25, // how long it lasts, s
  eager: 1.6, // at its start
  leap: 1.55, // push-off, m/s
  kick: 25, // m/s2
  free: 60, // m/s2
  ready: 0.15, // knees bent in the air, m
  fold: 1.5, // m/s
  // Landing
  give: 0.04, // how far the pointer may run ahead of his real chest, m
  land: 0.08, // within a second after a jump
  yield: 0.02, // s
  // Let go
  glide: 0.35, // how fast the pointer goes back to standing, s
  letGo: 2, // the longest it may take on the ground, s
  // Strength
  strength: 0.7, // share of the full strength of the legs
  soft: 1, // legs at rest
  stiff: 8, // added when he moves fast
  hip: 3,
  brace: 8, // damping
  from: 0.3, // m/s
  full: 1.2, // m/s
  fade: 0.03, // s
  ap: 1900, // ankles, N·m/rad
  ad: 700, // N·m s/rad
  carry: 0.5, // share of the load of a landing they answer
  sense: 0.01, // s
  heel: 400, // weight to the heels when the pedals drop in front, N·m/rad
};

/** Hard braking: he sits back as on a chair and holds the top of the shell with one hand. crouch: how low; from, to: speed at which he sits down and gets up, m/s; hand: pull of the hand, N; lean: how much further back the hand lets him lean without pads, rad; rate, down: how fast he leans, rad/s, and sits down, 1/s: faster would overload the motor */
const SEAT = { crouch: 1, from: 2, to: 0.9, hand: 250, lean: 0.12, rate: 1.1, down: 3 };
/** Pedal rise the rider notices, and the light touch he then rides at, rad; trim: how quickly he
 * adjusts, m/s2 per rad; ease: how fast he shifts his weight, rad/s. Hurrying it would make the wheel surge and need the torque that is missing. */
const SLOPE = { from: 0.12, grip: 0.35, motor: 0.3, least: 0.03, rate: 0.6 }; // climbs steeper than `from`, rad: shares of the spare grip and pull he leans into, and how fast he does it, rad/s
const LIMIT = { notice: 0.015, feel: 0.04, trim: 15, ease: 0.25 };
const YIELD = 1.5; // how far the rider gives way to raised pedals, rad per rad
const FOOT_HOLD = 900; // N per foot
const OVERHEAD = { sign: { k: 60000, c: 500, mu: 0.3, r: 0.02 }, branch: { k: 6000, c: 250, mu: 0.4, r: 0.04 } }; // a branch gives, a sign does not
const INSTEP = { x: -0.015, y: 0.03, r: 0.025 }; // front of the ankle, on the foot body

/**
 * The whole ride: terrain, wheel, chassis, suspension, controller, rider.
 * No clock, DOM or global randomness: step() is a pure function of state and input.
 * input: { lean: -1..1, hard: bool (over-lean), careful: bool (slower, smaller lean, knees a little more bent, inside the wheel's limit), crouch: 0..1, extend: bool (straighten the legs; jumps from a crouch), swing: -1|0|1 }
 * The arms work on their own; `swing` is there for experiments and is not bound to any control.
 */
export class Simulator {
  /** at: where on the road he stands at the start, m. */
  constructor(overrides = {}, at = 0) {
    const cfg = this.cfg = derive(configure(overrides, defaults()));
    this.terrain = new Terrain(cfg.terrain);
    this.world = new World();
    this.t = 0; this.steps = 0;
    this.fallen = false; this.reason = null; this.airTime = 0; this.offTime = 0;
    this.input = { lean: 0, hard: false, careful: false, crouch: 0, extend: false, swing: 0, chest: null }; // chest: where the pointer holds his chest, {x, y} in metres from the anchor, or null: then the keys ride
    this.cruise = 0; this.cruiseI = 0; this.hopPhase = 'none'; this.hopT = 0; this.extendHeld = false; this.landed = 9; this.jumped = false; this.sink = 0; this.slip = 0; this.airDrag = 0;
    const effort = clamp((cfg.euc.mass - 16) / 22, 0, 1.6) ** 2 * (cfg.suspension.type === 'rigid' ? 0.3 : 1); // soft suspension swallows part of the push
    this.hop = Object.fromEntries(Object.entries(HOP.light).map(([k, v]) => [k, v + (HOP.heavy[k] - v) * (k === 'rate' ? effort : Math.min(1, effort))]));
    this.squeeze = false;
    this.maxSpeed = 0; this.wobble = 0; this.trouble = null; this.troubleAge = 0;
    this.saving = 0; this.saves = 0; this.feel = 0; this.saveT = 0; this.calm = 0; this.doom = 0; this.over = 0; this.heedV = null; this.heedLean = 0; this.pedalAcc = 0;

    const R = cfg.wheel.radius, E = cfg.euc;
    const tilt = (this.terrain.height(at + 0.1) - this.terrain.height(at - 0.1)) / 0.2, y = this.terrain.height(at) + R * Math.hypot(1, tilt) - 0.003;
    this.wheel = new Body('wheel', cfg.wheel.mass, cfg.wheel.inertia, at, y);
    this.chassis = new Body('chassis', E.chassisMass, E.inertia, at, y + E.comY);
    this.imu = new Imu(cfg.sensor, this.chassis, E.top, E.comY);
    this.suspension = new Suspension(this.chassis, this.wheel, cfg.suspension, E, R, this.world);
    this.balancer = new Balancer(cfg.pid, cfg.motor);
    this.world.bodies.push(this.wheel, this.chassis);
    this.world.constraints.push(this.suspension);
    this.rider = new Rider(cfg.rider, this.world, at, y + E.pedalY, at, { rear: E.pedalRear, front: E.pedalFront });
    // Standing: his chest from the anchor, the pedals over the ground, and the chest over the ankles.
    const pedals = this.chassis.toWorld(0, E.pedalY - E.comY).y, chest = this.rider.held;
    this.stand = { x: chest.x - this.wheel.x, y: chest.y - this.wheel.y + R };
    this.stood = pedals - this.wheel.y + R; this.tall = chest.y - pedals - 0.07; this.grab = null; this.padHelp = 0; // grab: state of the pointer while it is held

    // Feet on pedals (heel and toe), shins on front and rear pads, legs gripping the shell.
    this.pedals = []; this.pads = []; this.hooks = []; this.grips = [];
    for (const leg of this.rider.legs) {
      for (const lx of [leg.foot.back, leg.foot.front]) this.pedals.push({ foot: leg.foot, lx, c: new Contact(this.chassis, leg.foot) });
      for (const side of [1, -1]) for (const end of [-1, 1]) this.pads.push({ shin: leg.shin, side, end, c: new Contact(this.chassis, leg.shin) });
      this.hooks.push({ foot: leg.foot, c: new Contact(this.chassis, leg.foot) });
      this.grips.push({ shin: leg.shin, foot: leg.foot, row: new GripRow(this.chassis, leg.shin), boot: new GripRow(this.chassis, leg.foot) });
    }
    // Pads sit a set gap away from the shins of a normally standing rider.
    const p = this.rider.pose, up = E.padHeight;
    const shinX = -0.055 + Math.tan(p.shin) * (up - E.pedalY - 0.07);
    // The front pad leans forward, so a leaning shin meets it flat. x(h) is the face at height h over the axle.
    this.padHalf = 0.09;
    const front = shinX + 0.05 + E.frontGap, rear = shinX - 0.05 - E.rearGap, slope = Math.tan(E.frontAngle);
    this.padFace = (side, h) => (side > 0 ? front + slope * (h - up) : rear);
    // The pointer finds a pose with his shins no further forward than the pads let them, or his ankles.
    if (E.pads) this.rider.shinMax = Math.min(ANKLE_MAX, POINTER.press + Math.min(...[-1, 1].map((end) => { const h = up + end * this.padHalf; return Math.atan((this.padFace(1, h) - 0.05 - ANKLE_X) / (h - E.pedalY - 0.07)); })));
    // Ankle pad: a wedge over the instep. Its lower face points down and back, so lifting the
    // feet pulls the wheel up. It rests 3 mm clear of the foot in the normal stance.
    const th = 0.6, clear = INSTEP.r + 0.003;
    this.ankleFace = { nx: -Math.sin(th), ny: -Math.cos(th), x: INSTEP.x + clear * Math.sin(th), y: E.pedalY + 0.035 + INSTEP.y + clear * Math.cos(th) };

    const bump = (b, x, yy, r, m) => new CircleGround(b, x, yy, r, m);
    this.tyre = bump(this.wheel, 0, 0, R, { wheel: true, k: cfg.wheel.tyreK, c: cfg.wheel.tyreC, edge: cfg.wheel.edge, float: cfg.wheel.float });
    const c0 = -E.comY;
    this.shell = [
      bump(this.chassis, E.pedalFront, c0 + E.pedalY - 0.02, 0.015), bump(this.chassis, E.pedalRear, c0 + E.pedalY - 0.02, 0.015),
      bump(this.chassis, 0.8 * R, c0 + 0.26 * E.top, 0.05), bump(this.chassis, -0.8 * R, c0 + 0.26 * E.top, 0.05),
      bump(this.chassis, 0.48 * R, c0 + E.top - 0.06, 0.05), bump(this.chassis, -0.48 * R, c0 + E.top - 0.06, 0.05),
    ];
    const r = this.rider;
    this.bodyHits = [
      ['head', bump(r.head, 0, r.head.hi - 0.1, 0.1)], ['back', bump(r.torso, 0, r.torso.hi - 0.06, 0.1)], ['hip', bump(r.torso, 0, r.torso.lo, 0.1)],
      ...r.legs.map((l) => ['knee', bump(l.thigh, 0, l.thigh.lo, 0.06)]),
      ...r.arms.flatMap((a) => [['elbow', bump(a.fore, 0, a.fore.lo, 0.04)], ['hand', bump(a.fore, 0, a.fore.hi, 0.045)]]),
    ];
    // Head and shoulders can meet signs and branches.
    this.strikes = [['head', r.head, r.head.hi - 0.1, 0.1], ['shoulder', r.torso, r.torso.hi - 0.06, 0.1]].map(([name, body, ly, rad]) => ({ name, body, ly, rad, c: new Contact(GROUND, body) }));
    this.handleY = Math.max(E.top + 0.03, 0.45); // over the axle; low shells have a handle that pulls up
    this.seated = false; this.holding = false; this.hand = [new GripRow(this.chassis, r.arms[1].fore), new GripRow(this.chassis, r.arms[1].fore)];
    this.struck = null; this.wade = { force: 0, depth: 0, cover: null };
    this.footHits = r.legs.flatMap((l) => [l.foot.heel, l.foot.toe].map((x) => bump(l.foot, x, -0.015, 0.02, { mu: 0.9, k: 50000, c: 700 })));

    this.box = new BlackBox(this); this.judgement = new Judgement(this); this.why = []; this.tip = null;
    this.world.collectors.push((dt, out) => this.#collide(dt, out));
  }

  #collide(dt, out) {
    const B = this.chassis, E = this.cfg.euc, terrain = this.terrain;
    out.push(...this.tyre.collide(terrain, dt));
    for (const s of this.shell) out.push(...s.collide(terrain, dt));
    for (const f of this.footHits) out.push(...f.collide(terrain, dt));
    for (const [, h] of this.bodyHits) out.push(...h.collide(terrain, dt));
    if (this.cfg.terrain.overhead) this.#overhead(dt, out);

    // World normal axes of the chassis: u = forward, n = up.
    const ux = B.c, uy = B.s, nx = -B.s, ny = B.c;
    const ref = (lx, ly) => B.toWorld(lx, ly - E.comY);

    // Once off the wheel the rider is beside it, so the two no longer touch.
    const leaping = this.runner?.state === 'leap';
    if (this.fallen && !leaping) { for (const p of [...this.pedals, ...this.pads, ...this.hooks]) p.c.reset(); return; }
    for (const p of this.pedals) {
      const F = p.foot, w = F.toWorld(p.lx, -0.035);
      const dx = w.x - B.x, dy = w.y - B.y;
      const lx = dx * ux + dy * uy, depth = E.pedalY - E.comY - (dx * nx + dy * ny);
      // Solid at any depth: a foot that was on the pedal can never end up under it.
      if (depth > 0 && depth < 0.3 && lx > E.pedalRear - 0.08 && lx < E.pedalFront + 0.08) {
        p.c.prepare(dt, depth, nx, ny, dx, dy, w.x - F.x, w.y - F.y, { ...SHOE, k: SHOE.k * (1 + Math.max(0, depth - 0.01) / 0.003) });
        out.push(p.c);
      } else p.c.reset();
    }

    if (leaping) { for (const p of [...this.pads, ...this.hooks]) p.c.reset(); return; } // pushing off: only the pedals
    for (const p of this.pads) {
      const S = p.shin, h = E.padHeight + p.end * this.padHalf, w = ref(this.padFace(p.side, h), h);
      // Pad point against the shin line, whose radius is 5 cm.
      const rx = w.x - S.x, ry = w.y - S.y;
      const along = -S.s * rx + S.c * ry, across = S.c * rx + S.s * ry;
      const depth = 0.05 - p.side * across;
      if (E.pads && depth > 0 && depth < 0.12 && along > S.lo && along < S.hi) {
        const nX = -p.side * S.c, nY = -p.side * S.s; // from pad into the shin
        p.c.prepare(dt, depth, nX, nY, w.x - B.x, w.y - B.y, rx, ry, PAD);
        out.push(p.c);
      } else p.c.reset();
    }
    const K = this.ankleFace, hx = ux * K.nx + nx * K.ny, hy = uy * K.nx + ny * K.ny; // hook normal in the world
    for (const { foot: F, c } of this.hooks) {
      const w = ref(K.x, K.y), i = F.toWorld(INSTEP.x, INSTEP.y);
      const gap = (i.x - w.x) * hx + (i.y - w.y) * hy, depth = INSTEP.r - gap;
      const along = (i.x - w.x) * -hy + (i.y - w.y) * hx;
      if (E.anklePad && depth > 0 && depth < 0.06 && Math.abs(along) < 0.07) {
        const px = i.x - hx * INSTEP.r, py = i.y - hy * INSTEP.r;
        c.prepare(dt, depth, hx, hy, px - B.x, py - B.y, px - F.x, py - F.y, HOOK);
        out.push(c);
      } else c.reset();
    }
    // Squeezing legs always resist the wheel dropping away. They carry the rider's weight only
    // while he squeezes on purpose or the feet are light, as when settling back onto the pedals.
    this.#holdOn(dt, out);
    const light = this.squeeze && !((this.input.chest || this.grab) && this.airTime === 0) ? 1 : clamp(1 - this.footLoad / (2 * this.rider.totalMass), 0, 1);
    for (const g of this.grips) {
      const S = g.shin, w = S.toWorld(0, S.lo + E.padHeight - E.pedalY - 0.07);
      g.row.prepare(dt, E.grip * (this.squeeze ? this.hop.squeeze : 1) / 2, light, nx, ny, w.x - B.x, w.y - B.y, w.x - S.x, w.y - S.y);
      out.push(g.row);
      // Toe and heel cups of the ankle pads, with the pedal pins, keep each foot at its place fore
      // and aft. Only a pull stronger than FOOT_HOLD tears it off.
      const F = g.foot, dx = F.x - B.x, dy = F.y - B.y, off = dx * ux + dy * uy;
      if (Math.abs(off) < 0.12) {
        g.boot.prepare(dt, E.anklePad ? FOOT_HOLD : E.grip, 1, ux, uy, dx, dy, 0, 0);
        g.boot.center(off, 12);
        out.push(g.boot);
      } else g.boot.j = 0;
    }
  }

  /** Where the hand holds the shell: the handle on top. */
  get #handle() { return this.chassis.toWorld(-0.02, this.handleY - this.cfg.euc.comY); }

  /** The hand closes on the handle once it gets there, and lets go when he stands up. */
  #holdOn(dt, out) {
    const F = this.rider.arms[1].fore, h = this.#handle, p = F.toWorld(0, F.hi), dx = p.x - h.x, dy = p.y - h.y, B = this.chassis;
    this.holding = this.seated && Math.hypot(dx, dy) < (this.holding ? 0.2 : 0.12);
    if (!this.holding) { for (const g of this.hand) g.j = 0; return; }
    [[1, 0, dx], [0, 1, dy]].forEach(([nx, ny, off], i) => {
      this.hand[i].prepare(dt, SEAT.hand, 1, nx, ny, h.x - B.x, h.y - B.y, p.x - F.x, p.y - F.y);
      this.hand[i].center(off, 10);
      out.push(this.hand[i]);
    });
  }

  /** Signs and branches: a level or sagging bar the head can run into. */
  #overhead(dt, out) {
    const near = this.terrain.features(this.rider.head.x - 1, this.rider.head.x + 1).overhead;
    for (const s of this.strikes) {
      const p = s.body.toWorld(0, s.ly);
      let best = null;
      for (const o of near) {
        if (p.x < o.from - 0.3 || p.x > o.to + 0.3) continue;
        const M = OVERHEAD[o.kind], x = clamp(p.x, o.from, o.to), y0 = o.y - o.sag * (x - o.from) / (o.to - o.from);
        const y = o.kind === 'sign' ? clamp(p.y, y0, y0 + 0.4) : y0; // a sign is a plate, a branch a rod
        const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy), depth = s.rad + M.r - d;
        if (depth > 0 && d > 1e-6 && !(best?.depth > depth)) best = { depth, nx: dx / d, ny: dy / d, M, o };
      }
      if (!best) { s.c.reset(); continue; }
      const { nx, ny, depth, M, o } = best;
      if (!this.struck || this.t - this.struck.last > 1) this.struck = { t: this.t, kind: o.kind, part: s.name, speed: s.body.vx };
      this.struck.last = this.t;
      s.c.prepare(dt, depth, nx, ny, 0, 0, p.x - nx * s.rad - s.body.x, p.y - ny * s.rad - s.body.y, M);
      out.push(s.c);
    }
  }

  /** Snow, water, mud and sand hold the wheel back, more the faster it goes. In sand and mud it also sinks in, more the slower it goes or the more it slides. */
  #wade(dt) {
    const W = this.wheel, bottom = W.y - this.cfg.wheel.radius, on = this.terrain.coverAt(W.x), surface = on?.surface ?? this.terrain.surfaceAt(W.x);
    const depth = on ? clamp(on.top - bottom, 0, 2 * this.cfg.wheel.radius) : 0;
    let force = 0;
    const R = this.cfg.wheel.radius, load = (this.cfg.euc.mass + this.rider.totalMass) * 9.81;
    if (this.airTime === 0) this.sink = sinkStep(this.sink, dt, { soft: surface.soft, load, radius: R, wide: this.cfg.wheel.wide, v: Math.hypot(W.vx, W.vy), slip: Math.abs(this.slip) });
    this.tyre.sunk = this.sink;
    if (depth > 0 || this.sink > 0 || (this.airTime === 0 && surface.thick)) {
      const v = Math.hypot(W.vx, W.vy);
      force = wadeForce(this.airTime === 0 ? surface : {}, on?.cover, depth, v, this.cfg.terrain.viscosity, this.cfg.wheel.wide) + (this.airTime === 0 ? sinkForce(this.sink, R, load) : 0);
      const k = v > 1e-6 ? Math.min(0.5, force * dt * W.im / v) : 0;
      W.vx -= k * W.vx; W.vy -= k * W.vy;
    }
    this.wade.force = force; this.wade.depth = depth; this.wade.cover = depth > 0 ? on.cover : null;
  }

  /**
   * Lean at which the vertical through his centre of mass meets a point `along` the pedal, rad.
   * The pedal turns with the shell, so the meeting point moves when the shell pitches.
   */
  #leanOver(along) {
    const { rider: R, chassis: B, wheel: W, cfg } = this, pedalY = cfg.euc.pedalY - cfg.euc.comY;
    const h = Math.max(0.3, (R.com?.y ?? W.y + 0.55 * cfg.rider.height) - B.toWorld(0, pedalY).y);
    return Math.atan2(B.x + B.c * along - B.s * pedalY - W.x, h);
  }

  /**
   * Without pads he leans only until the weight line reaches the pedal edge. Past that the foot tips
   * over the edge and the motor is asked for more than the short pedal was meant to allow.
   * A centimetre stays in hand, so the toes still have a lever.
   */
  #pedalEdge() {
    const { pedalRear, pedalFront } = this.cfg.euc;
    return { back: this.#leanOver(pedalRear + 0.01), front: this.#leanOver(pedalFront - 0.01) };
  }

  /**
   * How far he can lean on a climb. Without pads all the drive goes through his toes, and holding a steep climb takes
   * most of their reach. He feels that and leans no further than the pedals can carry.
   */
  #toeLimit() {
    const { wheel: W, terrain: T, rider: R, cfg } = this, g = 9.81;
    const climb = Math.sin(Math.atan((T.hills(W.x + 0.35) - T.hills(W.x - 0.15)) / 0.5));
    if (climb < 0.1) return Infinity;
    const arm = (cfg.euc.mass + R.totalMass) * cfg.wheel.radius / (R.totalMass * g); // reach needed per m/s2
    const spare = Math.max(0.15, 0.8 * cfg.euc.pedalFront / arm - g * climb);          // m/s2 left for speeding up
    return (arm * (g * climb + spare)) / Math.max(0.5, R.com.y - W.y) + spare / g;
  }

  /**
   * On a climb part of the tyre's grip and of the motor's torque goes into holding the hill, and he leans into the rest.
   * Anyone feels that in his feet, unless told to push hard. What he does not feel is how much torque is left at speed.
   * It says how far he may lean, or Infinity on gentle ground. Without pads the toes are the limit, see above.
   */
  #slopeLimit() {
    const { terrain, wheel: W, cfg } = this, climb = Math.atan(terrain.hills(W.x + 0.8) - terrain.hills(W.x - 0.2));
    if (climb < SLOPE.from) return Infinity;
    const grip = terrain.surfaceAt(W.x).mu * Math.cos(climb), r = cfg.wheel.radius;
    const pull = motorLimits(cfg.motor, r).torqueAt(1.4 / r) / (r * 9.81 * (cfg.euc.mass + this.rider.totalMass));
    return Math.max(SLOPE.least, Math.min(SLOPE.grip * (grip - Math.sin(climb)), SLOPE.motor * (pull - Math.sin(climb))));
  }

  /** Rolling, air and ploughing: the drag of a steady ride, N. Soft ground rolls harder, as the tyre contact does. */
  #drag() {
    const surface = this.terrain.surfaceAt(this.wheel.x), mass = this.cfg.euc.mass + this.rider.totalMass;
    const float = surface.roll > 0.03 ? this.cfg.wheel.float : 1;
    // Wade slows the wheel; only the wheel's share of the mass turns that into the lean of the whole rider.
    return surface.roll * float * mass * 9.81 + Math.abs(this.airDrag) + this.wade.force * this.cfg.wheel.mass / mass;
  }

  /**
   * Lean that holds speed against drag alone, rad. Air is already in the drag; the wind
   * also pushes the body back, so the same lean over the axle needs a little more tilt.
   * A slope asks for more than this, and that lean is his to give.
   */
  #dragLean() {
    const mass = this.cfg.euc.mass + this.rider.totalMass, g = 9.81;
    return Math.atan(this.#drag() / (mass * g)) + Math.abs(this.airDrag) / (mass * g);
  }

  /**
   * Lean that only makes up for the air, rad. The wind pushes the body back, so the
   * same lean over the axle needs a little more tilt than the force alone would ask.
   */
  #airLean() {
    const mass = this.cfg.euc.mass + this.rider.totalMass, g = 9.81, air = Math.abs(this.airDrag);
    return Math.atan(air / (mass * g)) + air / (mass * g);
  }

  /**
   * Lean the motor can still hold at this speed, rad. Drag already takes its share of the
   * pull. The setting is added on top of the air, but only as far as the spare pull allows.
   */
  #motorLean() {
    const r = this.cfg.wheel.radius, mass = this.cfg.euc.mass + this.rider.totalMass, g = 9.81;
    const force = motorLimits(this.cfg.motor, r).torqueAt(Math.abs(this.wheel.w)) / r;
    const spare = Math.atan(Math.max(0, force - this.#drag()) / (mass * g));
    return this.#airLean() + Math.min(this.cfg.rider.maxLean, 0.7 * spare);
  }

  /**
   * Lean the wheel can still take without spinning, sliding or asking more of the motor than it has, rad.
   * Careful riding stays inside this, even when he is not looking ahead.
   */
  #carefulLimit() {
    const { terrain, wheel: W, cfg } = this, g = 9.81, mass = cfg.euc.mass + this.rider.totalMass;
    const climb = Math.atan(terrain.hills(W.x + 0.8) - terrain.hills(W.x - 0.2)), s = terrain.surfaceAt(W.x);
    const grip = Math.atan(Math.max(0.04, CAREFUL.grip * (s.mu * Math.cos(climb) - Math.max(0, Math.sin(climb)))));
    const force = motorLimits(cfg.motor, cfg.wheel.radius).torqueAt(Math.abs(W.w)) / cfg.wheel.radius;
    const pull = Math.atan(Math.max(0.04, CAREFUL.motor * Math.max(0, force - this.#drag()) / (mass * g)));
    return Math.min(grip, this.#airLean() + pull, cfg.rider.maxLean * CAREFUL.lean + this.#airLean());
  }

  /**
   * Speed hold as a rider does it. A lean θ gives a = g tan θ, so a speed error e
   * closes in time τ with lean e / (g τ). τ is the half-period of his centre of mass
   * as an inverted pendulum, plus the time to shift through a normal lean. The leftover
   * drift is taken up over that same τ. The loop still runs on a slope, but the lean
   * stays within what drag asks: enough to hold a flat ride, not a climb or a descent.
   */
  #holdLean(dt) {
    const v = this.rider.com?.vx ?? this.speed, e = this.cruise - v, g = 9.81;
    const h = Math.max(0.3, (this.rider.com?.y ?? this.wheel.y + 0.5 * this.cfg.rider.height) - this.wheel.y);
    const tau = Math.PI * Math.sqrt(h / g) + this.cfg.rider.maxLean / LEAN_RATE;
    const kp = 1 / (g * tau), ki = kp / tau, drag = this.#dragLean();
    const dir = Math.sign(this.cruise) || Math.sign(v) || 1;
    // Drag is the lean he already needs. The loop only trims around it, so a change of
    // speed or of ground does not unwind that lean and then spend seconds finding it again.
    this.cruiseI = clamp(this.cruiseI + e * ki * dt, -drag, drag);
    // Forward he may lean as far as drag asks. Back he only comes upright: leaning
    // further is braking, and a descent is not something this loop is there to hold.
    const lean = dir * drag + kp * e + this.cruiseI;
    return dir > 0 ? clamp(lean, 0, drag) : clamp(lean, -drag, 0);
  }

  /** How low the pointer can bring his chest straight down, m. */
  get tuck() { return this.tall - this.#lowest(0); }

  /** Height of the ground under the tyre, evened out over its length. */
  groundAt(x = this.wheel.x) { let y = 0; for (let i = -3; i <= 3; i++) y += this.terrain.height(x + i * 0.12); return y / 7; }

  /**
   * The furthest lean that can be held forward (front) and back (rear), rad. The motor has to push the wheel forward under him, against the slope,
   * and what he can load it with goes through his toes, and through the pads if his shins are on them.
   * T = drive torque: his weight ahead of the axle asks for T and for speeding up, and the slope takes its part of that.
   */
  #holds(dt, start, calm, seen, some) {
    const { wheel: W, terrain: G, rider: R, cfg } = this, K = POINTER, g = 9.81, r = cfg.wheel.radius, m = R.totalMass, all = m + cfg.euc.mass, v = W.vx;
    const x = W.x + Math.max(0, v) * K.ahead, climb = Math.sin(Math.atan(Math.max(G.hills(W.x + 0.3) - G.hills(W.x - 0.2), G.hills(x + 0.3) - G.hills(x - 0.2)) / 0.5));
    const pads = this.pads.reduce((sum, p) => sum + (p.side > 0 && p.c.active ? p.c.N.j / dt * (cfg.euc.padHeight + p.end * this.padHalf) : 0), 0);
    if (start) { this.padHelp = 0; }
    this.padHelp += (pads - this.padHelp) * Math.min(1, dt / 0.05);
    const toes = K.toes * Math.min(R.legs[0].foot.front, cfg.euc.pedalFront) * m * g * Math.sqrt(1 - climb * climb) + this.padHelp, motor = K.spare * motorLimits(cfg.motor, r).torqueAt(Math.abs(v) / r) - this.#drag() * r;
    // The motor counts at the speed he travels: in a jump the free wheel spins up, and that says nothing about the landing.
    const T = Math.max(0, Math.min(toes, motor)), h = Math.max(0.5, R.com.y - W.y);
    const most = clamp(T / (m * g * h) + T / (all * r * g) - climb, -0.3, K.lean);
    // Braking the same way through his heels, or with his shins on the rear pads. legs: what his legs can press there, N·m.
    const heel = K.heels * Math.min(-R.legs[0].foot.back, -cfg.euc.pedalRear) * m * g * Math.sqrt(1 - climb * climb), B = Math.min(cfg.euc.pads ? K.legs * R.strength : heel, K.back * motorLimits(cfg.motor, r).torqueAt(0));
    const down = Math.sin(Math.atan(Math.min(G.hills(W.x + 0.3) - G.hills(W.x - 0.2), G.hills(x + 0.3) - G.hills(x - 0.2)) / 0.5));
    let rear = v > 0 || down < -K.steep ? clamp(B / (m * g * h) + B / (all * r * g) + down, 0.05, K.lean) : K.lean;
    // Down a steep slope the heels alone cannot hold him back even if he stands upright. So he either rests his shins
    // on the rear pads and brakes, or leans forward and lets it run. In between he would tip over backwards.
    const free = -down - heel * (1 / (m * g * h) + 1 / (all * r * g));
    this.gap = cfg.euc.pads && down < -K.steep && free > -K.pad ? { from: -K.pad, to: free } : null;
    rear = Math.min(rear, some);
    if (this.gap) rear = Math.max(rear, K.pad + 0.02);
    this.#ease('front', Math.min(most, some), dt, start);
    this.#ease('safe', Math.min(K.lean, Math.max(calm, seen)), dt, start); // what he sees ahead: never further back than to standing
    this.#ease('rear', rear, dt, start);
  }

  /** A limit moves, it does not jump: quickly when there is less room, slowly when there is more. */
  #ease(key, to, dt, start) {
    if (start || this[key] == null) this[key] = to;
    else this[key] += clamp((to - this[key]) * POINTER.follow, -POINTER.close, POINTER.open) * dt;
  }

  /**
   * How low his chest can go at a lean, m above the ankles: until his ankles are bent as far as they go and the heels would
   * leave the pedals, or his knees are closed. The further he leans forward, the sooner that is. Worked out once.
   */
  #lowest(lean) {
    const K = POINTER, knee = this.cfg.euc.pads ? K.knee : K.bare, n = 24, from = -K.lean, step = 2 * K.lean / n;
    this.depths ??= Array.from({ length: n + 1 }, (_, k) => {
      const R = this.rider; let hi = this.tall, lo = this.tall - 0.7;
      for (let i = 0; i < 10; i++) { const y = (lo + hi) / 2, p = this.#poseAt(from + k * step, y); if (p.shin > ANKLE_MAX || p.shin - p.thigh > knee || p.torso > K.bow) lo = y; else hi = y; }
      return hi;
    });
    const at = clamp((lean - from) / step, 0, n), k = Math.min(n - 1, Math.floor(at));
    return this.depths[k] + (this.depths[k + 1] - this.depths[k]) * (at - k);
  }

  /** The pose with the chest at height y above the ankles and this lean. */
  #poseAt(lean, y) {
    let lo = -1, hi = 1.2;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (this.rider.zed(m, y).lean > lean) hi = m; else lo = m; }
    return this.rider.zed(lo, y);
  }

  /**
   * Outlines of places for his chest, m from the anchor. reach: where his joints and the pads let it go; it does not depend on the ride.
   * Inside it safe: where he goes without fear; feared: where he goes only half way; loose: where feet, pads and motor could not
   * hold him, in front and behind. Those that are empty now are left out. The poses are worked out once, and the edges are read
   * between them, so that they move smoothly.
   */
  zones() {
    const { rider: R } = this, K = POINTER, rows = 14, cols = 32, from = -K.lean, step = 2 * K.lean / cols;
    // table[k][i]: lean k, from standing (0) down to his lowest (rows).
    this.table ??= Array.from({ length: cols + 1 }, (_, k) => {
      const lean = from + k * step, low = this.#lowest(lean);
      return Array.from({ length: rows + 1 }, (_, i) => { const c = R.chestOf(this.#poseAt(lean, this.tall + (low - this.tall) * i / rows)); return { x: c.x + ANKLE_X, y: c.y + 0.07 }; });
    });
    const place = (lean, i) => {
      const at = clamp((lean - from) / step, 0, cols), k = Math.min(cols - 1, Math.floor(at)), f = at - k, a = this.table[k][i], b = this.table[k + 1][i];
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f + this.stood };
    };
    // Everything between two leans: along the straight legs, down, along the lowest places and up again.
    const across = Array.from({ length: 17 }, (_, i) => i / 16), down = Array.from({ length: rows + 1 }, (_, i) => i);
    const between = (a, b) => [...across.map((f) => place(a + (b - a) * f, 0)), ...down.map((i) => place(b, i)), ...across.map((f) => place(b + (a - b) * f, rows)), ...down.map((i) => place(a, rows - i))];
    const front = this.front ?? K.lean, rear = -Math.max(this.rear ?? K.lean, -front), safe = Math.max(rear, Math.min(front, this.safe ?? front)), some = (a, b) => (b - a > 0.01 ? [between(a, b)] : []);
    return { reach: between(-K.lean, K.lean), safe: between(rear, safe), feared: some(safe, front), loose: [...some(-K.lean, rear), ...some(front, K.lean)] };
  }



  /**
   * Where the pointer is now. Let go, it glides back to standing by itself and only then the keys take over, so he straightens
   * up without a jerk and lands the jump he is in. A key ends it at once, but not in the air. null: the keys ride.
   */
  #pointer(dt) {
    const { input: I, grab: q, stand } = this, K = POINTER;
    if (I.chest) { if (q) q.ease = null; return I.chest; }
    if (!q) return null;
    const e = q.ease ??= { x: q.x, y: Math.min(q.y, stand.y), t: 0 }, k = Math.min(1, dt / K.glide);
    if (this.airTime > 0) e.t = 0; else e.t += dt;
    e.x += (stand.x - e.x) * k; e.y += (stand.y - e.y) * k;
    const there = Math.hypot(q.x - stand.x, q.y - stand.y) < 0.03 && Math.abs(q.vy) < 0.2, key = I.lean || I.crouch || I.extend;
    return e.t > (key ? 0 : there ? 0.15 : K.letGo) ? null : e;
  }

  /** One tick with the pointer held. No phases: contact, load and the pointer decide everything. */
  #pull(dt, planted, H) {
    const { wheel: W, chassis: B, rider: R, cfg, stand, stood, input: { careful } } = this, K = POINTER, start = !this.grab;
    const pedalY = B.toWorld(0, cfg.euc.pedalY - cfg.euc.comY).y, under = this.groundAt();
    // x, y: the pointer that the body follows, as the wanted one but no faster than a man can move.
    const q = this.grab ??= { x: R.held.x - W.x, y: R.held.y - under, vx: 0, vy: 0, seen: H.y, at: this.t, pace: 0, climb: 0, flick: 0, flew: -9, rush: 0, tense: 0, tilt: null, lift: 0, brakes: false, goes: false };
    this.cruise = Math.abs(this.speed) < 0.8 ? 0 : this.speed; this.cruiseI = 0; this.heedV = null; this.extendHeld = true; // let go, and he holds this speed

    // He pushes off as hard as the pointer was flicked up, not for as long as it stays up there: one flick, one jump.
    if (H.y !== q.seen) { q.pace = (H.y - q.seen) / Math.min(0.05, Math.max(this.t - q.at, dt)); q.seen = H.y; q.at = this.t; } else if (this.t - q.at > 0.05) q.pace = 0;
    q.climb += (q.pace - q.climb) * Math.min(1, dt / 0.02);
    q.flick = Math.max(q.flick - dt / K.spent, K.eager * clamp((q.climb - K.calm) / (K.sharp - K.calm), 0, 1));
    const leap = H.y > stand.y + 0.05 ? Math.min(1, q.flick) : 0, mix = (a, b) => a + (b - a) * leap;
    const share = (R.totalMass + cfg.euc.mass) / R.totalMass, up = mix(K.up, K.leap * share) * share; // pushes harder off a heavy wheel

    q.vx += clamp(clamp((H.x - q.x) * K.near, -K.vx, K.vx) - q.vx, -K.ax * dt, K.ax * dt);
    // Within reach he starts and stops softly enough to keep the wheel on the ground. Above his reach there is nothing
    // to stop for: his legs run out, and he takes off. Without a flick he stops at his full height, however high the pointer is.
    // The limits are for his weight, not for his chest: near standing the hips drop much faster than the chest.
    const px = q.x - ANKLE_X, py = q.y - stood - 0.07, gear = clamp((R.zed(px, py).high - R.zed(px, py - 0.01).high) / 0.01, 0.6, 4);
    const low = this.#lowest(R.leanTarget) + stood + 0.07, top = stand.y + K.over, gap = clamp(H.y, low, leap > 0 ? Infinity : stand.y) - q.y;
    const vy = gap > 0 ? Math.min(up, Math.sqrt(2 * mix(K.stop, K.free) * gap), gap * K.near) : -Math.min(K.down / gear, Math.sqrt(2 * 14 * -gap), -gap * K.near);
    q.vy += clamp(vy - q.vy, -K.drop / (q.vy > 0.3 ? 1 : gear) * dt, mix(K.push, K.kick) * dt);
    if (q.y + q.vy * dt < low) q.vy = Math.max(0, (low - q.y) / dt);
    // Off the ground he keeps his knees bent, whatever the pointer says: that is what he will land on.
    if (this.airTime > 0.04 && q.y > stand.y - K.ready) q.vy = -Math.min(K.fold, (q.y - stand.y + K.ready) * 20);
    if (q.y + q.vy * dt > top) { q.y = top; q.vy = 0; }
    q.x += q.vx * dt; q.y += q.vy * dt;
    // Pressed down by a landing he gives way first and stands up from there. Only a flick makes him push against it.
    if (this.airTime > 0.08) q.flew = this.t;
    if (leap === 0 && this.airTime === 0) {
      const real = R.held.y - under + (this.t - q.flew < 1 ? K.land : K.give);
      if (q.y > real) { q.y += (real - q.y) * Math.min(1, dt / K.yield); q.vy = Math.min(q.vy, Math.max(0, R.com.vy)); }
    }

    // The place from the ankles, and no further out than he can be held up.
    let x = q.x - ANKLE_X;
    // Braking down a steep slope he stands up: with bent knees his shins do not reach the rear pads.
    q.lift += clamp((this.gap && q.brakes ? Math.max(0, stand.y - 0.02 - q.y) : 0) - q.lift, -K.rise * dt, K.rise * dt);
    const y = Math.max(q.y + q.lift - stood - 0.07, this.#lowest(R.leanTarget)), lean = (at) => R.zed(at, y).lean, to = lean(x);
    const calm = Math.max(0, lean(stand.x - ANKLE_X)), some = careful ? this.#carefulLimit() : Infinity;
    if (R.com) this.#holds(dt, start, calm, this.judgement.look().cap, some);
    let want = clamp(to, -this.rear, Math.max(this.front, -this.rear));
    // Beyond the safe part he follows only by a share: it is scary, but he pushes on. Shift overrides it.
    if (want > this.safe) want = this.safe + K.dare * (want - this.safe);
    if (this.gap) q.goes = to > calm + (q.goes ? K.run / 3 : K.run); // ahead of standing: go. Standing or behind: brake
    if (this.gap && want > this.gap.from && want < this.gap.to) want = q.goes ? this.gap.to : this.gap.from;
    q.brakes = !!this.gap && want <= this.gap.from;
    // On steep ground he moves over to the pads without haste: falling onto them would overload the motor.
    if (this.gap) want = q.tilt = (q.tilt ??= R.lean) + clamp(want - q.tilt, -K.settle * dt, K.settle * dt); else q.tilt = null;
    if (Math.abs(to - want) > 1e-4) { let lo = -0.9, hi = 1.2; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (lean(m) > want) hi = m; else lo = m; } x = lo; }

    q.rush = Math.max(clamp((Math.abs(q.vy) - K.from) / K.full, 0, 1), q.rush * (1 - dt / K.fade));
    q.tense = this.airTime > 0 ? 0.15 : Math.max(0, q.tense - dt); this.squeeze = q.rush > 0.05 || q.tense > 0;
    this.hopPhase = 'none'; this.seated = false;
    const tip = this.#reflex(dt), swing = this.airTime === 0 ? (tip ? -tip : this.#risk()) : 0; this.saving = 0; this.doom = 0; // the arms are his own, the place of the chest is not
    R.pull(dt, { x, y, rush: q.rush, K, swing, dip: clamp(-B.a - this.balancer.setpoint, 0, 0.3) }, { wheel: W, chassis: B, pedalY, planted, airborne: this.airTime > 0.005, footLoad: this.footLoad, most: Math.max(0, motorLimits(cfg.motor, 1).torqueAt(Math.abs(W.w)) - this.padHelp) });
  }


  /** Turn player intent into rider targets. */
  #intent(dt) {
    const { rider: R, input: I, cfg } = this, v = this.speed;
    let lean;
    if (Math.abs(I.lean) > 0.01) {
      // The setting is the lean he adds to go faster. Air already asks for its own lean,
      // so at speed the same setting still leaves him something to accelerate with.
      const want = I.hard ? cfg.rider.hardLean : cfg.rider.maxLean;
      lean = I.lean > 0 ? this.#airLean() + want : I.lean * want;
      if (I.lean > 0 && !I.hard) lean = Math.min(lean, this.#motorLean());
      if (I.careful) lean = clamp(lean, -this.#carefulLimit(), this.#carefulLimit());
      lean = clamp(lean, -cfg.euc.leanBack - (this.holding && !cfg.euc.pads ? SEAT.lean : 0), cfg.euc.leanForward);
      this.cruise = Math.abs(v) < 0.8 ? 0 : v; this.cruiseI = 0;
    } else if (cfg.rider.holdSpeed) lean = this.#holdLean(dt);
    else lean = 0;

    // What he sees ahead limits what the player can make him do. Shift overrides it.
    const plan = this.judgement.look();
    lean = Math.max(Math.min(lean, plan.cap), I.lean < 0 ? Math.min(plan.floor, 1.5 * plan.floor) : plan.floor); // told to brake, he brakes harder, but still within the grip

    if (cfg.euc.pads && !I.hard && v > -0.5) { this.slopeCap = this.#slopeLimit(); lean = Math.min(lean, this.slopeCap); } else this.slopeCap = Infinity;
    if (I.careful && v > -0.5) lean = clamp(lean, -this.#carefulLimit(), Math.min(lean, this.#carefulLimit()));
    if (!cfg.euc.pads && !I.hard && R.com) {
      const edge = this.#pedalEdge();
      lean = clamp(lean, edge.back, Math.min(lean, v > -0.5 ? this.#toeLimit() : Infinity, edge.front));
    }

    // Raised pedals tip the rider back, and the rider gives way. Over-leaning pushes through it.
    const rise = -this.balancer.setpoint; // nose-up positive
    if (I.hard && I.lean) lean -= rise * 0.3;
    else {
      if (I.lean) lean = this.#heed(dt, lean, rise * Math.sign(v), v);
      else this.heedV = null;
      lean -= Math.sign(rise) * Math.max(0, Math.abs(rise) - LIMIT.feel) * YIELD; // beyond the light touch, give way at once
    }
    if (I.hard) this.heedV = null;
    if (rise * Math.sign(v) > LIMIT.feel && Math.abs(v) < Math.abs(this.cruise) && this.hopPhase === 'none') this.cruise = v; // do not fight the limiter

    // Legs. Crouch bends the knees. Extend straightens them: from a crouch that is a jump,
    // otherwise the rider simply stands on straight legs for as long as it is held.
    // He pulls himself down by the grip of his legs, faster than he would fall.
    const saving = this.#reflex(dt);
    if (saving) lean = clamp(lean - saving * REFLEX.back, -0.3, 0.3);
    if (!cfg.euc.pads && !I.hard && R.com) { const edge = this.#pedalEdge(); lean = clamp(lean, edge.back, edge.front); }

    let crouch = 0.1 + 0.77 * Math.max(I.crouch, plan.crouch), crouchRate = crouch > R.crouch ? 4.4 : 2.5, power = 1, straight = 0, brace = 1;
    if (I.careful) crouch = Math.max(crouch, CAREFUL.crouch); // knees a little more bent, so the stance shows and bumps are softer
    const extend = I.extend || plan.extend, pressed = extend && !this.extendHeld;
    this.extendHeld = extend;
    this.hopT += dt;
    const go = (phase) => { this.hopPhase = phase; this.hopT = 0; };
    if (this.hopPhase === 'none' && pressed && R.crouch > 0.25) go('load');
    else if (['none', 'stand'].includes(this.hopPhase) && !I.crouch && this.airTime > FLIGHT.from) { go('reach'); this.jumped = false; } // thrown off a crest: he gets ready to land, as after a jump
    // In the air there is nothing to lean against, and just after landing the tyre has enough to do.
    this.landed = this.airTime > FLIGHT.from && !this.jumped ? 0 : this.landed + dt;
    if (this.landed < FLIGHT.settle) lean = clamp(lean, -FLIGHT.lean, FLIGHT.lean);
    // One jump: finish sinking, push off, carry the wheel up, reach for the ground, soak up the landing, stand up.
    if (this.hopPhase === 'load') {
      crouch = Math.max(crouch, 0.75);
      if (this.hopT > 0.6 || (R.crouch >= 0.7 && R.com.vy > -0.1)) { go('push'); this.jumped = true; }
    } else if (this.hopPhase === 'push') {
// Straighten all the way. The wheel follows only once legs and body are long.
      crouch = 0; crouchRate = this.hop.rate * R.drive ** 2; power = this.hop.power;
      if (this.airTime > 0.01 || this.hopT > 0.35) go('carry');
    } else if (this.hopPhase === 'carry') {
      crouch = 1; crouchRate = 12; brace = 1.5;
      if (this.airTime > 0.05 && R.com.vy < this.hop.reach) go('reach');
      else if (this.hopT > 0.6) go('stand'); // never got off the ground
    } else if (this.hopPhase === 'reach') {
      crouch = 0.11; crouchRate = 8; brace = 2;
      if (this.airTime === 0) go('absorb');
    } else if (this.hopPhase === 'absorb') {
      crouch = 0.44; crouchRate = 1.5; brace = 5; // knees give and resist, like dampers rather than springs
      if (this.hopT > 0.13 && Math.abs(R.com.vy) < 0.45) go('stand');
    } else if (this.hopPhase === 'stand') {
      crouchRate = 2.8; brace = 2;
      if (R.crouch <= crouch + 0.01 || I.crouch) { go('none'); this.jumped = false; }
    } else if (I.extend) { crouch = 0; straight = 1; }
    this.seated = I.hard && I.lean < 0 && this.hopPhase === 'none' && !saving && v > (this.seated ? SEAT.to : SEAT.from);
    if (this.seated) { crouch = Math.min(SEAT.crouch, 0.15 + 1.8 * (cfg.euc.leanBack + (cfg.euc.pads ? 0 : SEAT.lean))); crouchRate = SEAT.down; straight = 0; } // no lower than he can balance
    if (saving && this.hopPhase === 'none') { crouch = Math.max(crouch, REFLEX.crouch); straight = 0; }
    // Legs clamp the shell for any quick move, and relax once it is over.
    this.squeeze = this.hopPhase !== 'none' || Math.abs(R.crouch - crouch) > 0.02;
    const back = I.lean < 0 && v > 0.5 && !this.seated && !saving && this.hopPhase === 'none';
    const full = cfg.rider.maxLean + (I.lean > 0 ? this.#airLean() : 0);
    // Raised pedals: come off a large lean quickly, then settle at the slow ease that holds the limit.
    const heedRate = this.heedV === null ? 0 : R.leanTarget - lean > 0.06 ? LEAN_RATE : LIMIT.ease;
    const rate = saving ? REFLEX.rate : this.seated ? SEAT.rate : this.heedV !== null ? heedRate : Math.abs(lean) > full && R.leanTarget * Math.sign(lean) > EASE.from ? (Math.abs(rise) > LIMIT.notice ? EASE.raised : EASE.rate) : this.slopeCap < Infinity && I.lean > 0 && lean > R.leanTarget ? SLOPE.rate : this.#leanRate(lean);
    return { lean, back, hold: this.seated ? { ...this.#handle, side: 1 } : null, hop: this.hopPhase, strength: this.hopPhase === 'push' ? this.hop.strength : 1, leanRate: I.careful && !saving ? rate * CAREFUL.rate : rate, crouch, crouchRate, power, straight, brace, swing: saving ? -saving : this.#risk() || I.swing };
  }

  /**
   * Heeding the pedals. Once they start to rise the rider stops asking for more speed: he eases the
   * lean until they rest at a small angle he can feel, and holds the speed that goes with it.
   * Returns the lean he settles for, never more than `lean`. up: pedal rise in the direction of travel.
   */
  #heed(dt, lean, up, v) {
    const dir = Math.sign(v), speed = (this.rider.com?.vx ?? v) * dir;
    if (lean * dir <= 0 || Math.abs(v) < 0.5) { this.heedV = null; return lean; }
    if (this.heedV === null) {
      if (up < (this.input.careful ? CAREFUL.notice : LIMIT.notice)) return lean;
      this.heedV = speed;
      this.heedLean = this.rider.leanTarget * dir * 0.85; // a first, gentle easing off
    }
    // Pedals higher than the light touch: go slower. Lower: there is room, creep up again.
    this.heedV += clamp((LIMIT.feel - up) * LIMIT.trim, -2.5, 0.4) * dt;
    if (this.heedV > speed + 1.5) { this.heedV = null; return lean; } // the limit is far away again
    const e = this.heedV - speed;
    this.heedLean = clamp(this.heedLean + e * 0.04 * dt, -0.1, 0.3);
    return dir * Math.min(lean * dir, clamp(0.1 * e + this.heedLean, -0.15, 0.3));
  }

  /**
   * How fast he shifts his weight, rad/s. To lean back, the wheel must first run ahead of him, and that takes torque
   * on top of what the ride already needs. He feels how much the motor can still give and takes the time it needs.
   */
  #leanRate(lean) {
    const { rider: R, wheel: W, cfg } = this;
    if (this.speed < 0.5 || lean >= R.leanTarget || !R.com) return LEAN_RATE;
    const push = motorLimits(cfg.motor, 1).torqueAt(Math.abs(W.w)) / (cfg.wheel.radius * R.totalMass) - 9.81 * this.terrain.surfaceAt(W.x).roll - this.wade.force / R.totalMass; // m/s2 to spare
    return clamp(0.15 * push, 0.25, LEAN_RATE);
  }

  /** Trouble brewing but not yet a fall: the arms start swinging on their own. Same signs as the reflex, felt earlier. */
  #risk() {
    if (this.airTime > 0.02 || this.hopPhase !== 'none') return 0;
    return Math.abs(this.feel) > REFLEX.arms ? -Math.sign(this.feel) : this.over > REFLEX.armsLean ? -Math.sign(this.rider.leanRate) : 0;
  }

  /**
   * Balance reflex. When the pedals tilt away from where the controller wants them, the rider
   * throws the weight the other way and swings the arms for extra momentum. Returns the direction
   * being fought: +1 tipping forward, -1 tipping back, 0 when all is well.
   */
  #reflex(dt) {
    const e = -this.chassis.a - this.balancer.setpoint;
    const on = this.airTime < 0.02 && !['push', 'carry', 'reach'].includes(this.hopPhase); // a push-off is no loss of balance
    // Felt through the feet with a short delay: how far the pedals tilt, and how fast they are going.
    this.feel += (e - this.chassis.w * REFLEX.ahead - this.feel) * Math.min(1, dt / (this.input.careful ? CAREFUL.feel : 0.02));
    // The body can also go over while the pedals still look level, say when the tyre slides.
    const R = this.rider, past = R.lean - R.leanTarget, going = Math.sign(R.leanRate);
    this.over = on && this.hopPhase === 'none' && past * going > 0 && Math.abs(R.leanRate) > 0.5 ? Math.abs(past) : 0;
    if (!this.saving) {
      if (this.over > REFLEX.lean) { this.saving = going; this.saveT = 0; this.calm = 0; this.saves++; return this.saving; }
      if (on && Math.abs(this.feel) > (this.input.careful ? CAREFUL.start : REFLEX.start)) { this.saving = Math.sign(this.feel); this.saveT = 0; this.calm = 0; this.saves++; }
      return this.saving;
    }
    if (this.airTime < 0.02) this.saveT += dt; // he waits for the ground before he gives up
    this.calm = Math.abs(this.feel) < REFLEX.end && this.over < REFLEX.lean / 2 ? this.calm + dt : 0;
    if (this.calm > 0.12) this.saving = 0;
    return this.saving;
  }

  step() {
    const { dt } = this.cfg;
    const { wheel: W, chassis: B, rider: R, cfg } = this;
    if (!this.fallen) {
      const planted = this.footLoad > 60 || this.steps < 50;
      const hold = this.#pointer(dt);
      if (hold) this.#pull(dt, planted, hold); else {
        this.grab = null;
        if (planted && this.airTime === 0) this.stood += (B.toWorld(0, cfg.euc.pedalY - cfg.euc.comY).y - this.groundAt() - this.stood) * dt / 0.5; // the suspension settles under him
        R.update(dt, this.#intent(dt), { wheel: W, chassis: B, pedalY: B.toWorld(0, cfg.euc.pedalY - cfg.euc.comY).y, planted, most: this.landed < FLIGHT.settle ? motorLimits(cfg.motor, 1).torqueAt(Math.abs(W.w)) : Infinity, airborne: this.airTime > (this.hopPhase === 'none' ? 0.01 : 0), footLoad: this.footLoad });
      }
    }
    if (this.runner) {
      const sum = (list) => list.reduce((s, h) => s + h.force, 0), hits = (re) => sum(this.bodyHits.filter(([n]) => re.test(n)).map(([, h]) => h));
      this.runner.update(dt, { feet: [sum(this.footHits.slice(0, 2)), sum(this.footHits.slice(2))], hands: hits(/hand|elbow/), body: hits(/head|back|hip|knee/), pedals: this.footLoad });
      if (this.runner.state !== 'leap' && this.balancer.on) this.balancer.off();
    }
    // The motor sits between wheel and axle: it feels their relative speed and pushes them
    // apart. On a lever the axle turns over bumps, and back-EMF drags the wheel after it.
    // The balance sensor always sits in the body; pitch is nose-down positive. It is what the controller believes, not the truth.
    const A = this.suspension.axle;
    this.imu.read(dt, A.w - W.w, cfg.wheel.radius);
    const T = this.balancer.update(dt, this.imu.pitch, this.imu.rate, A.w - W.w, cfg.wheel.radius)
      + this.balancer.backEmf(dt, A.w - W.w, A.w - B.w);
    W.w -= T * dt * W.ii;
    A.w += T * dt * A.ii;
    this.wobble += ((B.w ** 2) - this.wobble) * dt; // mean square over about 1 s

    // Air pushes on every part of the rider, on the shell and on the wheel, by the area each turns to the wind.
    let air = 0;
    for (const b of this.world.bodies) {
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 0.01) continue;
      const area = b === B ? 0.05 : b === W ? 0.02 : R.area(b, b.vx / sp, b.vy / sp);
      const f = 0.6 * cfg.air.drag * area * sp; // N per m/s: half the density of air, times area, times speed
      air += f * b.vx;
      b.vx -= f * dt * b.im * b.vx; b.vy -= f * dt * b.im * b.vy;
    }
    this.airDrag = air; // N, against the direction of travel

    this.#wade(dt);
    const vy0 = B.vy;
    this.world.step(dt);
    this.pedalAcc = (B.vy - vy0) / dt;
    this.t += dt; this.steps++;
    this.slip = this.tyre.slip;
    this.airTime = this.tyre.live.length ? 0 : this.airTime + dt;
    this.maxSpeed = Math.max(this.maxSpeed, Math.abs(this.speed));
    if (!this.fallen) { this.box.watch(); this.#checkFall(dt); }
  }

  #checkFall(dt) {
    const hit = this.bodyHits.find(([, h]) => h.live.length);
    // In the air nobody steps off: he stays with the wheel and sees how it lands. Only hitting something ends the ride there.
    if (this.airTime > 0.02 && !hit && Math.abs(this.chassis.a) < 1.2 && Math.abs(this.rider.lean) < 1.4) { this.offTime = this.doom = 0; return; }
    const pitch = -this.chassis.a;
    const foot = this.rider.legs[0].foot, d = foot.x - this.chassis.x, e = foot.y - this.chassis.y;
    const lx = this.chassis.c * d + this.chassis.s * e, ly = -this.chassis.s * d + this.chassis.c * e + this.cfg.euc.comY - this.cfg.euc.pedalY - 0.035;
    this.offTime = Math.abs(lx) > 0.13 || ly > 0.12 || ly < -0.06 ? this.offTime + dt : 0;
    const overload = this.balancer.saturated > 0.05;
    const slip = Math.abs(this.slip);
    // Remember which went first, grip or torque: one usually drags the other along.
    const now = slip > 1 && this.airTime === 0 ? 'slip' : overload ? 'overload' : null;
    if (now) { this.trouble ??= now; this.troubleAge = 0; } else if ((this.troubleAge += dt) > 0.5) this.trouble = null;
    const fresh = this.landed < FLIGHT.fight, tipped = Math.abs(pitch) > (fresh ? 0.85 : 0.55); // fresh from a flight he fights for it longer
    let why = null;
    if (tipped && this.trouble === 'slip') why = line('say.slip');
    else if (tipped) why = overload ? line('say.overload') : pitch > 0 ? line('say.pitchFwd') : line('say.pitchBack');
    else if (hit) why = line(this.trouble === 'slip' ? 'say.bodyHitSlip' : overload ? 'say.bodyHitOverload' : 'say.bodyHit', { part: hit[0] });
    else if (this.offTime > 0.08) why = line('say.feetOff');
    else if (Math.abs(this.rider.lean) > 0.95) why = this.rider.lean > 0 ? line('say.fellFwd') : line('say.fellBack');
    // The rider gives up before the wheel is on its side: when saving it clearly does not work.
    // A kerb jolts the pedals for an instant and is no reason to jump; danger that lasts is.
    const felt = Math.abs(this.feel), heading = Math.abs(this.rider.lean + this.rider.leanRate * 0.31);
    this.doom = this.airTime < 0.02 && (felt > REFLEX.giveUp || heading > REFLEX.topple || this.over > REFLEX.leanOut) ? this.doom + dt : 0;
    if (!why && this.saving && (this.doom > (fresh ? 3 : 1) * REFLEX.sure || (this.saveT > REFLEX.patience && felt > REFLEX.start))) {
      why = this.trouble === 'slip' ? line('say.slip') : overload || this.trouble ? line('say.overload') : this.saving > 0 ? line('say.pitchFwd') : line('say.pitchBack');
    }
    if (why) this.leaveWheel(why);
  }

  /** The ride is over: motor off, and the rider carries on on foot. */
  leaveWheel(why) {
    this.fallen = true;
    const { headline, why: steps, tip } = this.box.explain(why);
    this.reason = headline; this.why = steps; this.tip = tip;
    this.fellAt = this.wheel.x;
    this.exitSpeed = this.rider.com?.vx ?? this.speed;
    this.runner = new Runner(this.rider, this.terrain);
  }

  get speed() { return this.wheel.vx; }
  get footLoad() { return this.pedals.reduce((s, p) => s + p.c.normalForce, 0); }

  /** Can he pick up the wheel and ride on? Only if he stayed on his feet. */
  get canContinue() { return this.fallen && this.runner.state === 'stood'; }

  /** A new ride on the same road from where this one ended, or from the nearest place before it where he can get on. */
  continued() { return new Simulator(this.cfg, this.terrain.footing(this.fellAt)); }

  /** Read-only snapshot for the HUD and tests. */
  telemetry() {
    const { wheel: W, balancer: M, suspension: S } = this;
    return {
      t: this.t, x: W.x, speed: this.airTime > 0.03 ? W.vx : Math.sign(W.vx) * Math.hypot(W.vx, W.vy), slip: this.slip, pitch: -this.chassis.a, setpoint: M.setpoint, wobble: Math.sqrt(this.wobble), axleAngle: -S.axleAngle, kick: M.kick,
      lean: this.rider.lean, leanTarget: this.rider.leanTarget, torque: M.torque, load: M.load, rise: -M.setpoint, riseReason: M.reason,
      knee: this.rider.legs[1].thigh.a - this.rider.legs[1].shin.a,
      suspension: S.cfg.type === 'rigid' ? 0 : S.s, travel: this.cfg.suspension.travel, airborne: this.airTime > 0.03,
      surface: this.terrain.surfaceAt(W.x).name, sensorError: this.imu.error, wade: this.wade.force, air: this.airDrag, wadeDepth: this.wade.depth, sink: this.sink, pedalAcc: this.pedalAcc, fallen: this.fallen, reason: this.reason, notice: this.judgement.notice, why: this.why, tip: this.tip, saving: this.saving, onFoot: this.runner?.state ?? null, exitSpeed: this.exitSpeed ?? 0,
      hookForce: this.hooks.reduce((s, p) => s + p.c.normalForce, 0),
      padForce: [1, -1].map((side) => this.pads.filter((p) => p.side === side).reduce((s, p) => s + p.c.normalForce, 0)),
    };
  }

  /** Every number that defines the state, for determinism checks. */
  fingerprint() { return this.world.bodies.flatMap((b) => [b.x, b.y, b.a, b.vx, b.vy, b.w]); }
}
