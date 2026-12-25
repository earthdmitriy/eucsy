import test from 'node:test';
import assert from 'node:assert/strict';
import { suspensionPath } from '../src/sim/suspension.js';
import { Simulator } from '../src/sim/simulator.js';
import { addBump, FLAT, ride } from './helpers.js';

const ALL = ['rigid', 'linear', 'trailing', 'leading', 'fourbar'], SPRUNG = ALL.slice(1);

test('path geometry: locate() inverts at(), and the shock shortens under compression', () => {
  for (const type of SPRUNG) {
    const p = suspensionPath(type, 0.1);
    for (let s = 0; s <= 0.1; s += 0.01) {
      const at = p.at(s), q = p.locate(at.x, at.y);
      assert.ok(Math.abs(q.s - s) < 1e-9 && Math.abs(q.err) < 1e-9, type);
      const n = p.at(s + 1e-6);
      assert.ok(Math.abs((n.x - at.x) * 1e6 - q.tx) < 1e-3 && Math.abs((n.y - at.y) * 1e6 - q.ty) < 1e-3, `${type} tangent`);
      assert.ok(p.leverage(s) > 0.3, `${type} leverage`);
    }
  }
});

test('SC-001: every variant carries a standing rider for 20 s and settles inside its travel', () => {
  for (const type of ALL) {
    const s = ride({ ...FLAT, suspension: { type } }, 20);
    assert.equal(s.reason, null, type);
    assert.ok(Math.abs(s.wheel.x) < 0.5, `${type} drifted ${s.wheel.x}`);
    assert.ok(s.suspension.s > 0.01 && s.suspension.s < 0.06, `${type} ${s.suspension.s}`);
  }
});

test('SC-004: suspension cuts the shock of a bump by at least 30%', (t) => {
  const shock = (type) => {
    const s = new Simulator({ ...FLAT, suspension: { type } });
    addBump(s);
    let peak = 0;
    while (s.t < 9) {
      s.input.lean = s.speed < 5 && s.t < 5 ? 1 : 0;
      s.step();
      if (s.wheel.x > 19 && s.wheel.x < 21.5) peak = Math.max(peak, Math.abs(s.pedalAcc) / 9.81);
    }
    assert.equal(s.reason, null, type);
    return peak;
  };
  const g = Object.fromEntries(ALL.map((k) => [k, shock(k)]));
  t.diagnostic(`peak g: ${ALL.map((k) => `${k} ${g[k].toFixed(1)}`).join(', ')}`);
  for (const k of ['linear', 'trailing', 'fourbar']) assert.ok(g[k] < 0.7 * g.rigid, k);
});

test('US4: motor torque moves a single lever, but not linear sliders', () => {
  const height = (type) => ride({ ...FLAT, suspension: { type } }, 3, () => ({ lean: 1 })).suspension.s
    - ride({ ...FLAT, suspension: { type } }, 3).suspension.s;
  assert.ok(Math.abs(height('linear')) < 0.002);
  assert.ok(height('trailing') < -0.004, 'trailing lever extends');
  assert.ok(height('leading') > 0.004, 'leading lever squats');
});
