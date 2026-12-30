import { CHASSIS, WHEEL } from './body.js';
import { clamp, mesh, rise } from './mesh.js';
import { PRESETS } from '../../sim/presets.js';

/** Colour of the shell, so that the wheels are told apart from afar. */
const PAINT = { city: '#3f93a6', cityPlus: '#e3a02c', offroad: '#6f7f3a', road: '#c23b2e' };
export const SHELL = 0.082; // half of the width of the shell, m
/** The wheel as meshes, made from the simulator's own numbers: { mesh, color, rough, bone, seated }. seated: only seen while he holds it. */
export function wheelMeshes(sim) {
  const E = sim.cfg.euc,
    r = sim.cfg.wheel.radius,
    G = [],
    cy = -E.comY,
    paint = PAINT[Object.keys(PRESETS).find((k) => PRESETS[k].set['motor.diameter'] === sim.cfg.motor.diameter)] ?? PAINT.cityPlus,
    add = (sdf, box, h, color, rough, bone, seated = false) => G.push({ mesh: mesh(sdf, box, h * 1.45), color, rough, bone, seated });
  const tw = 0.024 * E.tyreInch * 0.5 + 0.004,
    knob = E.tread == 'offroad' ? 0.011 : E.tread == 'road' ? 0 : 0.003,
    q = E.tyreInch * 0.0254 * 0.5;
  add(
    (x, y, z) => {
      const R = Math.hypot(x, y),
        a = Math.atan2(y, x);
      let d = (Math.hypot((R - (r - q)) / q, z / tw) - 1) * Math.min(q, tw);
      const n = knob > 0.005 ? 26 : 44;
      d += knob * rise(0.3, 0.7, Math.abs((((((a / 6.2832) * n + (z > 0 ? 0.5 : 0)) % 1) + 1) % 1) - 0.5) * 2) * rise(-0.6, 0.2, (R - (r - q)) / q);
      return d;
    },
    [-r - 0.02, -r - 0.02, -tw - 0.02, r + 0.02, r + 0.02, tw + 0.02],
    0.0085,
    '#191c1f',
    0.85,
    WHEEL,
  );
  const rm = r - 2 * q + 0.012;
  add(
    (x, y, z) => {
      const R = Math.hypot(x, y),
        a = Math.atan2(y, x);
      let d = Math.max(Math.abs(R - rm + 0.014) - 0.014, Math.abs(z) - tw * 0.8);
      d = Math.min(d, Math.max(R - sim.cfg.motor.fitted * 0.32, Math.abs(z) - tw * 0.72));
      const w = (Math.abs(Math.atan2(Math.sin(a * 5), Math.cos(a * 5))) / 5) * R;
      return Math.min(d, Math.max(R - rm, Math.abs(z) - tw * 0.55, w - 0.016));
    },
    [-r, -r, -0.08, r, r, 0.08],
    0.0075,
    '#aab4ba',
    0.35,
    WHEEL,
  );
  const ww = Math.max(0.96 * r, 0.19),
    t = E.top,
    arch = 0.72 * r,
    hw = SHELL,
    poly = [];
  {
    const q2 = (a, b, c) => {
      for (let i = 1; i <= 6; i++) {
        const u = i / 6;
        poly.push([0, 1].map((k) => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * b[k] + u * u * c[k]));
      }
    };
    poly.push([-ww, 0.02], [-0.98 * ww, 0.43 * t]);
    q2([-0.98 * ww, 0.43 * t], [-0.83 * ww, 0.96 * t], [-0.42 * ww, t]);
    poly.push([0.42 * ww, t]);
    q2([0.42 * ww, t], [0.83 * ww, 0.96 * t], [0.98 * ww, 0.43 * t]);
    poly.push([ww, 0.02]);
  }
  const sd = (x, y) => {
    let d = 1e9,
      s = 1;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i],
        b = poly[j],
        ex = b[0] - a[0],
        ey = b[1] - a[1],
        wx = x - a[0],
        wy = y - a[1],
        u = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
      d = Math.min(d, (wx - ex * u) ** 2 + (wy - ey * u) ** 2);
      const c1 = y >= a[1],
        c2 = y < b[1],
        c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d);
  };
  const shell = (x, Y, z, g = 0) => {
    const y = Y - cy,
      a = sd(x, y) + 0.03,
      b = Math.abs(z) - hw + 0.03 + 0.02 * rise(0.7 * t, t, y);
    let d = Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.03 + g;
    d = Math.max(d, arch - Math.hypot(x, y - 0.02) + 0.0);
    return Math.max(d, -Math.max(Math.abs(z) - tw - 0.012, Math.hypot(x, y) - r - 0.014));
  };
  const bx = [-ww - 0.03, cy - 0.02, -hw - 0.03, ww + 0.05, cy + t + 0.03, hw + 0.03],
    band = (x, Y) => Math.abs(Y - cy - (0.6 * t + 0.3 * x)) - (0.055 * t) / 0.33;
  add((x, y, z) => Math.max(shell(x, y, z), -band(x, y) + 0.004), bx, 0.0082, paint, 0.38, CHASSIS);
  add((x, y, z) => Math.max(shell(x, y, z, 0.004), band(x, y)), bx, 0.0085, '#262b30', 0.6, CHASSIS);
  add(
    (x, y, z) => Math.hypot(Math.max(0, Math.abs(x - ww * 0.93) - 0.012), Math.max(0, Math.abs(y - cy - 0.55 * t) - 0.018), Math.max(0, Math.abs(z) - 0.032)) - 0.012,
    [ww * 0.93 - 0.04, cy + 0.55 * t - 0.05, -0.06, ww * 0.93 + 0.05, cy + 0.55 * t + 0.05, 0.06],
    0.006,
    '#fff4cf',
    0.1,
    CHASSIS,
  );
  add(
    (x, y, z) => {
      const Y = y - cy - t + 0.004;
      return Math.max(Math.hypot(Math.max(0, Math.abs(x) - 0.06), Y - 0.016 * (1 - (x / 0.09) ** 2), Math.max(0, Math.abs(z) - 0.012)) - 0.009, -1);
    },
    [-0.09, cy + t - 0.02, -0.05, 0.09, cy + t + 0.04, 0.05],
    0.006,
    '#1d2125',
    0.6,
    CHASSIS,
  );
  if (E.pads)
    for (const s of [1, -1]) {
      const lo = E.padHeight - sim.padHalf,
        hi = E.padHeight + sim.padHalf;
      add(
        (x, Y, z) => {
          const y = Y - cy,
            u = (y - lo) / (hi - lo),
            f = sim.padFace(s, lo) + (sim.padFace(s, hi) - sim.padFace(s, lo)) * u,
            az = Math.abs(z);
          const a = Math.abs((x - f) * s - 0.021) - 0.011,
            b = Math.abs(y - (lo + hi) / 2) - sim.padHalf + 0.012,
            q = Math.abs(az - hw - 0.045) - 0.05;
          return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(q, 0)) + Math.min(0, Math.max(a, b, q)) - 0.01;
        },
        [Math.min(sim.padFace(s, lo), sim.padFace(s, hi)) - 0.06, cy + lo - 0.02, -hw - 0.12, Math.max(sim.padFace(s, lo), sim.padFace(s, hi)) + 0.06, cy + hi + 0.02, hw + 0.12],
        0.0085,
        '#1c2024',
        0.8,
        CHASSIS,
      );
    }
  add(
    (x, Y, z) => {
      const y = Y - cy - E.pedalY + 0.015,
        az = Math.abs(z),
        m = (E.pedalFront + E.pedalRear) / 2,
        l = (E.pedalFront - E.pedalRear) / 2;
      const a = Math.abs(x - m) - l + 0.025,
        b = Math.abs(az - hw - 0.068) - 0.062 + 0.02;
      let d = Math.hypot(Math.max(Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.02, 0), Math.max(Math.abs(y) - 0.009, 0)) - 0.004;
      d = Math.min(d, Math.max(Math.abs(x) - 0.035, Math.abs(y - 0.03) - 0.05, Math.abs(az - hw - 0.004) - 0.009));
      return d;
    },
    [E.pedalRear - 0.03, cy + E.pedalY - 0.05, -hw - 0.16, E.pedalFront + 0.03, cy + E.pedalY + 0.09, hw + 0.16],
    0.0075,
    '#5b666e',
    0.45,
    CHASSIS,
  );
  if (sim.handleY > t + 0.05) {
    const y0 = cy + t,
      y1 = cy + sim.handleY;
    add(
      (x, y, z) =>
        Math.min(
          Math.hypot(Math.max(0, Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2), Math.hypot(x + 0.02, Math.abs(z) - 0.05)) - 0.008,
          Math.hypot(x + 0.02, y - y1, Math.max(0, Math.abs(z) - 0.05)) - 0.013,
        ),
      [-0.06, y0 - 0.03, -0.09, 0.03, y1 + 0.04, 0.09],
      0.006,
      '#2a3036',
      0.4,
      CHASSIS,
      true,
    );
  }
  return G;
}
