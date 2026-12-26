import { Simulator } from '../src/sim/simulator.js';

export const FLAT = { terrain: { roughness: 0 } };

/** Runs a ride. script(t, sim) returns input overrides; watch(sim) sees every step. Stops on a fall. */
export function ride(overrides, seconds, script = () => ({}), watch = () => {}) {
  const sim = new Simulator(overrides);
  while (sim.t < seconds && !sim.fallen) {
    Object.assign(sim.input, { lean: 0, hard: false, careful: false, crouch: 0, extend: false, swing: 0 }, script(sim.t, sim));
    sim.step();
    watch(sim);
  }
  return sim;
}

/** Puts a low bump on flat ground at x = 20 m. */
export function addBump(sim, height = 0.04) {
  const { X, Y } = sim.terrain.chunk(0), i = X.findIndex((x) => x >= 20);
  X.splice(i, 0, 19.8, 19.84, 19.9, 19.94);
  Y.splice(i, 0, 0, height, height, 0);
}
