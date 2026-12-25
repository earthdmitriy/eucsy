/** All tunable parameters, SI units. UI and tests start from defaults() and override. */

/**
 * thick: drag of soft ground, N per m/s. soft: how deep a standing wheel settles, m, with the reference tyre and load.
 * grain: stones or roots: how high they are and how far apart, m. wet: what is left of the grip in the rain. hard: a slick tyre is at home here.
 * muddy: rain turns parts of it into mud.
 */
export const SURFACES = {
  road: { name: 'road', mu: 0.95, roll: 0.012, wet: 0.6 / 0.95, hard: true },
  gravel: { name: 'gravel', mu: 0.55, roll: 0.025, wet: 0.9, grain: { high: 0.018, long: 0.08 } },
  trail: { name: 'trail', mu: 0.65, roll: 0.02, wet: 0.65, grain: { high: 0.014, long: 0.3 }, muddy: true },
  meadow: { name: 'meadow', mu: 0.5, roll: 0.03, wet: 0.7, soft: 0.012, grain: { high: 0.016, long: 0.35 }, muddy: true },
  stone: { name: 'rock', mu: 1, roll: 0.014, wet: 0.65, hard: true, grain: { high: 0.02, long: 0.3 } },
  beach: { name: 'damp sand', mu: 0.4, roll: 0.04, thick: 4, soft: 0.035 },
  dirt: { name: 'dirt', mu: 0.4, roll: 0.035, wet: 0.8 },
  sand: { name: 'sand', mu: 0.25, roll: 0.05, thick: 6, soft: 0.08 },
  slush: { name: 'mud', mu: 0.3, roll: 0.03, thick: 9, soft: 0.04 }, // the top of wet earth, not a pit
  ice: { name: 'ice', mu: 0.08, roll: 0.008 },
  mud: { name: 'mud', mu: 0.22, roll: 0.03, thick: 18, soft: 0.08 }, // dirt under water
};

/** What the ground is made of where nothing else lies. */
export const GROUNDS = {
  road: 'Asphalt', gravel: 'Gravel road', trail: 'Forest trail: packed earth and roots', meadow: 'Meadow: short grass on soil', stone: 'Bare rock', beach: 'Beach: damp sand',
};

/** Tread patterns: what they do to the grip on hard ground, on loose ground (dirt, sand, mud, snow, grass) and on ice, and the extra rolling resistance of the knobs. */
export const TREADS = {
  road: { name: 'Road: slick, best on asphalt', hard: 1.05, soft: 0.75, ice: 0.9, roll: 0 },
  mixed: { name: 'Mixed: a bit of everything', hard: 1, soft: 1, ice: 1, roll: 0.002 },
  offroad: { name: 'Off-road: knobs for loose ground', hard: 0.94, soft: 1.3, ice: 1.1, roll: 0.008 },
};

/**
 * Soft ground gives way under the wheel. A slow or standing wheel settles, a spinning or locked one digs itself in,
 * and a rolling one keeps climbing out onto fresh ground. The deeper it is, the more it has to push uphill out of its own hole.
 * load, radius: N and m for which `soft` is given; pass: speed at which the ground has only half the time to give way, m/s;
 * dig: m of depth per m of sliding; out, firm: m it rolls to climb out, on soft and on firm ground; most: deepest, as a share of the radius.
 */
export const SINK = { load: 1150, radius: 0.2, pass: 1.5, dig: 0.06, creep: 0.3, out: 0.8, firm: 0.3, most: 0.6, hold: 0.5 };

/** Next depth of the wheel, m. slip: speed of the tread against the ground, m/s. */
export function sinkStep(z, dt, { soft = 0, load, radius, wide, v, slip }) {
  const settled = soft * load / SINK.load / (wide * radius / SINK.radius), run = settled / (1 + (v / SINK.pass) ** 2);
  let rate = z > run ? -(z - run) * v / (soft ? SINK.out : SINK.firm) : (run - z) * (v / SINK.out + 2);
  if (soft) rate += SINK.dig * Math.max(0, slip - SINK.creep) * settled / 0.08;
  return Math.min(SINK.most * radius, Math.max(0, z + rate * dt));
}
/** Drag of a wheel sunk z m deep, N. */
export const sinkForce = (z, radius, load) => SINK.hold * load * Math.sqrt(z / (2 * radius));

