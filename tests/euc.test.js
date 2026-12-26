import test from 'node:test';
import assert from 'node:assert/strict';
import { configure, defaults, derive } from '../src/sim/config.js';
import { Simulator } from '../src/sim/simulator.js';
import { momentum } from '../src/physics/world.js';
import { motorLimits } from '../src/sim/motor.js';
import { applyPreset, currentPreset, PRESETS } from '../src/sim/presets.js';
import { fromQuery, GROUPS, toQuery } from '../src/ui/settings.js';
import { ride } from './helpers.js';

const built = (over = {}) => derive(configure(over));
const preset = (key, over = {}) => applyPreset(configure(over), key);
const limits = (cfg) => { const c = derive(structuredClone(cfg)); return motorLimits(c.motor, c.wheel.radius); };
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, expected ${b}`);

test('FR-033: wheel, mass and heights shape the EUC', () => {
  const c = built({ euc: { wheelInch: 16, mass: 40, bodyHeight: 0.5, pedalHeight: 0.24 }, suspension: { travel: 0.12 } });
  near(c.wheel.radius, 0.2032, 1e-9, 'radius');
  near(c.wheel.mass + c.euc.chassisMass, 40, 1e-9, 'total mass');
  // Relieved, the axle hangs 30% of the travel lower than at sag, where chassis heights are counted from.
  near(c.euc.pedalY + 0.3 * 0.12 + c.wheel.radius, 0.24, 1e-9, 'pedals above ground, relieved');
  near(c.euc.top + 0.3 * 0.12, 0.5, 1e-9, 'body above axle, relieved');
  assert.ok(built({ euc: { mass: 60 } }).wheel.inertia > built({ euc: { mass: 20 } }).wheel.inertia);
});

test('FR-034: a wider motor pulls harder and spins slower, and cannot outgrow the tyre', () => {
  const at = (diameter, wheelInch = 20) => limits(configure({ euc: { wheelInch }, motor: { diameter } }));
  near(at(0.4).peakTorque / at(0.2).peakTorque, 2, 1e-9, 'torque ratio');
  near(at(0.2).topSpeed / at(0.4).topSpeed, 2, 1e-9, 'speed ratio');
  assert.ok(built({ euc: { wheelInch: 14 }, motor: { diameter: 0.5 } }).motor.fitted < 14 * 0.0254);
});

test('FR-034: power caps torque at speed, by whichever of motor and battery is weaker; braking is not capped', () => {
  const m = limits(configure({ motor: { power: 4000, batteryPower: 40000 } }));
  near(m.torqueAt(40) * 40, 4000, 1e-6, 'motor-limited power');
  assert.equal(m.torqueAt(1), m.peakTorque, 'full torque at low speed');
  const b = limits(configure({ motor: { power: 20000, batteryPower: 3000 } }));
  // What the battery gives, less a twentieth for the controller, is the work done plus the heat in the windings.
  const { voltage, winding, fitted, resistance } = derive(defaults()).motor, k = 1.26 * winding * fitted / 0.36;
  for (const w of [0, 10, 40]) { const T = b.torqueAt(w), i = T / k; near(T * w + i * i * resistance * winding ** 2, 0.95 * 3000, 1e-6, `battery at ${w} rad/s, ${voltage} V`); }
  assert.equal(m.torqueAt(-40), m.peakTorque);
});

test('FR-035: presets match their brief', () => {
  const free = (k) => limits(preset(k)).topSpeed * 3.6, get = (k) => preset(k);
  assert.deepEqual(Object.keys(PRESETS), ['city', 'cityPlus', 'offroad', 'road']);
  assert.deepEqual(Object.keys(PRESETS).map((k) => get(k).euc.wheelInch), [14, 15, 16, 18]);
  near(free('road'), 150, 1.5, 'road free spin');
  assert.ok(get('road').suspension.type !== 'rigid' && get('road').motor.batteryPower >= 20000);
  assert.ok(get('offroad').suspension.travel > 0.1);
  // Holding a 70 degree slope at low speed, with some torque to spare.
  const o = derive(get('offroad')), need = (o.euc.mass + o.rider.mass) * 9.81 * Math.sin(70 / 57.2958) * o.wheel.radius;
  assert.ok(limits(o).torqueAt(3) > 1.2 * need, `${limits(o).torqueAt(3)} of ${need}`);
  // A compact but powerful wheel: 100.8 V, 30 kg, 80 mm travel, 105 km/h free spin.
  const f = get('cityPlus');
  near(f.motor.voltage, 100.8, 1, 'voltage'); near(free('cityPlus'), 105, 1.5, 'free spin'); near(f.euc.mass, 30, 1e-9, 'mass');
  near(f.suspension.travel, 0.08, 1e-9, 'travel');
});

test('FR-035: every preset stands, rides and brakes; and jumps', (t) => {
  for (const key of Object.keys(PRESETS)) {
    const flat = () => preset(key, { terrain: { roughness: 0 } });
    assert.equal(ride(flat(), 15).reason, null, `${key} stands`);
    const lean = ride(flat(), 50, () => ({ lean: 1 }));
    assert.equal(lean.reason, null, `${key} holds a normal lean`);
    const brake = ride(flat(), 16, (time, s) => ({ lean: time < 5 ? 1 : s.speed > 0.4 ? -1 : 0 }));
    assert.equal(brake.reason, null, `${key} brakes`);
    assert.ok(Math.abs(brake.speed) < 0.6, `${key} still at ${brake.speed}`);
    let peak = 0;
    const jump = ride(flat(), 7, (time) => ({ crouch: time > 2 && time < 3.05 ? 1 : 0, extend: time > 3 && time < 3.12 }), (s) => { peak = Math.max(peak, s.wheel.y - s.cfg.wheel.radius); });
    assert.equal(jump.reason, null, `${key} lands`);
    assert.ok(peak > 0.1, `${key} jumps ${peak} m`);
    t.diagnostic(`${key}: free spin ${(limits(flat()).topSpeed * 3.6).toFixed(0)} km/h, levels off at ${(lean.speed * 3.6).toFixed(0)} km/h, jumps ${(peak * 100).toFixed(0)} cm`);
  }
});

test('FR-036: without pads the rider leans only until his weight reaches the pedal edge', () => {
  const s = new Simulator({ terrain: { roughness: 0 }, euc: { pads: false, anklePad: false }, rider: { awareness: 0 } });
  let most = 0, past = 0;
  while (s.t < 5 && !s.fallen) {
    s.input.lean = 1; s.step();
    if (s.t > 1 && s.rider.com) {
      most = Math.max(most, s.rider.leanTarget);
      const B = s.chassis, pedalY = s.cfg.euc.pedalY - s.cfg.euc.comY;
      const along = (s.rider.com.x - B.x + B.s * pedalY) / B.c;
      past = Math.max(past, along - (s.cfg.euc.pedalFront - 0.01));
    }
  }
  assert.equal(s.reason, null);
  assert.ok(most < s.cfg.euc.leanForward - 0.02, `lean ${most} vs cap ${s.cfg.euc.leanForward}`);
  assert.ok(past < 0.01, `weight went ${past.toFixed(3)} m past the edge`);
});

test('FR-036: without pads and on short pedals the rider cannot lean as far', () => {
  const lean = (over) => { let most = 0; ride({ terrain: { roughness: 0 }, euc: over }, 6, () => ({ lean: 1, hard: true }), (s) => { if (!s.fallen) most = Math.max(most, s.rider.leanTarget); }); return most; };
  const full = lean({}), bare = lean({ pads: false }), short = lean({ pads: false, pedalLength: 0.2 });
  assert.ok(full > bare && bare > short, `${full} ${bare} ${short}`);
  const city = ride(preset('city', { terrain: { roughness: 0 } }), 6, () => ({ lean: 1 }));
  assert.equal(city.telemetry().padForce[0], 0);
  assert.equal(city.telemetry().hookForce, 0);
});

test('FR-035: a preset is recognised, survives the address, and any change makes it custom', () => {
  for (const key of Object.keys(PRESETS)) {
    const c = preset(key);
    assert.equal(currentPreset(c), key);
    assert.deepEqual(fromQuery(toQuery(c)), c, key);
    c.euc.mass += 1;
    assert.equal(currentPreset(c), '');
  }
  assert.equal(currentPreset(defaults()), '');
  for (const it of GROUPS.flatMap((g) => g.items).filter((i) => i.type === 'range')) for (const [key, p] of Object.entries(PRESETS)) {
    const v = p.set[it.path];
    if (v !== undefined) assert.ok(v >= it.min && v <= it.max, `${key} ${it.path}`);
  }
});

test('FR-108: the city wheel climbs 30 degrees at walking pace, and not at speed', () => {
  const climb = (v, fast = false) => {
    const cfg = applyPreset(configure({ terrain: { roughness: 0, track: [['road', 30], ['road', 20, 30]] }, rider: { awareness: 20 } }, defaults()), 'city');
    const s = new Simulator(cfg);
    let there = false;
    while (s.t < 60 && !s.fallen && s.wheel.x < 58) {
      if (s.speed >= v) there = true;
      // Letting go only covers drag, so the climb needs →. Faster than walking pace he eases off first.
      s.input.lean = !there || fast ? 1 : s.wheel.x > 30 ? 1 : s.speed > 2 ? -1 : 0;
      s.step();
    }
    return !s.fallen && s.wheel.x >= 58;
  };
  for (const v of [1.4, 2, 2.3]) assert.ok(climb(v), `${v} m/s`);
  for (const v of [5, 6]) assert.ok(!climb(v, true), `${v} m/s`);
});

test('FR-120: the controller works from gyro, accelerometer and motor speed, not from the true tilt', (t) => {
  const worst = (type, track, lean, until, level = 0) => {
    const s = new Simulator(applyPreset(configure({ sensor: { type }, terrain: { roughness: 0, track }, rider: { awareness: 0, experience: 0 } }, defaults()), 'offroad'));
    let error = 0, ground = 0;
    while (s.t < 20 && !s.fallen && s.wheel.x < until) {
      s.input.lean = lean(s); s.step();
      if (Math.abs(s.imu.error) > Math.abs(error)) error = s.imu.error;
      if (s.airTime > 0.1) ground = Math.max(ground, s.imu.trust);
    }
    return { deg: error * 57.3, trust: ground, s };
  };
  const flat = [['road', 100]], go = () => 1;
  const ideal = worst('ideal', flat, go, 25), plain = worst('plain', flat, go, 25), wheel = worst('motor', flat, go, 25);
  t.diagnostic(`speeding up: off by ${ideal.deg.toFixed(1)}° with a perfect sensor, ${plain.deg.toFixed(1)}° with gyro and accelerometer, ${wheel.deg.toFixed(1)}° with motor speed as well`);
  assert.ok(Math.abs(ideal.deg) < 0.2 && plain.deg < -3 && Math.abs(wheel.deg) < 1.5);
  const ice = worst('motor', [['road', 30], ['ice', 25]], (s) => (s.speed < 4 || (s.wheel.x > 30 && s.wheel.x < 50) ? 0.35 : 0), 55);
  t.diagnostic(`wheel spinning on ice: off by ${ice.deg.toFixed(1)}°`);
  assert.ok(Math.abs(ice.deg) > 1.5 * Math.abs(wheel.deg), 'a spinning wheel misleads the correction');
  const hop = worst('motor', [['road', 30], ['roller', 9, 0, 0.75], ['road', 60]], (s) => (s.speed < 8 ? 1 : 0), 45);
  assert.ok(hop.s.maxSpeed > 7 && hop.trust < 0.3, `in the air the accelerometer is ignored: ${hop.trust}`);
});

test('FR-125: momentum changes only by what tyre, air, ground and gravity put in', () => {
  const s = new Simulator(applyPreset(configure({ terrain: { roughness: 0, ground: 'meadow', track: [['road', 30], ['road', 30, 12]] }, rider: { awareness: 0 } }, defaults()), 'cityPlus'));
  let before = momentum(s.world.bodies).px, put = 0, worst = 0;
  while (s.t < 10) {
    s.input.lean = s.speed < 4 ? 1 : 0; s.step();
    for (const c of s.tyre.live) put += c.N.j * c.N.nx + c.T.j * c.T.nx;
    put -= s.cfg.dt * (s.airDrag + s.wade.force * s.wheel.vx / (Math.hypot(s.wheel.vx, s.wheel.vy) || 1));
    if (s.steps % 100) continue;
    const now = momentum(s.world.bodies).px;
    if (s.t > 1) worst = Math.max(worst, Math.abs(now - before - put) / 0.1); // the drag formula is capped at a standstill
    before = now; put = 0;
  }
  assert.equal(s.reason, null); assert.ok(s.wheel.x > 35, 'on the climb');
  assert.ok(worst < 0.1, `${worst} N from nowhere`);
});

test('FR-125: a wheel that rolls up a slope does not slip, and shows its speed along the slope', () => {
  const s = new Simulator(applyPreset(configure({ terrain: { roughness: 0, track: [['road', 10], ['road', 200, 25]] }, rider: { awareness: 0 } }, defaults()), 'road'));
  let slip = 0, n = 0;
  while (s.t < 25 && !s.fallen) { s.input.lean = s.speed < 3 ? 1 : 0; s.step(); if (s.t > 15) { slip += Math.abs(s.telemetry().slip); n++; } }
  assert.equal(s.reason, null);
  assert.ok(slip / n < 0.05, `${slip / n} m/s`);
  near(s.telemetry().speed / s.wheel.vx, 1 / Math.cos(25 / 57.3), 0.03, 'along the slope');
});

test('FR-125: no wheel takes more from its battery than it can give', () => {
  for (const key of Object.keys(PRESETS)) {
    const { motor: m } = derive(preset(key)), l = limits(preset(key)), k = 1.26 * m.winding * m.fitted / 0.36, r = m.resistance * m.winding ** 2;
    for (let w = 0; w < 100; w += 5) { const T = l.torqueAt(w); assert.ok(T * w + (T / k) ** 2 * r <= 0.95 * m.batteryPower + 1e-6, `${key} at ${w} rad/s`); }
  }
});

test('FR-125: a wider tyre makes a heavier wheel of the same total', () => {
  const at = (tyreInch) => built({ euc: { tyreInch } }), thin = at(2.5), fat = at(6);
  assert.ok(fat.wheel.mass > thin.wheel.mass + 3);
  near(fat.wheel.mass + fat.euc.chassisMass, thin.wheel.mass + thin.euc.chassisMass, 1e-9, 'total');
});
