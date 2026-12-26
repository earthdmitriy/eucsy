import test from 'node:test';
import assert from 'node:assert/strict';
import { World, momentum } from '../src/physics/world.js';
import { configure, defaults } from '../src/sim/config.js';
import { applyPreset } from '../src/sim/presets.js';
import { motorLimits } from '../src/sim/motor.js';
import { Rider } from '../src/sim/rider.js';
import { Simulator } from '../src/sim/simulator.js';
import { FLAT, ride } from './helpers.js';

test('SC-002: lean reaches 20 km/h within 8 s, leaning back stops without a fall', () => {
  let fast = 0;
  const s = ride(FLAT, 20, (t, r) => ({ lean: !fast ? 1 : r.speed > 0.4 && t < 18 ? -1 : 0 }), (r) => { if (!fast && r.speed > 20 / 3.6) fast = r.t; });
  assert.ok(fast > 0 && fast < 8, `took ${fast}`);
  assert.equal(s.reason, null);
  assert.ok(Math.abs(s.speed) < 0.6, `still at ${s.speed}`);
});

test('US1: with no input the rider holds speed', () => {
  const s = ride(FLAT, 20, (t) => ({ lean: t < 4 ? 1 : 0 }));
  assert.equal(s.reason, null);
  assert.ok(Math.abs(s.speed - s.cruise) < 0.5, `${s.speed} vs ${s.cruise}`);
});

test('US1: normal lean is added over the lean that holds speed against air', () => {
  const s = new Simulator({ terrain: { roughness: 0, obstacles: false }, rider: { awareness: 0 } });
  s.input.lean = 1;
  while (s.t < 25 && s.speed < 12 && !s.fallen) s.step();
  const mass = s.cfg.euc.mass + s.rider.totalMass, air = Math.abs(s.airDrag);
  const airLean = Math.atan(air / (mass * 9.81)) + air / (mass * 9.81);
  const v0 = s.speed, lean = s.rider.leanTarget;
  while (s.t < 27 && !s.fallen) s.step();
  assert.equal(s.reason, null);
  assert.ok(lean > s.cfg.rider.maxLean + 0.5 * airLean, `lean ${lean} vs max ${s.cfg.rider.maxLean} + air ${airLean}`);
  assert.ok(s.speed > v0 + 0.3, `still accelerating ${v0} -> ${s.speed}`);
});

test('US1: hold speed still runs on a slope, but drag lean is not enough to keep it', () => {
  const track = (deg) => ({ terrain: { roughness: 0, obstacles: false, track: [['road', 50], ['road', 120, deg], ['road', 40]] }, rider: { awareness: 0 } });
  const released = (deg) => {
    const s = new Simulator(track(deg));
    while (s.t < 20 && s.speed < 5) { s.input.lean = 1; s.step(); }
    s.input.lean = 0;
    while (s.t < 25 && s.wheel.x < 48 && !s.fallen) s.step();
    const v0 = s.speed;
    while (s.wheel.x < 100 && s.t < 40 && !s.fallen) s.step();
    return { v0, v1: s.speed, lean: s.rider.leanTarget };
  };
  const up = released(10), down = released(-10);
  assert.ok(up.v1 < up.v0 - 1, `climb ${up.v0} -> ${up.v1}`);
  assert.ok(down.v1 > down.v0 + 1, `descent ${down.v0} -> ${down.v1}`);
  assert.ok(up.lean > 0 && up.lean < 0.08, `climb hold lean ${up.lean}`);
  const climb = new Simulator(track(10));
  while (climb.t < 25 && climb.wheel.x < 60 && !climb.fallen) { climb.input.lean = climb.speed < 4 ? 1 : 0; climb.step(); }
  const held = climb.speed;
  while (climb.t < 40 && climb.wheel.x < 90 && !climb.fallen) { climb.input.lean = 1; climb.step(); }
  assert.ok(!climb.fallen && climb.speed > 1.5, `→ on the climb ${held} -> ${climb.speed}`);
  const brake = new Simulator(track(-10));
  while (brake.t < 20 && brake.speed < 5) { brake.input.lean = 1; brake.step(); }
  brake.input.lean = 0;
  while (brake.t < 30 && brake.wheel.x < 70 && !brake.fallen) brake.step();
  const fast = brake.speed;
  while (brake.t < 40 && brake.wheel.x < 100 && !brake.fallen) { brake.input.lean = -1; brake.step(); }
  assert.ok(brake.speed < fast - 0.4, `← on the descent ${fast} -> ${brake.speed}`);
});

test('US1/FR-006: a hard lean on a weak motor saturates it and ends in a fall', () => {
  const s = ride({ ...FLAT, motor: { maxCurrent: 80 } }, 20, () => ({ lean: 1, hard: true }));
  assert.match(s.reason?.key ?? 'no fall', /overload/);
});

test('FR-007: over-leaning a standard motor goes faster than a normal lean, but the pedals warn first', () => {
  const s = new Simulator(FLAT);
  let warned = 0;
  while (s.t < 40 && !s.fallen) { Object.assign(s.input, { lean: 1, hard: true }); s.step(); if (!warned && s.balancer.setpoint < -0.015) warned = s.t; }
  assert.ok(warned && warned < s.t - 0.8, `warned at ${warned}, ended at ${s.t}`);
  assert.ok(s.maxSpeed * 3.6 > 68);
});

