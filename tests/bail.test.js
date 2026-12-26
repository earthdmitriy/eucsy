import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulator } from '../src/sim/simulator.js';
import { ride } from './helpers.js';

/** Rolls at v m/s on the flat, then something goes wrong. */
function trouble(v, kind) {
  const s = new Simulator({ terrain: { roughness: 0 }, rider: { awareness: 0 } }); // or he would ease off by himself
  for (let i = 0; i < 150; i++) s.step();
  for (const b of s.world.bodies) b.vx += v;
  s.wheel.w -= v / s.cfg.wheel.radius;
  s.cruise = v;
  for (let i = 0; i < 300; i++) s.step();
  if (kind === 'motor') s.cfg.motor.maxCurrent = 35;
  if (kind === 'ice') { const ice = { name: 'ice', mu: 0.05, roll: 0.01 }; s.terrain.surfaceAt = () => ice; }
  if (kind === 'knock') for (const b of [s.wheel, s.chassis]) b.vx -= 0.35 * v + 0.5;
  s.input.lean = kind === 'knock' ? 0 : 1;
  s.input.hard = kind === 'motor'; // a normal lean eases to what the motor can still hold
  const until = s.t + 4;
  while (s.t < until && !s.fallen) s.step();
  return s;
}

/** Plays on until the rider stands or lies still. Notes whether the hands came down first. */
function outcome(s) {
  const t0 = s.t, x0 = s.rider.com.x;
  let hands = 0, body = 0;
  while (s.t < t0 + 12 && !['stood', 'limp'].includes(s.runner.state)) {
    s.step();
    for (const [name, h] of s.bodyHits) if (h.live.length) { if (/hand|elbow/.test(name)) hands ||= s.t; else body ||= s.t; }
  }
  return { state: s.runner.state, ran: s.rider.com.x - x0, steps: s.runner.steps, hands, body };
}

test('FR-030: the rider fights a tilt with counter-lean and arm swing, and often wins', () => {
  const s = new Simulator({ terrain: { roughness: 0 } });
  for (let i = 0; i < 1000; i++) s.step();
  s.chassis.w -= 9; // a sharp kick, nose down
  let swung = 0;
  for (let i = 0; i < 3000; i++) { s.step(); if (s.saving) swung = Math.max(swung, Math.abs(s.rider.arms[0].upper.w)); }
  assert.ok(s.saves > 0 && swung > 4, `saves ${s.saves}, arm speed ${swung}`);
  assert.equal(s.fallen, false);
  for (const v of [2, 5, 7]) assert.equal(trouble(v, 'knock').fallen, false, `knock at ${v} m/s`);
});

test('FR-030: the arms start on their own before a full save, and stay calm in ordinary riding', () => {
  const calm = new Simulator({ terrain: { roughness: 0 } });
  let fast = 0;
  while (calm.t < 12) { calm.input.lean = calm.t > 2 && calm.t < 6 ? 1 : 0; calm.step(); fast = Math.max(fast, Math.abs(calm.rider.swing)); }
  assert.equal(fast, 0, 'no windmilling on a smooth road');
  let early = 0;
  for (const seed of 'abcd') ride({ terrain: { seed, roughness: 0.6 } }, 20, (t, s) => ({ lean: s.speed < 5 ? 1 : 0 }), (s) => { if (s.rider.swing && !s.saving && !s.fallen) early++; });
  assert.ok(early > 0, 'arms move before the save starts');
});

test('FR-031: at a standstill or crawl the rider steps off and stands next to the wheel', () => {
  for (const kind of ['motor', 'ice']) {
    const s = trouble(0.4, kind);
    assert.ok(s.fallen, kind);
    const r = outcome(s);
    assert.equal(r.state, 'stood', kind);
    assert.ok(Math.abs(r.ran) < 3, `${kind}: moved ${r.ran} m`);
    assert.equal(r.body, 0, 'nothing but feet touched the ground');
  }
});

test('FR-031: up to 25 km/h the rider jumps off and runs it out', (t) => {
  const log = [];
  for (const kind of ['motor', 'ice']) for (const v of [2, 4, 5.5, 6.8]) {
    const r = outcome(trouble(v, kind));
    assert.equal(r.state, 'stood', `${kind} at ${v} m/s`);
    assert.ok(r.steps >= 2, `${kind} at ${v}: ${r.steps} steps`);
    log.push(`${(v * 3.6).toFixed(0)} km/h ${r.ran.toFixed(1)} m`);
  }
  t.diagnostic(`distance run: ${log.join(', ')}`);
});

test('FR-031: at high speed the rider cannot run it out and reaches for the ground', () => {
  for (const v of [11, 14]) {
    const r = outcome(trouble(v, 'ice'));
    assert.equal(r.state, 'limp', `${v} m/s`);
    assert.ok(r.hands > 0, 'hands touched the ground');
  }
});

test('FR-032: feet never pass through the pedals on rough ground', () => {
  for (const type of ['linear', 'rigid', 'trailing']) for (const seed of 'abc') {
    ride({ terrain: { seed, roughness: 0.7 }, suspension: { type } }, 20, (t, s) => ({ lean: s.speed < 6 ? 1 : 0, crouch: t % 4 < 1 ? 1 : 0 }), (s) => {
      if (s.fallen) return;
      const B = s.chassis, E = s.cfg.euc;
      for (const { foot } of s.rider.legs) {
        const p = foot.toWorld((foot.heel + foot.toe) / 2, -0.035), dx = p.x - B.x, dy = p.y - B.y;
        const up = -B.s * dx + B.c * dy + E.comY - E.pedalY, along = B.c * dx + B.s * dy;
        assert.ok(up > -0.03 && up < 0.05 && Math.abs(along) < 0.05, `${type} ${seed} t=${s.t.toFixed(2)}: ${up.toFixed(3)} up, ${along.toFixed(3)} along`);
      }
    });
  }
});

test('FR-039: a fall names what started it, in order', (t) => {
  // A rock on flat road, hit at speed while leaning hard.
  const s = new Simulator({ terrain: { roughness: 0 } });
  const rock = { kind: 'rock', from: 60, to: 60.4, pts: [[60, 0], [60.08, 0.07], [60.22, 0.1], [60.34, 0.05], [60.4, 0]] };
  const chunk = s.terrain.chunk(1), k = chunk.X.findIndex((x) => x >= 60);
  const cut = chunk.X.filter((x) => x >= 60 && x <= 60.4).length;
  chunk.X.splice(k, cut, ...rock.pts.map((p) => p[0])); chunk.Y.splice(k, cut, ...rock.pts.map((p) => p[1]));
  chunk.items.push(rock);
  while (s.t < 20 && !s.fallen) { s.input.lean = 1; s.input.hard = true; s.step(); }
  t.diagnostic([s.reason.key, ...s.why.map((w) => w.key), s.tip.key].join(' | '));
  assert.equal(s.reason.key, 'say.threwBalance');
  assert.equal(s.reason.vars.name.kind, 'rock');
  assert.equal(s.why[0].vars.name.sizeCm, 10);
  assert.ok(s.why[0].key.startsWith('say.hit'));
  assert.ok(s.why.length >= 2 && s.tip);

  // On flat ground with a weak motor nothing was hit, and nothing is blamed.
  const weak = new Simulator({ terrain: { roughness: 0 }, motor: { maxCurrent: 40 } });
  while (weak.t < 20 && !weak.fallen) { weak.input.lean = 1; weak.input.hard = true; weak.step(); }
  assert.match(weak.reason.key, /overload/);
  assert.ok(!weak.why.some((w) => /hit|flight/.test(w.key)));
});
