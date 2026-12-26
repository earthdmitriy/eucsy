import test from 'node:test';
import assert from 'node:assert/strict';
import { configure, defaults, sinkStep, TREADS, wadeForce, SURFACES } from '../src/sim/config.js';
import { Simulator } from '../src/sim/simulator.js';
import { Terrain } from '../src/sim/terrain.js';
import { applyPreset } from '../src/sim/presets.js';
import { ride } from './helpers.js';

const ALL = { kerbs: true, potholes: true, overhead: true, dirt: true, sand: true, ice: true, snow: true, water: true };
const make = (o = {}) => new Terrain(configure({ terrain: { seed: 's', roughness: 0.5, ...o } }).terrain);
const far = (t) => t.features(0, 4000);

/** Lays one patch on a flat road from 20 m on. */
function road(patch, over = {}) {
  const s = new Simulator({ terrain: { roughness: 0 }, rider: { awareness: 0 }, ...over });
  for (let i = 0; i < 12; i++) s.terrain.chunk(i).patches = patch ? [{ from: i ? i * 40 : 20, to: i * 40 + 40, ...patch }] : [];
  return s;
}
/** Speed left after 2.5 s in the patch, upright, entering at v. */
function coast(patch, v) {
  const s = road(patch, { rider: { awareness: 0, holdSpeed: false } });
  for (let i = 0; i < 150; i++) s.step();
  for (const b of s.world.bodies) { b.vx += v; b.x += 20; }
  s.wheel.w -= v / s.cfg.wheel.radius;
  while (s.t < 2.65 && !s.fallen) s.step();
  return s.rider.com.vx;
}

test('FR-042: kerbs change the level of the street for good, up and down', () => {
  const t = make({ kerbs: true }), kerbs = far(t).items.filter((o) => o.kind === 'kerb');
  assert.ok(kerbs.some((k) => k.rise > 0) && kerbs.some((k) => k.rise < 0));
  for (const k of kerbs) {
    const step = t.height(k.to + 0.01) - t.height(k.from - 0.01);
    assert.ok(Math.abs(step - k.rise) < 0.02 && Math.abs(k.rise) < 0.15, `${step} for a kerb of ${k.rise}`);
  }
  for (let i = 0; i < 60; i++) assert.ok(Math.abs(t.chunk(i).Y.at(-1) - t.chunk(i + 1).Y[0]) < 1e-9, 'chunks join');
});

test('FR-042: potholes vary in length and depth', () => {
  const holes = far(make({ potholes: true, roughness: 0.8 })).items.filter((o) => o.kind === 'pothole');
  const length = holes.map((o) => o.to - o.from), depth = holes.map((o) => -Math.min(...o.pts.map((p) => p[1])));
  assert.ok(Math.min(...length) < 0.4 && Math.max(...length) > 1.2, `${Math.min(...length)} to ${Math.max(...length)} m long`);
  assert.ok(Math.min(...depth) < 0.06 && Math.max(...depth) > 0.09 && Math.max(...depth) <= 0.17, `${Math.min(...depth)} to ${Math.max(...depth)} m deep`);
});

test('FR-043: low signs and branches hit a standing rider and miss a crouching one', () => {
  const pass = (kind, crouch, awareness = 0, y = 1.78, v = 5) => {
    const s = new Simulator({ terrain: { roughness: 0, overhead: true }, rider: { awareness } });
    for (let i = 0; i < 6; i++) s.terrain.chunk(i).overhead = i === 1 ? [{ kind, from: 50, to: 50.6, y, sag: 0 }] : [];
    while (s.t < 25 && s.wheel.x < 60 && !s.fallen) { Object.assign(s.input, { lean: s.speed < v ? 1 : 0, crouch: crouch && s.wheel.x > 43 && s.wheel.x < 52 ? 1 : 0 }); s.step(); }
    return s;
  };
  for (const kind of ['sign', 'branch']) {
    assert.ok(pass(kind, false).struck, `standing under a ${kind}`);
    assert.equal(pass(kind, true).struck, null, `crouching under a ${kind}`);
    const seen = pass(kind, false, 30);
    assert.ok(!seen.struck && !seen.fallen, `an aware rider ducks under a ${kind}`);
  }
  const hit = pass('sign', false, 0, 1.62, 7);
  assert.equal(hit.reason.key, 'say.overheadHit');
  assert.match(hit.reason.vars.part, /head|shoulder/);
  assert.equal(hit.reason.vars.what, 'sign');
});

