import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, LEVELS, levelOf, MISSIONS, missionConfig, ownedWheels } from '../src/game/missions.js';
import { en } from '../src/ui/locales/en.js';
import { Progress } from '../src/game/progress.js';
import { PLACES, TIMES, WEATHERS } from '../src/sim/config.js';
import { currentPreset, PRESETS } from '../src/sim/presets.js';
import { sim } from './helpers.js';
import { the } from './missions-ride.js';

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
    for (const k of Object.keys(m.terrain)) assert.ok(k in sim().cfg.terrain, `${m.id}: ${k}`);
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

test('FR-110: a level limits how far he looks, and the last mission is hard at any level', () => {
  const look = (m, level) => missionConfig(m, level).rider.awareness, m = MISSIONS.find((x) => x.id === 'late');
  assert.ok(look(m, 'easy') === 50 && look(m, 'normal') === LEVELS.normal.look && look(m, 'hard') < look(m, 'normal'));
  for (const level of Object.keys(LEVELS)) { assert.equal(look(MISSIONS.at(-1), level), 0); assert.equal(levelOf(MISSIONS.at(-1), level), 'hard'); }
});

test('FR-111: every mission in a park or in the mountains by hand has a steep slope', () => {
  for (const m of MISSIONS.filter((x) => x.scene[0] === 'park' && !x.id.startsWith('pump-'))) assert.ok(m.terrain.track.some((p) => p[2] >= 15), m.id);
  assert.ok(Math.max(...the('mountain-park').terrain.track.map((p) => p[2] ?? 0)) > 30);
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
    const s = sim({ scene, terrain: { seed: 'x', roughness: 0.2 } });
    while (s.t < 6) { s.input.lean = 1; s.step(); }
    return [s.wheel.x, s.rider.lean];
  };
  const plain = end({});
  for (const scene of [{ place: 'works', time: 'night' }, { place: 'mountains', weather: 'fog' }, { weather: 'snowfall' }]) assert.deepEqual(end(scene), plain);
  const mu = (weather) => sim({ scene: { weather }, terrain: { roughness: 0 } }).terrain.surfaceAt(5).mu;
  assert.ok(mu('rain') < 0.7 * mu('clear'));
});
