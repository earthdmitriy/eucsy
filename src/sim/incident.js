import { line, surf, thing, wade } from './line.js';
import { motorLimits } from './motor.js';

/**
 * The black box. Watches the ride without touching it, and after a fall tells what led to it, first cause first.
 */
const HIT = 2.5;       // tyre load, in units of the static load, that counts as a hit
const FLIGHT = 0.05;   // s off the ground that counts as flying
const SLIDE = 1.5;     // m/s of difference between tyre and ground that counts as a slide
const STEADY = 0.05;   // rad of felt pedal tilt below which the ride is under control
const CLIMB = 0.21;    // slope that counts as a climb, about 12 degrees
const LOOK_BACK = 0.6; // s before control was lost in which the cause is searched
const STONY = { gravel: 'say.stonyGravel', rock: 'say.stonyRock' };

const kmh = (v) => Math.abs(v * 3.6).toFixed(0);
const deg = (a) => Math.abs(a * 57.3).toFixed(0);
const hard = { kind: 'hard', role: 'obstacle', sizeCm: null, hidden: null };
const rough = { kind: 'rough', role: 'obstacle', sizeCm: null, hidden: null };

export class BlackBox {
  constructor(sim) {
    this.sim = sim;
    this.weight = (sim.cfg.euc.mass + sim.cfg.rider.mass) * 9.81;
    this.hits = []; this.flights = []; this.flight = null; this.slide = null;
    this.dug = { t: -9, depth: 0 }; // how deep the wheel sank into soft ground
    this.steady = { t: 0, lean: 0 }; this.short = null; this.wadeMax = { t: -9, force: 0, what: null }; this.climb = null; this.past = []; // wheel speed over the last 40 ms
  }

