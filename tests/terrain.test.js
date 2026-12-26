import test from 'node:test';
import assert from 'node:assert/strict';
import { configure, defaults, derive, GROUNDS, SURFACES } from '../src/sim/config.js';
import { Terrain } from '../src/sim/terrain.js';

const make = (o = {}) => new Terrain(configure({ terrain: { seed: 's', roughness: 0.6, ...o } }).terrain);
const profile = (t, a = -40, b = 400) => { const p = []; for (let x = a; x < b; x += 0.1) p.push(t.height(x)); return p; };
const items = (t) => t.features(0, 800).items;

test('FR-010: same seed gives the same terrain, whatever order it is explored in', () => {
  const a = make(), b = make();
  b.height(350); b.height(90);
  assert.deepEqual(profile(a), profile(b));
  assert.notDeepEqual(profile(a), profile(make({ seed: 'other' })));
});

test('FR-010: any text works as a seed', () => {
  for (const seed of ['', ' ', 'колесо', '🛞', '0']) assert.ok(profile(make({ seed })).every(Number.isFinite), seed);
});

test('FR-011: every ride begins on flat ground', () => {
  for (const seed of 'abcdefgh') assert.ok(profile(make({ seed, roughness: 1 }), -40, 25).every((y) => y === 0));
});

test('US2: roughness 0 is flat; more roughness means steeper, denser and larger', () => {
  assert.ok(profile(make({ roughness: 0 })).every((y) => y === 0));
  const stats = (roughness) => {
    let slope = 0, count = 0, size = 0;
    for (const seed of 'abcdef') {
      const t = make({ seed, roughness });
      for (let x = 60; x < 400; x++) slope += Math.abs(t.hills(x + 1) - t.hills(x));
      count += items(t).length;
      size += Math.max(...items(t).map((o) => Math.max(...o.pts.map((p) => Math.abs(p[1])))));
    }
    return [slope, count, size];
  };
  const lo = stats(0.2), hi = stats(0.9);
  lo.forEach((v, i) => assert.ok(hi[i] > v * 1.3, `metric ${i}: ${v} -> ${hi[i]}`));
});

test('max steep sets how steep the random hills can get', () => {
  const peak = (maxSteep) => {
    let most = 0;
    for (const seed of 'abcdef') {
      const t = make({ seed, roughness: 1, maxSteep });
      for (let x = 60; x < 500; x++) most = Math.max(most, Math.abs(Math.atan(t.hills(x + 0.5) - t.hills(x - 0.5)) * 57.296));
    }
    return most;
  };
  const mild = peak(12), steep = peak(40), none = peak(0);
  assert.equal(none, 0);
  assert.ok(mild < 16 && steep > 30 && steep > mild * 1.8, `${mild.toFixed(1)} -> ${steep.toFixed(1)}`);
});

test('FR-012: several obstacle kinds, and a switch to remove them', () => {
  assert.ok(new Set(items(make()).map((o) => o.kind)).size >= 4);
  assert.equal(items(make({ obstacles: false })).length, 0);
});

test('FR-013: dirt and sand are independent options with reduced grip', () => {
  const names = (o) => [...new Set(make(o).features(0, 800).patches.map((p) => p.surface.name))].sort();
  assert.deepEqual(names({}), []);
  assert.deepEqual(names({ dirt: true }), ['dirt']);
  assert.deepEqual(names({ sand: true }), ['sand']);
  assert.deepEqual(names({ dirt: true, sand: true }), ['dirt', 'sand']);
  const { road, dirt, sand } = make().surfaces;
  assert.ok(dirt.mu < 0.6 && sand.mu < 0.6 && road.mu > 0.9 && sand.roll > dirt.roll && dirt.roll > road.roll);
  const bare = profile(make()), patched = profile(make({ dirt: true, sand: true }));
  assert.ok(bare.every((y, i) => Math.abs(y - patched[i]) < 1e-9), 'patches do not move the ground');
});