/**
 * What can lie on top of a surface. The tyre sinks through it to the ground and has to push it aside:
 * force per area of tyre front = firm + thick * v + dense * v², in N/m2.
 * Water is thin, so it only bites at speed. Snow must also be crushed, which takes force even at a crawl.
 */
export const COVERS = {
  snow: { name: 'snow', firm: 5000, thick: 700, dense: 220, mu: 0.3 },
  water: { name: 'water', firm: 0, thick: 60, dense: 420, mu: 1 },
  grass: { name: 'grass', firm: 900, thick: 120, dense: 10, mu: 0.65 }, // tall grass: harmless in itself, but it hides things
};
export const TYRE = { width: 0.08, inch: 2.5, kilos: 1.2 }; // m of front in snow and water, for the reference tyre of 2.5 inches; kg per inch of width on a 16 inch wheel

/** Drag in N on a tyre moving at v m/s, sunk `depth` m into a cover, on ground that is itself thick (N per m/s).
 * wide: tyre width relative to the reference. A wide tyre ploughs more snow and water, but sinks less into sand and mud. */
export function wadeForce(surface, cover, depth, v, viscosity = 1, wide = 1) {
  const s = Math.abs(v), c = cover && COVERS[cover];
  return viscosity * ((surface.thick ?? 0) * s / wide + (c ? TYRE.width * wide * depth * (c.firm * Math.min(1, s / 0.3) + c.thick * s + c.dense * s * s) : 0));
}

export const SUSPENSIONS = {
  rigid: 'Rigid',
  linear: 'Linear sliders',
  trailing: 'Trailing lever (axle turns)',
  leading: 'Leading lever (axle turns)',
  fourbar: 'Four-bar lever (axle stays level)',
};

/** Where and when the ride takes place. Only rain changes the physics; lying snow and puddles are terrain settings. */
export const PLACES = { hills: 'Open hills', park: 'Park', suburb: 'Suburb', city: 'City', works: 'City with road works', mountains: 'Mountains', forest: 'Forest' };
export const WEATHERS = { clear: 'Clear', clouds: 'Cloudy', rain: 'Rain', snowfall: 'Snowfall', fog: 'Fog' };
export const TIMES = { day: 'Day', sunset: 'Sunset', night: 'Night' };


export function defaults() {
  return {
    dt: 0.001,
    scene: { place: 'hills', weather: 'clear', time: 'day' },
    terrain: { seed: 'euc', roughness: 0.3, obstacles: true, dirt: false, sand: false, kerbs: false, potholes: false, overhead: false, ice: false, snow: false, water: false, grass: false, gravel: false, mixed: true,
      dirtMu: SURFACES.dirt.mu, sandMu: SURFACES.sand.mu, iceMu: SURFACES.ice.mu, snowDepth: 0.2, waterDepth: 0.1, grassHeight: 0.25, viscosity: 1, flatStart: 25, ground: 'road', patches: 0.3, track: null },
    wheel: {}, // worked out by derive()
    // Wheel in inches over the tyre; mass is the whole EUC; both heights are with the suspension relieved,
    // the body measured above the axle and the pedals above the ground.
    euc: { wheelInch: 20, tyreInch: 2.5, tread: 'mixed', mass: 38, bodyHeight: 0.49, pedalHeight: 0.19, pedalLength: 0.32, pads: true, frontGap: 0.09, frontAngle: 0.3, rearGap: 0.03, anklePad: true, grip: 350 },
    suspension: { type: 'linear', travel: 0.1, stiffness: 32000, damping: 1800 },
    motor: { diameter: 0.36, power: 12000, batteryPower: 15000, voltage: 126, winding: 1, maxCurrent: 220, resistance: 0.16, currentLag: 0.01, riseSpeed: 0.7, riseTorque: 0.75, riseMax: 0.16 },
    pid: { kp: 3500, ki: 1500, kd: 110 },
    sensor: { type: 'motor', settle: 4 },
    air: { drag: 1 }, // shape factor of rider and shell; the area follows from build and posture
    rider: { mass: 75, height: 1.78, kneeBend: 0.125, maxLean: 0.28, hardLean: 0.48, holdSpeed: true, experience: 0.5, awareness: 20, armSpeed: 16, armTorque: 55 },
  };
}

