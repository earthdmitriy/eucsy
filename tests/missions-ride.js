import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, MissionRun, missionConfig } from '../src/game/missions.js';
import { every, sim } from './helpers.js';

/** A person at the keys: decides ten times a second, lets go to hold the speed on the flat, presses → when well under it, and brakes when over it. wish: m/s, or a function of the ride. */
export function ridden(m, level, wish, s = sim(missionConfig(m, level)), run = new MissionRun(m)) {
  let key = 0;
  while (s.t < 400 && !s.fallen && !run.over) {
    if (every(s, 0.1)) {
      const u = s.rider.com?.vx ?? 0, v = wish(s);
      key = v === null ? s.input.lean : key > 0 ? (u < v - 0.1 ? 1 : 0) : key < 0 ? (u > v + 0.3 ? -1 : 0) : u < v - 1 ? 1 : u > v + 0.5 ? -1 : 0;
      s.input.lean = key;
    }
    s.step(); run.watch(s);
  }
  return { s, run, ok: run.done, at: `${m.id}, ${level}: ${s.reason?.key ?? ''} at ${s.wheel.x.toFixed(0)} m` };
}

export const FULL = { city: 6.6, cityPlus: 10, offroad: 10, road: 13 }; // m/s, the usual top speed with each wheel
export const random = MISSIONS.filter((m) => m.hasty !== false && m.skill[1] !== 0);
export const the = (id) => MISSIONS.find((m) => m.id === id);

/** Easy, Normal and Hard rides of one random-road mission, so that mission can be run alone. */
export function rideMission(id) {
  const m = the(id);
  test(`FR-102: ${id}: easy: at two thirds of the usual speed the rider looks after himself`, () => {
    const r = ridden(m, 'easy', () => FULL[m.wheel] * 0.66);
    assert.ok(r.ok, r.at);
  });
  test(`FR-110: ${id}: normal: holding the key ends in a fall, two thirds of the usual speed does not`, () => {
    const calm = ridden(m, 'normal', () => FULL[m.wheel] * 0.66);
    assert.ok(calm.ok, calm.at);
    if (m !== MISSIONS[0]) assert.ok(!ridden(m, 'normal', () => 99).ok, `${m.id} was won by holding one key`);
  });
  test(`FR-110: ${id}: hard: a third of the usual speed is safe`, () => {
    const r = ridden(m, 'hard', () => FULL[m.wheel] * 0.33);
    assert.ok(r.ok, r.at);
  });
}