  /** The obstacle under the tyre, or null on plain ground. */
  #under(x) {
    const r = this.sim.cfg.wheel.radius;
    const o = this.sim.terrain.features(x - r, x + r).items.find((i) => x + r > i.from && x - 0.7 * r < i.to);
    return o ? { kind: o.kind, hidden: this.sim.terrain.hides(o), size: Math.max(...o.pts.map((p) => Math.abs(p[1]))) } : null;
  }

  watch() {
    const { sim } = this, { t, speed, airTime, wheel: W } = sim, load = sim.tyre.force / this.weight, pitch = -sim.chassis.a;
    const before = this.past.length ? this.past[0] : speed;
    this.past.push(speed); if (this.past.length > 40) this.past.shift();

    let hit = this.hits.at(-1);
    if (load > HIT && !(hit && t - hit.t < 0.1)) this.hits.push(hit = { t, speed: before, peak: 0, lost: 0, on: this.#under(W.x), landing: this.landed !== undefined && t - this.landed < 0.05 });
    if (hit && t - hit.t < 0.1) { hit.peak = Math.max(hit.peak, load); hit.lost = Math.max(hit.lost, (hit.speed - speed) * Math.sign(hit.speed)); }
    if (this.hits.length > 20) this.hits.shift();

    if (airTime > FLIGHT && !this.flight) {
      const from = t - airTime;
      this.flights.push(this.flight = { from, speed, jump: sim.jumped, on: hit && from - hit.t < 0.1 && hit.on || this.#under(W.x - speed * airTime), pitch, tilt: 0, time: airTime });
      if (this.flights.length > 5) this.flights.shift();
    }
    if (this.flight) {
      if (airTime > 0) { this.flight.time = airTime; this.flight.tilt = pitch - this.flight.pitch; }
      else { this.landed = t; this.flight = null; }
    }

    const ground = sim.terrain, slope = (ground.hills(W.x + 0.5) - ground.hills(W.x - 0.5)) * Math.sign(speed || 1);
    if (slope > CLIMB) { this.climb ??= { speed: Math.abs(speed), steep: 0 }; this.climb.t = t; this.climb.steep = Math.max(this.climb.steep, slope, ...[1, 2, 3].map((d) => ground.hills(W.x + d + 0.5) - ground.hills(W.x + d - 0.5))); } else if (this.climb && t - this.climb.t > 1) this.climb = null;

    const slip = sim.tyre.slip;
    if (airTime === 0 && Math.abs(slip) > SLIDE) {
      if (!this.slide || t - this.slide.last > 0.3) this.slide = { peak: 0 };
      this.slide.last = t;
      if (Math.abs(slip) > Math.abs(this.slide.peak)) Object.assign(this.slide, { peak: slip, at: t, surface: sim.terrain.surfaceAt(W.x).name, mu: sim.terrain.surfaceAt(W.x).mu, steep: slope * Math.sign(speed || 1), speed: Math.abs(speed) });
    }
    if (sim.wade.cover && (sim.wade.force > this.wadeMax.force || t - this.wadeMax.t > 1.5)) this.wadeMax = { t, force: sim.wade.force, what: wade(sim.wade.cover, sim.wade.depth) };
    const dug = sim.sink > this.dug.depth || t - this.dug.t > 1.5;
    const under = sim.terrain.surfaceAt(W.x);
    if (sim.sink > 0.025 && dug && under.soft) this.dug = { t, depth: sim.sink, on: under.ground ?? under.name, speed: Math.abs(speed) };
    const M = sim.balancer;
    if (M.on && Math.abs(M.demand) > 1.5 * Math.abs(M.torque) + 50) this.short = { t, had: Math.abs(M.torque) };
    if (Math.abs(sim.feel) < STEADY && airTime === 0) this.steady = { t, lean: sim.rider.lean };
  }

  /** What led to the fall: a headline that names the first cause, the steps in order, and what would help. */
  explain(reason) {
    const { sim } = this, now = sim.t, since = Math.max(0, this.steady.t - LOOK_BACK), why = [];
    const flight = this.flights.filter((f) => f.from + f.time > since).sort((a, b) => b.time - a.time)[0];
    const hit = this.hits.filter((h) => h.t > since && (flight ? h.t < flight.from + 0.02 : !h.landing)).sort((a, b) => b.peak - a.peak)[0];
    const slide = this.slide && this.slide.last > since ? this.slide : null;
    const cause = hit?.on ?? flight?.on;
    const plain = cause && thing(cause.kind);
    const sized = cause && thing(cause.kind, cause.size, cause.hidden);
    let headline = reason;
    const bang = sim.struck && now - sim.struck.t < 2 ? sim.struck : null;
    const pedal = flight && Math.abs(flight.tilt) > 0.07 ? line(flight.tilt > 0 ? 'say.pedalFwd' : 'say.pedalBack', { deg: deg(flight.tilt) }) : null;

    if (hit) {
      headline = line('say.threwBalance', { name: plain ?? hard, kmh: kmh(hit.speed) });
      why.push(line(hit.lost > 0.4 ? 'say.hitLost' : 'say.hit', { name: cause ? sized : thing('bump'), times: hit.peak.toFixed(0), lostKmh: kmh(hit.lost) }));
    }
    if (flight) {
      if (flight.jump) headline = line('say.jump', { kmh: kmh(flight.speed) });
      else if (!hit) headline = line('say.threwAir', { name: plain ?? rough, kmh: kmh(flight.speed) });
      const left = !hit && !flight.jump && cause;
      why.push(line(left ? 'say.flightLeft' : hit ? 'say.flight' : 'say.flightWheel', { name: left ? sized : undefined, seconds: flight.time.toFixed(1), pedal }));
    }
    if (slide) {
      const faster = slide.peak * Math.sign(sim.speed || 1) > 0;
      const vars = { kmh: kmh(slide.peak), faster, name: slide.surface === 'road' ? null : surf(slide.surface) };
      if (flight && slide.at >= flight.from) why.push(line(vars.name ? 'say.landSlideOn' : 'say.landSlide', vars));
      else why.push(line(vars.name ? 'say.slideOn' : 'say.slide', vars));
      if (STONY[slide.surface] && Math.abs(sim.exitSpeed ?? sim.speed) > 4) why.push(line(STONY[slide.surface]));
    }
    if (this.wadeMax.force > 80 && now - this.wadeMax.t < 1.5) why.push(line('say.wade', { name: this.wadeMax.what, force: this.wadeMax.force.toFixed(0) }));
    if (bang) {
      const what = bang.kind === 'sign' ? 'sign' : 'branch';
      headline = line('say.overheadHit', { part: bang.part, what, kmh: kmh(bang.speed) });
      why.unshift(line('say.hung', { name: thing(what) }));
    }
    // Too fast into a climb: the motor has its full torque only at low speed.
    const steep = this.climb && !cause && !bang && this.short && now - this.short.t < 1.5 ? this.climb : null, gives = (v) => motorLimits(sim.cfg.motor, 1).torqueAt(v / sim.cfg.wheel.radius);
    const charged = steep && gives(steep.speed) < 0.8 * gives(1.4);
    if (charged) {
      headline = line('say.climbTorque', { deg: deg(Math.atan(steep.steep)), kmh: kmh(steep.speed) });
      why.splice(0, why.length, line('say.motorAt', { kmh: kmh(steep.speed), torque: gives(steep.speed).toFixed(0), torque5: gives(1.4).toFixed(0) }), line('say.climbPedals'));
    } else if (!flight && this.short && now - this.short.t < 0.3) why.push(line('say.motorShort', { torque: this.short.had.toFixed(0) }));
    if (Math.abs(sim.imu.error) > 0.06) why.push(line(slide ? 'say.sensorSpin' : 'say.sensorBrake', { deg: deg(Math.abs(sim.imu.error)) }));
    if (Math.abs(this.steady.lean) > 0.2) why.push(line(this.steady.lean > 0 ? 'say.leaningFwd' : 'say.leaningBack', { deg: deg(this.steady.lean) }));
    // Replays of 71 such falls: easing off a second early prevented 57, riding a third slower 44, a hop 38.
    const muddy = slide && slide.steep > 0.12 && slide.mu < 1.1 * slide.steep && !cause && !bang && !charged;
    if (muddy) headline = line('say.gripLost', { name: surf(slide.surface), deg: deg(Math.atan(slide.steep)), kmh: kmh(slide.speed) });
    const stuck = !cause && !bang && !charged && !muddy && now - this.dug.t < 1.5 && this.dug.depth > 0.045;
    if (stuck) {
      headline = line('say.dug', { cm: (this.dug.depth * 100).toFixed(0), name: surf(this.dug.on) });
      why.unshift(line(slide ? 'say.gaveWaySlide' : 'say.gaveWayClimb', { kmh: kmh(this.dug.speed), name: surf(this.dug.on) }));
    }
    const tip = stuck ? line('say.tipStuck') : muddy ? line('say.tipMud') : charged ? line('say.tipClimb') : bang ? line('say.tipDuck') : (!hit && !flight) || flight?.jump ? null : this.steady.lean > 0.1 ? line('say.tipUpright') : line('say.tipSlow');
    return { headline, why, tip };
  }
}
