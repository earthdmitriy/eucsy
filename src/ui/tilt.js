/**
 * The phone as the control: how it is tilted says where the rider's chest should go. The browser works the tilt out of
 * the gyroscope and the accelerometer together; how it is moved up and down is read from the accelerometer alone.
 *
 * The phone is his body: turned like a steering wheel, it leans him by the same angle, right side down ahead, left side down back. The picture turns
 * the other way (see roll), so that its horizon stays level with the real one. Top edge away: he bends his knees.
 * Moving the phone adds to it, as if the rider's body hung on it: speeding up upwards presses him down, slowing down lifts him.
 * So a short lift of the phone is a crouch and a flick up, which is a jump. There is no jump of its own.
 * The lean counts from the real horizon. The pitch counts from the way the phone was held when the ride began, until the player sets it himself.
 */
const RAD = Math.PI / 180;
export const TILT = {
  still: 1.5 * RAD, far: 0.6,              // lean: ignored up to, at most m from standing
  flat: 0.15, steep: 0.4,                  // held flatter than this, the turn of a phone is noise; steeper, it is clear: how much of gravity lies in the screen
  lying: 35 * RAD, most: 50 * RAD,         // held further off level than this at the start: he lies down, and that is level; the picture turns at most
  calmly: 0.05,                            // s in which the picture follows
  calm: 3 * RAD, bend: 2.4,                // knees: the same
  low: 0.6, high: 0.4,                     // furthest down and up from standing, m
  heavy: 0.06, faint: 0.8,                 // up and down: m per m/s2; less than faint m/s2 is a trembling hand
  soft: 0.02, fade: 0.15,                  // s in which it is felt and in which it fades: a body needs longer than a hand
  dip: 0.6, hold: 0.25, rest: 0.9,         // the Jump button: bends his knees for at most, points up for, and no other jump within, s
  stale: 150,                              // ms without news: the phone lies still
  wait: 1500,                              // no news from the sensors for this long, ms: there are none
};

/** The way up, seen from the screen: x to its right, y to its top, z out of it. angle: how far the picture is turned, deg. */
export function upOnScreen({ beta, gamma }, angle = 0) {
  const b = beta * RAD, c = gamma * RAD, a = angle * RAD;
  const x = -Math.cos(b) * Math.sin(c), y = Math.sin(b), z = Math.cos(b) * Math.cos(c);
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a), z };
}

/** How clear the turn of a phone is that is held like that: 0 flat, 1 upright. */
export const clear = (up) => { const f = Math.max(0, Math.min(1, (Math.hypot(up.x, up.y) - TILT.flat) / (TILT.steep - TILT.flat))); return f * f * (3 - 2 * f); };
/** How far the phone is turned like a steering wheel, right side down, and how far its top edge is up, rad. Flat, the first is how far its right side hangs down. */
export const angles = (up) => {
  const f = clear(up), hang = -Math.asin(Math.max(-1, Math.min(1, up.x))), wheel = Math.atan2(-up.x, up.y);
  return { side: hang + (wheel - hang) * f, pitch: Math.atan2(up.y + (Math.hypot(up.x, up.y) * (up.y < 0 ? -1 : 1) - up.y) * f, up.z) };
};

const past = (v, dead) => Math.sign(v) * Math.max(0, Math.abs(v) - dead);
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where the chest should go, m from standing. from: the angles that are level and standing, now: the present ones, tall: how high his chest is when he stands, m. */
export function chestFor(now, from, tall = 1.3) {
  const lean = past(turn(now.side - from.side), TILT.still), most = Math.asin(Math.min(1, TILT.far / tall)), a = Math.max(-most, Math.min(most, lean)), y = past(turn(now.pitch - from.pitch), TILT.calm) * TILT.bend - tall * (1 - Math.cos(a));
  return { x: tall * Math.sin(a), y: Math.max(-TILT.low, Math.min(TILT.high, y)) };
}

/**
 * How the phone speeds up against gravity, m/s2: more than 0 is over-G, less than 0 is under-G. Browsers disagree on the sign
 * of the acceleration; gravity tells which one this is. rest: the slowly followed gravity, for phones that do not take it out themselves.
 */
export function liftOf({ acceleration: a, accelerationIncludingGravity: g }, rest) {
  const own = a?.x != null, still = own && g?.x != null ? { x: g.x - a.x, y: g.y - a.y, z: g.z - a.z } : rest, free = own ? a : g?.x != null && still && { x: g.x - still.x, y: g.y - still.y, z: g.z - still.z };
  const size = still ? Math.hypot(still.x, still.y, still.z) : 0;
  return free && size > 1 ? (free.x * still.x + free.y * still.y + free.z * still.z) / size : 0;
}

