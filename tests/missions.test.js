import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, LEVELS, levelOf, MISSIONS, MissionRun, missionConfig, ownedWheels } from '../src/game/missions.js';
import { en } from '../src/ui/locales/en.js';
import { Progress } from '../src/game/progress.js';
import { PLACES, TIMES, WEATHERS } from '../src/sim/config.js';
import { currentPreset, PRESETS } from '../src/sim/presets.js';
import { Judgement } from '../src/sim/judgement.js';
import { Simulator } from '../src/sim/simulator.js';

const tired = (m) => m.skill[1] === 0; // he reacts to nothing: the player has to
const memory = (start = {}) => ({ data: { ...start }, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; } });

test('FR-101: missions tell a story: texts, known places, a wheel and a rider that get better', () => {
  assert.equal(new Set(MISSIONS.map((m) => m.id)).size, MISSIONS.length);
  assert.equal(MISSIONS.length, CHAPTERS.flatMap((c) => c.missions).length);
  const wheels = Object.keys(PRESETS);
  MISSIONS.forEach((m, i) => {
    const text = en.mission[m.id];
    assert.ok(text.intro.length > 40 && text.intro.length < 260 && text.done.length > 40 && text.done.length < 260, m.id);
    assert.ok(m.scene[0] in PLACES && m.scene[1] in WEATHERS && m.scene[2] in TIMES, m.id);
    const cfg = missionConfig(m), before = MISSIONS[i - 1];
    if (m.tread) { assert.equal(cfg.euc.tread, m.tread); cfg.euc.tread = PRESETS[m.wheel].set['euc.tread']; } // a mission may fit another tyre
    assert.equal(currentPreset(cfg), m.wheel);
    for (const k of Object.keys(m.terrain)) assert.ok(k in new Simulator().cfg.terrain, `${m.id}: ${k}`);
    if (before) {
      assert.ok(wheels.indexOf(m.wheel) >= wheels.indexOf(before.wheel) && m.skill[0] >= before.skill[0] && (m.skill[1] < 10 || before.skill[1] < 10 || m.skill[1] >= before.skill[1]), m.id);
      assert.equal(!!m.buys, m.wheel !== before.wheel, `${m.id}: a new wheel is announced`);
    }
  });
});

test('FR-118: a mission can be ridden on another owned wheel, and a fitted tyre stays with the story wheel', () => {
  const m = MISSIONS.find((x) => x.id === 'ordinary-day');
  const story = missionConfig(m), other = missionConfig(m, 'easy', 'city');
  assert.equal(story.euc.tread, m.tread);
  story.euc.tread = PRESETS[m.wheel].set['euc.tread'];
  assert.equal(currentPreset(story), m.wheel);
  assert.equal(currentPreset(other), 'city');
  assert.equal(other.euc.tread, PRESETS.city.set['euc.tread']);
  assert.notEqual(other.euc.wheelInch, PRESETS[m.wheel].set['euc.wheelInch']);
});

test('FR-118: a wheel is owned once the mission that buys it is open', () => {
  const p = new Progress(memory(), MISSIONS);
  const until = (id) => { for (const m of MISSIONS) { if (m.id === id) break; p.finish(m, 10); } };
  assert.deepEqual(ownedWheels(p), ['city']);
  until('sudden-snow');
  assert.ok(p.open('sudden-snow'));
  assert.deepEqual(ownedWheels(p), ['city', 'cityPlus']);
  until('mountain-park');
  assert.deepEqual(ownedWheels(p), ['city', 'cityPlus', 'offroad']);
  until('bypass');
  assert.deepEqual(ownedWheels(p), ['city', 'cityPlus', 'offroad', 'road']);
});

/** A person at the keys: decides ten times a second, lets go to hold the speed on the flat, presses → when well under it, and brakes when over it. wish: m/s, or a function of the ride. */
function ridden(m, level, wish, s = new Simulator(missionConfig(m, level)), run = new MissionRun(m)) {
  let key = 0;
  while (s.t < 400 && !s.fallen && !run.over) {
    if (s.steps % 100 === 0) {
      const u = s.rider.com?.vx ?? 0, v = wish(s);
      key = v === null ? s.input.lean : key > 0 ? (u < v - 0.1 ? 1 : 0) : key < 0 ? (u > v + 0.3 ? -1 : 0) : u < v - 1 ? 1 : u > v + 0.5 ? -1 : 0;
      s.input.lean = key;
    }
    s.step(); run.watch(s);
  }
  return { s, run, ok: run.done, at: `${m.id}, ${level}: ${s.reason?.key ?? ''} at ${s.wheel.x.toFixed(0)} m` };
}
const FULL = { city: 6.6, cityPlus: 10, offroad: 10, road: 13 }; // m/s, the usual top speed with each wheel
const random = MISSIONS.filter((m) => m.hasty !== false && !tired(m));