test('FR-006: voltage and winding set the natural speed limit, winding and current set the torque', () => {
  const at = (o) => motorLimits({ ...defaults().motor, batteryPower: 1e5, ...o }, 0.254), std = at({});
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9 * Math.abs(b), `${a} vs ${b}`);
  near(at({ voltage: 63 }).topSpeed, std.topSpeed / 2);
  near(at({ winding: 2 }).topSpeed, std.topSpeed / 2);
  near(at({ winding: 1.5 }).peakTorque, std.peakTorque * 1.5);
  near(at({ winding: 2 }).drag, std.drag);
  assert.equal(std.torqueAt(std.topSpeed / 0.254), 0);
});

/** Rides with a normal lean and notes how far the pedals rose, and why. */
const limited = (over, seconds = 60, prepare = () => {}) => {
  const s = new Simulator({ ...FLAT, ...over }), why = new Set();
  prepare(s);
  let rise = 0;
  while (s.t < seconds && !s.fallen) { s.input.lean = 1; s.step(); rise = Math.max(rise, -s.balancer.setpoint); if (s.balancer.reason) why.add(s.balancer.reason); }
  return { s, rise, why };
};

test('FR-007: near the speed limit the pedals rise and hold the speed down, without a fall', () => {
  for (const motor of [{ voltage: 84 }, { winding: 1.5 }]) {
    const { s, rise, why } = limited({ motor }), top = motorLimits(s.cfg.motor, 0.254).topSpeed;
    assert.equal(s.reason, null);
    assert.ok(why.has('speed') && rise > 0.03, `rose ${rise}`);
    assert.ok(s.speed > 0.6 * top && s.speed < 0.85 * top, `${s.speed} of ${top}`);
  }
});

test('FR-037: without Shift the rider rides at a small, steady pedal angle and stops accelerating', () => {
  for (const [name, setup] of Object.entries({ '84 V': configure({ ...FLAT, motor: { voltage: 84 } }), city: applyPreset(configure(FLAT), 'city'), cityPlus: applyPreset(configure(FLAT), 'cityPlus') })) {
    let lo = 9, hi = 0, slow = 99, fast = 0, peak = 0;
    const s = ride(setup, 40, () => ({ lean: 1 }), (r) => {
      const up = -r.balancer.setpoint * 57.3;
      peak = Math.max(peak, up);
      if (r.t > 28) { lo = Math.min(lo, up); hi = Math.max(hi, up); slow = Math.min(slow, r.speed); fast = Math.max(fast, r.speed); }
    });
    assert.equal(s.reason, null, name);
    assert.ok(lo > 1.5 && hi < 3, `${name}: pedals ${lo.toFixed(1)} to ${hi.toFixed(1)}`);
    assert.ok(fast - slow < 0.3, `${name}: ${slow} to ${fast} m/s`);
    assert.ok(peak < 6.5, `${name}: overshoot ${peak}`);
  }
});

test('FR-037: Shift pushes through raised pedals, letting go of it eases off again', () => {
  const run = (hard) => ride({ ...FLAT, motor: { voltage: 84 } }, 30, (t) => ({ lean: 1, hard: hard(t) }));
  const calm = run(() => false), pushed = run((t) => t > 20 && t < 21.5);
  assert.ok(pushed.maxSpeed > calm.maxSpeed + 0.5, `${pushed.maxSpeed} against ${calm.maxSpeed}`);
  assert.equal(pushed.reason, null);
  assert.ok(Math.abs(pushed.speed - calm.speed) < 1.5, `${pushed.speed} against ${calm.speed}`);
});

test('FR-007: sustained torque above 75% raises the pedals, ordinary riding does not', () => {
  const climb = (s) => { s.terrain.hills = (x) => (x < 30 ? 0 : x < 60 ? 0.3 * (x - 30) ** 2 / 60 : 0.3 * (x - 45)); s.terrain.chunks.clear(); };
  const weak = limited({ motor: { maxCurrent: 60 } }, 30, climb);
  assert.ok(weak.why.has('torque') && weak.rise > 0.05, `rose ${weak.rise}`);
  assert.equal(limited({}, 10).rise, 0);
});

test('FR-024: knees stay 5 to 10 degrees bent at any normal lean', () => {
  for (const lean of [0, 0.5, 1, -0.5, -1]) {
    const s = ride(FLAT, 5, (t) => ({ lean: t > 1 ? lean : 0 }));
    const deg = s.telemetry().knee * 57.3;
    assert.ok(deg >= 5 && deg <= 10.5, `lean ${lean}: ${deg.toFixed(1)}`);
  }
});

