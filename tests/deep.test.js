import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, missionConfig } from '../src/game/missions.js';
import { configure, defaults } from '../src/sim/config.js';
import { applyRider, RIDERS } from '../src/sim/presets.js';
import { bone, grow, weights } from '../src/ui/deep/body.js';
import { along, distance, EYE, horizon, inPlane, lens, onScreen, RIGHT, UPWARD } from '../src/ui/deep/camera.js';
import { pieces, WEARS } from '../src/ui/deep/clothes.js';
import { light } from '../src/ui/deep/gl.js';
import { bandSteps, country, FAR, landParts, LONG, MID, profile } from '../src/ui/deep/land.js';
import { lightOf } from '../src/ui/deep/light.js';
import { mesh } from '../src/ui/deep/mesh.js';
import { Heap } from '../src/ui/deep/heap.js';
import { PLACES } from '../src/ui/deep/places.js';
import { Pose } from '../src/ui/deep/pose.js';
import { jokeOn, JOKES } from '../src/ui/deep/signs.js';
import { wheelMeshes } from '../src/ui/deep/wheel.js';
import { en } from '../src/ui/locales/en.js';
import { ru } from '../src/ui/locales/ru.js';
import { sim } from './helpers.js';

const DEG = 180 / Math.PI;
const near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what}: ${a.toFixed(3)} instead of ${b.toFixed(3)}`);
const ride = (who = 'bob') => sim(applyRider(missionConfig(MISSIONS.find((m) => m.id === 'uphill'), 'normal'), who));
const body = (s) => { const { height, mass, muscle, sex } = s.cfg.rider; return grow({ height, mass, muscle, woman: sex === 'woman' }); };

const LENSES = [lens(distance(1200, 700, 1200 / 7 / 1.25)), lens(distance(390, 844, 390 / 7 / 1.25)), lens(distance(1200, 700, 1200 / 7))]; // a wide screen, a phone, and near with the keys

test('FR-242: a slope looks at most 5 degrees steeper or flatter than it is, wherever it is on the screen, and lengths there differ by a fifth at most', () => {
  for (const L of LENSES) for (const at of [-3.5, 0, 4]) for (let a = -35; a <= 35; a += 5) {
    const y = at * Math.tan(a / DEG), p = onScreen(L, at, y), q = onScreen(L, at + Math.cos(a / DEG) * 0.5, y + Math.sin(a / DEG) * 0.5);
    near(Math.atan2(q.y - p.y, q.x - p.x) * DEG, a, 5, `${a} degrees at ${at} m`); const o = onScreen(L, 0, 0), u = onScreen(L, Math.cos(a / DEG) * 0.5, Math.sin(a / DEG) * 0.5); near(Math.hypot(q.x - p.x, q.y - p.y) / Math.hypot(u.x - o.x, u.y - o.y), 1, 0.2, `length at ${at} m, ${a} degrees`);
  }
});

test('FR-242: the camera looks 5 degrees down from 15 degrees behind the side view, at the height of the horizon', () => {
  near(Math.asin(EYE[1]) * DEG, 5, 0.01, 'down'); near(Math.atan2(-EYE[0], EYE[2]) * DEG, 15, 0.01, 'behind');
  for (const [a, b] of [[RIGHT, UPWARD], [RIGHT, EYE], [UPWARD, EYE]]) near(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], 0, 1e-9, 'square to each other');
  const L = LENSES[0], z = -1e6, w = L.d - EYE[1] * L.d * EYE[1] - EYE[2] * z, up = (UPWARD[1] * L.d * EYE[1] + UPWARD[2] * z) * L.d / w; near(up, horizon(L), 0.01, 'what is as high as the eye is seen at the horizon, however far');
  for (const x of [-3, 0, 4]) for (const z of [-5, -60, -900]) { const X = along(L, x, z), u = (RIGHT[0] * X + RIGHT[2] * z) * L.d / (L.d - EYE[0] * X - EYE[2] * z); near(u, x, 1e-6, 'along the line of sight'); }
});

test('FR-259: a cursor over a place in the plane of the ride gives that place', () => {
  for (const L of LENSES) for (const [x, y] of [[0, 0], [0.4, 1.3], [-0.5, 0.9], [2, -1], [-4, 3]]) { const p = onScreen(L, x, y), q = inPlane(L, p.x, p.y); near(q.x, x, 1e-9, 'x'); near(q.y, y, 1e-9, 'y'); }
});

test('FR-251: hips, knees, ankles and the end of the trunk are where the simulation has them, in every pose of a ride', () => {
  for (const who of Object.keys(RIDERS)) {
    const s = ride(who), B = body(s), pose = new Pose(), at = (b, y) => { const p = b.toWorld(0, y); return [p.x, p.y]; };
    while (s.t < 7 && !s.fallen) {
      if (s.steps % 16 === 0) s.input.chest = { x: s.stand.x + Math.max(-0.25, Math.min(0.25, 0.1 * (4 - s.speed) + 0.03)), y: s.stand.y - 0.18 * (1 - Math.cos(s.t * 3)) };
      s.step(); if (s.steps % 100) continue;
      pose.update(s, B, 0.016);
      const R = s.rider, L = B.len, same = (p, [x, y], what) => { near(p[0], x, 0.002, `${who}, ${what}, x`); near(p[1], y, 0.002, `${who}, ${what}, y`); };
      same(pose.carry(bone('pelvis'), [0, 0, 0]), at(R.torso, R.torso.lo), 'hips'); same(pose.carry(bone('chest'), [0, L.torso, 0]), at(R.torso, R.torso.hi), 'top of the trunk');
      R.legs.forEach((l, i) => {
        const z = (i ? 1 : -1) * B.hz;
        same(pose.carry(bone('thigh', i), [0, -L.thigh, z]), at(l.thigh, l.thigh.lo), 'knee'); same(pose.carry(bone('thigh', i), [0, 0, z]), at(l.thigh, l.thigh.hi), 'top of the thigh'); same(pose.carry(bone('shin', i), [0, -L.thigh - L.shin, z]), at(l.shin, l.shin.lo), 'ankle');
      });
      for (const v of pose.m) assert.ok(Number.isFinite(v));
    }
    assert.ok(s.t > 5, who);
  }
});

test('SC-219, FR-260: every rider and his wheel can be made, hang together and stay below 100 000 triangles', () => {
  const s = ride(), wheel = wheelMeshes(s).reduce((n, q) => n + q.mesh.tri.length / 3, 0);
  for (const name of Object.keys(WEARS)) {
    const own = ride(name || 'bob'), B = body(own), { list, P } = pieces(B, WEARS[name]);
    let count = wheel, top = 0;
    for (const q of list) {
      const m = mesh(q.sdf, q.box, q.step); count += m.tri.length / 3;
      assert.ok(m.tri.length > 60, `${name}: ${q.name} is there`);
      for (let i = 0; i < m.pos.length; i += 3 * 37) {
        const p = [m.pos[i], m.pos[i + 1], m.pos[i + 2]], w = [...weights(B, P, p, q.on ?? q.name, q.hard)], sum = w.reduce((t, b) => t + b[1], 0);
        assert.ok(p.every(Number.isFinite)); near(sum, 1, 0.03, `${name}: ${q.name} is carried`); top = Math.max(top, p[1]);
      }
    }
    assert.ok(count < 100000, `${name}: ${count} triangles`);
    near(top + B.len.thigh + B.len.shin + 0.09, own.cfg.rider.height, 0.07, `${name}: as tall as he is, with a helmet`);
  }
});

const cell = () => [0, 0, 1, 1], SIGNS = { distance: cell, slope: cell, finish: cell, board: cell }, say = (key) => key;
const all = MISSIONS.map((m) => ({ m, s: sim(missionConfig(m, 'normal')) }));

test('FR-279: the road that is drawn goes through every point of the ground, in every mission', () => {
  for (const { m, s } of all) {
    const { terrain } = s, list = profile(terrain, 0, m.distance);
    let x = 0;
    for (const q of list) {
      near(q.from, x, 1e-6, `${m.id}: no gap`); x = q.to;
      near(q.y0, terrain.height(q.from + 1e-9), 1e-5, `${m.id} at ${q.from}`); const mid = (q.from + q.to) / 2; near((q.y0 + q.y1) / 2, terrain.height(mid), 1e-5, `${m.id} at ${mid}`);
    }
    near(x, m.distance, 1e-6, `${m.id}: to the finish`);
  }
});

test('FR-275: what is hidden from the rider lies under the drawn cover', () => {
  let hidden = 0;
  for (const { m, s } of all) for (const o of s.terrain.features(0, m.distance).items) {
    if (!s.terrain.hides(o) || o.to - o.from > 1.5) continue; hidden++;
    for (const q of profile(s.terrain, o.from, o.to)) { assert.ok(q.kind, `${m.id}: ${o.kind} at ${o.from.toFixed(1)} is covered`); assert.ok(q.t0 > q.y0 - 0.02 && q.t1 > q.y1 - 0.02, `${m.id}: ${o.kind} at ${o.from.toFixed(1)} does not stick out`); }
  }
  assert.ok(hidden > 5);
});

test('FR-271, SC-219: every place, in every weather and light, can be built and stays small', () => {
  for (const place of Object.keys(PLACES)) for (const [weather, time] of [['clear', 'day'], ['rain', 'night'], ['snowfall', 'sunset'], ['fog', 'day']]) {
    const s = sim(configure({ scene: { place, weather, time }, terrain: { seed: 'deep', roughness: 0.4, flatStart: 4, patches: 0.6, obstacles: true, kerbs: true, potholes: true, overhead: true, snow: true, water: true, grass: true, ice: true, sand: true } }, defaults()));
    const L = lightOf(s.cfg.scene);
    for (let k = -1; k < 9; k++) {
      const { land, things, soft } = landParts(s, k, SIGNS, 40, L, say), n = (land.p.length + things.p.length + soft.p.length) / 9;
      assert.ok(n < 25000, `${place}: ${n} triangles in a piece`); assert.ok(things.p.length > 300, `${place}: something stands there`);
      for (const h of [land, things]) for (const list of [h.p, h.n, h.col, h.mat]) assert.ok(list.every(Number.isFinite), `${place} ${weather} ${time}, piece ${k}`);
      assert.ok(soft.p.every(Number.isFinite));
      for (let i = 0; i < things.p.length; i += 3) if (things.p[i + 2] > 0.16) { const h = things.p[i + 1] - s.terrain.height(things.p[i]); assert.ok(h < 0.5 || h > 2.2, `${place}: nothing tall stands in front of the rider`); } // FR-244
    }
  }
});

test('FR-280: low signs and branches hang at the height of the simulation', () => {
  let seen = 0;
  for (const { s } of all) for (const o of s.terrain.features(0, 200).overhead) {
    const k = Math.floor(o.from / LONG), { p } = landParts(s, k, SIGNS, null, lightOf(s.cfg.scene), say).things; let lowest = Infinity;
    for (let i = 0; i < p.length; i += 3) if (p[i + 2] > -0.4 && p[i] > o.from - 0.05 && p[i] < o.to + 0.05 && p[i + 1] > o.y - 0.6) lowest = Math.min(lowest, p[i + 1]);
    near(lowest, o.y - o.sag / 2, 0.09, `${o.kind} at ${o.from.toFixed(0)}`); seen++;
  }
  assert.ok(seen > 5);
});

test('FR-248, FR-276: behind every road there is land and things out to the horizon, without a gap, in pieces that are quickly made', () => {
  for (const place of Object.keys(PLACES)) {
    const s = sim(configure({ scene: { place, weather: 'clear', time: 'sunset' }, terrain: { seed: 'deep', roughness: 0.4 } }, defaults())), L = lightOf(s.cfg.scene);
    assert.ok(PLACES[place].cuts[0] < MID.rows.at(-1) && MID.rows[0] < FAR.rows.at(-1), 'the bands overlap');
    for (const band of [MID, FAR]) for (let k = -1; k < 4; k++) {
      const made = bandSteps(s, band, k, L).map((step) => step()); let n = 0;
      for (const m of made) { const own = (m.land.p.length + m.things.p.length + m.soft.p.length) / 9; n += own; assert.ok(own < 16000, `${place} ${band.name}: ${own} triangles in one step`); for (const h of [m.land, m.things]) for (const list of [h.p, h.n, h.col, h.mat]) assert.ok(list.every(Number.isFinite), `${place} ${band.name}`); }
      assert.ok(n < 60000, `${place} ${band.name}: ${n} triangles`); if (band === MID) assert.ok(made.reduce((t, m) => t + m.things.p.length, 0) > 900, `${place}: something stands there`);
    }
  }
});

test('FR-276: the land follows the road beside it, and lies lower than the road far behind it', () => {
  for (const { m, s } of all) {
    const place = PLACES[s.cfg.scene.place], y = country(s.terrain, place); for (let x = 0; x < m.distance; x += 7) { near(y(x, -1.4), s.terrain.lie(x) + place.lie(x, -1.4), 1e-6, m.id); assert.ok(y(x, -39.9) < s.terrain.lie(x) + 3, `${m.id} at ${x}: nothing high right behind the road`); }
  }
});

test('FR-277: houses of the city stand about 50 m behind the road and have depth, with windows on their side too', () => {
  const { s } = all.find((q) => q.m.id === 'to-work'), L = lightOf(s.cfg.scene);
  for (let k = 0; k < 8; k++) {
    let side = 0, front = -Infinity, back = 0;
    for (const { things: H } of bandSteps(s, MID, k, L).map((step) => step())) for (let i = 0; i < H.p.length; i += 3) if (H.n[i] === -1 && H.n[i + 1] === 0.1 && H.p[i + 1] > 4) { side++; front = Math.max(front, H.p[i + 2]); back = Math.min(back, H.p[i + 2]); }
    assert.ok(side > 300, `${side} points on the sides`); near(front, -50, 3.1, 'fronts'); assert.ok(back < -100, 'rows behind them');
  }
});

test('FR-282: a low sign faces the rider, can be read, and is as long as in the simulation', () => {
  let seen = 0;
  for (const { s } of all) for (const o of s.terrain.features(0, 200).overhead) {
    if (o.kind !== 'sign') continue; seen++;
    const H = landParts(s, Math.floor(o.from / LONG), { ...SIGNS, board: () => [0.5, 0, 0.6, 1] }, null, lightOf(s.cfg.scene), say).things, at = []; for (let i = 0; i < H.mat.length / 2; i++) if (H.mat[i * 2] >= 0.5 && H.mat[i * 2] <= 0.6 && Math.abs(H.p[i * 3] - o.from) < 0.6) at.push(i);
    const xs = at.map((i) => H.p[i * 3]), across = at.map((i) => H.p[i * 3] * RIGHT[0] + H.p[i * 3 + 2] * RIGHT[2]); near(Math.min(...xs), o.from, 0.01, 'begins'); near(Math.max(...xs), o.to, 0.01, 'ends');
    assert.ok(-H.n[at[0] * 3] > 0.85, 'to the rider'); assert.ok(Math.max(...across) - Math.min(...across) > 0.7, 'wide enough to read');
  }
  assert.ok(seen > 3);
});

test('FR-283: low signs carry jokes, none twice before all were seen, with words in both languages', () => {
  for (const [key] of JOKES) for (const pack of [en, ru]) { const text = pack.joke[key]; assert.ok(text?.length > 5 && text.length < 45, `${key}: ${text}`); }
  for (const { m, s } of all) {
    const keys = s.terrain.features(0, m.distance).overhead.filter((o) => o.kind === 'sign').map((o) => jokeOn(s, o)[0]), first = keys.slice(0, 10); assert.equal(new Set(first).size, first.length, m.id);
  }
});

test('FR-284: soft ground is uneven beside the wheel, but exactly that of the simulation where the wheel rolls, and other ground is even', () => {
  let bumps = 0;
  for (const { m, s } of all) {
    const { p, mat } = landParts(s, 3, SIGNS, null, lightOf(s.cfg.scene), say).land;
    for (let i = 0; i < p.length / 3; i++) {
      if (mat[i * 4] !== 1 || mat[i * 4 + 1] !== 0) continue; const x = p[i * 3], z = p[i * 3 + 2], off = p[i * 3 + 1] - s.terrain.height(Math.min(31.9999, Math.max(24.0001, x)));
      if (Math.abs(z) < 0.081) near(off, 0, 0.02, `${m.id} at ${x.toFixed(2)}`); assert.ok(Math.abs(off) < 0.11, `${m.id}: ${off}`); if (Math.abs(off) > 0.025) bumps++;
    }
  }
  assert.ok(bumps > 200, `${bumps}`);
});

test('FR-286: a broadleaf tree is one closed crown on its trunk, simpler when far, and as tall as asked', () => {
  for (let seed = 1; seed < 30; seed++) {
    const size = [0, 1, 2].map((fine) => { const H = new Heap(); H.leafy(0, 0, 0, 8, seed, [0.1, 0.2, 0.1], fine); let top = 0, low = 9; for (let i = 0; i < H.p.length; i += 3) { assert.ok(Number.isFinite(H.p[i] + H.n[i] + H.col[i])); if (H.mat[i / 3 * 2] === -3) { top = Math.max(top, H.p[i + 1]); low = Math.min(low, H.p[i + 1]); } } near(top, 8, 0.9, `top, seed ${seed}, ${fine}`); assert.ok(low > 1.5 && low < 5, `the trunk is seen: ${low}`); return H.p.length / 9; });
    assert.ok(size[0] < 80 && size[1] < 260 && size[2] < 800, size.join(' '));
  }
});

test('FR-287: benches stand level or not at all', () => {
  for (const { m, s } of all) if (s.cfg.scene.place === 'park') for (let k = 0; k < m.distance / LONG; k++) {
    const H = landParts(s, k, SIGNS, null, lightOf(s.cfg.scene), say).things, y = country(s.terrain, PLACES.park), seat = light('#8a6a4c'); // the colour of its boards
    for (let i = 0; i < H.p.length; i += 3) if (H.col[i] === seat[0] && H.col[i + 1] === seat[1]) { const h = H.p[i + 1] - y(H.p[i], H.p[i + 2]); assert.ok(h > 0.3 && h < 1, `${m.id} at ${H.p[i].toFixed(0)}: ${h.toFixed(2)} m over the ground`); }
  }
});
