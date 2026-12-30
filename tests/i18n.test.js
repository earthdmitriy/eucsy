import test from 'node:test';
import assert from 'node:assert/strict';
import { line, thing, wade } from '../src/sim/line.js';
import { en } from '../src/ui/locales/en.js';
import { ru } from '../src/ui/locales/ru.js';

globalThis.document = { documentElement: {}, querySelectorAll: () => [], title: '' };
const { setLang, say } = await import('../src/ui/i18n.js');

const keysOf = (node, prefix = '') => {
  if (node == null || typeof node !== 'object' || Array.isArray(node)) return prefix ? [prefix] : [];
  return Object.entries(node).flatMap(([k, v]) => keysOf(v, prefix ? `${prefix}.${k}` : k));
};

const latin = /[A-Za-z]{2,}/;
const bumps = thing('bumps', 0.05, 'grass');

test('FR-226: the Russian pack has every English key', () => {
  const lookup = (pack, key) => key.split('.').reduce((o, k) => o?.[k], pack);
  const missing = keysOf(en).filter((k) => lookup(ru, k) == null);
  assert.deepEqual(missing, []);
});

test('FR-226: a hidden row of bumps is a key, and Russian has no leftover English', () => {
  const msg = line('say.hit', { name: bumps, times: '3' });
  setLang('en');
  assert.equal(say(msg), 'The wheel hit a row of 5 cm bumps, hidden in the grass, with 3 times its normal load.');
  setLang('ru');
  const ru = say(msg);
  assert.equal(ru, 'Колесо ударилось о ряд кочек высотой 5 см, который спрятан в траве, с нагрузкой в 3 раза выше обычной.');
  assert.equal(latin.test(ru), false);
});

test('FR-226: body hits, surfaces and wading stay inside the language pack', () => {
  setLang('ru');
  const lines = [
    line('say.bodyHit', { part: 'back' }),
    line('say.bodyHitSlip', { part: 'knee' }),
    line('say.threwBalance', { name: thing('rock', 0.1), kmh: '20' }),
    line('say.brake', { name: thing('log') }),
    line('say.upright', { name: thing('log') }),
    line('say.wade', { name: wade('snow', 0.18), force: '90' }),
    line('say.dug', { cm: '8', name: { kind: 'sand', role: 'surface', sizeCm: null, hidden: null } }),
    line('say.easeOff', { name: { type: 'over', cover: { kind: 'snow', role: 'surface' }, ground: { kind: 'ice', role: 'surface' } } }),
  ];
  for (const msg of lines) {
    const ru = say(msg);
    assert.equal(latin.test(ru), false, `${msg.key} => ${ru}`);
    assert.notEqual(ru, msg.key);
  }
});
