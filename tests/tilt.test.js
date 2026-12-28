import test from 'node:test';
import assert from 'node:assert/strict';
import { TILT, angles, chestFor, jerked, shoveUp, upOnScreen } from '../src/ui/tilt.js';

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
  assert.ok(at(15, 45).x > 0.2); assert.ok(at(-15, 45).x < -0.2);
  assert.ok(at(0, 25).y < -0.25); assert.ok(at(0, 65).y > 0.25);
  assert.deepEqual([at(1, 47).x, at(1, 47).y], [0, 0], 'a hand is never quite still');
  assert.ok(at(80, 45).x <= TILT.far && at(0, -60).y >= -TILT.low);
});

test('FR-217: a shove up is told from gravity, whichever sign the browser uses', () => {
  const o = phone(0, 90, 0); // upright: up is the y of the phone
  for (const sign of [1, -1]) {
    const e = (a) => ({ acceleration: { x: 0, y: sign * a, z: 0 }, accelerationIncludingGravity: { x: 0, y: sign * (a + 9.81), z: 0 } });
    near(shoveUp(e(12), o), 12, 1e-6); near(shoveUp(e(-12), o), -12, 1e-6);
  }
  assert.equal(shoveUp({ acceleration: null, accelerationIncludingGravity: null }, o), 0);
});

test('FR-218: a quick jerk back past standing is a flick, standing up quickly or tilting slowly is not', () => {
  const move = (a, b, ms) => { const trail = []; for (let t = 0; t <= ms + 100; t += 16) { trail.push({ t, pitch: (a + (b - a) * Math.min(1, t / ms)) * RAD }); if (jerked(trail)) return true; } return false; };
  assert.ok(move(-22, 13, 150)); assert.ok(move(-22, 13, 250)); assert.ok(move(-15, 10, 200));
  assert.ok(!move(-22, 0, 150)); assert.ok(!move(-22, 13, 700)); assert.ok(!move(0, 0, 100));
});