test('FR-044: snow lies on the ground, water fills a level puddle, both within their depth', () => {
  const t = make({ ...ALL, roughness: 0.2 }), covers = far(t).patches.filter((p) => p.cover);
  for (const p of covers) {
    let deepest = 0;
    for (let x = p.from + 0.05; x < p.to; x += 0.1) {
      const d = p.top(x) - t.hills(x); // obstacles aside
      if (p.cover === 'water') { deepest = Math.max(deepest, p.top(x) - t.height(x)); assert.equal(p.top(x), p.top(p.from + 0.1), 'water is level'); } else assert.ok(d > -1e-9 && d < 0.35);
    }
    assert.ok(p.depth <= (p.cover === 'snow' ? 0.2 : 0.1) + 1e-9);
    if (p.cover === 'water') assert.ok(deepest > 0.01);
  }
  assert.ok(covers.some((p) => p.cover === 'snow') && covers.some((p) => p.cover === 'water'));
});

test('FR-044: drag grows with speed and depth, each material in its own way', (t) => {
  const F = (cover, depth, v, ground = SURFACES.road) => wadeForce(ground, cover, depth, v);
  for (const cover of ['snow', 'water']) assert.ok(F(cover, 0.1, 8) > 1.5 * F(cover, 0.1, 4) - 60 && F(cover, 0.1, 4) > 1.5 * F(cover, 0.05, 4));
  assert.ok(F('water', 0.1, 8) > 3 * F('water', 0.1, 4), 'water: about the square of speed');
  assert.ok(F('snow', 0.15, 1) > 5 * F('water', 0.1, 1), 'snow holds back even at a crawl');
  assert.ok(F(null, 0, 5, SURFACES.mud) > F(null, 0, 5, SURFACES.sand) && F(null, 0, 5) === 0);
  assert.equal(wadeForce(SURFACES.road, 'snow', 0.1, 5, 2), 2 * F('snow', 0.1, 5));
  const surface = SURFACES.road, left = { road: coast(null, 8), water: coast({ surface, cover: 'water', depth: 0.1, top: () => 0.1 }, 8), snow: coast({ surface, cover: 'snow', depth: 0.15, top: () => 0.15 }, 8) };
  t.diagnostic(`speed left after 2.5 s from 29 km/h: ${Object.entries(left).map(([k, v]) => `${k} ${(v * 3.6).toFixed(0)} km/h`).join(', ')}`);
  t.diagnostic(`drag at 10, 20, 30 km/h: ${[['water', 0.1], ['snow', 0.05], ['snow', 0.15]].map(([c, d]) => `${d * 100} cm ${c} ${[10, 20, 30].map((v) => F(c, d, v / 3.6).toFixed(0)).join('/')} N`).join(', ')}`);
  assert.ok(left.road > left.water + 0.5 && left.water > left.snow);
});

test('FR-045: surfaces combine: snow over ice, water over mud, snow over obstacles', () => {
  const names = new Set(), hidden = { snow: 0 };
  for (const seed of 'abcdef') {
    const t = make({ ...ALL, seed }), { patches, items } = far(t);
    patches.forEach((p) => names.add(p.surface.name));
    for (const o of items) if (t.coverAt((o.from + o.to) / 2)?.cover === 'snow') hidden.snow++;
    for (const p of patches) if (p.surface.name === 'snow over ice') assert.ok(p.surface.mu < 0.15 && p.surface.seen.name === 'snow' && p.surface.seen.mu > 0.25, 'the ice does not show');
  }
  for (const n of ['snow', 'snow over ice', 'snow over dirt', 'water', 'water over mud', 'water over ice', 'ice']) assert.ok(names.has(n), n);
  assert.ok(hidden.snow > 5);
  assert.ok(!far(make({ ...ALL, mixed: false })).patches.some((p) => p.surface.name.includes('over')));
});

test('FR-041: an experienced rider reads the surface', (t) => {
  const falls = (experience, awareness, surface) => ['e0', 'e1', 'e2', 'e3', 'e4', 'e5'].filter((seed) =>
    ride({ terrain: { seed, roughness: 0.35, [surface]: true }, rider: { experience, awareness } }, 25, (t, s) => ({ lean: s.speed < 6.2 ? 1 : 0 })).fallen).length;
  for (const surface of ['ice', 'snow']) {
    const careless = falls(1, 0, surface), expert = falls(1, 40, surface);
    t.diagnostic(`${surface}: careless ${careless}/6 falls, attentive expert ${expert}/6`);
    assert.ok(careless >= 5 && expert <= 2);
  }
});

