import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../src/sim/config.js';
import { Balancer } from '../src/sim/motor.js';
import { Simulator } from '../src/sim/simulator.js';
import { addBump, FLAT, ride } from './helpers.js';

const overBump = (type) => {
  const s = new Simulator({ ...FLAT, suspension: { type } });
  addBump(s);
  let turn = 0, error = 0, gap = 0;
  while (s.t < 9) {
    s.input.lean = s.speed < 5 && s.t < 5 ? 1 : 0;
    s.step();
    const S = s.suspension;
    turn = Math.max(turn, Math.abs(S.axleAngle));
    error = Math.max(error, Math.abs(S.axleAngle - (S.s - S.path.sag) * S.path.turn));
    gap = Math.max(gap, Math.hypot(S.axle.x - s.wheel.x, S.axle.y - s.wheel.y));
  }
  return { turn, error, gap };
};

test('FR-021: on a single lever the axle turns with the lever, by travel over lever length', () => {
  for (const type of ['trailing', 'leading']) {
    const r = overBump(type);
    assert.ok(r.turn > 0.08, `${type} turned only ${r.turn} rad`);
    assert.ok(r.error < 0.01, `${type} axle strays from the lever by ${r.error} rad`);
    assert.ok(r.gap < 0.002, `${type} wheel is off its axle by ${r.gap} m`);
  }
  for (const type of ['rigid', 'linear', 'fourbar']) assert.equal(overBump(type).turn, 0, type);
});

test('FR-021: motor torque acts between wheel and lever, never on the shell directly', () => {
  const s = new Simulator({ ...FLAT, suspension: { type: 'trailing' } });
  assert.notEqual(s.suspension.axle, s.chassis);
  assert.equal(new Simulator(FLAT).suspension.axle.name, 'chassis');
});

test('FR-022: back-EMF drags the wheel after a turning stator, and fades as the current loop catches up', () => {
  const m = new Balancer({}, { ...defaults().motor, currentLag: 0.01 });
  assert.equal(Math.abs(m.backEmf(0.001, 20, 0)), 0, 'steady speed is fully cancelled');
  const first = m.backEmf(0.001, 21, 1); // stator starts turning at 1 rad/s
  assert.ok(first < -5, `kick ${first}`);
  let last;
  for (let i = 0; i < 100; i++) last = m.backEmf(0.001, 21, 1);
  assert.ok(Math.abs(last) < 0.01);
  const ideal = new Balancer({}, { ...defaults().motor, currentLag: 0 });
  ideal.backEmf(0.001, 20, 0);
  assert.equal(Math.abs(ideal.backEmf(0.001, 25, 5)), 0, 'an ideal motor shows no effect');
});

test('SC-008: only a turning axle kicks the wheel, and a slow current loop makes the body wobble more', (t) => {
  const run = (type, currentLag) => {
    let sum = 0, n = 0, kick = 0;
    for (const seed of 'abcde') {
      ride({ terrain: { seed, roughness: 0.4 }, suspension: { type }, motor: { currentLag } }, 20,
        (time, s) => ({ lean: s.speed < 5 && time < 4 ? 1 : 0, crouch: 0.4 }),
        (s) => { if (s.wheel.x > 30) { sum += s.chassis.w ** 2; n++; kick = Math.max(kick, Math.abs(s.balancer.kick)); } });
    }
    return { wobble: Math.sqrt(sum / n) * 57.3, kick };
  };
  const lever = run('trailing', 0.04), level = run('fourbar', 0.04), ideal = run('trailing', 0);
  t.diagnostic(`wobble deg/s: trailing ${lever.wobble.toFixed(1)}, four-bar ${level.wobble.toFixed(1)}, trailing with ideal motor ${ideal.wobble.toFixed(1)}; peak kick ${lever.kick.toFixed(0)} N·m`);
  assert.equal(level.kick, 0);
  assert.ok(lever.kick > 5);
  assert.ok(lever.wobble > 1.1 * level.wobble && lever.wobble > 1.1 * ideal.wobble);
});
