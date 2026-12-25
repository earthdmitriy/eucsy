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
  city: { name: 'City: 14″ commuter, no suspension or pads', set: wheel([14, 16, 0.32, 0.15, 0.22, 2.5, 'road'], false, [0.25, 2000, 5000, 67, 1.1, 140, 0.55, 0.6], ['rigid', base.suspension.travel, base.suspension.stiffness, base.suspension.damping]) },
  cityPlus: { name: 'City+: 15″, compact but powerful', set: wheel([15, 30, 0.36, 0.2, 0.27, 2.5, 'mixed'], true, [0.28, 6000, 10000, 101, 0.67, 300, 0.7, 0.75], ['linear', 0.08, 38000, 1800]) },
  offroad: { name: 'Offroad: 16″, long travel, steep climbs', set: wheel([16, 40, 0.5, 0.24, 0.32, 3, 'offroad'], true, [0.3, 10000, 15000, 134, 1.17, 250, 0.7, 0.75], ['linear', 0.13, 27000, 1800]) },
  road: { name: 'Road: 18″, 150 km/h free spin', set: wheel([18, 50, 0.52, 0.2, 0.32, 3, 'road'], true, [0.34, 20000, 25000, 168, 0.775, 330, 0.7, 0.75], ['linear', 0.09, 38000, 2400]) },
};

export const applyPreset = (cfg, key) => { for (const [path, v] of Object.entries(PRESETS[key].set)) set(cfg, path, v); return cfg; };

/** Which preset the setup matches exactly, or '' for a custom wheel. */
export const currentPreset = (cfg) => Object.keys(PRESETS).find((k) => Object.entries(PRESETS[k].set).every(([p, v]) => get(cfg, p) === v)) ?? '';
