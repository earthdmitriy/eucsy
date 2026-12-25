/**
 * Does a turning axle disturb balancing? Rides the same rough terrain with each suspension,
 * with the motor cancelling back-EMF drag at once (lag 0) or late. The sensor is always on the body.
 * Usage: node scripts/pid-noise.js [roughness] [seconds]
 *   wobble  RMS turning rate of the body, deg/s      axle   RMS axle angle inside the shell, deg
 *   kick    RMS torque the lever puts on the wheel   surge  RMS wheel fore-aft acceleration, 1-20 Hz, m/s2
 */
import { SUSPENSIONS } from '../src/sim/config.js';
import { Simulator } from '../src/sim/simulator.js';

const SEEDS = 'abcdefghij';

export function measure(type, currentLag, { roughness = 0.4, seconds = 20, speed = 5, seeds = SEEDS, motor = {}, pid = {} } = {}) {
  const sum = { wobble: 0, axle: 0, kick: 0, surge: 0 };
  let n = 0, falls = 0;
  for (const seed of seeds) {
    const s = new Simulator({ terrain: { seed, roughness }, suspension: { type }, motor: { currentLag, ...motor }, pid });
    let fast = 0, slow = 0;
    while (s.t < seconds && !s.fallen) {
      s.input.lean = s.speed < speed && s.t < 4 ? 1 : 0;
      s.input.crouch = 0.4;
      const v = s.wheel.vx;
      s.step();
      const a = (s.wheel.vx - v) / s.cfg.dt;
      fast += (a - fast) * 0.118; slow += (a - slow) * 0.0063;
      if (s.wheel.x < 30) continue;
      n++;
      sum.wobble += (s.chassis.w * 57.3) ** 2; sum.axle += (s.suspension.axleAngle * 57.3) ** 2;
      sum.kick += s.balancer.kick ** 2; sum.surge += (fast - slow) ** 2;
    }
    if (s.fallen) falls++;
  }
  return { ...Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.sqrt(v / Math.max(1, n))])), falls };
}

if (process.argv[1]?.endsWith('pid-noise.js')) {
  const roughness = +(process.argv[2] ?? 0.4), seconds = +(process.argv[3] ?? 20);
  console.log(`roughness ${roughness}, ${SEEDS.length} terrains, ${seconds} s each, 18 km/h\n`);
  console.log('suspension  lag ms  wobble   axle   kick  surge  falls');
  for (const type of Object.keys(SUSPENSIONS)) for (const lag of [0, 0.01, 0.04]) {
    const r = measure(type, lag, { roughness, seconds });
    console.log(`${type.padEnd(11)} ${String(lag * 1000).padStart(6)}  ${['wobble', 'axle', 'kick', 'surge'].map((k) => r[k].toFixed(1).padStart(6)).join(' ')} ${String(r.falls).padStart(4)}/${SEEDS.length}`);
  }
}
