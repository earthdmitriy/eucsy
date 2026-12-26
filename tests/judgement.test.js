import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulator } from '../src/sim/simulator.js';
import { ride } from './helpers.js';

const seeds = ['q1', 'q3', 'q4', 'q7', 'q8', 'q9'];
/** Six rough rides with the lean key held most of the time. */
const go = (experience, awareness, hard = false) => {
  const r = { falls: 0, hops: 0, brakes: 0, uprights: 0, speed: 0 };
  for (const seed of seeds) {
    let phase = '';
    const s = ride({ terrain: { seed, roughness: 0.75 }, rider: { experience, awareness } }, 30, (t, s) => ({ lean: s.speed < 10 ? 1 : 0, hard }), (s) => {
      if (s.hopPhase === 'push' && phase !== 'push') r.hops++;
      phase = s.hopPhase;
      if (s.judgement.notice?.key === 'say.brake') r.brakes++;
      if (s.judgement.notice?.key === 'say.upright') r.uprights++;
    });
    r.falls += s.fallen ? 1 : 0; r.speed += s.wheel.x / s.t / seeds.length;
  }
  return r;
};

test('FR-041: awareness and experience decide how the rider handles obstacles', (t) => {
  const careless = go(1, 0), novice = go(0, 40), expert = go(1, 40);
  for (const [k, r] of Object.entries({ careless, novice, expert })) t.diagnostic(`${k}: ${r.falls}/6 falls, ${r.hops} hops, ${(r.speed * 3.6).toFixed(0)} km/h`);
  assert.equal(careless.hops + careless.brakes + careless.uprights, 0, 'an expert who does not look reacts to nothing');
  assert.ok(novice.hops === 0 && novice.brakes + novice.uprights > 0, 'a novice brakes, or stands upright while → is held');
  assert.ok(expert.hops > 10 && expert.brakes + expert.uprights > 0, 'an expert hops small things and slows for the rest');
  assert.ok(expert.falls <= novice.falls && expert.falls < careless.falls);
  assert.ok(expert.speed > novice.speed, 'and is faster than the novice');
});

test('FR-041: Shift overrides the rider', () => {
  const r = go(1, 40, true);
  assert.equal(r.hops + r.brakes + r.uprights, 0);
});

test('FR-041: awareness cancels forward lean and the rider stands upright', () => {
  const s = new Simulator({ terrain: { roughness: 0, obstacles: false, track: [['road', 40], ['log', 8, 0, 0.8], ['road', 40]] }, rider: { experience: 0, awareness: 30 } });
  let least = Infinity, saw = false;
  while (s.t < 20 && s.wheel.x < 42 && !s.fallen) {
    s.input.lean = 1;
    s.step();
    if (s.wheel.x > 20) {
      least = Math.min(least, s.rider.leanTarget);
      if (s.judgement.notice?.key === 'say.upright') saw = true;
    }
  }
  assert.ok(saw, 'he notices the log');
  assert.ok(least > -0.03 && least < 0.06, `stands upright, lean ${least}`);
});

test('FR-041: with → released, awareness brakes as before', () => {
  const s = new Simulator({ terrain: { roughness: 0, obstacles: false, track: [['road', 40], ['log', 8, 0, 0.8], ['road', 40]] }, rider: { experience: 0, awareness: 30 } });
  while (s.t < 20 && s.speed < 6 && !s.fallen) { s.input.lean = 1; s.step(); }
  s.input.lean = 0;
  let least = Infinity, saw = false;
  while (s.t < 25 && s.wheel.x < 42 && !s.fallen) {
    s.step();
    if (s.wheel.x > 20) {
      least = Math.min(least, s.rider.leanTarget);
      if (s.judgement.notice?.key === 'say.brake') saw = true;
    }
  }
  assert.ok(saw, 'he notices the log');
  assert.ok(least < -0.04, `brakes, lean ${least}`);
});
