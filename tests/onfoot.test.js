import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPreset } from '../src/sim/presets.js';
import { configure, defaults } from '../src/sim/config.js';
import { sim } from './helpers.js';

test('FR-222: off the wheel and on his feet on a slope, he comes to a stand and does not walk back for ever', () => {
  for (const deg of [15, 20, 25, 30, -15]) for (const v of [1.2, 2.5, 4]) {
    const s = sim(applyPreset(configure({ terrain: { roughness: 0, obstacles: false, track: [['road', 16], ['road', 200, deg]] }, rider: { awareness: 0 } }, defaults()), 'cityPlus'));
    while (s.wheel.x < 22 && s.t < 30 && !s.fallen) { s.input.lean = s.speed < v ? 1 : 0; s.step(); }
    s.input.lean = 0;
    for (const t0 = s.t; !s.runner && s.t < t0 + 5; s.step()) s.chassis.w += s.t < t0 + 0.25 ? 0.24 : 0.048; // knock the wheel from under him
    assert.ok(s.runner, `${deg}°, ${v} m/s: still on the wheel`);
    for (const t0 = s.t; s.t < t0 + 12;) s.step();
    assert.equal(s.runner.state, 'stood', `${deg}°, ${v} m/s`);
    assert.ok(Math.abs(s.rider.com.vx) < 0.15);
  }
});
