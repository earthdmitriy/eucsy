import { mix } from './mesh.js';

const sunk = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
const blend = (a, b, f) => a.map((v, i) => mix(v, b[i], f));

/**
 * Light by time of day: way to the sun or moon, its colour, the light of the sky and from the ground; as seen: sky above and at the horizon,
 * far and near hills, the colour below the ground; disc: where sun or moon stand, m right of the middle and above the horizon at 16 m, and how big; lit: share of windows with light.
 */
const TIME = {
  day: { sun: sunk([-0.42, 0.8, 0.55]), SUN: [3.1, 2.62, 2.0], SKY: [0.5, 0.66, 0.86], EARTH: [0.36, 0.33, 0.24], top: [0.33, 0.56, 0.78], low: [0.88, 0.89, 0.84], far: [0.64, 0.73, 0.79], near: [0.40, 0.53, 0.42], none: [0.169, 0.204, 0.231], disc: [0, 0, 0], glow: [1, 0.96, 0.85], lit: 0, night: 0 },
  sunset: { sun: sunk([-0.62, 0.52, 0.5]), SUN: [3.3, 1.75, 0.85], SKY: [0.56, 0.52, 0.70], EARTH: [0.40, 0.29, 0.22], top: [0.36, 0.40, 0.62], low: [0.98, 0.72, 0.50], far: [0.70, 0.58, 0.64], near: [0.40, 0.36, 0.40], none: [0.145, 0.150, 0.190], disc: [2.6, 0.62, 0.34], glow: [1, 0.86, 0.60], lit: 0.4, night: 0 },
  night: { sun: sunk([-0.35, 0.8, 0.5]), SUN: [0.40, 0.50, 0.72], SKY: [0.21, 0.27, 0.42], EARTH: [0.10, 0.11, 0.14], top: [0.050, 0.080, 0.150], low: [0.150, 0.200, 0.300], far: [0.130, 0.175, 0.260], near: [0.080, 0.115, 0.150], none: [0.050, 0.063, 0.085], disc: [2.2, 1.05, 0.13], glow: [0.93, 0.94, 0.88], lit: 0.5, night: 1 },
};
/** What the weather does: share of the sun that is left, how grey the sky gets, clouds 0..1, how far one sees, m, how wet the ground is. */
const WEATHER = {
  clear: { sun: 1, grey: 0, clouds: 0.15, sight: 750, wet: 0 },
  clouds: { sun: 0.88, grey: 0.25, clouds: 0.75, sight: 560, wet: 0 },
  rain: { sun: 0.34, grey: 0.75, clouds: 1.3, sight: 150, wet: 1 },
  snowfall: { sun: 0.45, grey: 0.6, clouds: 1.2, sight: 120, wet: 0 },
  fog: { sun: 0.28, grey: 0.85, clouds: 0, sight: 30, wet: 0 },
};

export function lightOf({ weather, time }) {
  const T = TIME[time] ?? TIME.day, W = WEATHER[weather] ?? WEATHER.clear, dull = T.night ? [0.150, 0.180, 0.235] : blend([0.70, 0.745, 0.765], T.low, 0.35), g = W.grey;
  const over = T.SUN.map((v) => v * (1 - W.sun) * 0.20); // what the clouds take from the sun comes from the whole sky
  return { ...T, SUN: T.SUN.map((v) => v * W.sun), SKY: blend(T.SKY, T.SKY.map((_, i) => (T.SKY[0] + T.SKY[1] + T.SKY[2]) / 3 * [0.97, 1, 1.05][i]), g).map((v, i) => v + over[i]), top: blend(T.top, dull.map((v) => v * (weather === 'fog' ? 0.98 : 0.88)), g), low: blend(T.low, dull, g), far: blend(T.far, dull, g * 0.8), near: blend(T.near, dull, g * 0.5), clouds: W.clouds, sight: W.sight, wet: W.wet, fog: weather === 'fog' ? 1 : 0, disc: g > 0.5 ? [0, 0, 0] : T.disc, stars: T.night && g < 0.5 ? 1 : 0 };
}