test('FR-102: easy: at two thirds of the usual speed the rider looks after himself', () => {
  for (const m of random) { const r = ridden(m, 'easy', () => FULL[m.wheel] * 0.66); assert.ok(r.ok, r.at); }
});

test('FR-110: normal: holding the key ends in a fall, two thirds of the usual speed does not', () => {
  for (const m of random) {
    const calm = ridden(m, 'normal', () => FULL[m.wheel] * 0.66);
    assert.ok(calm.ok, calm.at);
    if (m !== MISSIONS[0]) assert.ok(!ridden(m, 'normal', () => 99).ok, `${m.id} was won by holding one key`);
  }
});

test('FR-110: hard: a third of the usual speed is safe', () => {
  for (const m of random) { const r = ridden(m, 'hard', () => FULL[m.wheel] * 0.33); assert.ok(r.ok, r.at); }
});

test('FR-110: a level limits how far he looks, and the last mission is hard at any level', () => {
  const look = (m, level) => missionConfig(m, level).rider.awareness, m = MISSIONS.find((x) => x.id === 'late');
  assert.ok(look(m, 'easy') === 50 && look(m, 'normal') === LEVELS.normal.look && look(m, 'hard') < look(m, 'normal'));
  for (const level of Object.keys(LEVELS)) { assert.equal(look(MISSIONS.at(-1), level), 0); assert.equal(levelOf(MISSIONS.at(-1), level), 'hard'); }
});

const the = (id) => MISSIONS.find((m) => m.id === id);
test('FR-111: every mission in a park or in the mountains by hand has a steep slope', () => {
  for (const m of MISSIONS.filter((x) => x.scene[0] === 'park' && !x.id.startsWith('pump-'))) assert.ok(m.terrain.track.some((p) => p[2] >= 15), m.id);
  assert.ok(Math.max(...the('mountain-park').terrain.track.map((p) => p[2] ?? 0)) > 30);
});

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
  let s = new Simulator(missionConfig(m, 'normal'));
  while (!s.fallen) { s.input.lean = 1; s.step(); run.watch(s); }
  assert.ok(!s.canContinue, 'not while he is still running it out');
  while (s.t < 60 && !s.canContinue) s.step();
  assert.ok(s.canContinue);
  const where = s.fellAt, time = run.time;
  s = s.continued(); run.resume();
  assert.ok(s.wheel.x <= where && s.wheel.x > where - 10, `from ${where} to ${s.wheel.x}`);
  ridden(m, 'normal', () => 4, s, run);
  assert.ok(run.done && run.falls === 1 && run.time > time + 5 + s.t - 1, s.reason?.key ?? '');
});

/** An attentive player: sees the road and presses the keys, `lag` steps late. He has nothing but lean, crouch and jump. */
function player(sim, speed, lag) {
  const keys = { lean: 0, hard: false, crouch: 0, extend: false }, late = [];
  const cfg = { ...sim.cfg, rider: { ...sim.cfg.rider, experience: 1, awareness: 40 } };
  const eyes = new Judgement(Object.create(sim, { cfg: { value: cfg }, input: { value: keys } }));
  return () => {
    keys.lean = 0; eyes.plan = null; // look as if the key is up, so a brake still shows while → is held
    const p = eyes.look();
    late.push({ lean: p.cap < -0.04 || sim.speed > 6.2 ? -1 : p.cap > 0.1 && sim.speed < speed ? 1 : 0, crouch: p.crouch > 0.3 ? 1 : 0, extend: p.extend });
    if (late.length > lag) Object.assign(sim.input, late.shift());
  };
}

