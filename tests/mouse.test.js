import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPreset } from '../src/sim/presets.js';
import { configure, defaults } from '../src/sim/config.js';
import { advance, sim } from './helpers.js';

const WHEELS = ['city', 'cityPlus', 'offroad', 'road'];
const make = (wheel, terrain = {}, awareness = 0) => sim(applyPreset(configure({ terrain: { roughness: 0, obstacles: false, ...terrain }, rider: { awareness } }, defaults()), wheel));
/** The pointer, measured from the chest of the standing rider, m. */
const point = (s, x, y = 0) => { s.input.chest = { x: s.stand.x + x, y: s.stand.y + y }; };
const upTo = (s, v) => { while (s.speed < v && !s.fallen && s.t < 30) { s.input.lean = 1; s.step(); } s.input.lean = 0; advance(s, 0.3); };
const slope = (deg) => ({ ground: 'stone', track: [['road', 16], ['road', 150, deg]] });

test('FR-211: moving the pointer up and down within reach does not make him fall', () => {
  for (const w of WHEELS) for (const hz of [1, 2, 5]) for (const square of [false, true]) {
    const s = make(w); upTo(s, 4);
    for (const t0 = s.t; s.t < t0 + 5 && !s.fallen; s.step()) { const c = Math.sin((s.t - t0) * hz * 2 * Math.PI); point(s, 0, -0.18 + 0.18 * (square ? Math.sign(c) : c)); }
    assert.ok(!s.fallen, `${w}, ${hz} Hz${square ? ', square' : ''}`);
  }
});

test('FR-212: one flick above his reach is one jump', () => {
  for (const w of WHEELS) {
    const s = make(w); upTo(s, 3);
    point(s, 0, -0.36); advance(s, 0.8);
    let hops = 0, up = false;
    for (const t0 = s.t; s.t < t0 + 4 && !s.fallen; s.step()) {
      point(s, 0, Math.min(0.4, -0.36 + (s.t - t0) * 9));
      const h = s.wheel.y - s.cfg.wheel.radius;
      if (!up && h > 0.04) { up = true; hops++; } else if (h < 0.01) up = false;
    }
    assert.ok(!s.fallen, w); assert.equal(hops, 1, w);
  }
});

test('FR-213: leaning far ahead on a steep climb he does not fold over the pedals', () => {
  for (const x of [0.25, 1]) for (const v of [2.5, 4]) {
    const s = make('cityPlus', slope(30));
    while (s.wheel.x < 40 && s.t < 40 && !s.fallen) { point(s, s.wheel.x < 13 ? (s.speed < v ? 0.3 : 0.02) : x); s.step(); }
    assert.ok(!s.fallen && s.wheel.x >= 40, `pointer ${x} m ahead, ${v} m/s: x = ${s.wheel.x.toFixed(0)} m`);
  }
});

test('FR-213: he brakes down a steep slope, standing or crouched', () => {
  for (const w of ['cityPlus', 'offroad']) for (const x of [-0.12, -1]) for (const y of [0, -0.15]) {
    const s = make(w, slope(-25)); upTo(s, 3);
    while (s.wheel.x < 18) s.step();
    for (const t0 = s.t; s.t < t0 + 9 && !s.fallen && s.speed > 0.3; s.step()) point(s, x, y);
    assert.ok(!s.fallen && s.speed < 1, `${w}, pointer ${x} ${y}: ${(s.speed * 3.6).toFixed(0)} km/h`);
  }
});

test('FR-216: let go, he comes back to standing smoothly and keeps the ride', () => {
  for (const w of WHEELS) for (const [x, y] of [[0.2, 0], [-0.15, 0], [0, -0.34], [0.15, -0.2]]) {
    const s = make(w); upTo(s, 4);
    point(s, x, y); advance(s, 0.6);
    const from = s.rider.held.x - s.wheel.x;
    s.input.chest = null; advance(s, 0.05);
    assert.ok(Math.abs(s.rider.held.x - s.wheel.x - from) < 0.08, `${w}: jerked`);
    assert.ok(s.grab, 'he is still gliding back');
    advance(s, 4);
    assert.ok(!s.fallen && !s.grab, `${w}, let go at ${x} ${y}`);
  }
  const s = make('cityPlus'); upTo(s, 3); point(s, 0, -0.3); advance(s, 0.5);
  s.input.chest = null; s.input.lean = 1; s.step(); s.step();
  assert.equal(s.grab, null, 'a key takes over at once');
});

