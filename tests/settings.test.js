import test from 'node:test';
import assert from 'node:assert/strict';
import { configure, defaults } from '../src/sim/config.js';
import { fromQuery, toQuery } from '../src/ui/settings.js';

test('FR-020: a setup survives the round trip through the address', () => {
  const cfg = configure({ terrain: { seed: 'a b&c=ж', roughness: 0.75, maxSteep: 40, sand: true, obstacles: false }, suspension: { type: 'leading', travel: 0.12 }, pid: { kd: 60 } });
  assert.deepEqual(fromQuery(toQuery(cfg)), cfg);
  assert.deepEqual(fromQuery(''), defaults());
});

test('hostile or broken addresses fall back to safe values', () => {
  const c = fromQuery('terrain.roughness=99&terrain.maxSteep=99&pid.kp=abc&suspension.type=__proto__&__proto__.x=1&dt=5&motor.voltage=-3');
  assert.equal(c.terrain.roughness, 1);
  assert.equal(c.terrain.maxSteep, 45);
  assert.equal(c.pid.kp, defaults().pid.kp);
  assert.equal(c.suspension.type, 'linear');
  assert.equal(c.dt, 0.001);
  assert.equal(c.motor.voltage, 40);
  assert.equal(fromQuery('motor.power=100').motor.power, 250);
  assert.equal(fromQuery('motor.power=250').motor.power, 250);
});
