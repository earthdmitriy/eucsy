import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, MissionRun, missionConfig } from '../src/game/missions.js';
import { en } from '../src/ui/locales/en.js';
import { Judgement } from '../src/sim/judgement.js';
import { every, sim, stepsOf } from './helpers.js';
import { ridden, the } from './missions-ride.js';

const tired = (m) => m.skill[1] === 0; // he reacts to nothing: the player has to

test('FR-112: a muddy slope is crossed on a run-up: too slow and the tyre slips, too fast and the motor gives up', (t) => {
  const m = the('after-camping'), first = { ...m, distance: 78 };
  // He lets go of the key on the mud.
  const at = (v, level = 'normal') => ridden(first, level, (s) => (s.terrain.surfaceAt(s.wheel.x).name === 'mud' ? (s.input.lean = 0, null) : v));
  for (const v of [5.2, 7.2, 7.6]) { const r = at(v); assert.ok(r.ok, `${(v * 3.6).toFixed(0)} km/h: ${r.at}`); }
  const slow = at(2.4), fast = at(99);
  t.diagnostic(`slow: ${slow.s.reason?.key}; fast: ${fast.s.reason?.key}`);
  assert.ok(!slow.ok && !fast.ok);
  assert.equal(slow.s.reason.key, 'say.gripLost');
  assert.equal(fast.s.reason.key, 'say.climbTorque');
  const all = ridden(m, 'normal', () => 7.2);
  assert.ok(all.ok, all.at);
});

test('FR-113: uphill, downhill: a middle speed gets there, holding the key does not', () => {
  for (const [id, speeds] of [['uphill', [3.5, 4, 6.5]], ['downhill', [4, 6, 7]]]) {
    for (const v of speeds) { const r = ridden(the(id), 'normal', () => v); assert.ok(r.ok, `${v} m/s: ${r.at}`); }
    assert.ok(!ridden(the(id), 'normal', () => 99).ok, id);
  }
});

test('FR-114: the same pumptrack: suspension takes it at speeds that throw the small wheel', (t) => {
  const speeds = [5, 6, 6.5, 6.75, 7.25, 8], good = Object.fromEntries(['pump-city', 'pump-city-plus', 'pump-offroad'].map((id) => [id, speeds.filter((v) => ridden(the(id), 'normal', () => v).ok)]));
  assert.deepEqual(the('pump-city').terrain, the('pump-offroad').terrain);
  for (const [id, list] of Object.entries(good)) t.diagnostic(`${id}: ${list.map((v) => (v * 3.6).toFixed(0)).join(', ')} km/h`);
  for (const id of ['pump-city-plus', 'pump-offroad']) assert.ok(good[id].length >= good['pump-city'].length + 2);
});

test('FR-115: after a fall on his feet he rides on from there, and the clock runs on', () => {
  const m = the('pump-city'), run = new MissionRun(m);
  let s = sim(missionConfig(m, 'normal'));
  while (s.t < 60 && !s.fallen) { s.input.lean = 1; s.step(); run.watch(s); }
  assert.ok(!s.canContinue, 'not while he is still running it out');
  while (s.t < 60 && !s.canContinue) s.step();
  assert.ok(s.canContinue);
  const where = s.fellAt, time = run.time;
  s = s.continued(); run.resume();
  assert.ok(s.wheel.x <= where && s.wheel.x > where - 10, `from ${where} to ${s.wheel.x}`);
  ridden(m, 'normal', () => 4, s, run);
  assert.ok(run.done && run.falls === 1 && run.time > time + 5 + s.t - 1, s.reason?.key ?? '');
});

/** An attentive player: sees the road and presses the keys, `lag` seconds late. He has nothing but lean, crouch and jump. */
function player(sim, speed, lag) {
  const keys = { lean: 0, hard: false, crouch: 0, extend: false }, late = [];
  const cfg = { ...sim.cfg, rider: { ...sim.cfg.rider, experience: 1, awareness: 40 } };
  const eyes = new Judgement(Object.create(sim, { cfg: { value: cfg }, input: { value: keys } }));
  const wait = lag ? stepsOf(sim, lag) : 0;
  return () => {
    keys.lean = 0; eyes.plan = null; // look as if the key is up, so a brake still shows while → is held
    const p = eyes.look();
    late.push({ lean: p.cap < -0.04 || sim.speed > 6.2 ? -1 : p.cap > 0.1 && sim.speed < speed ? 1 : 0, crouch: p.crouch > 0.3 ? 1 : 0, extend: p.extend });
    if (late.length > wait) Object.assign(sim.input, late.shift());
  };
}

/** A person at the keys: rides at `flat` m/s, slows down to `slow` at the warning signs, holds → on a climb and ← on a descent. */
function climber(m, flat, slow, lag = 0.1) {
  const s = sim(missionConfig(m)), run = new MissionRun(m);
  let key = 0;
  while (s.t < 200 && !s.fallen && !run.over) {
    if (every(s, lag)) {
      const x = s.wheel.x, hill = s.terrain.pieces.some((p) => p.degrees > 5 && x > p.from - 9 && x < p.to + 1);
      const down = s.terrain.pieces.some((p) => p.degrees < -5 && x > p.from - 9 && x < p.to + 1);
      const v = hill ? slow : flat;
      if (hill) key = s.speed < v + 0.2 ? 1 : 0;
      else if (down) key = s.speed > v ? -1 : 0;
      else key = key > 0 ? (s.speed < v - 0.1 ? 1 : 0) : key < 0 ? (s.speed > v + 0.3 ? -1 : 0) : s.speed < v - 0.7 ? 1 : s.speed > v + 0.9 ? -1 : 0;
      s.input.lean = key;
    }
    s.step(); run.watch(s);
  }
  return { s, run };
}