test('FR-206: beyond what he finds safe he follows the pointer half way, and never further back than to standing', () => {
  const ride = (cap, x) => {
    const s = make('cityPlus', {}, 1); upTo(s, 4);
    s.judgement.look = () => ({ cap, floor: -Infinity });
    point(s, x); advance(s, 0.8);
    return { lean: s.rider.leanTarget, zones: s.zones(), front: s.front };
  };
  const free = ride(Infinity, 1), scared = ride(-0.3, 1), stand = ride(Infinity, 0);
  assert.ok(Math.abs(scared.lean - (stand.lean + free.lean) / 2) < 0.04, `${scared.lean} between ${stand.lean} and ${free.lean}`);
  assert.ok(Math.abs(ride(-0.3, 0).lean - stand.lean) < 0.02);
  assert.ok(Math.abs(ride(-0.3, -0.2).lean - ride(Infinity, -0.2).lean) < 0.02);
  const right = (points) => Math.max(...points.map((q) => q.x));
  assert.ok(right(scared.zones.safe) < right(scared.zones.reach) - 0.2, 'the safe part is smaller');
  assert.ok(Math.abs(right(scared.zones.reach) - right(free.zones.reach)) < 0.05, 'what he can reach does not depend on what he sees');
});

test('FR-240: he goes down until his heels would lift, and that is low enough to press the front pads on a climb', () => {
  for (const [w, low] of [['cityPlus', 0.3], ['offroad', 0.3], ['road', 0.2]]) {
    const s = make(w, slope(30));
    let shin = 0, pads = 0;
    while (s.wheel.x < 45 && s.t < 30 && !s.fallen) {
      point(s, s.wheel.x < 13 ? (s.speed < 3.3 ? 0.35 : 0.02) : 1, -low); s.step();
      if (s.rider.pose) shin = Math.max(shin, s.rider.pose.shin);
      if (s.wheel.x > 25) pads = Math.max(pads, s.padHelp);
    }
    assert.ok(!s.fallen && s.wheel.x >= 45, `${w}: ${s.wheel.x.toFixed(0)} m`);
    assert.ok(pads > 20, `${w}: ${pads.toFixed(0)} N·m from the pads`);
    assert.ok(shin < 36 * Math.PI / 180, `${w}: shin ${(shin * 57.3).toFixed(0)}°`);
  }
});

test('FR-221: the zone moves smoothly, wherever the pointer is and whatever the ground does', () => {
  for (const w of ['city', 'offroad']) {
    const s = make(w, { roughness: 0.45, obstacles: true, seed: 5 }, 0.7);
    let last = null; const reach = JSON.stringify(s.zones().reach.map((p) => p.x));
    while (s.t < 20 && !s.fallen) {
      point(s, Math.max(-0.3, Math.min(0.35, 0.1 * (5 - s.speed) + 0.03 + 0.05 * Math.sin(3 * s.t))), -0.1); // back and forth over neutral
      advance(s, 0.016);
      const zones = s.zones(), x = zones.safe.map((p) => p.x);
      assert.equal(JSON.stringify(zones.reach.map((p) => p.x)), reach, 'the outline keeps its shape');
      if (last) x.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 0.07, `${w} at ${s.t.toFixed(2)} s: ${(Math.abs(v - last[i]) * 100).toFixed(0)} cm in a frame`));
      last = x;
    }
    assert.ok(s.t > 5);
  }
  // On a climb, standing: more than half of the lean ahead could not be held. On the flat all of it can.
  const flat = make('cityPlus'), hill = make('cityPlus', slope(30));
  upTo(flat, 4); point(flat, 0); advance(flat, 1);
  while (hill.wheel.x < 25 && hill.t < 20) { point(hill, Math.max(-0.3, Math.min(0.3, 0.1 * (5 - hill.speed) + 0.03))); hill.step(); }
  assert.equal(flat.zones().loose.length, 0); assert.equal(hill.zones().loose.length, 1);
});

test('FR-223: stopped on a steep descent, he gets going again once the pointer is ahead', () => {
  for (const w of ['cityPlus', 'offroad', 'road']) for (const deg of [-25, -30]) for (const x of [0.1, 0.3]) {
    const s = make(w, slope(deg)); upTo(s, 2.5);
    while (s.wheel.x < 17) s.step();
    for (const t0 = s.t; s.speed > 0 && s.t < t0 + 15; s.step()) point(s, -0.5);
    for (const t0 = s.t; s.t < t0 + 7 && s.speed < 3 && !s.fallen; s.step()) point(s, x);
    assert.ok(!s.fallen && s.speed >= 3, `${w}, ${deg}°, pointer ${x} m ahead: ${(s.speed * 3.6).toFixed(0)} km/h`);
  }
});
