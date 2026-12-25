const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const COAST = 14; // N·m resisting a dead wheel: magnets, bearings, and scraping on its side, which a side view cannot show
const KE = 1.26, KE_DIAMETER = 0.36; // V·s/rad of the standard winding on a motor of that diameter

/**
 * What the motor can do, from battery and winding.
 * winding: turns relative to the standard motor. More turns give more torque per amp and more
 * back-EMF, so a denser winding pulls harder and tops out sooner. Back-EMF grows with speed;
 * where it reaches battery voltage no current flows, and that is the natural speed limit.
 * A wider motor pushes on a longer arm and moves its magnets faster, which raises both alike.
 * Torque is also held back by power: at speed by what the motor can turn out, and everywhere by what the battery can supply, heat in the windings included.
 */
export function motorLimits({ voltage, winding, maxCurrent, resistance, diameter, fitted = diameter, power, batteryPower }, wheelRadius) {
  const k = KE * winding * fitted / KE_DIAMETER; // V per rad/s, and also N·m per A
  const r = resistance * winding ** 2;    // longer and thinner wire in the same slots
  const supply = 0.95 * batteryPower; // the controller and wiring lose a twentieth
  // The battery pays for the work and for the heat in the windings: k·w·i + r·i². Braking feeds the first part back.
  const fromBattery = (w) => (Math.sqrt((k * w) ** 2 + 4 * r * supply) - k * w) / (2 * r);
  const torqueAt = (w) => Math.min(k * clamp(Math.min((voltage - k * w) / r, fromBattery(w)), 0, maxCurrent), w > 0 ? power / Math.max(1, w) : Infinity);
  return {
    topSpeed: voltage / k * wheelRadius, peakTorque: torqueAt(0), drag: k * k / r, torqueAt,
    get watts() { let most = 0; for (let i = 1; i < 60; i++) { const w = voltage / k * i / 60; most = Math.max(most, w * torqueAt(w)); } return most; }, // the most it can put into the ride
  };
}

/**
 * Self-balancing controller and hub motor.
 * Input: body pitch (nose-down positive) and its rate, as an IMU would give them.
 * Output: torque between wheel and body, forward positive.
 */
export class Balancer {
  constructor(pid, motor) {
    Object.assign(this, { pid, motor, integral: 0, torque: 0, load: 0, demand: 0, setpoint: 0, saturated: 0, on: true, known: null, knownLever: 0, drag: 0, kick: 0, effort: 0, reason: null });
  }

  /** Cut the motor: no balancing, no drive. The wheel only coasts to a stop. */
  off() {
    this.on = false;
    this.torque = this.demand = this.load = this.setpoint = this.drag = this.kick = 0;
    this.reason = null;
  }

  /**
   * Back-EMF drag. The motor's own voltage opposes any change of speed between rotor and
   * stator. Firmware cancels it, but only for the speed it already knows about, which lags
   * by currentLag. Until it catches up, the rotor is dragged after the stator, so a swinging
   * lever rolls the wheel. Returns torque on the wheel, forward positive.
   * motorSpeed: wheel relative to axle. leverSpeed: the part of it caused by the axle turning.
   */
  backEmf(dt, motorSpeed, leverSpeed) {
    if (!this.on) return -Math.sign(motorSpeed) * Math.min(COAST, 15 * Math.abs(motorSpeed)); // eases to zero without chatter
    const { currentLag } = this.motor;
    const f = dt / (dt + currentLag);
    this.known ??= motorSpeed;
    this.known += f * (motorSpeed - this.known);
    this.knownLever += f * (leverSpeed - this.knownLever);
    const active = currentLag > 0 ? motorLimits(this.motor, 1).drag : 0;
    this.drag = -active * (motorSpeed - this.known);
    this.kick = -active * (leverSpeed - this.knownLever); // the lever's share, for display
    return this.drag;
  }

  /**
   * Pedal rise (tilt-back). Two triggers, whichever is stronger: speed close to the motor's
   * natural limit, and average drive torque close to what the motor can still give at this speed.
   */
  #pedalRise(dt, v, limits, drive) {
    const { riseSpeed, riseTorque, riseMax } = this.motor;
    // Short peaks over bumps and at launch are normal; a sustained one is a warning.
    this.effort += (this.torque * Math.sign(v || 1) / Math.max(1, drive) - this.effort) * Math.min(1, dt / 0.25);
    const bySpeed = clamp((Math.abs(v) / limits.topSpeed - riseSpeed) / 0.12, 0, 1);
    const byTorque = clamp((this.effort - riseTorque) / (1 - riseTorque + 1e-6) * 1.5, 0, 1);
    const rise = Math.max(bySpeed, byTorque);
    this.reason = rise < 0.05 ? null : bySpeed >= byTorque ? 'speed' : 'torque';
    const target = -Math.sign(v || 1) * rise * riseMax; // nose up when riding forward
    const rate = Math.abs(target) > Math.abs(this.setpoint) ? 0.3 : 0.12; // up briskly, down gently
    this.setpoint += clamp(target - this.setpoint, -rate * dt, rate * dt);
  }

  update(dt, pitch, pitchRate, wheelSpeed, wheelRadius) {
    const { kp, ki, kd } = this.pid;
    if (Math.abs(pitch) > 0.9) this.off(); // tilt cut-off, as on a real wheel
    if (!this.on) return 0;

    const v = wheelSpeed * wheelRadius;
    const limits = motorLimits(this.motor, wheelRadius);
    const drive = (dir) => limits.torqueAt(dir * wheelSpeed);
    this.#pedalRise(dt, v, limits, drive(Math.sign(v || 1)));

    const e = pitch - this.setpoint;
    const want = kp * e + ki * this.integral + kd * pitchRate;
    const out = clamp(want, -drive(-1), drive(1));
    if (out === want) this.integral = clamp(this.integral + e * dt, -0.06, 0.06); // no wind-up
    this.saturated = out === want ? Math.max(0, this.saturated - dt) : Math.min(0.5, this.saturated + dt * 4);
    this.demand = want;
    this.torque = out;
    this.load = clamp(Math.max(Math.abs(v) / limits.topSpeed, Math.abs(out) / Math.max(1, drive(Math.sign(out)))), 0, 1);
    return out;
  }
}