/**
 * Works out the parts of the EUC from its headline figures and writes them into cfg.
 * Chassis coordinates have their origin at the axle position at 30% sag.
 */
export function derive(cfg) {
  const { euc: E, wheel: W, suspension: S, motor: M } = cfg;
  cfg.terrain.rain = cfg.scene.weather === 'rain';
  cfg.terrain.tread = TREADS[E.tread] ?? TREADS.mixed;
  const R = W.radius = E.wheelInch * 0.0254 / 2;
  const wide = W.wide = E.tyreInch / TYRE.inch;
  M.fitted = Math.min(M.diameter, 2 * R - 2 * Math.max(0.035, 0.014 * E.tyreInch)); // room for the tyre around the motor
  const drop = S.type === 'rigid' ? 0 : 0.3 * S.travel; // how far the body sinks from relieved to sag

  // Motor and tyre are a bit over a third of the mass. Tyre near the outside, magnet ring at the motor's edge.
  W.mass = 0.37 * E.mass;
  // Its middle, the stator with the coils, sits on the axle and does not spin. It only travels with the wheel.
  const stator = 0.36 * W.mass, statorInertia = 0.37 * stator * (M.fitted / 2) ** 2;
  W.inertia = 1.03 * (W.mass - stator) * (0.45 * (0.92 * R) ** 2 + 0.55 * (M.fitted / 2) ** 2);
  // A smaller tyre squashes more under the same rider. A wider one is run at lower pressure, so it is softer too,
  // and softer still on a sharp edge, which it wraps around.
  W.tyreK = 180000 * (E.wheelInch / 20) ** 2 / wide ** 1.5;
  W.tyreC = 1200 * E.wheelInch / 20 / wide ** 0.5;
  W.edge = Math.min(1, Math.max(0.45, 1 / wide ** 1.5)); // no softer than this, or the rim would touch
  W.float = 1 / wide ** 0.5; // rolls easier over soft ground
  // A wider tyre is a heavier one, right at the outside. The whole wheel weighs what it is set to, so the body has to be lighter.
  const extra = TYRE.kilos * (E.tyreInch - TYRE.inch) * E.wheelInch / 16;
  W.mass += extra; W.inertia += extra * (0.88 * R) ** 2;
  S.leverMass = stator; // on levers the stator turns with the lever
  S.leverInertia = statorInertia;

  E.pedalRear = -0.4375 * E.pedalLength;
  E.pedalFront = 0.5625 * E.pedalLength;
  // A rider leans only as far as pedals and pads can push back. Without pads that is the pedal's length alone.
  E.leanForward = 1.6 * E.pedalFront + (E.pads ? 0.3 : 0);
  E.leanBack = 1.6 * -E.pedalRear + (E.pads ? 0.3 : 0);

  E.top = E.bodyHeight - drop;
  E.pedalY = E.pedalHeight - R - drop;
  E.comY = 0.26 * E.top;
  E.chassisMass = E.mass - W.mass;
  E.inertia = 0.0417 * E.chassisMass * (0.4 + 0.6 * (E.top / 0.46) ** 2) + (['linear', 'rigid'].includes(S.type) ? statorInertia : 0); // otherwise the stator turns with the body
  E.padHeight = Math.min(E.pedalY + 0.39, E.top - 0.1); // pads reach mid-shin, if the body is tall enough
  return cfg;
}

/** Deep-merge a partial override into a config. */
export function configure(over = {}, base = defaults()) {
  for (const [k, v] of Object.entries(over)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) configure(v, base[k]);
    else base[k] = v;
  }
  return base;
}
