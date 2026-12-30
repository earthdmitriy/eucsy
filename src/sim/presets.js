import { defaults } from './config.js';

/** Reads or writes one setting by its path, such as 'euc.mass'. */
export const get = (cfg, path) => path.split('.').reduce((o, k) => o[k], cfg);
export const set = (cfg, path, v) => {
  const [a, b] = path.split('.');
  cfg[a][b] = v;
  return cfg;
};

/**
 * Ready-made wheels. Each sets everything that belongs to the wheel and leaves terrain, rider and
 * controller gains alone. Free-spin speeds and torque follow from the parts.
 */
const wheel = (euc, pads, motor, suspension) => ({
  'euc.pedalLength': euc[4], 'euc.pads': pads, 'euc.anklePad': pads,
  'euc.wheelInch': euc[0], 'euc.tyreInch': euc[5], 'euc.tread': euc[6], 'euc.mass': euc[1], 'euc.bodyHeight': euc[2], 'euc.pedalHeight': euc[3],
  'motor.diameter': motor[0], 'motor.power': motor[1], 'motor.batteryPower': motor[2], 'motor.voltage': motor[3], 'motor.winding': motor[4], 'motor.maxCurrent': motor[5], 'motor.riseSpeed': motor[6], 'motor.riseTorque': motor[7],
  'suspension.type': suspension[0], 'suspension.travel': suspension[1], 'suspension.stiffness': suspension[2], 'suspension.damping': suspension[3],
});
const base = defaults();
export const PRESETS = {
  city: { set: wheel([14, 16, 0.32, 0.15, 0.22, 2.5, 'road'], false, [0.25, 2000, 5000, 67, 1.1, 140, 0.55, 0.6], ['rigid', base.suspension.travel, base.suspension.stiffness, base.suspension.damping]) },
  cityPlus: { set: wheel([15, 30, 0.36, 0.2, 0.27, 2.5, 'mixed'], true, [0.28, 6000, 10000, 101, 0.67, 300, 0.7, 0.75], ['linear', 0.08, 38000, 1800]) },
  offroad: { set: wheel([16, 40, 0.5, 0.24, 0.32, 3, 'offroad'], true, [0.3, 10000, 15000, 134, 1.17, 250, 0.7, 0.75], ['linear', 0.13, 27000, 1800]) },
  road: { set: wheel([18, 50, 0.52, 0.2, 0.32, 3, 'road'], true, [0.34, 20000, 25000, 168, 0.775, 330, 0.7, 0.75], ['linear', 0.09, 38000, 2400]) },
};

export const applyPreset = (cfg, key) => { for (const [path, v] of Object.entries(PRESETS[key].set)) set(cfg, path, v); return cfg; };

/** Which preset the setup matches exactly, or '' for a custom wheel. */
export const currentPreset = (cfg) => Object.keys(PRESETS).find((k) => Object.entries(PRESETS[k].set).every(([p, v]) => get(cfg, p) === v)) ?? '';

/**
 * Ready-made riders: height, m, weight, kg, muscle and sex. bob: the average one, who rides the missions. wheels: the only ones offered to him.
 * How to make another one: specs/004-visuals/characters.md.
 */
const rider = (height, mass, muscle, sex) => ({ 'rider.height': height, 'rider.mass': mass, 'rider.muscle': muscle, 'rider.sex': sex, 'rider.own': false });
export const RIDERS = {
  bob: { set: rider(base.rider.height, base.rider.mass, base.rider.muscle, base.rider.sex) },
  max: { set: rider(1.95, 115, 1.45, 'man') },
  boris: { set: rider(1.76, 110, 0.25, 'man') },
  lena: { set: rider(1.6, 45, 0.35, 'woman'), wheels: ['city', 'cityPlus'] },
};

/** Puts a ready-made rider on the wheel. If that wheel is not for him, or a home-made one is heavier than his, he gets the last one of his own. */
export function applyRider(cfg, key) {
  const { set: values, wheels } = RIDERS[key], now = currentPreset(cfg);
  for (const [path, v] of Object.entries(values)) set(cfg, path, v);
  const last = wheels && PRESETS[wheels.at(-1)].set['euc.mass'];
  return wheels && (now ? !wheels.includes(now) : cfg.euc.mass > last) ? applyPreset(cfg, wheels.at(-1)) : cfg;
}

/** Which ready-made rider this is exactly, or '' for one of the player's own: chosen as such, or with other numbers than theirs. */
export const currentRider = (cfg) => Object.keys(RIDERS).find((k) => Object.entries(RIDERS[k].set).every(([p, v]) => get(cfg, p) === v)) ?? '';