test('FR-024: bent knees flex over rough ground and pass on less shock than straight legs', (t) => {
  let flex = 0;
  const jolt = (extend) => {
    let q = 0, n = 0;
    for (const seed of 'abcdef') {
      let vy = 0, a = 0;
      ride({ terrain: { seed, roughness: 0.4 } }, 20, (time, s) => ({ lean: s.speed < 5 && time < 4 ? 1 : 0, extend }), (s) => {
        const v = s.rider.torso.vy;
        a += ((v - vy) / 0.001 - a) * 0.12; vy = v;
        if (!extend) flex = Math.max(flex, s.telemetry().knee * 57.3);
        if (s.wheel.x > 30) { q += a * a; n++; }
      });
    }
    return Math.sqrt(q / n) / 9.81;
  };
  const bent = jolt(false), straight = jolt(true);
  t.diagnostic(`torso jolt, RMS g: bent ${bent.toFixed(3)}, straight ${straight.toFixed(3)}; most bent ${flex.toFixed(0)} degrees`);
  assert.ok(bent < straight);
  assert.ok(flex > 12, 'the knee gives by at least 4 degrees');
});

test('FR-005: with P at zero the body cannot stay level', () => {
  assert.notEqual(ride({ ...FLAT, pid: { kp: 0, ki: 0, kd: 0 } }, 5).reason, null);
});

test('SC-003/FR-017: arm spin in free fall turns the torso and conserves momentum', () => {
  const world = new World(), r = new Rider(defaults().rider, world, 0, 0, 0);
  const before = momentum(r.bodies);
  for (const a of r.arms) { a.shoulder.speed = 16; a.shoulder.max = 55; }
  for (let i = 0; i < 600; i++) world.step(0.001);
  const after = momentum(r.bodies);
  const inArms = r.arms.reduce((L, a) => L + a.upper.I * a.upper.w, 0);
  assert.ok(inArms > 0 && r.torso.w < -0.1, `torso ${r.torso.w}`);
  const moved = r.bodies.reduce((L, b) => L + Math.abs(b.I * b.w), 0);
  assert.ok(Math.abs(after.L - before.L) < 0.01 * moved, `${before.L} -> ${after.L}, scale ${moved}`);
  assert.ok(Math.abs(after.px - before.px) < 1e-6);
});

test('US3: the arm-swing boost gives drive at once and then fades', (t) => {
  const run = (swing) => {
    const o = [];
    ride(FLAT, 5, (time, s) => ({ lean: time < 2.5 && s.speed < 3 ? 1 : 0, swing: time > 3 ? swing : 0 }), (s) => { if (s.t > 3) o.push([s.t - 3, s.balancer.torque, s.speed]); });
    return o;
  };
  const base = run(0), fwd = run(1), back = run(-1);
  const extra = (a, from, to) => a.reduce((s, [t0, q], i) => (t0 > from && t0 < to ? s + (q - base[i][1]) * 0.001 : s), 0);
  t.diagnostic(`extra drive N·m·s: first 0.25 s ${extra(fwd, 0, 0.25).toFixed(1)}, 1.2-1.9 s ${extra(fwd, 1.2, 1.9).toFixed(1)}`);
  assert.ok(extra(fwd, 0, 0.25) > 4 && extra(back, 0, 0.25) < -4);
  assert.ok(Math.abs(extra(fwd, 1.2, 1.9)) < 3, 'faded while still spinning');
});

test('FR-026: the front pad is angled and 90 mm ahead of the shin, and catches it in a hard lean', () => {
  const idle = ride(FLAT, 3);
  assert.ok(idle.padFace(1, 0.39) - idle.padFace(1, 0.21) > 0.03, 'leans forward');
  assert.equal(defaults().euc.frontGap, 0.09);
  assert.equal(idle.telemetry().padForce[0], 0);
  let peak = 0;
  ride(FLAT, 8, () => ({ lean: 1, hard: true }), (r) => { peak = Math.max(peak, r.telemetry().padForce[0]); });
  assert.ok(peak > 50, `only ${peak} N`);
});

test('FR-027: ankle pads let the feet lift the wheel', (t) => {
  const jump = (anklePad) => {
    let peak = 0, pull = 0;
    ride({ ...FLAT, euc: { anklePad } }, 5, (time) => ({ crouch: time > 1 && time < 2 ? 1 : 0, extend: time > 1.95 && time < 2.1 }),
      (s) => { peak = Math.max(peak, s.wheel.y - s.cfg.wheel.radius); pull = Math.max(pull, s.telemetry().hookForce); });
    return { peak, pull };
  };
  const on = jump(true), off = jump(false);
  t.diagnostic(`jump height: with ankle pads ${(on.peak * 100).toFixed(0)} cm, without ${(off.peak * 100).toFixed(0)} cm`);
  assert.equal(off.pull, 0);
  assert.ok(on.peak > 0.1 && off.peak > 0.05, 'squeezing with the legs alone lifts it too');
});

/** Highest point of either sole above the pedal, in the chassis frame. */
const soleGap = (s) => {
  const B = s.chassis, E = s.cfg.euc;
  return Math.max(...s.rider.legs.flatMap((l) => [l.foot.heel, l.foot.toe].map((x) => {
    const w = l.foot.toWorld(x, -0.035);
    return -B.s * (w.x - B.x) + B.c * (w.y - B.y) + E.comY - E.pedalY;
  })));
};

