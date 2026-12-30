import test from 'node:test';
import assert from 'node:assert/strict';
import { configure, defaults } from '../src/sim/config.js';
import { AVERAGE, figure } from '../src/sim/figure.js';
import { applyPreset, applyRider, currentPreset, currentRider, PRESETS, RIDERS } from '../src/sim/presets.js';
import { fromQuery, toQuery } from '../src/ui/settings.js';
import { sim } from './helpers.js';

const ANKLE = 0.07;
const make = (who, wheel) => { const c = applyPreset(configure({ terrain: { roughness: 0, obstacles: false }, rider: { awareness: 0 } }, defaults()), wheel); return sim(who ? applyRider(c, who) : c); };
const point = (s, x, y = 0) => { s.input.chest = { x: s.stand.x + x, y: s.stand.y + y }; };
const cruise = (s, v, seconds) => { const end = s.t + seconds; while (s.t < end && !s.fallen) { point(s, Math.max(-0.3, Math.min(0.3, 0.1 * (v - s.speed) + 0.03))); s.step(); } };

test('FR-260: the volume of the figure gives the weight that is set', () => {
  for (const height of [1.5, 1.65, 1.8, 1.95]) for (const bmi of [18.5, 24, 32, 45]) for (const woman of [false, true]) {
    const mass = Math.min(120, bmi * height ** 2), f = figure({ height, mass, muscle: 0.3, woman });
    assert.ok(Math.abs(f.weight / mass - 1) < 0.02, `${height} m, ${mass.toFixed(0)} kg: ${f.weight.toFixed(1)}`);
  }
});

test('FR-261: fat goes to the trunk of a man and to the hips and thighs of a woman, and her weight sits lower', () => {
  const of = (woman) => figure({ height: 1.72, mass: 90, muscle: 0.3, woman }), man = of(false), her = of(true);
  assert.ok(man.share.torso > her.share.torso * 1.05); assert.ok(her.share.thigh > man.share.thigh * 1.2); assert.ok(her.middle < man.middle);
});

test('FR-262: the average rider has exactly the body that the missions were made for', () => {
  const f = figure(AVERAGE);
  for (const v of [...Object.values(f.share), ...Object.values(f.deep), f.middle, f.strength, f.tone]) assert.equal(v, 1);
  const { rider } = defaults();
  assert.deepEqual({ height: rider.height, mass: rider.mass, muscle: rider.muscle, woman: rider.sex === 'woman' }, AVERAGE);
  for (const who of Object.keys(RIDERS)) { const s = make(who, 'cityPlus'); assert.ok(Math.abs(s.rider.totalMass - s.cfg.rider.mass) < 1e-6, who); }
});

test('FR-263: strength comes from muscle: Max jumps higher than Boris, who weighs nearly the same', () => {
  const jump = (who) => {
    const s = make(who, 'cityPlus'); let top = 0; cruise(s, 4, 5);
    for (const t = s.t; s.t < t + 3 && !s.fallen;) { const u = s.t - t; point(s, 0.03, u < 0.6 ? -0.32 : u < 0.9 ? 0.4 : 0); s.step(); top = Math.max(top, s.wheel.y - s.cfg.wheel.radius); }
    assert.ok(!s.fallen, who); return top;
  };
  const max = jump('max'), boris = jump('boris');
  assert.ok(boris > 0.05, `Boris ${(boris * 100).toFixed(0)} cm`); assert.ok(max > boris + 0.03, `Max ${(max * 100).toFixed(0)} cm, Boris ${(boris * 100).toFixed(0)} cm`);
  const strong = (muscle) => figure({ height: 1.78, mass: 90, muscle, woman: false }).strength;
  assert.ok(strong(1.2) > strong(0.2) * 1.05);
});

test('FR-264: every rider rides and brakes on every wheel that he is offered', () => {
  for (const [who, { wheels = Object.keys(PRESETS) }] of Object.entries(RIDERS)) for (const wheel of wheels) {
    const s = make(who, wheel); cruise(s, 5, 8);
    assert.ok(s.speed > 4, `${who} on ${wheel}: ${s.speed.toFixed(1)} m/s`);
    while (s.speed > 0.3 && !s.fallen && s.t < 25) { point(s, -0.2, -0.12); s.step(); }
    assert.ok(!s.fallen && s.speed <= 0.3, `${who} stops on ${wheel}`);
  }
});

test('FR-265: Lena gets only light wheels', () => {
  const c = applyPreset(defaults(), 'road'); applyRider(c, 'lena');
  assert.equal(currentRider(c), 'lena'); assert.equal(currentPreset(c), 'cityPlus');
  assert.equal(currentPreset(applyRider(defaults(), 'lena')), 'cityPlus', 'a home-made heavy wheel');
  applyPreset(c, 'city'); applyRider(c, 'lena'); assert.equal(currentPreset(c), 'city');
  c.rider.mass = 46; assert.equal(currentRider(c), '', 'one of the player\'s own');
  const own = applyRider(defaults(), 'max'); own.rider.own = true;
  assert.equal(currentRider(own), '', 'FR-269: his own, with the body of Max'); assert.equal(fromQuery(toQuery(own)).rider.own, true);
  assert.equal(currentRider(applyRider(own, 'bob')), 'bob'); assert.equal(currentRider(defaults()), 'bob');
});

test('FR-267: he is as tall as is set', () => {
  for (const who of Object.keys(RIDERS)) {
    const s = make(who, 'cityPlus'), { len, head } = s.rider, up = ANKLE + len.shin + len.thigh + len.torso + (head.hi - head.lo);
    assert.ok(Math.abs(up - s.cfg.rider.height) < 0.001, `${who}: ${up.toFixed(3)} m`);
  }
});
