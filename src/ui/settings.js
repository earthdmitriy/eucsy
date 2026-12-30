import { skillsOf } from '../sim/judgement.js';
import { motorLimits } from '../sim/motor.js';
import { get, set } from '../sim/presets.js';
import { configure, defaults, derive, GROUNDS, PLACES, SEXES, SURFACES, SUSPENSIONS, TIMES, TREADS, WEATHERS } from '../sim/config.js';
import { t } from './i18n.js';

/**
 * Every player-facing setting. `path` points into the config; `live` ones act at once,
 * the others need a fresh ride. show() formats the value for reading.
 */
const range = (path, label, min, max, step, show, live = false) => ({ type: 'range', path, label, min, max, step, show, live });
const check = (path, label) => ({ type: 'check', path, label, live: path === 'rider.holdSpeed' });
const num = (unit, k = 1, d = 0) => (v) => `${(v * k).toFixed(d)}${unit ? t(unit) : ''}`;

/** What the panel says about a setup: what it can do, worked out from its parts. */
function describe(cfg) {
  const c = derive(structuredClone(cfg)), m = motorLimits(c.motor, c.wheel.radius);
  const push = m.peakTorque / c.wheel.radius / (9.81 * (c.euc.mass + c.rider.mass)), grip = Math.atan(SURFACES.road.mu * TREADS[c.euc.tread].hard) * 57.3;
  const climb = push >= 1 ? t('set.anySlope') : t('set.aSlope', { n: (Math.asin(push) * 57.3).toFixed(0) });
  return t('set.describe', { spin: (m.topSpeed * 3.6).toFixed(0), torque: m.peakTorque.toFixed(0), kw: (m.watts / 1000).toFixed(1), climb, grip: grip.toFixed(0) })
    + (c.motor.fitted < c.motor.diameter ? t('set.fitted', { n: (c.motor.fitted * 1000).toFixed(0) }) : '');
}

/** What this rider will do on his own. */
function riderNote({ rider: { experience, awareness } }) {
  if (!awareness) return t('set.blind');
  const has = skillsOf(experience), does = { grip: 'set.gripDo', knees: 'set.kneesDo', hills: 'set.hillsDo', hop: 'set.hopDo' };
  const list = [t('set.brakes'), ...has.map((k) => t(does[k]))];
  const joined = list.length > 1 ? `${list.slice(0, -1).join(', ')} ${t('set.and')} ${list.at(-1)}` : list[0];
  return t('set.sees', { n: awareness, list: joined });
}

