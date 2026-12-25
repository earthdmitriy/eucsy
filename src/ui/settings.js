import { skillsOf } from '../sim/judgement.js';
import { motorLimits } from '../sim/motor.js';
import { get, set } from '../sim/presets.js';
import { configure, defaults, derive, GROUNDS, PLACES, SURFACES, SUSPENSIONS, TIMES, TREADS, WEATHERS } from '../sim/config.js';

/**
 * Every player-facing setting. `path` points into the config; `live` ones act at once,
 * the others need a fresh ride. show() formats the value for reading.
 */
const range = (path, label, min, max, step, show, live = false) => ({ type: 'range', path, label, min, max, step, show, live });
const check = (path, label) => ({ type: 'check', path, label, live: path === 'rider.holdSpeed' });
const num = (unit, k = 1, d = 0) => (v) => `${(v * k).toFixed(d)}${unit}`;

/** What the panel says about a setup: what it can do, worked out from its parts. */
function describe(cfg) {
  const c = derive(structuredClone(cfg)), m = motorLimits(c.motor, c.wheel.radius);
  const push = m.peakTorque / c.wheel.radius / (9.81 * (c.euc.mass + c.rider.mass)), grip = Math.atan(SURFACES.road.mu * TREADS[c.euc.tread].hard) * 57.3;
  const climb = push >= 1 ? 'any slope' : `a ${(Math.asin(push) * 57.3).toFixed(0)}° slope`;
  return `Free spin ${(m.topSpeed * 3.6).toFixed(0)} km/h, peak torque ${m.peakTorque.toFixed(0)} N·m, up to ${(m.watts / 1000).toFixed(1)} kW. `
    + `Torque alone would hold ${climb}; grip on dry asphalt ends at ${grip.toFixed(0)}°.`
    + (c.motor.fitted < c.motor.diameter ? ` The motor is cut down to ${(c.motor.fitted * 1000).toFixed(0)} mm to fit the tyre.` : '');
}

/** What this rider will do on his own. */
function riderNote({ rider: { experience, awareness } }) {
  if (!awareness) return 'He does not look ahead, so he reacts to nothing, however experienced he is.';
  const has = skillsOf(experience), does = {
    grip: 'eases off on slippery ground', knees: 'bends his knees over bumps', hills: 'slows down for steep hills', hop: 'hops over small obstacles and holes',
  };
  const list = ['brakes to a safe speed for obstacles', ...has.map((k) => does[k])];
  return `Within ${awareness} m he ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]}. Shift overrides him.`;
}

