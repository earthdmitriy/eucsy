/**
 * The camera of the deep picture: behind and above the ride, 15 degrees behind the side view, looking 5 degrees down from 2 to 2.5 m above
 * the road. What is far looks small. It stands far enough off, like a long lens, that a metre along the road looks nearly the same everywhere.
 */
const BACK = 15 * Math.PI / 180, UP = 5 * Math.PI / 180;
const c = Math.cos(BACK), s = Math.sin(BACK), C = Math.cos(UP), S = Math.sin(UP);
/** To the right of the screen, up on the screen, and towards the eye. */
export const RIGHT = [c, 0, s];
export const UPWARD = [s * S, C, -c * S];
export const EYE = [-s * C, S, c * C];
/** How far off it stands, m, when a metre is `scale` points long on a screen of w x h. Zooming out means going away. */
export const distance = (w, h, scale) => 12.8 * Math.min(w / 7, h / 3.6) / scale;
/** How the plane of the ride is seen from d metres off. FLAT: the side view, from infinitely far. */
export const lens = (d) => ({ x: c, lift: s * S, y: C, d, ex: EYE[0], ey: EYE[1] });
export const FLAT = { x: 1, lift: 0, y: 1, d: 1, ex: 0, ey: 0 };

/** Metres on the screen, right and up, for a place in the plane of the ride. Both are counted from the place that the camera looks at. */
export const onScreen = (L, x, y) => { const f = L.d / (L.d - L.ex * x - L.ey * y); return { x: f * L.x * x, y: f * (L.lift * x + L.y * y) }; };
/** And back. */
export const inPlane = (L, x, y) => {
  const a = L.d * L.x + x * L.ex, b = x * L.ey, e = L.d * L.lift + y * L.ex, f = L.d * L.y + y * L.ey, n = a * f - b * e;
  return { x: L.d * (x * f - y * b) / n, y: L.d * (a * y - e * x) / n };
};
/** Where the line of sight through x metres right of the middle passes the depth z, m along the road from the place looked at. */
export const along = (L, x, z) => (x * (L.d - EYE[2] * z) - L.d * s * z) / (L.d * c + x * EYE[0]);
/** How far above the middle of the view the horizon is, m on the screen. */
export const horizon = (L) => L.d * S / C;