test('FR-029: crouch then extend is one jump with the wheel: one take-off, no rebound, feet on the pedals', (t) => {
  const cases = { standing: {}, '18 km/h': { v: 5 }, 'extend held': { v: 5, hold: true }, 'quick crouch': { down: 0.2 }, rigid: { type: 'rigid' }, 'trailing lever': { type: 'trailing' } };
  for (const [name, { v = 0, hold = false, down = 1, type = 'linear' }] of Object.entries(cases)) {
    let peak = 0, gap = 0, takeoffs = 0, flying = false, body = 0, landed = 0, rebound = 0;
    const s = ride({ ...FLAT, suspension: { type } }, 9,
      (time, r) => ({ lean: time < 4.5 && r.speed < v ? 1 : 0, crouch: time > 6 - down && time < 6.05 ? 1 : 0, extend: time > 6 && (hold || time < 6.12) }),
      (r) => {
        if (r.t < 5) return;
        const air = r.airTime > 0.02 && r.wheel.y - r.cfg.wheel.radius > 0.025; // a tyre skipping on landing is no jump
        if (air && !flying) takeoffs++;
        if (!air && flying) landed = r.t;
        flying = air;
        peak = Math.max(peak, r.wheel.y - r.cfg.wheel.radius);
        gap = Math.max(gap, soleGap(r));
        if (landed) rebound = Math.max(rebound, r.rider.com.y); else body = Math.max(body, r.rider.com.y);
      });
    t.diagnostic(`${name}: wheel ${(peak * 100).toFixed(1)} cm, soles at most ${(gap * 100).toFixed(1)} cm off the pedals, ${takeoffs} take-off`);
    assert.equal(s.reason, null, name);
    assert.equal(takeoffs, 1, `${name}: take-offs`);
    assert.ok(peak > 0.04, `${name}: only ${peak} m`);
    assert.ok(gap < 0.025, `${name}: soles ${gap} m off the pedals`);
    const standing = s.rider.com.y;
    assert.ok(rebound < standing + 0.03 && body > standing - 0.02, `${name}: body bounced to ${rebound}, stands at ${standing}`);
  }
});

test('FR-040: every wheel jumps at least 10 cm: straight first, then off the ground, in one move', (t) => {
  for (const key of [null, 'city', 'cityPlus', 'offroad', 'road']) {
    let low = Infinity, high = 0;
    for (const v of [0, key === 'city' ? 4 : 7]) for (const down of [0.15, 0.4, 0.7, 1.3]) {
      const cfg = configure({ terrain: { roughness: 0 } }, defaults());
      const s = new Simulator(key ? applyPreset(cfg, key) : cfg), R = s.cfg.wheel.radius;
      for (let i = 0; i < 150; i++) s.step();
      for (const b of s.world.bodies) b.vx += v;
      s.wheel.w -= v / R; s.cruise = v;
      while (s.t < 1.6) s.step();
      let peak = 0, off = null, landed = false, again = 0;
      const start = s.t, name = `${key ?? 'default'} at ${v} m/s, crouched ${down} s`;
      while (s.t < start + down + 2 && !s.fallen) {
        const time = s.t - start - down;
        Object.assign(s.input, { crouch: time < 0 ? 1 : 0, extend: time >= 0 && time < 0.1 });
        s.step();
        const up = s.wheel.y - R, leg = s.rider.legs[1];
        if (time < 0) continue;
        if (off === null && up > 0.012 && s.airTime > 0) off = { knee: (leg.thigh.a - leg.shin.a) * 57.3, torso: -s.rider.torso.a * 57.3 };
        else if (off && s.airTime === 0) landed = true;
        if (landed) again = Math.max(again, up); else peak = Math.max(peak, up);
      }
      assert.equal(s.reason, null, name);
      assert.ok(peak >= 0.1, `${name}: ${(peak * 100).toFixed(1)} cm`);
      assert.ok(off.knee < 32 && off.torso < 45, `${name}: leaves the ground bent, knee ${off.knee}, torso ${off.torso}`);
      assert.ok(again < 0.04, `${name}: bounced ${again} m`);
      low = Math.min(low, peak); high = Math.max(high, peak);
    }
    t.diagnostic(`${key ?? 'default'}: ${(low * 100).toFixed(0)} to ${(high * 100).toFixed(0)} cm`);
  }
});

test('FR-038: crouch and jump are quick, and the ride goes on at the same speed', (t) => {
  for (const [name, preset, v] of [['default', null, 5], ['default', null, 10], ['city', 'city', 5], ['cityPlus', 'cityPlus', 5], ['offroad', 'offroad', 5], ['road', 'road', 10]]) {
    const cfg = configure({ terrain: { roughness: 0 } }, defaults());
    const s = new Simulator(preset ? applyPreset(cfg, preset) : cfg);
    const until = (time, input, watch = () => {}) => { while (s.t < time && !s.fallen) { Object.assign(s.input, { lean: 0, crouch: 0, extend: false }, input); s.step(); watch(); } };
    while (s.speed < v && s.t < 15) until(s.t + 0.01, { lean: 1 });
    until(s.t + 5, {});
    const t0 = s.t, speed = s.rider.com.vx, tall = s.rider.com.y;
    let low = null, off = null, slowest = Infinity, back = 0;
    until(t0 + 0.6, { crouch: 1 }, () => { if (low === null && s.rider.com.y < tall - 0.2) low = s.t - t0; });
    const watch = () => { if (off === null && s.airTime > 0.02) off = s.t - t0 - 0.6; slowest = Math.min(slowest, s.rider.com.vx); back = Math.min(back, s.rider.lean); };
    until(t0 + 0.7, { extend: true }, watch);
    until(t0 + 4, {}, watch);
    t.diagnostic(`${name} at ${(speed * 3.6).toFixed(0)} km/h: 20 cm down in ${low?.toFixed(2)} s, off the ground after ${off?.toFixed(2)} s, slowest ${(slowest * 3.6).toFixed(1)} km/h, leans back ${(-back * 57.3).toFixed(0)}°`);
    assert.equal(s.reason, null, name);
    assert.ok(low < 0.3 && off < 0.25, `${name}: down in ${low} s, off after ${off} s`);
    assert.ok(slowest > (name === 'city' ? 0.85 : 0.92) * speed, `${name}: slowed from ${speed} to ${slowest}`);
    assert.ok(back > -0.15, `${name}: leaned back ${back} rad`);
  }
});

