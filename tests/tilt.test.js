import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPreset } from '../src/sim/presets.js';
import { configure, defaults } from '../src/sim/config.js';
import { advance, sim } from './helpers.js';
import { Hop, Tilt, TILT, angles, chestFor, feel, heightOf, liftOf, upOnScreen } from '../src/ui/tilt.js';

const RAD = Math.PI / 180, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
/** The sensors' beta and gamma for a phone whose way up, in its own axes, is u. */
const held = (u) => ({ beta: Math.asin(u.y) / RAD, gamma: Math.atan2(-u.x, u.z) / RAD });
/** The same for a phone whose top edge is `pitch` up from flat and which is then turned like a steering wheel by `side`, right side down, degrees; picture turned by angle. */
const phone = (side, pitch, angle) => {
  const r = Math.sin(pitch * RAD), x = -Math.sin(side * RAD) * r, y = Math.cos(side * RAD) * r, z = Math.cos(pitch * RAD), a = angle * RAD;
  return held({ x: x * Math.cos(a) + y * Math.sin(a), y: -x * Math.sin(a) + y * Math.cos(a), z });
};

test('FR-217: the turn of the phone against the horizon is read right however the picture is turned and the phone is pitched, and does not bend his knees', () => {
  for (const angle of [0, 90, 180, 270, -90]) for (const pitch of [25, 45, 60, 85, 100]) for (const side of [-40, -10, 0, 12, 30]) {
    const a = angles(upOnScreen(phone(side, pitch, angle), angle)); near(a.side, side * RAD, 1e-5); near(a.pitch, pitch * RAD, 1e-5);
  }
  for (const [x, z] of [[-0.2, 0.98], [0.2, 0.98]]) { const a = angles({ x, y: 0.01, z }); assert.ok(Math.sign(a.side) === -Math.sign(x) && Math.abs(a.side) < 0.6, `held flat: ${a.side}`); }
});

test('FR-217: right side down is ahead, left is back, top edge away is a crouch', () => {
  const from = { side: 0, pitch: 45 * RAD }, at = (side, pitch) => chestFor(angles(upOnScreen(phone(side, pitch, 90), 90)), from);
  assert.ok(at(12, 45).x > 0.2); assert.ok(at(-12, 45).x < -0.2);
  assert.ok(at(0, 35).y < -0.25); assert.ok(at(0, 55).y > 0.25);
  near(at(1, 47).x, 0); near(at(1, 47).y, 0); // a hand is never quite still
  assert.ok(at(80, 45).x <= TILT.far + 1e-9 && at(0, -60).y >= -TILT.low);
});

test('FR-288: his chest goes where a body has it that leans as far as the phone is turned', () => {
  for (const side of [-20, -10, 5, 10, 20]) { const tall = 1.32, p = chestFor({ side: side * RAD, pitch: 1 }, { side: 0, pitch: 1 }, tall), lean = Math.atan2(p.x, tall + p.y) / RAD; near(lean, side - 1.5 * Math.sign(side), 1e-6); near(Math.hypot(p.x, tall + p.y), tall, 1e-6); }
});

test('FR-289, FR-219: the picture turns as far as the phone, from the real horizon; lying down has a level of its own', () => {
  const at = (side, pitch, tilt = new Tilt()) => { tilt.on = true; tilt.last = phone(side, pitch, 0); for (let i = 0; i < 60; i++) tilt.roll(1 / 60); return [tilt.tilted / RAD, tilt]; };
  for (const side of [-30, -8, 0, 5, 20]) near(at(side, 60)[0], side, 0.01);
  const [, t] = at(4, 60); near(at(15, 60, t)[0], 15, 0.01); // it does not count from the start
  assert.ok(Math.abs(at(20, 5)[0]) < 1, 'held flat'); assert.ok(Math.abs(at(33, 60, at(0, 60)[1])[0] - 33) < 0.01);
  const [lying, bed] = at(80, 60); near(lying, 0, 0.01); near(at(92, 60, bed)[0], 12, 0.01);
  t.on = false; for (let i = 0; i < 120; i++) t.roll(1 / 60); near(t.tilted, 0, 0.001);
});

test('FR-288: leaning the phone by a few degrees sets off, holds a speed and brakes', () => {
  const s = sim(applyPreset(configure({ terrain: { roughness: 0, obstacles: false }, rider: { awareness: 0 } }, defaults()), 'cityPlus')), hold = (deg, time) => { const t0 = s.t; while (s.t < t0 + time && !s.fallen) { if (s.steps % 16 === 0) { const p = chestFor({ side: deg * RAD, pitch: 1 }, { side: 0, pitch: 1 }, s.stand.y); s.input.chest = { x: s.stand.x + p.x, y: s.stand.y + p.y }; } s.step(); } return s.speed; };
  const a = hold(8, 3); assert.ok(a > 1.7 && !s.fallen, `sets off: ${a.toFixed(1)} m/s`); const b = hold(-10, 2); assert.ok(b < a - 1 && !s.fallen, `brakes: ${b.toFixed(1)} m/s`);
});