test('FR-046: the momentum of the shell keeps it level when the wheel is knocked up', (t) => {
  // A 9 cm rock at speed throws the wheel into the air. inertia: factor on the shell's own.
  const over = (v, inertia) => {
    const s = new Simulator({ terrain: { roughness: 0 }, rider: { awareness: 0 } });
    s.chassis.ii /= inertia;
    const c = s.terrain.chunk(1), pts = [[50, 0], [50.08, 0.07], [50.22, 0.09], [50.36, 0.05], [50.42, 0]], k = c.X.findIndex((x) => x >= 50);
    c.X.splice(k, c.X.filter((x) => x >= 50 && x <= 50.42).length, ...pts.map((p) => p[0]));
    c.Y.splice(k, c.Y.length + pts.length - c.X.length, ...pts.map((p) => p[1]));
    for (const b of s.world.bodies) b.x += 38;
    for (let i = 0; i < 150; i++) s.step();
    for (const b of s.world.bodies) b.vx += v;
    s.wheel.w -= v / s.cfg.wheel.radius; s.cruise = v;
    let tilt = 0, rate = 0, air = 0;
    while (s.wheel.x < 50 + 2 * v && !s.fallen) {
      s.step();
      if (s.wheel.x < 49.6) continue;
      tilt = Math.max(tilt, Math.abs(s.chassis.a) * 57.3); rate = Math.max(rate, Math.abs(s.chassis.w)); air = Math.max(air, s.airTime);
    }
    assert.equal(s.reason, null);
    return { tilt, rate, air };
  };
  for (const v of [6, 11]) {
    const r = over(v, 1), light = over(v, 0.3), heavy = over(v, 3);
    t.diagnostic(`${(v * 3.6).toFixed(0)} km/h: ${r.air.toFixed(2)} s in the air, shell tips ${r.tilt.toFixed(1)} deg at most`);
    assert.ok(r.air > 0.1 && r.tilt < 6, `tips ${r.tilt}`);
    assert.ok(light.rate > r.rate && r.rate > heavy.rate, 'more inertia turns slower');
  }
});

test('FR-049: a fat tyre takes the edge off small obstacles', (t) => {
  const over = (tyreInch, h, v = 8) => {
    const s = new Simulator({ terrain: { roughness: 0 }, euc: { tyreInch }, rider: { awareness: 0 } });
    const c = s.terrain.chunk(1), pts = [[50, 0], [50.08, 0.75 * h], [50.22, h], [50.36, 0.55 * h], [50.42, 0]], k = c.X.findIndex((x) => x >= 50);
    c.X.splice(k, c.X.filter((x) => x >= 50 && x <= 50.42).length, ...pts.map((p) => p[0]));
    c.Y.splice(k, c.Y.length + pts.length - c.X.length, ...pts.map((p) => p[1]));
    for (const b of s.world.bodies) b.x += 38;
    for (let i = 0; i < 300; i++) s.step();
    for (const b of s.world.bodies) b.vx += v;
    s.wheel.w -= v / s.cfg.wheel.radius; s.cruise = v;
    let hit = 0;
    while (s.wheel.x < 53 && !s.fallen) { s.step(); if (s.wheel.x > 49.5) hit = Math.max(hit, s.tyre.force); }
    return hit;
  };
  const [thin, normal, fat, huge] = [2, 2.5, 3, 4].map((w) => over(w, 0.05));
  t.diagnostic(`5 cm rock at 29 km/h: 2" ${(thin / 1000).toFixed(1)}, 2.5" ${(normal / 1000).toFixed(1)}, 3" ${(fat / 1000).toFixed(1)}, 4" ${(huge / 1000).toFixed(1)} kN`);
  assert.ok(thin > normal && normal > fat && fat > huge && huge < 0.85 * normal);
  assert.ok(wadeForce(SURFACES.road, 'snow', 0.1, 5, 1, 1.5) > wadeForce(SURFACES.road, 'snow', 0.1, 5) && wadeForce(SURFACES.sand, null, 0, 5, 1, 1.5) < wadeForce(SURFACES.sand, null, 0, 5), 'ploughs more snow, sinks less into sand');
});