test('FR-025: crouching and standing up keeps wheel and feet down', () => {
  let gap = 0, air = 0;
  ride(FLAT, 8, (t) => ({ crouch: t > 2 && t < 5 ? 1 : 0 }), (s) => { if (s.t > 1) { gap = Math.max(gap, soleGap(s)); air = Math.max(air, s.airTime); } });
  assert.ok(gap < 0.01 && air === 0, `soles ${gap} m, air ${air} s`);
});

test('FR-025: holding extend rides on straight legs, without a jump', () => {
  let peak = 0;
  const s = ride(FLAT, 12, (t) => ({ lean: t > 1 && t < 4 ? 1 : 0, extend: t > 2 }), (r) => { peak = Math.max(peak, r.wheel.y - r.cfg.wheel.radius); });
  assert.equal(s.reason, null);
  assert.ok(peak < 0.01);
  assert.ok(s.telemetry().knee * 57.3 < 3);
});

test('US5: hard drive spins the wheel on sand but not on road; sand drags', () => {
  const on = (surface, script) => {
    const s = new Simulator(FLAT);
    s.terrain.surfaceAt = () => s.terrain.surfaces[surface];
    let slip = 0;
    while (s.t < 4 && !s.fallen) { Object.assign(s.input, script(s.t)); s.step(); slip = Math.max(slip, s.telemetry().slip); }
    return { slip, reason: s.reason, speed: s.speed };
  };
  const hard = () => ({ lean: 1, hard: true });
  const road = on('road', hard), sand = on('sand', hard);
  assert.ok(road.slip < 0.5, `road ${road.slip}`);
  assert.ok(sand.slip > 1, `sand ${sand.slip}`);
  const soft = () => ({ lean: 0.5 });
  assert.ok(on('sand', soft).speed < on('road', soft).speed);
});

test('FR-028: a fall turns the motor off and the wheel comes to rest', () => {
  for (const type of ['linear', 'trailing']) {
    let kerb = false;
    const s = ride({ ...FLAT, suspension: { type } }, 30, (t, r) => {
      if (r.speed > 8 && !kerb) { kerb = true; const x = r.wheel.x + 2, c = r.terrain.chunk(Math.floor(x / 40)); c.Y = c.Y.map((y, i) => (c.X[i] > x ? 0.5 : y)); }
      return { lean: 1 };
    });
    assert.ok(s.fallen, 'a half-metre step ends the ride');
    const x = s.wheel.x;
    for (let i = 0; i < 250; i++) s.step(); // the push off the pedals
    for (let i = 0; i < 15000; i++) { s.step(); assert.equal(s.balancer.torque, 0); }
    assert.ok(Math.abs(s.speed) < 0.1, `still rolling at ${s.speed}`);
    assert.ok(Math.abs(s.wheel.x - x) < 25, `rolled ${s.wheel.x - x} m`);
  }
});

test('FR-018: after a fast fall the body is a ragdoll that comes to rest on the ground', () => {
  const s = new Simulator(FLAT);
  for (const b of s.world.bodies) b.vx += 14;
  s.wheel.w -= 14 / s.cfg.wheel.radius;
  for (let i = 0; i < 200; i++) s.step();
  s.leaveWheel('test');
  for (let i = 0; i < 12000; i++) s.step();
  assert.ok(s.rider.limp);
  assert.ok(s.rider.torso.y < 0.7 && s.rider.bodies.every((b) => b.y > -0.1 && Number.isFinite(b.x)));
  assert.ok(Math.hypot(s.rider.torso.vx, s.rider.torso.vy) < 0.5);
});

test('SC-005: same setup and inputs, same state', () => {
  const go = () => ride({ terrain: { seed: 'x', roughness: 0.6, dirt: true, sand: true } }, 15, (t) => ({ lean: t < 4 ? 1 : 0, swing: t > 6 && t < 7 ? 1 : 0, crouch: t > 7.5 && t < 8.2 ? 1 : 0, extend: t > 8.1 && t < 8.4 })).fingerprint();
  assert.deepEqual(go(), go());
});

test('moderate terrain is rideable without touching the keys', (t) => {
  let ok = 0;
  for (const seed of 'abcdefghij') if (!ride({ terrain: { seed, roughness: 0.3 } }, 40, (time, s) => ({ lean: s.speed < 5 && time < 4 ? 1 : 0 })).fallen) ok++;
  t.diagnostic(`${ok}/10 seeds ridden for 40 s`);
  assert.ok(ok >= 8);
});