export const GROUPS = [
  { title: null, items: [
    { type: 'seed', path: 'terrain.seed', label: 'set.seed' },
    { type: 'select', path: 'terrain.ground', label: 'set.ground', options: GROUNDS, names: 'ground' },
    range('terrain.roughness', 'set.rough', 0, 1, 0.05, (v) => (v === 0 ? t('set.flat') : v.toFixed(2))),
    range('terrain.maxSteep', 'set.maxSteep', 0, 45, 1, (v) => (v === 0 ? t('set.flat') : `${v}${t('unit.deg')}`)),
  ] },
  { title: 'set.scenery', items: [
    { type: 'select', path: 'scene.place', label: 'set.place', options: PLACES, names: 'place', live: true },
    { type: 'select', path: 'scene.time', label: 'set.tod', options: TIMES, names: 'time', live: true },
    { type: 'select', path: 'scene.weather', label: 'set.weather', options: WEATHERS, names: 'weather' },
    range('terrain.patches', 'set.patches', 0, 0.6, 0.05, num('unit.pct', 100)),
    check('terrain.obstacles', 'set.obstacles'),
    check('terrain.kerbs', 'set.kerbs'),
    check('terrain.potholes', 'set.potholes'),
    check('terrain.overhead', 'set.overhead'),
    check('terrain.gravel', 'set.gravel'),
    check('terrain.dirt', 'set.dirt'),
    check('terrain.sand', 'set.sand'),
    check('terrain.ice', 'set.ice'),
    check('terrain.snow', 'set.snow'),
    check('terrain.grass', 'set.grass'),
    check('terrain.water', 'set.water'),
  ] },
  { title: 'set.euc', summary: describe, items: [
    range('euc.wheelInch', 'set.wheel', 10, 26, 0.5, num('unit.inch', 1, 1)),
    { type: 'select', path: 'euc.tread', label: 'set.tread', options: Object.fromEntries(Object.keys(TREADS).map((k) => [k, k])), names: 'tread' },
    range('euc.tyreInch', 'set.tyre', 1.75, 6, 0.25, num('unit.inch', 1, 2)),
    range('motor.diameter', 'set.motorD', 0.16, 0.5, 0.01, num('unit.mm', 1000)),
    range('motor.power', 'set.motorP', 250, 30000, 50, num('unit.kw', 0.001, 1), true),
    range('motor.batteryPower', 'set.battP', 500, 40000, 100, num('unit.kw', 0.001, 1), true),
    range('motor.voltage', 'set.volt', 40, 260, 1, num('unit.v'), true),
    range('motor.winding', 'set.wind', 0.4, 2, 0.01, num('unit.pct', 100), true),
    range('motor.maxCurrent', 'set.amp', 30, 450, 5, num('unit.a'), true),
    range('euc.mass', 'set.mass', 10, 80, 1, num('unit.kg')),
    range('euc.bodyHeight', 'set.bodyH', 0.25, 0.7, 0.01, num('unit.mm', 1000)),
    range('euc.pedalLength', 'set.pedalL', 0.16, 0.4, 0.01, num('unit.mm', 1000)),
    range('euc.pedalHeight', 'set.pedalH', 0.1, 0.35, 0.005, num('unit.mm', 1000)),
  ] },
  { title: 'set.pads', items: [
    { type: 'select', path: 'suspension.type', label: 'set.suspension', options: SUSPENSIONS, names: 'susp' },
    range('suspension.stiffness', 'set.stiff', 10000, 80000, 1000, num('unit.nmm', 0.001), true),
    range('suspension.damping', 'set.damp', 200, 5000, 100, num('unit.nsm'), true),
    range('suspension.travel', 'set.travel', 0.04, 0.2, 0.01, num('unit.mm', 1000)),
    check('euc.pads', 'set.fpads'),
    range('euc.frontGap', 'set.frontGap', 0, 0.15, 0.005, num('unit.mm', 1000)),
    range('euc.frontAngle', 'set.frontAng', 0, 0.52, 0.01, num('unit.deg', 57.296)),
    range('euc.rearGap', 'set.rearGap', 0, 0.08, 0.005, num('unit.mm', 1000)),
    check('euc.anklePad', 'set.ankle'),
  ] },
  { title: 'set.pid', items: [
    range('pid.kp', 'set.kp', 500, 6000, 100, num(''), true),
    range('pid.ki', 'set.ki', 0, 6000, 100, num(''), true),
    range('pid.kd', 'set.kd', 0, 200, 5, num(''), true),
    range('sensor.settle', 'set.settle', 1, 10, 0.5, num('unit.s', 1, 1)),
  ] },
  { title: 'set.elec', items: [
    range('motor.resistance', 'set.resist', 0.05, 0.5, 0.01, num('unit.mohm', 1000), true),
    range('motor.currentLag', 'set.lag', 0, 0.06, 0.002, num('unit.ms', 1000), true),
    range('motor.riseSpeed', 'set.riseV', 0.3, 1, 0.05, (v) => `${(v * 100).toFixed(0)}${t('set.ofLimit')}`, true),
    range('motor.riseTorque', 'set.riseT', 0.3, 1, 0.05, (v) => `${(v * 100).toFixed(0)}${t('set.ofAvail')}`, true),
  ] },
  { title: 'set.rider', summary: riderNote, items: [
    range('rider.experience', 'set.exp', 0, 1, 0.05, (v) => `${t(v < 0.25 ? 'set.novice' : v < 0.6 ? 'set.skilled' : v < 0.9 ? 'set.expert' : 'set.master')}, ${(v * 100).toFixed(0)}${t('unit.pct')}`, true),
    range('rider.awareness', 'set.aware', 0, 60, 5, (v) => (v ? `${v} ${t('hud.m')}` : t('set.none')), true),
    range('rider.mass', 'set.rmass', 45, 120, 1, num('unit.kg')),
    range('rider.height', 'set.height', 1.5, 2, 0.01, num('unit.cm', 100)),
    range('rider.muscle', 'set.muscle', 0, 1.6, 0.05, num('unit.pct', 62.5)),
    { type: 'select', path: 'rider.sex', label: 'set.sex', options: SEXES, names: 'sex' },
    range('rider.kneeBend', 'set.knee', 0, 0.35, 0.01, num('unit.deg', 57.296), true),
    range('rider.maxLean', 'set.lean', 0.1, 0.45, 0.01, num('unit.deg', 57.296), true),
    check('rider.holdSpeed', 'set.hold'),
  ] },
  { title: 'set.soft', items: [
    check('terrain.mixed', 'set.mix'),
    range('terrain.snowDepth', 'set.snowD', 0.02, 0.3, 0.01, num('unit.cm', 100)),
    range('terrain.grassHeight', 'set.grassH', 0.1, 0.5, 0.05, num('unit.cm', 100)),
    range('terrain.waterDepth', 'set.waterD', 0.02, 0.1, 0.01, num('unit.cm', 100)),
    range('air.drag', 'set.air', 0, 3, 0.1, num('unit.times', 1, 1), true),
    range('terrain.viscosity', 'set.visc', 0, 3, 0.1, num('unit.times', 1, 1), true),
  ] },
  { title: 'set.grip', items: [
    range('terrain.dirtMu', 'set.dirtMu', 0.05, 0.9, 0.05, num('unit.pct', 100)),
    range('terrain.sandMu', 'set.sandMu', 0.05, 0.9, 0.05, num('unit.pct', 100)),
    range('terrain.iceMu', 'set.iceMu', 0.02, 0.4, 0.02, num('unit.pct', 100)),
    range('euc.grip', 'set.leg', 0, 800, 25, num('unit.n')),
  ] },
];

const ITEMS = [...GROUPS.flatMap((g) => g.items), check('rider.own', '')]; // the last one is chosen by name, not by a box

/** Settings that differ from the defaults, as a query string. The seed is always included. */
export function toQuery(cfg) {
  const std = defaults(), q = new URLSearchParams();
  for (const { path } of ITEMS) {
    const v = get(cfg, path);
    if (path === 'terrain.seed' || v !== get(std, path)) q.set(path, typeof v === 'boolean' ? (v ? '1' : '0') : v);
  }
  return q.toString();
}

/** Reads a query string. Unknown keys are ignored, numbers are clamped to their range. */
export function fromQuery(text) {
  const q = new URLSearchParams(text), cfg = configure();
  for (const it of ITEMS) {
    if (!q.has(it.path)) continue;
    const raw = q.get(it.path);
    if (it.type === 'range') {
      const v = parseFloat(raw);
      if (Number.isFinite(v)) set(cfg, it.path, Math.min(it.max, Math.max(it.min, v)));
    } else if (it.type === 'check') set(cfg, it.path, raw === '1');
    else if (it.type === 'select') { if (Object.hasOwn(it.options, raw)) set(cfg, it.path, raw); }
    else set(cfg, it.path, raw.slice(0, 40));
  }
  return cfg;
}