/** The lift he feels, one step on: a new push at once, the end of one more slowly. */
export function feel(lift, now, dt) {
  const fading = Math.abs(now) < Math.abs(lift) && now * lift >= -1;
  return lift + (now - lift) * Math.min(1, dt / (fading ? TILT.fade : TILT.soft));
}

/** What moving the phone adds to the height of the pointer, m. */
export const pressFor = (lift) => -past(lift, TILT.faint) * TILT.heavy;

/** Height of the pointer from tilt and movement together, m from standing. */
export const heightOf = (tilt, lift) => Math.max(-TILT.low, Math.min(TILT.high, tilt + pressFor(lift)));

/** The jump of the Jump button: he bends his knees, unless they are bent, and then the pointer flicks up. Times in s. */
export class Hop {
  constructor() { this.phase = null; this.t = 0; this.last = -Infinity; }
  start(t) { if (this.phase || t - this.last < TILT.rest) return; this.phase = 'dip'; this.t = this.last = t; }
  /** Height of the pointer, m from standing, or null when there is no jump. bent: how far his knees are bent, 0..1. */
  read(t, bent) {
    if (this.phase === 'dip' && ((bent > 0.85 && t - this.t > 0.2) || t - this.t > TILT.dip)) { this.phase = 'up'; this.t = t; }
    if (this.phase === 'up' && t - this.t > TILT.hold) { this.phase = null; this.last = t; }
    return this.phase === 'dip' ? -0.36 : this.phase ? TILT.high : null;
  }
}

/** Listens to the sensors while it is on. */
export class Tilt {
  constructor(onChange = () => {}) {
    this.on = false; this.from = null; this.pitch = null; this.last = null; this.rest = null; this.hop = new Hop(); this.lift = 0; this.felt = 0; // lift: m/s2 upwards, felt: when, ms; pitch: the neutral one, if the player set it
    this.turned = null; this.tilted = 0; this.onChange = onChange; // tilted: how far the picture is turned, rad
    this.look = (e) => { if (e.beta != null && e.gamma != null) this.last = { beta: e.beta, gamma: e.gamma }; };
    this.feel = (e) => {
      const g = e.accelerationIncludingGravity, now = performance.now(), k = 0.03, dt = Math.min(0.1, (now - this.felt) / 1000);
      this.lift = feel(this.lift, liftOf(e, this.rest), dt); this.felt = now;
      if (g?.x != null) this.rest = this.rest ? { x: this.rest.x + (g.x - this.rest.x) * k, y: this.rest.y + (g.y - this.rest.y) * k, z: this.rest.z + (g.z - this.rest.z) * k } : { x: g.x, y: g.y, z: g.z };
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
  center() { this.from = null; this.hop = new Hop(); }

  /** The pitch of the phone now is standing from here on, until the picture turns or it is set again. */
  setNeutral() { if (!this.on) return; this.pitch = angles(upOnScreen(this.last, this.turned ?? 0)).pitch; if (this.from) this.from.pitch = this.pitch; }

  jump() { this.hop.start(performance.now() / 1000); }

  /** What is level and standing, from the way the phone is held at the start. */
  #start(now) { this.from ??= { side: Math.abs(now.side) > TILT.lying ? now.side : 0, pitch: this.pitch ?? now.pitch }; return this.from; }

  /** How far the picture is to be turned against the phone, rad, right side up. dt: s since the last picture. */
  roll(dt) {
    let to = 0;
    if (this.on && this.last) { const up = upOnScreen(this.last, globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0), now = angles(up); to = Math.max(-TILT.most, Math.min(TILT.most, turn(now.side - this.#start(now).side))) * clear(up); }
    return (this.tilted += (to - this.tilted) * (1 - Math.exp(-dt / (this.on ? TILT.calmly : 0.2))));
  }

  /** Where the chest should go, m from standing. bent: how far the rider's knees are bent, 0..1; tall: how high his chest is when he stands, m. */
  read(bent, tall) {
    const angle = globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0;
    if (angle !== this.turned) { if (this.turned !== null) this.pitch = null; this.turned = angle; this.center(); } // the picture turned: start again from here
    const now = angles(upOnScreen(this.last, angle)), t = performance.now();
    const p = chestFor(now, this.#start(now), tall);
    p.y = this.hop.read(t / 1000, bent) ?? heightOf(p.y, t - this.felt < TILT.stale ? this.lift : 0);
    return p;
  }
}