test('chunks join without gaps', () => {
  const t = make({ roughness: 1 });
  for (let i = 0; i < 20; i++) {
    const a = t.chunk(i), b = t.chunk(i + 1);
    assert.equal(a.X.at(-1), b.X[0]);
    assert.ok(Math.abs(a.Y.at(-1) - b.Y[0]) < 1e-9);
    for (let k = 1; k < a.X.length; k++) assert.ok(a.X[k] > a.X[k - 1]);
  }
});

test('FR-107: a laid-out road has the slopes, cobbles and surfaces it was given', () => {
  const t = new Terrain(configure({ terrain: { roughness: 0, track: [['road', 30], ['road', 20, 30], ['cobbles', 25], ['sand', 15], ['road', 10, -10]] } }).terrain);
  const slope = (x) => Math.atan((t.hills(x + 0.5) - t.hills(x - 0.5))) * 57.296;
  assert.ok(Math.abs(slope(40) - 30) < 0.1 && Math.abs(slope(60)) < 0.1 && Math.abs(slope(95) + 10) < 0.1 && Math.abs(slope(120)) < 0.1);
  assert.equal(t.surfaceAt(80).name, 'sand'); assert.equal(t.surfaceAt(60).name, 'road');
  const cobbles = t.features(50, 75).items.filter((o) => o.kind === 'cobbles');
  assert.ok(Math.abs(cobbles.reduce((n, o) => n + o.to - o.from, 0) - 24.8) < 0.5);
  for (let i = 0; i < 4; i++) assert.ok(Math.abs(t.chunk(i).Y.at(-1) - t.chunk(i + 1).Y[0]) < 1e-9, 'chunks join');
});

test('FR-123: the main ground can be chosen, and a slider says how much of it is patched', () => {
  const at = (o, weather = 'clear') => new Terrain(derive(configure({ scene: { weather }, terrain: { roughness: 0, ...o } }, defaults())).terrain);
  for (const ground of Object.keys(GROUNDS)) assert.equal(at({ ground }).surfaceAt(60).name, SURFACES[ground].name);
  const share = (t) => { let n = 0; for (let x = 40; x < 4040; x++) n += t.surfaceAt(x) !== t.main; return n / 4000; };
  const shares = [0, 0.1, 0.3, 0.6].map((patches) => share(at({ ground: 'meadow', dirt: true, sand: true, patches })));
  assert.equal(shares[0], 0);
  assert.ok(shares.every((s, i) => !i || s > shares[i - 1]) && Math.abs(shares[3] - 0.6) < 0.08, shares.join());
  for (const ground of ['road', 'gravel', 'trail', 'meadow', 'stone']) assert.ok(at({ ground }, 'rain').main.mu < at({ ground }).main.mu);
  assert.ok(share(at({ ground: 'trail' }, 'rain')) > 0.1 && share(at({ ground: 'stone' }, 'rain')) === 0, 'rain makes mud of earth, not of rock');
  const laid = at({ ground: 'trail', track: [['road', 30], ['stone', 10, 30], ['asphalt', 10]] });
  assert.deepEqual([20, 35, 45].map((x) => laid.surfaceAt(x).name), ['trail', 'rock', 'road']);
});

test('FR-125: a puddle is as slippery as rain, and rain reaches every ground but sand', () => {
  const at = (weather, kind) => new Terrain(derive(configure({ scene: { weather }, terrain: { roughness: 0, track: [['road', 20], [kind, 10]] } }, defaults())).terrain).surfaceAt(25).mu;
  assert.ok(Math.abs(at('clear', 'water') - at('rain', 'asphalt')) < 1e-9 && at('rain', 'water') === at('rain', 'asphalt'));
  for (const kind of ['asphalt', 'dirt', 'gravel', 'stone', 'trail', 'meadow']) assert.ok(at('rain', kind) < at('clear', kind), kind);
});