/** A person at the keys: rides at `flat` m/s, slows down to `slow` at the warning signs, holds → on a climb and ← on a descent. */
function climber(m, flat, slow, lag = 100) {
  const s = new Simulator(missionConfig(m)), run = new MissionRun(m);
  let key = 0;
  while (s.t < 200 && !s.fallen && !run.over) {
    if (s.steps % lag === 0) {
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
  const m = MISSIONS.find((x) => x.id === 'second-lesson'), s = new Simulator(missionConfig(m)), hill = s.terrain.pieces.at(-1);
  let key = 0;
  while (s.t < 180 && !s.fallen && s.wheel.x < hill.to - 0.4) {
    if (s.steps % 100 === 0) {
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
  for (const slow of [1.4, 2, 2.3]) for (const lag of [100, 200]) {
    const { s, run } = climber(m, 3.5, slow, lag);
    assert.ok(run.done, `climbing at ${slow} m/s: ${s.reason} at ${s.wheel.x.toFixed(0)} m`);
    if (lag === 100) t.diagnostic(`climbing at ${(slow * 3.6).toFixed(0)} km/h: finished in ${run.time.toFixed(0)} s`);
  }
  assert.ok(climber(m, 5, 5).s.fallen, 'at 18 km/h the hills win');
  const s = new Simulator(missionConfig(m));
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
    const s = new Simulator(missionConfig(m)), run = new MissionRun(m), act = script(s);
    while (s.t < 300 && !s.fallen && !run.over) { act(); s.step(); run.watch(s); }
    return { s, run };
  };
  for (const top of [99, 4]) assert.ok(go((s) => () => { s.input.lean = s.speed < top ? 1 : 0; }).s.fallen, 'leaning alone is not enough');
  for (const lag of [0, 80]) {
    const { s, run } = go((s) => player(s, 4.5, lag));
    t.diagnostic(`attentive player, ${lag} ms late: ${s.reason?.key ?? `${run.time.toFixed(0)} of ${m.limit} s`}`);
    assert.ok(run.done && !run.late, s.reason?.key ?? 'too late');
  }
  const slow = go((s) => player(s, 3.5, 0)).run;
  assert.ok(slow.late && !slow.done, 'too slow misses the deadline');
});

test('FR-116: every mission has a story for going down and a few for getting back on', () => {
  assert.deepEqual(Object.keys(en.fail).sort(), MISSIONS.map((m) => m.id).sort());
  const all = Object.values(en.fail).flatMap((f) => [f.out, ...f.on]);
  assert.ok(Object.values(en.fail).every((f) => f.on.length >= 3) && all.every((t) => t.length > 20 && t.length < 170) && new Set(all).size === all.length, all.find((t) => t.length >= 170));
});

test('FR-103: missions open one by one, best times and tries survive a restart', () => {
  const store = memory(), p = new Progress(store, MISSIONS), [a, b, c] = MISSIONS;
  assert.ok(p.open(a.id) && !p.open(b.id) && p.next === a);
  p.choose('easy'); p.attempt(a.id); p.attempt(a.id);
  assert.deepEqual(p.finish(a, 20), { first: true, record: true, best: 20 });
  assert.deepEqual(p.finish(a, 25), { first: false, record: false, best: 20 });
  assert.deepEqual(p.finish(a, 15), { first: false, record: true, best: 15 });
  const later = new Progress(store, MISSIONS);
  assert.ok(later.open(b.id) && !later.open(c.id) && later.next === b);
  assert.equal(later.bestOf(a), 15); assert.equal(later.level, 'easy');
  later.choose('hard'); assert.equal(later.bestOf(a), undefined); later.finish(a, 30); assert.equal(later.medal(a.id), 'hard'); assert.equal(later.bestOf(a, 'easy'), 15); assert.equal(later.tries[a.id], 2);
  later.reset();
  assert.equal(new Progress(store, MISSIONS).count, 0);
});

test('FR-103: progress from before the levels counts as easy', () => {
  const p = new Progress(memory({ 'eucsy.progress.v1': JSON.stringify({ best: { 'first-metres': 12, 'no-sleep': 99 }, tries: { 'first-metres': 3 } }) }), MISSIONS);
  assert.equal(p.medal('first-metres'), 'easy'); assert.equal(p.medal('no-sleep'), 'hard');
  assert.ok(p.count === 2 && p.level === 'normal' && p.tries['first-metres'] === 3);
});

test('FR-103: damaged, foreign or missing storage does no harm', () => {
  const key = 'eucsy.progress.v2', id = MISSIONS[0].id;
  for (const text of ['{oops', 'null', '[]', '{"best":{"nope":3}}', `{"best":{"${id}":"x"},"tries":{"${id}":-2}}`]) {
    const p = new Progress(memory({ [key]: text }), MISSIONS);
    assert.equal(p.count, 0, text); assert.deepEqual(p.tries, {}, text);
  }
  const full = { getItem: () => null, setItem() { throw new Error('quota'); } };
  for (const store of [null, full]) {
    const p = new Progress(store, MISSIONS);
    p.finish(MISSIONS[0], 9);
    assert.ok(p.done(id) && !p.saved, 'still counts until the page is closed');
  }
});

test('FR-104: scenery does not touch the ride, except that rain makes the road slippery', () => {
  const end = (scene) => {
    const s = new Simulator({ scene, terrain: { seed: 'x', roughness: 0.2 } });
    while (s.t < 6) { s.input.lean = 1; s.step(); }
    return [s.wheel.x, s.rider.lean];
  };
  const plain = end({});
  for (const scene of [{ place: 'works', time: 'night' }, { place: 'mountains', weather: 'fog' }, { weather: 'snowfall' }]) assert.deepEqual(end(scene), plain);
  const mu = (weather) => new Simulator({ scene: { weather }, terrain: { roughness: 0 } }).terrain.surfaceAt(5).mu;
  assert.ok(mu('rain') < 0.7 * mu('clear'));
});
