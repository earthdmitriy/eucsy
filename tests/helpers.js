import { Simulator } from '../src/sim/simulator.js';

export const FLAT = { terrain: { roughness: 0 } };

/** Page step, and the step of ride tests other than euc.test.js. */
export const PAGE_DT = 0.001;
/** Default step of euc.test.js. */
export const EUC_DT = 0.005;

/** Simulation step from --dt, --dt=… or EUCSY_DT. node --test does not put --dt on process.argv, so the runner sets the env. */
function readDt() {
  const argv = process.argv;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dt' && argv[i + 1] != null) return Number(argv[i + 1]);
    if (argv[i].startsWith('--dt=')) return Number(argv[i].slice(5));
  }
  if (process.env.EUCSY_DT) return Number(process.env.EUCSY_DT);
  return argv.some((a) => String(a).replaceAll('\\', '/').includes('euc.test')) ? EUC_DT : PAGE_DT;
}

export const DT = readDt();
if (!(DT > 0)) throw new Error(`bad dt ${DT}`);

/** Puts the test step on a setup. Full configs from defaults() still carry the page step. */
export function withDt(over = {}) {
  return { ...over, dt: DT };
}

/** A simulator at the test step. */
export function sim(over, at) {
  return new Simulator(over == null ? { dt: DT } : withDt(over), at);
}

/** Runs a ride. script(t, sim) returns input overrides; watch(sim) sees every step. Stops on a fall. */
export function ride(overrides, seconds, script = () => ({}), watch = () => {}) {
  const s = sim(overrides);
  while (s.t < seconds && !s.fallen) {
    Object.assign(s.input, { lean: 0, hard: false, careful: false, crouch: 0, extend: false, swing: 0 }, script(s.t, s));
    s.step();
    watch(s);
  }
  return s;
}

/** How many steps make `seconds` at this simulator's step. */
export const stepsOf = (s, seconds) => Math.max(1, Math.round(seconds / s.cfg.dt));

/** Advances `seconds` of sim time. Keeps going after a fall. */
export function advance(s, seconds) {
  for (let i = 0, n = stepsOf(s, seconds); i < n; i++) s.step();
}

/** True on the first step and then every `seconds`. */
export function every(s, seconds) {
  return s.steps % stepsOf(s, seconds) === 0;
}

/** Puts a low bump on flat ground at x = 20 m. */
export function addBump(sim, height = 0.04) {
  const { X, Y } = sim.terrain.chunk(0), i = X.findIndex((x) => x >= 20);
  X.splice(i, 0, 19.8, 19.84, 19.9, 19.94);
  Y.splice(i, 0, 0, height, height, 0);
}
