import test from 'node:test';
import assert from 'node:assert/strict';
import { ride } from './helpers.js';

const seeds = ['q1', 'q3', 'q4', 'q7', 'q8', 'q9'];
/** Six rough rides with the lean key held most of the time. */
const go = (experience, awareness, hard = false) => {
  const r = { falls: 0, hops: 0, brakes: 0, speed: 0 };
  for (const seed of seeds) {
    let phase = '';
    const s = ride({ terrain: { seed, roughness: 0.75 }, rider: { experience, awareness } }, 30, (t, s) => ({ lean: s.speed < 10 ? 1 : 0, hard }), (s) => {
      if (s.hopPhase === 'push' && phase !== 'push') r.hops++;
      phase = s.hopPhase;
      if (s.judgement.notice?.startsWith('Braking')) r.brakes++;
    });
    r.falls += s.fallen ? 1 : 0; r.speed += s.wheel.x / s.t / seeds.length;
  }
  return r;
};

test('FR-041: awareness and experience decide how the rider handles obstacles', (t) => {
  const careless = go(1, 0), novice = go(0, 40), expert = go(1, 40);
  for (const [k, r] of Object.entries({ careless, novice, expert })) t.diagnostic(`${k}: ${r.falls}/6 falls, ${r.hops} hops, ${(r.speed * 3.6).toFixed(0)} km/h`);
  assert.equal(careless.hops + careless.brakes, 0, 'an expert who does not look reacts to nothing');
  assert.ok(novice.hops === 0 && novice.brakes > 0, 'a novice only brakes');
  assert.ok(expert.hops > 10 && expert.brakes > 0, 'an expert hops small things and brakes for the rest');
  assert.ok(expert.falls <= novice.falls && expert.falls < careless.falls);
  assert.ok(expert.speed > novice.speed, 'and is faster than the novice');
});

test('FR-041: Shift overrides the rider', () => {
  const r = go(1, 40, true);
  assert.equal(r.hops + r.brakes, 0);
});
