import { EYE, RIGHT, UPWARD } from './camera.js';
import { light, PLACES } from './gl.js';
import { rise } from './mesh.js';

/** What the tyre throws up, by surface: colour, how much, how heavy. */
const LOOSE = {
  rock: { color: '#cfc7b8', much: 0.55, heavy: 0.25 }, road: { color: '#b9b8b4', much: 0.35, heavy: 0.2 }, gravel: { color: '#c9c0ae', much: 1, heavy: 0.5 }, trail: { color: '#a5835f', much: 0.9, heavy: 0.45 },
  meadow: { color: '#8f8a5c', much: 0.5, heavy: 0.6 }, dirt: { color: '#a5835f', much: 1, heavy: 0.5 }, sand: { color: '#e0c68b', much: 1.2, heavy: 0.6 }, 'damp sand': { color: '#c4aa74', much: 0.8, heavy: 0.8 }, mud: { color: '#66503a', much: 0.8, heavy: 1 }, snow: { color: '#ffffff', much: 1.1, heavy: 0.4 }, ice: { color: '#e9f4f8', much: 0.4, heavy: 0.5 },
};
const MOST = 220;

/** Dust and crumbs behind the tyre. How much follows from slip, speed and the force of a landing, never from a script. */
export class Dust {
  constructor(gl) {
    this.gl = gl; this.list = []; this.due = 0; this.force = 0; this.v = gl.createVertexArray(); gl.bindVertexArray(this.v);
    this.numbers = Object.fromEntries([['p', 3], ['col', 4], ['mat', 2]].map(([name, size]) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(PLACES[name]); gl.vertexAttribPointer(PLACES[name], size, gl.FLOAT, false, 0, 0); return [name, { b, list: [] }]; }));
    gl.bindVertexArray(null);
  }

  #throw(sim, n, hard) {
    const W = sim.wheel, s = sim.terrain.surfaceAt(W.x), L = LOOSE[s.ground ?? s.name] ?? LOOSE.rock, r = sim.cfg.wheel.radius, way = Math.sign(sim.speed) || 1, c = light(L.color);
    for (let i = 0; i < n && this.list.length < MOST; i++) {
      const crumb = Math.random() < 0.3 * L.heavy, f = Math.random(), z = (Math.random() - 0.5) * 0.12, up = (0.3 + 1.1 * Math.random()) * hard;
      this.list.push({ x: W.x - way * r * (0.1 + 0.5 * f), y: W.y - r + 0.02 + 0.05 * f, z, vx: sim.speed * 0.25 - way * (0.4 + 1.6 * f) * hard, vy: up * (crumb ? 1.5 : 1), vz: (Math.random() - 0.5) * 0.7 * hard, age: 0, life: crumb ? 0.7 : 0.5 + 0.9 * Math.random(), size: crumb ? 0.008 + 0.01 * f : 0.03 + 0.04 * f, crumb, c: crumb ? c.map((v) => v * 0.45) : c });
    }
  }

  update(sim, dt) {
    if (dt > 0) {
      const s = sim.terrain.surfaceAt(sim.wheel.x), much = (LOOSE[s.ground ?? s.name] ?? LOOSE.rock).much, on = sim.airTime === 0, slip = on ? Math.abs(sim.slip) : 0;
      this.due += dt * much * (60 * rise(0.25, 2.5, slip) + 9 * rise(3, 9, on ? Math.abs(sim.speed) : 0));
      const force = sim.tyre.force, hit = on && this.air > 0.08 ? rise(1500, 6000, Math.max(force, this.force)) : 0;
      if (hit) this.#throw(sim, Math.round(26 * hit * much + 4), 0.6 + hit);
      this.air = on ? 0 : sim.airTime; this.force = force;
      const n = Math.floor(this.due); this.due -= n; if (n) this.#throw(sim, n, 0.45 + 0.7 * rise(0.25, 3, slip));
    }
    for (const q of this.list) {
      q.age += dt; q.vy -= (q.crumb ? 9.81 : 0.5) * dt; const slow = Math.exp(-(q.crumb ? 0.3 : 2.6) * dt); q.vx *= slow; q.vz *= slow; if (!q.crumb) q.vy *= slow;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const low = sim.terrain.height(q.x) + q.size * 0.6; if (q.y < low) { q.y = low; q.vy *= -0.3; q.vx *= 0.6; }
    }
    this.list = this.list.filter((q) => q.age < q.life);
  }

  /** Draws the dust, and at speed a disc over the spokes, so that they blur instead of seeming to turn backwards. */
  draw(sim) {
    const { gl, numbers: { p, col, mat } } = this; p.list.length = col.list.length = mat.list.length = 0;
    const spot = (x, y, z, size, c, a) => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.list.push(x + (RIGHT[0] * i + UPWARD[0] * j) * size, y + (RIGHT[1] * i + UPWARD[1] * j) * size, z + (RIGHT[2] * i + UPWARD[2] * j) * size); col.list.push(...c, a); mat.list.push(i, j); } };
    const W = sim.wheel, blur = 0.8 * rise(14, 34, Math.abs(W.w));
    if (blur > 0) {
      const E = sim.cfg.euc, r = sim.cfg.wheel.radius - E.tyreInch * 0.0254 + 0.006, N = 28, c = light('#7c888f'), z = 0.024;
      for (let i = 0; i < N; i++) for (const k of [-1, i, i + 1]) { const a = k * 2 * Math.PI / N, q = k < 0 ? 0 : r; p.list.push(W.x + Math.cos(a) * q, W.y + Math.sin(a) * q, z); col.list.push(...c, blur); mat.list.push(0, 0); }
    }
    for (const q of this.list) { const t = q.age / q.life; spot(q.x + EYE[0] * 0.1, q.y + EYE[1] * 0.1, q.z + EYE[2] * 0.1, q.size * (q.crumb ? 1.5 : 1 + 3.2 * t), q.c, q.crumb ? 1 - t * t : 0.34 * (1 - t) * Math.min(1, t * 12)); }
    if (!p.list.length) return;
    gl.bindVertexArray(this.v);
    for (const n of [p, col, mat]) { gl.bindBuffer(gl.ARRAY_BUFFER, n.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(n.list), gl.DYNAMIC_DRAW); }
    gl.drawArrays(gl.TRIANGLES, 0, p.list.length / 3);
  }
}
