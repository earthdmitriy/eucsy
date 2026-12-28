import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPreset } from '../src/sim/presets.js';
import { configure, defaults } from '../src/sim/config.js';
import { advance, sim } from './helpers.js';
import { Hop, TILT, angles, chestFor, jerked, shake, upOnScreen } from '../src/ui/tilt.js';

const RAD = Math.PI / 180, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
/** The sensors' beta and gamma for a phone whose way up, in its own axes, is u. */
const held = (u) => ({ beta: Math.asin(u.y) / RAD, gamma: Math.atan2(-u.x, u.z) / RAD });
/** The same for a tilt seen on the screen: side and pitch in degrees, picture turned by angle. */
const phone = (side, pitch, angle) => {
  const x = -Math.sin(side * RAD), c = Math.cos(side * RAD), y = c * Math.sin(pitch * RAD), z = c * Math.cos(pitch * RAD), a = angle * RAD;
  return held({ x: x * Math.cos(a) + y * Math.sin(a), y: -x * Math.sin(a) + y * Math.cos(a), z });
};

test('FR-217: the tilt is the same however the phone is turned and held', () => {
  for (const angle of [0, 90, 180, 270, -90]) for (const pitch of [0, 30, 60, 85]) for (const side of [-25, 0, 12]) {
    const a = angles(upOnScreen(phone(side, pitch, angle), angle));
    near(a.side, side * RAD, 1e-5); near(a.pitch, pitch * RAD, 1e-5);
  }
});

test('FR-217: right side down is ahead, left is back, top edge away is a crouch', () => {
  const from = angles(upOnScreen(phone(0, 45, 90), 90)), at = (side, pitch) => chestFor(angles(upOnScreen(phone(side, pitch, 90), 90)), from);
  assert.ok(at(8, 45).x > 0.2); assert.ok(at(-8, 45).x < -0.2);
  assert.ok(at(0, 35).y < -0.25); assert.ok(at(0, 55).y > 0.25);
  assert.deepEqual([at(1, 47).x, at(1, 47).y], [0, 0], 'a hand is never quite still');
  assert.ok(at(80, 45).x <= TILT.far && at(0, -60).y >= -TILT.low);
});

test('FR-218: a shake is measured whichever sign the browser uses, and without its help', () => {
  for (const sign of [1, -1]) {
    const e = (a) => ({ acceleration: { x: 0, y: sign * a, z: 0 }, accelerationIncludingGravity: { x: 0, y: sign * (a + 9.81), z: 0 } });
    near(shake(e(4)).up, 4); near(shake(e(-4)).up, -4); near(shake(e(-4)).any, 4);
    near(shake({ acceleration: null, accelerationIncludingGravity: { x: 0, y: sign * 13.81, z: 0 } }, { x: 0, y: sign * 9.81, z: 0 }).up, 4);
  }
  assert.deepEqual(shake({ acceleration: null, accelerationIncludingGravity: null }), { up: 0, any: 0 });
});

test('FR-218: one shake is one jump on every wheel, standing or crouched, at rest or riding', () => {
  for (const w of ['city', 'cityPlus', 'offroad', 'road']) for (const v of [0, 4]) for (const low of [0, -0.3]) {
    const s = sim(applyPreset(configure({ terrain: { roughness: 0, obstacles: false }, rider: { awareness: 0 } }, defaults()), w)), hop = new Hop();
    while (s.speed < v) { s.input.lean = 1; s.step(); }
    s.input.lean = 0; advance(s, 0.3);
    const t0 = s.t; let top = 0, hops = 0, up = false;
    while (s.t < t0 + 4 && !s.fallen) {
      if (s.steps % 16 === 0) {
        if (s.t > t0 + 0.8 && s.t < t0 + 1.3) hop.start(s.t); // he shakes for half a second
        s.input.chest = { x: s.stand.x, y: s.stand.y + (hop.read(s.t, s.rider.crouch) ?? low) };
      }
      s.step();
      const h = s.wheel.y - s.cfg.wheel.radius; top = Math.max(top, h);
      if (!up && h > 0.03) { up = true; hops++; } else if (h < 0.01) up = false;
    }
    assert.ok(!s.fallen && hops === 1 && top > 0.07, `${w}, ${v} m/s, ${low}: ${hops} jumps, ${(top * 100).toFixed(0)} cm${s.fallen ? ', fell' : ''}`);
  }
});

test('FR-218: a quick jerk back past standing is a flick, standing up quickly or tilting slowly is not', () => {
  const move = (a, b, ms) => { const trail = []; for (let t = 0; t <= ms + 100; t += 16) { trail.push({ t, pitch: (a + (b - a) * Math.min(1, t / ms)) * RAD }); if (jerked(trail)) return true; } return false; };
  assert.ok(move(-22, 13, 150)); assert.ok(move(-22, 13, 250)); assert.ok(move(-15, 10, 200));
  assert.ok(!move(-22, 0, 150)); assert.ok(!move(-22, 13, 700)); assert.ok(!move(0, 0, 100));
});