test('FR-045: what lies under snow, water or grass is not seen, and he does not react to it', () => {
  const at = (kind, awareness) => {
    const s = new Simulator({ terrain: { roughness: 0, snowDepth: 0.25, track: [['road', 40], [kind, 30]] }, rider: { experience: 1, awareness } });
    const c = s.terrain.chunk(1), log = { kind: 'log', from: 55, to: 55.12, pts: [[55, 0], [55.06, 0.06], [55.12, 0]] }, k = c.X.findIndex((x) => x >= 55);
    c.X.splice(k, 1, 55, 55.06, 55.12); c.Y.splice(k, 1, c.Y[k], c.Y[k] + 0.06, c.Y[k]); c.items.push(log);
    return { s, log };
  };
  for (const [kind, cover] of [['road', null], ['snow', 'snow'], ['grass', 'grass']]) {
    const { s, log } = at(kind, 40);
    assert.equal(s.terrain.hides(log), cover, kind);
    let hopped = false;
    while (s.t < 60 && !s.fallen && s.wheel.x < 58) { s.input.lean = s.speed < 4 ? 1 : 0; s.step(); if (s.judgement.notice?.vars?.name?.kind === 'log') hopped = true; }
    assert.equal(hopped, cover === null, `${kind}: ${s.wheel.x}`);
  }
});

test('FR-044: deep snow and tall grass can bury a kerb; grass slows a little and does no harm', () => {
  let buried = 0;
  for (const seed of 'abcdefgh') {
    const t = make({ seed, roughness: 0.3, kerbs: true, snow: true, grass: true, snowDepth: 0.25 });
    for (const o of far(t, 600).items) if (o.kind === 'kerb' && t.hides(o)) buried++;
  }
  assert.ok(buried > 0);
  const F = (cover, depth) => wadeForce(SURFACES.road, cover, depth, 6);
  assert.ok(F('grass', 0.25) > 10 && F('grass', 0.25) < 0.25 * F('snow', 0.2), `${F('grass', 0.25)} N`);
  const s = new Simulator({ terrain: { roughness: 0, track: [['road', 30], ['grass', 100]] }, rider: { awareness: 0 } });
  while (s.t < 30 && !s.fallen && s.wheel.x < 130) { s.input.lean = 1; s.step(); }
  assert.equal(s.reason, null);
});

test('FR-109: air pushes harder on a big rider standing tall than on a small one leaning or crouching', (t) => {
  const at = (rider, input) => {
    const s = new Simulator(applyPreset(configure({ terrain: { roughness: 0 }, rider: { awareness: 0, ...rider } }, defaults()), 'road'));
    while (s.t < 40 && s.speed < 15) { s.input.lean = 1; s.step(); }
    Object.assign(s.input, { lean: 0, ...input });
    for (let i = 0; i < 1500; i++) s.step();
    return { k: s.airDrag / s.speed ** 2, s };
  };
  const tall = at({}, { extend: true }), low = at({}, { crouch: 1 }), over = at({}, { lean: 1, hard: true }), big = at({ mass: 110 }, { extend: true });
  t.diagnostic(`N per (m/s)²: standing ${tall.k.toFixed(2)}, leaning with Shift ${over.k.toFixed(2)}, crouched ${low.k.toFixed(2)}, standing at 110 kg ${big.k.toFixed(2)}`);
  assert.ok(low.k < 0.85 * tall.k && over.k < 0.95 * tall.k && big.k > 1.15 * tall.k);
});

test('FR-109: at speed the air helps to hold the rider up: the same lean takes less torque', (t) => {
  const torque = (drag) => {
    const s = new Simulator(applyPreset(configure({ air: { drag }, terrain: { roughness: 0 }, rider: { awareness: 0 } }, defaults()), 'road'));
    let sum = 0, n = 0;
    while (s.t < 60 && s.speed < 19) {
      const mass = s.cfg.euc.mass + s.rider.totalMass, air = Math.abs(s.airDrag);
      const airLean = Math.atan(air / (mass * 9.81)) + air / (mass * 9.81);
      s.cfg.rider.maxLean = Math.max(0.05, 0.28 - airLean); // the same 16° lean, air or not
      s.input.lean = 1; s.step();
      if (s.speed > 18) { sum += s.balancer.torque; n++; }
    }
    return sum / n;
  };
  const still = torque(0), windy = torque(1);
  t.diagnostic(`16° lean at 65 to 68 km/h: ${still.toFixed(0)} N·m without air, ${windy.toFixed(0)} with it`);
  assert.ok(windy < 0.95 * still);
});

