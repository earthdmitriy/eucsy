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
const STONY = { gravel: 'Loose stones', rock: 'The edges of the rock' };

const kmh = (v) => Math.abs(v * 3.6).toFixed(0);
const deg = (a) => Math.abs(a * 57.3).toFixed(0);

export class BlackBox {
  constructor(sim) {
    this.sim = sim;
    this.weight = (sim.cfg.euc.mass + sim.cfg.rider.mass) * 9.81;
    this.hits = []; this.flights = []; this.flight = null; this.slide = null;
    this.dug = { t: -9, depth: 0 }; // how deep the wheel sank into soft ground
    this.steady = { t: 0, lean: 0 }; this.short = null; this.wadeMax = { t: -9, force: 0, what: '' }; this.climb = null; this.past = []; // wheel speed over the last 40 ms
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
    if (sim.wade.cover && (sim.wade.force > this.wadeMax.force || t - this.wadeMax.t > 1.5)) this.wadeMax = { t, force: sim.wade.force, what: `${(sim.wade.depth * 100).toFixed(0)} cm of ${sim.wade.cover}` };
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
    const cause = hit?.on ?? flight?.on, name = cause && (cause.kind === 'cobbles' ? 'the cobbles' : cause.kind === 'bumps' ? 'a row of bumps' : `a ${cause.kind}`);
    const cm = cause && (cause.size * 100).toFixed(0), sized = cause && { cobbles: 'the cobbles', bumps: `a row of ${cm} cm bumps`, hole: `a ${cm} cm deep hole`, pothole: `a ${cm} cm deep pothole` }[cause.kind] || `a ${cm} cm ${cause?.kind}`;
    const where = cause?.hidden ? `, hidden ${{ snow: 'under the snow', water: 'under water', grass: 'in the grass' }[cause.hidden]},` : '';
    const start = (text) => text[0].toUpperCase() + text.slice(1);
    let headline = reason;
    const bang = sim.struck && now - sim.struck.t < 2 ? sim.struck : null;

    if (hit) {
      headline = start(`${name ?? 'a hard bump'} at ${kmh(hit.speed)} km/h threw you off balance`);
      why.push(`The wheel hit ${cause ? sized + where : 'a bump'} with ${hit.peak.toFixed(0)} times its normal load${hit.lost > 0.4 ? ` and lost ${kmh(hit.lost)} km/h at once, while your body kept going` : ''}.`);
    }
    if (flight) {
      if (flight.jump) headline = `You jumped at ${kmh(flight.speed)} km/h and came down off balance`;
      else if (!hit) headline = start(`${name ?? 'the rough ground'} at ${kmh(flight.speed)} km/h threw the wheel into the air`);
      const tip = Math.abs(flight.tilt) > 0.07 ? `, and the pedals tipped ${deg(flight.tilt)}° ${flight.tilt > 0 ? 'forward' : 'back'}` : '';
      why.push(`${hit ? 'It' : flight.jump || !cause ? 'The wheel' : `It left the ground at ${sized}${where} and`} flew for ${flight.time.toFixed(1)} s. In the air the motor has nothing to push against${tip}.`);
    }
    if (slide) {
      const by = `${kmh(slide.peak)} km/h ${slide.peak * Math.sign(sim.speed || 1) > 0 ? 'faster' : 'slower'} than the ground`, where = slide.surface === 'road' ? '' : ` on ${slide.surface}`;
      if (flight && slide.at >= flight.from) why.push(`It landed with the tyre spinning ${by}, so it slid${where} instead of catching you.`);
      else why.push(`The tyre slid${where}, turning ${by}. A sliding tyre cannot push the wheel back under you.`);
      if (STONY[slide.surface] && Math.abs(sim.exitSpeed ?? sim.speed) > 4) why.push(`${STONY[slide.surface]} keep throwing the tyre up, so at speed it has less grip than at a walk. A suspension or a fat tyre keeps it on the ground.`);
    }
    if (this.wadeMax.force > 80 && now - this.wadeMax.t < 1.5) why.push(`${start(this.wadeMax.what)} held the wheel back with ${this.wadeMax.force.toFixed(0)} N, while your body kept going.`);
    if (bang) {
      const what = bang.kind === 'sign' ? 'a road sign' : 'a branch';
      headline = `Your ${bang.part} hit ${what} at ${kmh(bang.speed)} km/h`;
      why.unshift(`${start(what)} hung lower than you stood. Bent knees would have taken you under it.`);
    }
    // Too fast into a climb: the motor has its full torque only at low speed.
    const steep = this.climb && !cause && !bang && this.short && now - this.short.t < 1.5 ? this.climb : null, gives = (v) => motorLimits(sim.cfg.motor, 1).torqueAt(v / sim.cfg.wheel.radius);
    const charged = steep && gives(steep.speed) < 0.8 * gives(1.4);
    if (charged) {
      headline = `You took a ${deg(Math.atan(steep.steep))}° climb at ${kmh(steep.speed)} km/h, and the motor ran out of torque`;
      why.splice(0, why.length, `At ${kmh(steep.speed)} km/h this motor can give ${gives(steep.speed).toFixed(0)} N·m. At 5 km/h it can give ${gives(1.4).toFixed(0)}.`, 'Climbing and holding you upright took more than that, so the pedals dropped forward.');
    } else if (!flight && this.short && now - this.short.t < 0.3) why.push(`At that speed the motor could give only ${this.short.had.toFixed(0)} N·m, far less than it needed to level the pedals.`);
    if (Math.abs(sim.imu.error) > 0.06) why.push(`The controller was wrong about the tilt by ${deg(Math.abs(sim.imu.error))}°: its accelerometer cannot tell gravity from the push of ${slide ? 'a spinning wheel' : 'speeding up and braking'}.`);
    if (Math.abs(this.steady.lean) > 0.2) why.push(`You were already leaning ${deg(this.steady.lean)}° ${this.steady.lean > 0 ? 'forward' : 'back'}, so there was little room to catch it.`);
    // Replays of 71 such falls: easing off a second early prevented 57, riding a third slower 44, a hop 38.
    const muddy = slide && slide.steep > 0.12 && slide.mu < 1.1 * slide.steep && !cause && !bang && !charged;
    if (muddy) headline = `The tyre lost its grip on ${slide.surface}, ${deg(Math.atan(slide.steep))}° uphill, at ${kmh(slide.speed)} km/h`;
    const stuck = !cause && !bang && !charged && !muddy && now - this.dug.t < 1.5 && this.dug.depth > 0.045;
    if (stuck) {
      headline = `The wheel dug itself ${(this.dug.depth * 100).toFixed(0)} cm into the ${this.dug.on}`;
      why.unshift(`At ${kmh(this.dug.speed)} km/h the ${this.dug.on} had time to give way. ${slide ? 'Then the tyre slid, and a sliding tyre digs.' : 'From a hole that deep the wheel has to climb out at every turn.'}`);
    }
    const tip = stuck ? 'Enter at a steady 15 to 20 km/h and hold it: no hard push, no braking. Knobs, a wide tyre and a big wheel sink less.' : muddy ? 'No wheel can drive up such ground. Take a run-up and coast over it, but not so fast that the motor gives up on the climb.' : charged ? 'Slow down before the climb, to about 5 km/h, and let go of the keys: he holds that speed all the way up.' : bang ? 'Hold ↓ to duck under signs and branches.' : (!hit && !flight) || flight?.jump ? null : this.steady.lean > 0.1 ? 'Let go of → about a second before an obstacle, so you meet it upright.' : 'Go slower over rough ground, or hop over small obstacles.';
    return { headline, why, tip };
  }
}