test('SC-006: at least 5 times faster than real time on rough terrain', (t) => {
  const s = new Simulator({ terrain: { roughness: 0.6 } });
  const t0 = performance.now();
  while (s.t < 10) { s.input.lean = s.t < 3 ? 1 : 0; s.step(); }
  const x = 10000 / (performance.now() - t0);
  t.diagnostic(`${x.toFixed(0)}x real time`);
  assert.ok(x > 5);
});

/** Rolls at v m/s on the flat, settled. */
const rolling = (key, v) => {
  const cfg = configure({ terrain: { roughness: 0 }, rider: { awareness: 0 } }, defaults());
  const s = new Simulator(key ? applyPreset(cfg, key) : cfg);
  for (let i = 0; i < 150; i++) s.step();
  for (const b of s.world.bodies) b.vx += v;
  s.wheel.w -= v / s.cfg.wheel.radius; s.cruise = v;
  while (s.t < 1.5) s.step();
  return s;
};

test('FR-047: the rider swings from full lean back to full lean forward in a moment', (t) => {
  for (const [hard, limit] of [[false, 0.8], [true, 1.4]]) {
    const s = rolling(null, 10), mass = s.cfg.euc.mass + s.rider.totalMass, air = Math.abs(s.airDrag);
    const airLean = Math.atan(air / (mass * 9.81)) + air / (mass * 9.81);
    const full = (hard ? s.cfg.rider.hardLean : s.cfg.rider.maxLean) + airLean;
    Object.assign(s.input, { lean: -1, hard });
    while (s.t < 2.7) s.step();
    const back = s.rider.lean, t0 = s.t;
    s.input.lean = 1;
    while (s.rider.lean < 0.75 * full && s.t < t0 + 5) s.step();
    t.diagnostic(`${hard ? 'with' : 'without'} Shift: from ${(back * 57.3).toFixed(0)} to ${(s.rider.lean * 57.3).toFixed(0)} deg in ${(s.t - t0).toFixed(2)} s`);
    assert.equal(s.reason, null);
    assert.ok(back < -0.15 && s.t - t0 < limit, `${s.t - t0} s`);
  }
});

test('FR-047: pendulum: the body swings to and fro while the wheel moves less than a metre', (t) => {
  for (const period of [1.2, 1.6, 2]) {
    const s = new Simulator({ ...FLAT, rider: { awareness: 0 } }), P = Math.round(period * 1000), x = [];
    while (s.t < 1.5) s.step();
    let lo = 0, hi = 0;
    for (let i = 0; i < 6 * P; i++) {
      s.input.lean = i % P < P / 2 ? 1 : -1;
      s.step();
      if (i >= 2 * P) { x.push(s.wheel.x); lo = Math.min(lo, s.rider.lean); hi = Math.max(hi, s.rider.lean); }
    }
    let swing = 0; // of the wheel within one period, slow drift aside
    for (let c = 0; c + P < x.length; c += P) {
      const d = (x[c + P] - x[c]) / P, z = x.slice(c, c + P).map((v, i) => v - x[c] - d * i);
      swing = Math.max(swing, Math.max(...z) - Math.min(...z));
    }
    t.diagnostic(`every ${period} s: lean ${(lo * 57.3).toFixed(0)} to ${(hi * 57.3).toFixed(0)} deg, wheel ${(swing * 100).toFixed(0)} cm`);
    assert.equal(s.reason, null);
    assert.ok(swing < 1.1 && hi - lo > 0.35, `wheel ${swing} m, lean ${hi - lo} rad`);
  }
});

test('FR-048: Shift and back: he sits back, holds the shell with one hand and stops much sooner', (t) => {
  const stop = (key, v, hard) => {
    const s = rolling(key, v), x = s.wheel.x, t0 = s.t;
    let held = 0, n = 0, knee = 0;
    Object.assign(s.input, { lean: -1, hard });
    while (s.speed > 1 && !s.fallen && s.t < 15) { s.step(); n++; if (s.holding) held++; const l = s.rider.legs[1]; knee = Math.max(knee, (l.thigh.a - l.shin.a) * 57.3); }
    const way = s.wheel.x - x;
    Object.assign(s.input, { lean: 0, hard: false });
    const until = s.t + 2;
    while (s.t < until && !s.fallen) s.step();
    assert.equal(s.reason, null, `${key} ${v}`);
    assert.equal(s.holding, false, 'lets go when he gets up');
    return { way, held: held / n, knee };
  };
  for (const [key, v] of [[null, 10], ['cityPlus', 10], ['offroad', 10], ['road', 10], ['city', 5.5]]) {
    const soft = stop(key, v, false), seat = stop(key, v, true);
    t.diagnostic(`${key ?? 'default'} from ${(v * 3.6).toFixed(0)} km/h: ${soft.way.toFixed(0)} m standing, ${seat.way.toFixed(0)} m seated, hand on ${(seat.held * 100).toFixed(0)}%`);
    assert.ok(seat.way < 0.8 * soft.way && soft.held === 0);
    assert.ok(seat.held > 0.7 && seat.knee > (key === 'city' ? 40 : 65));
  }
});

