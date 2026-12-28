/**
 * The phone as the control: how it is tilted says where the rider's chest should go. The browser works the tilt out of
 * the gyroscope and the accelerometer together; a shove upwards is read from the accelerometer alone.
 *
 * Right side down: ahead. Left side down: back. Top edge away: he bends his knees. A shake or a quick jerk back: jump.
 * Sideways counts from the way the phone was held when the ride began. So does the pitch, until the player sets it himself.
 */
const RAD = Math.PI / 180;
export const TILT = {
  still: 1.5 * RAD, lean: 2.2, far: 0.6,   // sideways: ignored up to, m per rad, at most m
  calm: 3 * RAD, bend: 2.4, low: 0.36,     // knees: the same; high: how far above his chest a jerk back can point
  high: 0.4, up: 3, any: 6,                // shake: m/s2 upwards, or in any direction, that makes a jump
  dip: 0.6,  hold: 0.25, rest: 0.9,        // jump: bends his knees for at most, points up for, and no other jump within, s
  jerk: 80 * RAD, over: 4 * RAD, span: 60, // jerk back: rad/s, measured over span ms, and going past standing by this much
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

/**
 * How the phone is shaken, m/s2: up is the part against gravity, any the whole of it. Browsers disagree on the sign of the
 * acceleration; gravity tells which one this is. rest: the slowly followed gravity, for phones that do not take it out themselves.
 */
export function shake({ acceleration: a, accelerationIncludingGravity: g }, rest) {
  if (g?.x == null && a?.x == null) return { up: 0, any: 0 };
  const still = a?.x != null && g?.x != null ? { x: g.x - a.x, y: g.y - a.y, z: g.z - a.z } : rest, free = a?.x != null ? a : still && { x: g.x - still.x, y: g.y - still.y, z: g.z - still.z };
  if (!free) return { up: 0, any: 0 };
  const size = still ? Math.hypot(still.x, still.y, still.z) : 0;
  return { up: size > 1 ? (free.x * still.x + free.y * still.y + free.z * still.z) / size : 0, any: Math.hypot(free.x, free.y, free.z) };
}

/** A jump made for the player: he bends his knees, unless they are bent, and then the pointer flicks up. Times in s. */
export class Hop {
  constructor() { this.phase = null; this.t = 0; this.last = -Infinity; }
  start(t) { if (this.phase || t - this.last < TILT.rest) return; this.phase = 'dip'; this.t = this.last = t; }
  /** Height of the pointer, m from standing, or null when there is no jump. bent: how far his knees are bent, 0..1. */
  read(t, bent) {
    if (this.phase === 'dip' && ((bent > 0.85 && t - this.t > 0.2) || t - this.t > TILT.dip)) { this.phase = 'up'; this.t = t; }
    if (this.phase === 'up' && t - this.t > TILT.hold) { this.phase = null; this.last = t; }
    return this.phase === 'dip' ? -TILT.low : this.phase ? TILT.high : null;
  }
}

/** Listens to the sensors while it is on. */
export class Tilt {
  constructor(onChange = () => {}) {
    this.on = false; this.from = null; this.pitch = null; this.last = null; this.rest = null; this.hop = new Hop(); this.trail = []; // pitch: the neutral one, if the player set it
    this.turned = null; this.onChange = onChange;
    this.look = (e) => { if (e.beta != null && e.gamma != null) this.last = { beta: e.beta, gamma: e.gamma }; };
    this.feel = (e) => {
      const q = shake(e, this.rest), g = e.accelerationIncludingGravity, k = 0.08;
      if (g?.x != null) this.rest = this.rest ? { x: this.rest.x + (g.x - this.rest.x) * k, y: this.rest.y + (g.y - this.rest.y) * k, z: this.rest.z + (g.z - this.rest.z) * k } : { x: g.x, y: g.y, z: g.z };
      if (q.up > TILT.up || q.any > TILT.any) this.jump();
    };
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
    this.on = false; this.last = this.rest = this.pitch = null;
    removeEventListener('deviceorientation', this.look); removeEventListener('devicemotion', this.feel); document.removeEventListener('visibilitychange', this.wake);
    this.lock?.release(); this.lock = null; this.onChange();
  }

  /** The way he holds it now is standing. */
  center() { this.from = null; this.hop = new Hop(); this.trail = []; }

  /** The pitch of the phone now is standing from here on, until the picture turns or it is set again. */
  setNeutral() { if (!this.on) return; this.pitch = angles(upOnScreen(this.last, this.turned ?? 0)).pitch; if (this.from) this.from.pitch = this.pitch; this.trail = []; }

  jump() { this.hop.start(performance.now() / 1000); }

  /** Where the chest should go, m from standing. bent: how far the rider's knees are bent, 0..1. */
  read(bent) {
    const angle = globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0;
    if (angle !== this.turned) { if (this.turned !== null) this.pitch = null; this.turned = angle; this.center(); } // the picture turned: start again from here
    const now = angles(upOnScreen(this.last, angle)), t = performance.now();
    this.from ??= { side: now.side, pitch: this.pitch ?? now.pitch };
    const p = chestFor(now, this.from);
    this.trail = this.trail.filter((q) => t - q.t < TILT.span * 2); this.trail.push({ t, pitch: turn(now.pitch - this.from.pitch) });
    if (jerked(this.trail)) this.jump();
    p.y = this.hop.read(t / 1000, bent) ?? p.y;
    return p;
  }
}