test('FR-218: moving the phone up is over-G, whichever sign the browser uses, and without its help', () => {
  for (const sign of [1, -1]) {
    const e = (a) => ({ acceleration: { x: 0, y: sign * a, z: 0 }, accelerationIncludingGravity: { x: 0, y: sign * (a + 9.81), z: 0 } });
    near(liftOf(e(4)), 4); near(liftOf(e(-4)), -4);
    near(liftOf({ acceleration: null, accelerationIncludingGravity: { x: 0, y: sign * 13.81, z: 0 } }, { x: 0, y: sign * 9.81, z: 0 }), 4);
  }
  assert.equal(liftOf({ acceleration: null, accelerationIncludingGravity: null }), 0);
});

test('FR-218: over-G presses the pointer down, under-G lifts it, on top of the tilt', () => {
  assert.ok(heightOf(0, 4) < -0.15); assert.ok(heightOf(0, -4) > 0.15);
  near(heightOf(-0.2, 4), -0.2 + heightOf(0, 4)); near(heightOf(-0.2, -4), -0.2 + heightOf(0, -4));
  assert.equal(heightOf(0, 0.5) + 0, 0, 'a trembling hand');
  assert.equal(heightOf(0, 99), -TILT.low); assert.equal(heightOf(0, -99), TILT.high);
});

test('FR-218: the Jump button is one jump on every wheel, standing or crouched, at rest or riding', () => {
  for (const w of ['city', 'cityPlus', 'offroad', 'road']) for (const v of [0, 4]) for (const low of [0, -0.3]) {
    const s = sim(applyPreset(configure({ terrain: { roughness: 0, obstacles: false }, rider: { awareness: 0 } }, defaults()), w)), hop = new Hop();
    while (s.speed < v) { s.input.lean = 1; s.step(); }
    s.input.lean = 0; advance(s, 0.3);
    const t0 = s.t; let top = 0, hops = 0, up = false;
    while (s.t < t0 + 4 && !s.fallen) {
      if (s.steps % 16 === 0) {
        if (s.t > t0 + 0.8 && s.t < t0 + 1.3) hop.start(s.t); // pressed
        s.input.chest = { x: s.stand.x, y: s.stand.y + (hop.read(s.t, s.rider.crouch) ?? low) };
      }
      s.step();
      const h = s.wheel.y - s.cfg.wheel.radius; top = Math.max(top, h);
      if (!up && h > 0.03) { up = true; hops++; } else if (h < 0.01) up = false;
    }
    assert.ok(!s.fallen && hops === 1 && top > 0.07, `${w}, ${v} m/s, ${low}: ${hops} jumps, ${(top * 100).toFixed(0)} cm${s.fallen ? ', fell' : ''}`);
  }
});

/** Acceleration of a smooth hand movement over d m in T s, at time t. */
const hand = (d, T, t) => { const u = t / T; return u < 0 || u > 1 ? 0 : d / T / T * (60 * u - 180 * u * u + 120 * u ** 3); };
/** A ride with the phone moved like that: { jumps, top, fell }. */
function moved(w, lift) {
  const s = sim(applyPreset(configure({ terrain: { roughness: 0, obstacles: false }, rider: { awareness: 0 } }, defaults()), w));
  while (s.speed < 3) { s.input.lean = 1; s.step(); }
  s.input.lean = 0;
  const t0 = s.t; let felt = 0, top = 0, jumps = 0, up = false;
  while (s.t < t0 + 4 && !s.fallen) {
    if (s.steps % 16 === 0) { felt = feel(felt, lift(s.t - t0 - 0.8), 0.016); s.input.chest = { x: s.stand.x, y: s.stand.y + heightOf(0, felt) }; }
    s.step();
    const h = s.wheel.y - s.cfg.wheel.radius; if (s.t > t0 + 0.7) top = Math.max(top, h);
    if (!up && h > 0.03) { up = true; jumps++; } else if (h < 0.01) up = false;
  }
  return { jumps, top, fell: s.fallen };
}

test('FR-218: dipping the phone and lifting it is one jump, by the physics alone', () => {
  for (const w of ['city', 'cityPlus', 'offroad', 'road']) {
    const r = moved(w, (t) => hand(-0.12, 0.3, t) + hand(0.25, 0.4, t - 0.3));
    assert.ok(!r.fell && r.jumps === 1 && r.top > 0.07, `${w}: ${JSON.stringify(r)}`);
  }
});

test('FR-218: putting the phone down or a trembling hand is no jump', () => {
  for (const w of ['city', 'cityPlus', 'offroad', 'road']) for (const move of [(t) => hand(-0.2, 0.35, t), (t) => 0.5 * Math.sin(60 * t) + 0.3 * Math.sin(43 * t)]) {
    const r = moved(w, move); assert.ok(!r.fell && r.jumps === 0, `${w}: ${JSON.stringify(r)}`);
  }
});