test('FR-117: thrown into the air, the rider stays with the wheel until it lands', () => {
  let flights = 0;
  for (const wheel of ['cityPlus', 'offroad']) for (const v of [7, 8, 9, 10]) {
    const track = [['road', 20], ...Array(6).fill(['roller', 9, 0, 0.75])];
    const s = new Simulator(applyPreset(configure({ terrain: { roughness: 0, track }, rider: { awareness: 0 } }, defaults()), wheel));
    while (s.t < 30 && !s.fallen && s.wheel.x < 74) {
      s.input.lean = s.speed < v ? 1 : 0; s.step();
      if (s.airTime > 0.1 && s.airTime < 0.102) flights++;
      if (s.fallen && s.airTime > 0.02) assert.ok(Math.abs(s.chassis.a) >= 1.2 || Math.abs(s.rider.lean) >= 1.4 || s.bodyHits.some(([, h]) => h.live.length), `${wheel} at ${v} m/s: ${s.reason?.key}`);
    }
  }
  assert.ok(flights > 5);
});

test('FR-118: leaning back never asks more of the motor than it has: braking is safe on flat ground and in sand', () => {
  const brake = (wheel, kmh, ground, from) => {
    const track = [['road', 30], [ground, 7], ['road', 60]];
    const s = new Simulator(applyPreset(configure({ terrain: { roughness: 0, sandMu: 0.4, track }, rider: { awareness: 0 } }, defaults()), wheel));
    let back = false, full = 0;
    while (s.t < 40 && !s.fallen && !(back && s.speed < 0.6)) {
      back ||= s.wheel.x >= from;
      // On sand he is already leaning for the drag, so the last metres are left to that lean.
      s.input.lean = back ? -1 : s.wheel.x < from - 4 && s.speed < kmh / 3.6 - 0.1 ? 1 : 0;
      s.step();
      if (back && s.balancer.torque > 0 && s.balancer.saturated) full++;
    }
    assert.equal(s.reason, null, `${wheel} at ${kmh} km/h on ${ground}`);
    assert.ok(full < (ground === 'sand' ? 500 : 100), `${wheel} at ${kmh} km/h on ${ground}: the motor was at its limit for ${full} ms`);
  };
  for (const kmh of [15, 20, 22]) for (const from of [29, 30, 31]) brake('city', kmh, 'sand', from);
  for (const wheel of ['city', 'cityPlus', 'offroad', 'road']) for (const kmh of [15, 20, 24]) brake(wheel, kmh, 'road', 30);
});

test('FR-119: hips and arms help him to lean back, so the motor has less to speed up than if he were stiff', (t) => {
  const surge = (wheel, kmh, stiff) => {
    const s = new Simulator(applyPreset(configure({ terrain: { roughness: 0 }, rider: { awareness: 0 } }, defaults()), wheel)), R = s.rider;
    if (stiff) { const update = R.update.bind(R); R.update = (dt, intent, footing) => update(dt, { ...intent, back: false }, footing); }
    while (s.t < 30 && s.speed < kmh / 3.6) { s.input.lean = 1; s.step(); }
    s.input.lean = 0;
    for (let i = 0; i < 4000; i++) s.step();
    const before = s.balancer.torque, hands = R.arms[0].upper.a - R.torso.a;
    let sum = 0, back = 0;
    s.input.lean = -1;
    for (let i = 0; i < 600 && R.lean > -0.1; i++) { s.step(); sum += Math.max(0, s.balancer.torque - before) / 1000; back = Math.min(back, R.arms[0].upper.a - R.torso.a - hands); }
    assert.ok(R.lean <= -0.1 && !s.fallen);
    return { sum, back };
  };
  for (const [wheel, kmh] of [['cityPlus', 25], ['offroad', 35]]) {
    const stiff = surge(wheel, kmh, true), loose = surge(wheel, kmh, false);
    t.diagnostic(`${wheel}: ${stiff.sum.toFixed(1)} N·m·s from the motor when stiff, ${loose.sum.toFixed(1)} with hips and arms`);
    assert.ok(loose.sum < 0.7 * stiff.sum && loose.back < -0.3);
  }
});

