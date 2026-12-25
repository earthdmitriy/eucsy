import { mulberry } from './random.js';

const G = 9.81, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/**
 * A cheap motion sensor of the kind used on balancing boards. Estimates from typical data sheets, after calibration at switch-on.
 * gyroNoise, bias: rad/s; accNoise: m/s2; smooth: s, the chip's own low-pass; high: where it sits, as a share of the body's height over the axle.
 */
const CHIP = { gyroNoise: 0.001, bias: 0.0017, accNoise: 0.05, smooth: 0.001, high: 0.8 };
const SPIN = 0.02; // s over which the firmware works out the angular acceleration of the motor
const TRUST = 0.25; // how far from 1 g, as a share of it, the accelerometer is no longer believed at all

/**
 * Tilt as the controller believes it. A gyro measures how fast the body turns; adding that up gives the tilt, but small errors add up too.
 * An accelerometer cannot tell gravity from acceleration: it shows true "up" only on average, in a steady ride. So the gyro is
 * trusted from moment to moment and the accelerometer pulls it straight over `settle` seconds. It also subtracts
 * the acceleration it works out from the motor's angular speed, which is right as long as the tyre neither slides nor flies.
 * These three are all it has: gyro, accelerometer and motor speed. It knows neither its speed over the ground nor whether the tyre grips.
 * type: 'motor' is the real thing; 'plain' (no motor speed) and 'ideal' (the true tilt) are there to compare with, in tests.
 */
export class Imu {
  constructor({ type, settle }, body, height, comY) {
    Object.assign(this, { type, settle, body, ry: CHIP.high * height - comY, pitch: -body.a, rate: 0, gyro: 0, fx: 0, fy: G, v: null, last: null, trust: 0, own: 0 });
    this.noise = mulberry(77);
  }

  /** motor: angular speed of the rotor against the stator, rad/s, as the motor's own sensors see it. radius: of the wheel, m, a constant in the firmware. */
  read(dt, motor, radius) {
    const { body: B } = this;
    if (this.type === 'ideal') { this.pitch = -B.a; this.rate = -B.w; return; }
    const n = (size) => size * 3.46 * (this.noise() - 0.5); // even noise with this RMS
    // What the chip feels: its own acceleration minus gravity, turned into the frame of the body.
    const vx = B.vx - B.w * B.c * this.ry, vy = B.vy - B.w * B.s * this.ry, [px, py] = this.last ?? [vx, vy];
    this.last = [vx, vy];
    const ax = (vx - px) / dt, ay = (vy - py) / dt + G, f = Math.min(1, dt / (dt + CHIP.smooth));
    this.gyro += f * (-B.w + CHIP.bias + n(CHIP.gyroNoise) - this.gyro);
    this.fx += f * (B.c * ax + B.s * ay + n(CHIP.accNoise) - this.fx);
    this.fy += f * (-B.s * ax + B.c * ay + n(CHIP.accNoise) - this.fy);

    this.rate = this.gyro;
    this.pitch += this.gyro * dt;
    let x = this.fx, y = this.fy;
    this.trust = clamp(1 - Math.abs(Math.hypot(x, y) / G - 1) / TRUST, 0, 1); // in the air it feels nothing, over a bump too much
    if (this.type === 'motor') {
      const tread = motor * radius;
      this.v ??= tread;
      this.own = (tread - this.v) / SPIN; this.v += this.own * dt; // angular acceleration of the motor times the radius, m/s2
      x -= Math.cos(this.pitch) * this.own; y -= Math.sin(this.pitch) * this.own;
    }
    this.pitch += this.trust * (-Math.atan2(x, y) - this.pitch) * Math.min(1, dt / this.settle);
  }

  /** How far the belief is off, rad; positive: it thinks the nose is lower than it is. */
  get error() { return this.pitch + this.body.a; }
}