const across = (ground, v, euc = {}, metres = 12) => {
  const c = applyPreset(configure({ terrain: { roughness: 0, track: [['road', 30], [ground, metres], ['road', 40]] }, rider: { awareness: 0, experience: 0 } }, defaults()), 'cityPlus');
  Object.assign(c.euc, euc);
  const s = new Simulator(c);
  let deep = 0, key = 0;
  while (s.t < 60 && !s.fallen && s.wheel.x < 34 + metres) {
    if (s.steps % 100 === 0) { const u = s.rider.com?.vx ?? 0; key = key > 0 ? (u < v - 0.1 ? 1 : 0) : u < v - 0.6 ? 1 : u > v + 0.9 ? -1 : 0; s.input.lean = key; }
    s.step(); deep = Math.max(deep, s.sink);
  }
  return { through: !s.fallen && s.wheel.x >= 34 + metres, deep: deep * 100, s };
};

test('FR-121: a wheel digs itself into sand and mud when it is slow, and stays up at a steady speed', (t) => {
  for (const ground of ['sand', 'mud']) {
    const slow = across(ground, 1.2, { tread: 'road' }), steady = across(ground, 5);
    t.diagnostic(`${ground}: ${slow.deep.toFixed(0)} cm deep at 4 km/h, ${steady.deep.toFixed(1)} cm at 18`);
    assert.ok(!slow.through && slow.deep > 6 && steady.through && steady.deep < 2.5, ground);
  }
  assert.equal(across('sand', 1.2, { tread: 'road' }).s.reason.key, 'say.dug');
  assert.equal(across('sand', 1.2, { tread: 'road' }).s.reason.vars.name.kind, 'sand');
  const settled = (radius, wide, slip = 0, v = 2) => { let z = 0; for (let i = 0; i < 4000; i++) z = sinkStep(z, 0.001, { soft: SURFACES.sand.soft, load: 1150, radius, wide, v, slip }); return z; };
  assert.ok(settled(0.25, 1) < settled(0.2, 1) && settled(0.2, 1.6) < settled(0.2, 1), 'a bigger wheel and a wider tyre sink less');
  assert.ok(settled(0.2, 1, 2, 1) > 1.5 * settled(0.2, 1, 0, 1), 'a sliding tyre digs');
});

test('FR-122: tread: slick for asphalt, knobs for loose ground, mixed in between', () => {
  const mu = (tread, name) => new Simulator(configure({ euc: { tread } }, defaults())).terrain.surfaces[name].mu;
  for (const [name, order] of [['road', ['offroad', 'mixed', 'road']], ['dirt', ['road', 'mixed', 'offroad']], ['sand', ['road', 'mixed', 'offroad']], ['mud', ['road', 'mixed', 'offroad']]]) {
    const [a, b, c] = order.map((k) => mu(k, name));
    assert.ok(a < b && b < c, `${name}: ${a}, ${b}, ${c}`);
  }
  assert.ok(1 - TREADS.offroad.hard < TREADS.offroad.soft - 1, 'knobs lose less on asphalt than they gain off it');
  assert.ok(across('mud', 2, { tread: 'offroad' }).through && !across('mud', 2, { tread: 'road' }).through);
});

test('FR-124: on gravel a wheel loses grip with speed, less with a suspension or a fat tyre', (t) => {
  const hold = (v, inch, suspension, ground = 'gravel') => {
    const cfg = applyPreset(configure({ terrain: { roughness: 0, ground }, rider: { awareness: 0 } }, defaults()), 'cityPlus');
    cfg.euc.tyreInch = inch; cfg.suspension.type = suspension;
    const s = new Simulator(cfg);
    let bite = 0, load = 0, n = 0;
    while (s.t < 40 && !s.fallen && n < 3000) { const u = s.rider.com?.vx ?? 0; s.input.lean = u < v ? 1 : u > v + 0.15 ? -1 : 0; s.step(); if (n || s.speed > v * 0.95) { n++; bite += s.tyre.bite; load += s.tyre.load; } }
    return bite / load;
  };
  const slow = hold(2.5, 2.5, 'rigid'), fast = hold(7, 2.5, 'rigid'), sprung = hold(7, 2.5, 'linear'), fat = hold(7, 6, 'rigid'), rock = hold(7, 2.5, 'rigid', 'stone');
  t.diagnostic(`grip left: 9 km/h ${slow.toFixed(2)}, 25 km/h ${fast.toFixed(2)}, with suspension ${sprung.toFixed(2)}, with a 6 inch tyre ${fat.toFixed(2)}, on rock ${rock.toFixed(2)}`);
  assert.ok(fast < slow - 0.1 && sprung > fast + 0.04 && fat > fast + 0.08 && rock > fast && rock < 0.95);
});