export const GROUPS = [
  { title: null, items: [
    { type: 'seed', path: 'terrain.seed', label: 'Terrain seed' },
    { type: 'select', path: 'terrain.ground', label: 'Main ground', options: GROUNDS },
    range('terrain.patches', 'Patches of other ground: the kinds ticked below', 0, 0.6, 0.05, num('%', 100)),
    range('terrain.roughness', 'Roughness', 0, 1, 0.05, (v) => (v === 0 ? 'flat' : v.toFixed(2))),
    check('terrain.obstacles', 'Obstacles'),
    check('terrain.kerbs', 'Kerbs (the street changes level)'),
    check('terrain.potholes', 'Potholes'),
    check('terrain.overhead', 'Low signs and branches'),
    check('terrain.gravel', 'Gravel'),
    check('terrain.dirt', 'Dirt'),
    check('terrain.sand', 'Sand'),
    check('terrain.ice', 'Ice'),
    check('terrain.snow', 'Snow'),
    check('terrain.grass', 'Tall grass (harmless, but it hides things)'),
    check('terrain.water', 'Puddles'),
    { type: 'select', path: 'suspension.type', label: 'Suspension', options: SUSPENSIONS },
  ] },
  { title: 'Scenery and weather', items: [
    { type: 'select', path: 'scene.place', label: 'Place', options: PLACES, live: true },
    { type: 'select', path: 'scene.time', label: 'Time of day', options: TIMES, live: true },
    { type: 'select', path: 'scene.weather', label: 'Weather (rain takes grip away, and turns earth to mud)', options: WEATHERS },
  ] },
  { title: 'EUC', summary: describe, items: [
    range('euc.wheelInch', 'Wheel diameter over the tyre', 10, 26, 0.5, num('″', 1, 1)),
    { type: 'select', path: 'euc.tread', label: 'Tyre tread', options: Object.fromEntries(Object.entries(TREADS).map(([k, t]) => [k, t.name])) },
    range('euc.tyreInch', 'Tyre width: from 3″ a fat scooter tyre, from 4″ home-built', 1.75, 6, 0.25, num('″', 1, 2)),
    range('motor.diameter', 'Motor diameter', 0.16, 0.5, 0.01, num(' mm', 1000)),
    range('motor.power', 'Motor peak power', 500, 30000, 100, num(' kW', 0.001, 1), true),
    range('motor.batteryPower', 'Battery peak power', 500, 40000, 100, num(' kW', 0.001, 1), true),
    range('motor.voltage', 'Battery voltage', 40, 260, 1, num(' V'), true),
    range('motor.winding', 'Winding density (turns)', 0.4, 2, 0.01, num('%', 100), true),
    range('motor.maxCurrent', 'Motor current limit', 30, 450, 5, num(' A'), true),
    range('euc.mass', 'EUC mass', 10, 80, 1, num(' kg')),
    range('euc.bodyHeight', 'Body height above axle, suspension relieved', 0.25, 0.7, 0.01, num(' mm', 1000)),
    range('euc.pedalLength', 'Pedal length', 0.16, 0.4, 0.01, num(' mm', 1000)),
    range('euc.pedalHeight', 'Pedal height above ground, suspension relieved', 0.1, 0.35, 0.005, num(' mm', 1000)),
  ] },
  { title: 'Suspension and pads', items: [
    range('suspension.stiffness', 'Spring stiffness', 10000, 80000, 1000, num(' N/mm', 0.001), true),
    range('suspension.damping', 'Damping', 200, 5000, 100, num(' N·s/m'), true),
    range('suspension.travel', 'Travel', 0.04, 0.2, 0.01, num(' mm', 1000)),
    check('euc.pads', 'Front and rear pads'),
    range('euc.frontGap', 'Front pad distance from shin', 0, 0.15, 0.005, num(' mm', 1000)),
    range('euc.frontAngle', 'Front pad angle', 0, 0.52, 0.01, num('°', 57.296)),
    range('euc.rearGap', 'Rear pad distance from calf', 0, 0.08, 0.005, num(' mm', 1000)),
    check('euc.anklePad', 'Ankle pads (hook the feet to lift the wheel)'),
  ] },
  { title: 'Balance controller (PID and tilt sensor)', items: [
    range('pid.kp', 'P: stiffness', 500, 6000, 100, num(''), true),
    range('pid.ki', 'I: drift correction', 0, 6000, 100, num(''), true),
    range('pid.kd', 'D: damping', 0, 200, 5, num(''), true),
    range('sensor.settle', 'Accelerometer corrects the gyro over', 1, 10, 0.5, num(' s', 1, 1)),
  ] },
  { title: 'Motor electronics and pedal rise', items: [
    range('motor.resistance', 'Winding resistance', 0.05, 0.5, 0.01, num(' mΩ', 1000), true),
    range('motor.currentLag', 'Time to cancel back-EMF drag', 0, 0.06, 0.002, num(' ms', 1000), true),
    range('motor.riseSpeed', 'Pedals rise at speed', 0.3, 1, 0.05, num('% of limit', 100), true),
    range('motor.riseTorque', 'Pedals rise at torque', 0.3, 1, 0.05, num('% of available', 100), true),
  ] },
  { title: 'Rider', summary: riderNote, items: [
    range('rider.experience', 'Experience', 0, 1, 0.05, (v) => `${v < 0.25 ? 'novice' : v < 0.6 ? 'rider' : v < 0.9 ? 'skilled' : 'expert'}, ${(v * 100).toFixed(0)}%`, true),
    range('rider.awareness', 'Awareness: how far ahead he looks', 0, 60, 5, (v) => (v ? `${v} m` : 'not at all'), true),
    range('rider.mass', 'Rider mass', 45, 120, 1, num(' kg')),
    range('rider.height', 'Rider height', 1.5, 2, 0.01, num(' cm', 100)),
    range('rider.kneeBend', 'Knee bend when standing', 0, 0.35, 0.01, num('°', 57.296), true),
    range('rider.maxLean', 'Normal lean', 0.1, 0.45, 0.01, num('°', 57.296), true),
    check('rider.holdSpeed', 'Rider holds speed when no key is pressed'),
  ] },
  { title: 'Snow, grass, water and drag', items: [
    check('terrain.mixed', 'Mix them: ice under snow, mud under water'),
    range('terrain.snowDepth', 'Deepest snow', 0.02, 0.3, 0.01, num(' cm', 100)),
    range('terrain.grassHeight', 'Tallest grass', 0.1, 0.5, 0.05, num(' cm', 100)),
    range('terrain.waterDepth', 'Deepest puddle', 0.02, 0.1, 0.01, num(' cm', 100)),
    range('air.drag', 'Air drag', 0, 3, 0.1, num('×', 1, 1), true),
    range('terrain.viscosity', 'Thickness of snow, water, mud and sand', 0, 3, 0.1, num('×', 1, 1), true),
  ] },
  { title: 'Grip', items: [
    range('terrain.dirtMu', 'Dirt grip', 0.05, 0.9, 0.05, num('%', 100)),
    range('terrain.sandMu', 'Sand grip', 0.05, 0.9, 0.05, num('%', 100)),
    range('terrain.iceMu', 'Ice grip', 0.02, 0.4, 0.02, num('%', 100)),
    range('euc.grip', 'Leg grip on the shell', 0, 800, 25, num(' N')),
  ] },
];

const ITEMS = GROUPS.flatMap((g) => g.items);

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