test('FR-050: careful bends the knees a little more, and that softens bumps', (t) => {
  const stand = (careful) => {
    const s = new Simulator({ terrain: { roughness: 0, obstacles: false } });
    while (s.t < 2 && !s.fallen) { s.input.careful = careful; s.step(); }
    return { crouch: s.rider.crouch, knee: s.telemetry().knee * 57.3 };
  };
  const plain = stand(false), careful = stand(true);
  assert.ok(careful.knee > plain.knee + 4, `knee ${careful.knee.toFixed(1)} vs ${plain.knee.toFixed(1)}`);
  assert.ok(careful.crouch < 0.25, `careful crouch ${careful.crouch} stays short of a jump`);
  const hop = new Simulator({ terrain: { roughness: 0, obstacles: false } });
  while (hop.t < 2 && !hop.fallen) { hop.input.careful = true; hop.step(); }
  hop.input.extend = true;
  while (hop.t < 2.4 && !hop.fallen) { hop.input.careful = true; hop.step(); }
  assert.equal(hop.hopPhase, 'none');
  assert.ok(hop.airTime < 0.05, 'careful knees are not a crouch to jump from');
  const jolt = (carefulOn) => {
    let q = 0, n = 0;
    for (const seed of 'abcd') {
      let vy = 0, a = 0;
      ride({ terrain: { seed, roughness: 0.4 }, rider: { awareness: 0 } }, 12, (time, s) => ({ lean: s.speed < 5 && time < 4 ? 1 : 0, careful: carefulOn }), (s) => {
        const v = s.rider.torso.vy;
        a += ((v - vy) / 0.001 - a) * 0.12; vy = v;
        if (s.wheel.x > 20) { q += a * a; n++; }
      });
    }
    return Math.sqrt(q / n) / 9.81;
  };
  const hard = jolt(false), soft = jolt(true);
  t.diagnostic(`torso jolt, RMS g: plain ${hard.toFixed(3)}, careful ${soft.toFixed(3)}`);
  assert.ok(soft < hard, `careful jolt ${soft} vs plain ${hard}`);
});

test('FR-050: careful leans less and slower, and Shift does not override it', () => {
  const peak = (input) => {
    let most = 0, t = null;
    ride(FLAT, 3, () => input, (s) => { most = Math.max(most, s.rider.leanTarget); if (t === null && s.rider.leanTarget > 0.08) t = s.t; });
    return { most, t };
  };
  const plain = peak({ lean: 1 }), careful = peak({ lean: 1, careful: true }), both = peak({ lean: 1, careful: true, hard: true });
  assert.ok(careful.most < 0.75 * plain.most, `careful ${careful.most} vs plain ${plain.most}`);
  assert.ok(careful.t > plain.t, `careful reached 0.08 rad at ${careful.t}s, plain at ${plain.t}s`);
  assert.ok(Math.abs(both.most - careful.most) < 0.01, 'Shift does not override careful');
});

test('FR-050: careful keeps the wheel from digging into mud and from falling on a dirt climb', () => {
  const mud = { terrain: { roughness: 0, obstacles: false, track: [['mud', 80]] }, rider: { awareness: 0 } };
  const climb = { terrain: { roughness: 0, obstacles: false, track: [['dirt', 20], ['dirt', 20, 18], ['dirt', 20]] }, rider: { awareness: 0 } };
  assert.ok(ride(mud, 6, () => ({ lean: 1 })).fallen, 'plain lean digs into mud');
  const held = ride(mud, 10, () => ({ lean: 1, careful: true }));
  assert.ok(!held.fallen && held.wheel.x > 12, held.reason?.key ?? `mud x ${held.wheel.x}`);
  assert.ok(ride(climb, 12, () => ({ lean: 1 })).fallen, 'plain lean falls on the dirt climb');
  const up = ride(climb, 14, () => ({ lean: 1, careful: true }));
  assert.ok(!up.fallen && up.wheel.x > 40, up.reason?.key ?? `climb x ${up.wheel.x}`);
});

test('FR-050: careful notices a log with more time left, and the balance reflex starts sooner', () => {
  const see = (careful) => {
    const s = new Simulator({ terrain: { roughness: 0, obstacles: false, track: [['road', 40], ['log', 8, 0, 0.8], ['road', 40]] }, rider: { experience: 0, awareness: 30 } });
    while (s.t < 20 && !s.fallen && s.judgement.notice?.key !== 'say.upright') { s.input.lean = 1; s.input.careful = careful; s.step(); }
    return (40 - s.wheel.x) / Math.max(s.speed, 0.5);
  };
  const plain = see(false), careful = see(true);
  assert.ok(careful > plain, `careful had ${careful.toFixed(2)} s left, plain ${plain.toFixed(2)} s`);
  const lag = (carefulOn) => {
    const s = new Simulator({ terrain: { roughness: 0, obstacles: false, track: [['road', 24], ['log', 8, 0, 0.8], ['road', 20]] }, rider: { awareness: 0 } });
    while (s.t < 8 && s.speed < 5 && !s.fallen) { s.input.lean = 1; s.step(); }
    const saves0 = s.saves;
    let felt = null, saved = null;
    while (s.t < 14 && s.wheel.x < 32 && !s.fallen) {
      s.input.lean = 1; s.input.careful = carefulOn; s.step();
      if (felt === null && Math.abs(s.feel) > 0.07) felt = s.t;
      if (saved === null && s.saves > saves0) saved = s.t;
    }
    return saved !== null && felt !== null ? saved - felt : Infinity;
  };
  assert.ok(lag(true) <= lag(false), `careful reflex lag ${lag(true)}, plain ${lag(false)}`);
});

test('FR-004: only tyre, rim and magnets spin; the stator turns with the body or the lever', () => {
  for (const type of ['linear', 'rigid', 'leading', 'trailing']) {
    const s = new Simulator({ suspension: { type } }), { wheel: W } = s.cfg, share = 1 / s.wheel.ii / (W.mass * W.radius ** 2);
    assert.ok(share > 0.35 && share < 0.55, `${type}: ${share}`);
  }
  const body = (type) => 1 / new Simulator({ suspension: { type } }).chassis.ii;
  assert.ok(body('linear') > body('leading'));
});