test('FR-108: on the last hill of the second mission he can brake while rolling back', () => {
  const m = MISSIONS.find((x) => x.id === 'second-lesson'), s = sim(missionConfig(m)), hill = s.terrain.pieces.at(-1);
  let key = 0;
  while (s.t < 180 && !s.fallen && s.wheel.x < hill.to - 0.4) {
    if (every(s, 0.1)) {
      const x = s.wheel.x, onHill = s.terrain.pieces.some((p) => p.degrees > 5 && x > p.from - 9 && x < p.to + 1);
      const down = s.terrain.pieces.some((p) => p.degrees < -5 && x > p.from - 9 && x < p.to + 1);
      const v = onHill ? 1.6 : 3.5;
      if (onHill) key = s.speed < v + 0.2 ? 1 : 0;
      else if (down) key = s.speed > v ? -1 : 0;
      else key = s.speed < v - 0.7 ? 1 : s.speed > v + 0.9 ? -1 : 0;
      s.input.lean = key;
    }
    s.step();
  }
  assert.equal(s.reason, null, 'climbs the last hill');
  while (s.t < 200 && !s.fallen && s.speed > 0.15) { s.input.lean = -1; s.step(); }
  let braking = false;
  while (s.t < 220 && !s.fallen && s.wheel.x > hill.from - 1) {
    const slope = (s.terrain.hills(s.wheel.x + 0.4) - s.terrain.hills(s.wheel.x - 0.4)) * 57.3;
    if (!braking && s.speed < -1.2 && slope > 18) braking = true;
    s.input.lean = braking ? 1 : s.speed < -1.5 ? 1 : s.speed > -1.2 ? -1 : 0;
    s.input.careful = braking;
    s.step();
  }
  assert.ok(braking && !s.fallen, s.reason?.key ?? 'never reached the slope');
});

test('FR-107: the hills of the second mission are climbed slowly or not at all', (t) => {
  const m = MISSIONS.find((x) => x.id === 'second-lesson'), top = Math.max(...m.terrain.track.map((p) => p[2] ?? 0));
  assert.equal(top, 30);
  assert.deepEqual([...new Set(m.terrain.track.map((p) => p[0]))].sort(), ['cobbles', 'road', 'sand']);
  for (const slow of [1.4, 2, 2.3]) for (const lag of [0.1, 0.2]) {
    const { s, run } = climber(m, 3.5, slow, lag);
    assert.ok(run.done, `climbing at ${slow} m/s: ${s.reason} at ${s.wheel.x.toFixed(0)} m`);
    if (lag === 0.1) t.diagnostic(`climbing at ${(slow * 3.6).toFixed(0)} km/h: finished in ${run.time.toFixed(0)} s`);
  }
  assert.ok(climber(m, 5, 5).s.fallen, 'at 18 km/h the hills win');
  const s = sim(missionConfig(m));
  while (s.t < 60 && !s.fallen) { s.input.lean = 1; s.step(); }
  t.diagnostic(`${s.reason.key}. ${s.why.map((w) => w.key).join(' ')}`);
  assert.equal(s.reason.key, 'say.climbTorque');
  assert.equal(s.why[0].key, 'say.motorAt');
  assert.equal(s.why[0].vars.torque5, '133');
});

test('FR-106: the hardest mission: a tired rider falls unless the player does everything, in time', (t) => {
  const m = MISSIONS.at(-1);
  assert.ok(tired(m) && m.limit > 0 && en.mission[m.id].late);
  for (const k of ['ice', 'snow', 'water', 'dirt', 'sand', 'kerbs', 'potholes', 'overhead', 'obstacles']) assert.ok(missionConfig(m).terrain[k], k);
  const go = (script) => {
    const s = sim(missionConfig(m)), run = new MissionRun(m), act = script(s);
    while (s.t < 300 && !s.fallen && !run.over) { act(); s.step(); run.watch(s); }
    return { s, run };
  };
  for (const top of [99, 4]) assert.ok(go((s) => () => { s.input.lean = s.speed < top ? 1 : 0; }).s.fallen, 'leaning alone is not enough');
  for (const lag of [0, 0.08]) {
    const { s, run } = go((s) => player(s, 4.5, lag));
    t.diagnostic(`attentive player, ${(lag * 1000).toFixed(0)} ms late: ${s.reason?.key ?? `${run.time.toFixed(0)} of ${m.limit} s`}`);
    assert.ok(run.done && !run.late, s.reason?.key ?? 'too late');
  }
  const slow = go((s) => player(s, 3.5, 0)).run;
  assert.ok(slow.late && !slow.done, 'too slow misses the deadline');
});
