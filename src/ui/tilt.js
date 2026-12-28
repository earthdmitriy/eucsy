/**
 * The phone as the control: how it is tilted says where the rider's chest should go. The browser works the tilt out of
 * the gyroscope and the accelerometer together; a shove upwards is read from the accelerometer alone.
 *
 * Right side down: ahead. Left side down: back. Top edge away: he bends his knees. A quick jerk back, or a shove up: jump.
 * All of it counts from the way the phone was held when the ride began.
 */
const RAD = Math.PI / 180;
export const TILT = {
  still: 1.5 * RAD, lean: 1.1, far: 0.6,   // sideways: ignored up to, m per rad, at most m
  calm: 5 * RAD, bend: 1.2, low: 0.36,     // knees: the same; high: how far above his chest a jerk back can point
  high: 0.4, shove: 8, hold: 0.25,         // shove: m/s2 upwards that makes a jump, hold: for how long, s
  jerk: 100 * RAD, over: 3 * RAD, span: 60, // jerk back: rad/s, measured over span ms, and going past standing by this much
  wait: 1500,                              // no news from the sensors for this long, ms: there are none
};

/** The way up, seen from the screen: x to its right, y to its top, z out of it. angle: how far the picture is turned, deg. */
export function upOnScreen({ beta, gamma }, angle = 0) {
  const b = beta * RAD, c = gamma * RAD, a = angle * RAD;
  const x = -Math.cos(b) * Math.sin(c), y = Math.sin(b), z = Math.cos(b) * Math.cos(c);
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a), z };
}

/** Sideways and forward tilt of the phone, rad. Works held flat as well as upright. */
export const angles = (up) => ({ side: -Math.asin(Math.max(-1, Math.min(1, up.x))), pitch: Math.atan2(up.y, up.z) });

const past = (v, dead) => Math.sign(v) * Math.max(0, Math.abs(v) - dead);
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where the chest should go, m from standing. from: the angles at the start, now: the present ones. */
export function chestFor(now, from) {
  const x = past(now.side - from.side, TILT.still) * TILT.lean, y = past(turn(now.pitch - from.pitch), TILT.calm) * TILT.bend;
  return { x: Math.max(-TILT.far, Math.min(TILT.far, x)), y: Math.max(-TILT.low, Math.min(TILT.high, y)) };
}

/** Is this a jerk back? trail: the last pitches from standing, [{ t, pitch }], t in ms, the newest last. */
export function jerked(trail) {
  const b = trail.at(-1), a = trail.find((p) => b.t - p.t <= TILT.span * 1.5);
  return !!a && b.t - a.t >= TILT.span / 2 && b.pitch > TILT.over && (b.pitch - a.pitch) / (b.t - a.t) * 1000 > TILT.jerk;
}

/** How hard the phone is shoved upwards, m/s2. Browsers disagree on the sign of the acceleration; gravity tells which one this is. */
export function shoveUp({ acceleration: a, accelerationIncludingGravity: g }, orientation) {
  if (a?.x == null || g?.x == null || !orientation) return 0;
  const u = upOnScreen(orientation), dot = (p) => p.x * u.x + p.y * u.y + p.z * u.z;
  return dot(a) * Math.sign(dot({ x: g.x - a.x, y: g.y - a.y, z: g.z - a.z }));
}

/** Listens to the sensors while it is on. */
export class Tilt {
  constructor(onChange = () => {}) {
    this.on = false; this.from = null; this.last = null; this.jumpUntil = 0; this.trail = []; this.turned = null; this.onChange = onChange;
    this.look = (e) => { if (e.beta != null && e.gamma != null) this.last = { beta: e.beta, gamma: e.gamma }; };
    this.feel = (e) => { if (shoveUp(e, this.last) > TILT.shove) this.jumpUntil = performance.now() + TILT.hold * 1000; };
    this.wake = () => { if (this.on && document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { if (this.on) this.lock = l; else l.release(); }, () => {}); };
  }

  /** Call it from a tap: some phones ask the player for leave. Returns null, or why it does not work: 'secure', 'denied', 'none'. */
  async start() {
    if (!globalThis.isSecureContext) return 'secure';
    if (!globalThis.DeviceOrientationEvent) return 'none';
    try {
      const asked = [globalThis.DeviceOrientationEvent, globalThis.DeviceMotionEvent].filter((E) => E?.requestPermission).map((E) => E.requestPermission());
      if ((await Promise.all(asked)).some((r) => r !== 'granted')) return 'denied';
    } catch { return 'denied'; }
    this.last = null; this.center();
    addEventListener('deviceorientation', this.look); addEventListener('devicemotion', this.feel);
    for (const t0 = performance.now(); !this.last;) {
      if (performance.now() - t0 > TILT.wait) { this.stop(); return 'none'; }
      await new Promise((go) => setTimeout(go, 50));
    }
    this.on = true; document.addEventListener('visibilitychange', this.wake); this.wake(); // nobody touches the screen: keep it lit
    this.onChange();
    return null;
  }

  stop() {
    this.on = false; this.last = null;
    removeEventListener('deviceorientation', this.look); removeEventListener('devicemotion', this.feel); document.removeEventListener('visibilitychange', this.wake);
    this.lock?.release(); this.lock = null; this.onChange();
  }

  /** The way he holds it now is standing. */
  center() { this.from = null; this.jumpUntil = 0; this.trail = []; }

  /** Where the chest should go, m from standing. */
  read() {
    const angle = globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0;
    if (angle !== this.turned) { this.turned = angle; this.center(); } // the picture turned: start again from here
    const now = angles(upOnScreen(this.last, angle)), p = chestFor(now, this.from ??= now), t = performance.now();
    this.trail = this.trail.filter((q) => t - q.t < TILT.span * 2); this.trail.push({ t, pitch: turn(now.pitch - this.from.pitch) });
    if (jerked(this.trail)) this.jumpUntil = t + TILT.hold * 1000;
    if (t < this.jumpUntil) p.y = TILT.high;
    return p;
  }
}
