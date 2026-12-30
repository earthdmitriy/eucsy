import { currentRider } from '../../sim/presets.js';
import { CHASSIS, grow, weights } from './body.js';
import { along, EYE, horizon, RIGHT, UPWARD } from './camera.js';
import { pieces, WEARS } from './clothes.js';
import { Dust } from './dust.js';
import { light, program, SHADERS, upload } from './gl.js';
import { bandSteps, FAR, landParts, lengthOf, LONG, mainGround, MID, pack } from './land.js';
import { lightOf } from './light.js';
import { clamp, mesh } from './mesh.js';
import { LOOKS, PLACES } from './places.js';
import { Pose } from './pose.js';
import { Signs } from './signs.js';
import { wheelMeshes } from './wheel.js';

const sunk = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
const MAP = 1024, REACH = 2.1; // points and half the width of the shadow map, m
const NEAR = { name: 'near' }, DEPTHS = [[NEAR, 1.1, -14.5], [MID, -12.5, -112], [FAR, -105, -2600]]; // the land in three bands, and the depths between which each lies, m
const SLOW = 1 / 45; // s for a picture: slower than this for a while, and the picture gets less sharp

/** What turning the picture by a (rad, left) around the point at does to x and y of the screen from -1 to 1: two rows of three numbers. */
const turned = (a, at, w, h) => { const s = Math.sin(a), c = Math.cos(a), x = w / 2 - at.x, y = h / 2 - at.y; return [[c, -s * h / w, 2 / w * (at.x + c * x + s * y) - 1], [s * w / h, c, 1 - 2 / h * (at.y - s * x + c * y)]]; };

/** Draws a ride in depth: the same simulation, seen by the camera of camera.js. It only reads the ride. */
export class Deep {
  /** Returns null when the browser has no WebGL 2 or cannot run the programs. */
  static on(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return null;
    const programs = {};
    for (const [name, src] of Object.entries(SHADERS)) if (!(programs[name] = program(gl, src))) return null;
    return new Deep(canvas, gl, programs);
  }

  constructor(canvas, gl, programs) {
    this.canvas = canvas; this.gl = gl; this.programs = programs; this.lost = false; this.sharp = 2; this.slow = 0;
    canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
    this.map = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, MAP, MAP, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.screen = upload(gl, { p: [[-1, -1, 0, 3, -1, 0, -1, 3, 0], 3] });
    this.signs = new Signs(gl); this.dust = new Dust(gl); this.pose = new Pose(); this.land = new Map(); this.riders = new Map(); this.wheels = new Map();
  }

  /** One mesh of the rider or the wheel. of(point): [bone, weight] pairs, how much light gets there, 0..1. */
  #part(m, color, rough, of) {
    const n = m.pos.length / 3, bi = new Float32Array(n * 4), bw = new Float32Array(n * 4), col = new Float32Array(n * 3), mat = new Float32Array(n * 2), c = light(color);
    for (let i = 0; i < n; i++) {
      const [bones, open] = of([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]), all = bones.reduce((s, b) => s + b[1], 0) || 1;
      bones.forEach(([b, w], k) => { bi[i * 4 + k] = b; bw[i * 4 + k] = w / all; }); col.set(c, i * 3); mat[i * 2] = open; mat[i * 2 + 1] = rough;
    }
    return upload(this.gl, { p: [m.pos, 3], n: [m.nor, 3], bi: [bi, 4], bw: [bw, 4], col: [col, 3], mat: [mat, 2] }, m.tri);
  }

  /** Makes the rider piece by piece: each call of next() makes one. */
  *#dress(body, look, done) {
    const B = grow(body), { list, P } = pieces(B, look), skin = (x, y, z) => Math.min(P.trunk(x, y, z), P.leg(x, y, z), P.arm(x, y, z));
    for (const q of list) {
      const m = mesh(q.sdf, q.box, q.step);
      if (m.tri.length) done.parts.push({ mesh: this.#part(m, q.color, q.rough, (p, n) => {
        const bones = [...weights(B, P, p, q.on ?? q.name, q.hard)].sort((a, b) => b[1] - a[1]).slice(0, 4);
        let open = 0;
        for (const [d, w] of q.hard === 'head' ? [[0.012, 0.6], [0.03, 0.4]] : [[0.02, 0.35], [0.05, 0.35], [0.1, 0.3]]) { const x = p[0] + n[0] * d, y = p[1] + n[1] * d, z = p[2] + n[2] * d; open += w * clamp(Math.min(skin(x, y, z), q.sdf(x, y, z)) / d, 0, 1); }
        return [bones, 0.42 + 0.58 * open];
      }), pat: q.pat ?? 0, second: light(q.color2 ?? q.color) });
      yield;
    }
    done.B = B; done.ready = true;
  }

  /** Finds or starts making the rider and the wheel of this ride. Returns true when both are there. */
  prepare(sim) {
    const { height, mass, muscle, sex } = sim.cfg.rider, name = currentRider(sim.cfg), who = JSON.stringify([height, mass, muscle, sex, name]), what = JSON.stringify([sim.cfg.euc, sim.cfg.motor.fitted]);
    let R = this.riders.get(who), W = this.wheels.get(what);
    if (!R) { R = { parts: [], ready: false }; R.job = this.#dress({ height, mass, muscle, woman: sex === 'woman' }, WEARS[name], R); this.riders.set(who, R); this.#forget(this.riders, 3); }
    if (!W) {
      W = { parts: wheelMeshes(sim).map((q) => ({ mesh: this.#part(q.mesh, q.color, q.rough, (p) => [[[q.bone, 1]], q.bone === CHASSIS ? clamp(0.6 + (p[1] + sim.cfg.euc.comY) * 1.4, 0.45, 1) : 0.9]), pat: 0, second: [0, 0, 0], seated: q.seated })) };
      this.wheels.set(what, W); this.#forget(this.wheels, 4); return false;
    }
    if (!R.ready) { const t = performance.now(); do R.job.next(); while (!R.ready && performance.now() - t < 6); }
    this.rider = R; this.wheel = W;
    return R.ready;
  }

  #forget(map, most) { while (map.size > most) { const [k, v] = map.entries().next().value; v.parts.forEach((p) => p.mesh.free()); map.delete(k); } }

  /** The pieces of land that are seen, what is nearest first. What will be seen soon is made ahead, one step for each picture. L: the light; from, to: edges of the screen, m from its middle. */
  #ground(sim, view, place, goal, L, say) {
    const { land } = this, { cx, lens, scale, w, h, left, turn, at: pivot } = view, key = JSON.stringify([goal, say('joke.face'), sim.cfg.scene]), list = [], corners = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => pivot.x + Math.cos(turn) * (x - pivot.x) - Math.sin(turn) * (y - pivot.y)), edges = [Math.min(...corners), Math.max(...corners)].map((x) => (x - left * w) / scale);
    if (this.terrain !== sim.terrain || this.key !== key) { land.forEach((p) => p.parts.forEach((q) => q.free())); land.clear(); this.terrain = sim.terrain; this.key = key; this.dust.list = []; }
    const at = (band, k) => {
      const id = `${band.name}${k}`; if (!land.has(id)) land.set(id, { parts: [], steps: band === NEAR ? [() => landParts(sim, k, this.signs, goal, L, say)] : bandSteps(sim, band, k, L) });
      return land.get(id);
    }, work = (p) => p.parts.push(pack(this.gl, p.steps.shift()())), keep = new Set();
    let spare = null;
    for (const [band, z0, z1] of DEPTHS) {
      const long = band === NEAR ? LONG : lengthOf(band, place), room = band === NEAR ? 1.5 : 7, x = [z0, z1].flatMap((z) => edges.map((u) => cx + along(lens, u, z))), from = Math.floor((Math.min(...x) - room) / long), to = Math.floor((Math.max(...x) + room) / long);
      for (let k = from; k <= to; k++) { const p = at(band, k); while (p.steps.length) work(p); list.push(...p.parts); }
      for (let k = from - 1; k <= to + 1; k++) keep.add(`${band.name}${k}`);
      const next = at(band, to + 1); if (next.steps.length) spare ??= next;
    }
    if (spare) work(spare);
    for (const [id, p] of land) if (!keep.has(id)) { p.parts.forEach((q) => q.free()); land.delete(id); }
    return list;
  }

  /** view: { w, h, scale, cx, cy, left, mid }: size, points for a metre, the place that is seen at left, mid (shares of the screen), how it is seen (camera.js), and how far it is turned (rad, left) around the point `at` of the screen. moving: s that the ride went on, 0 in a pause. */
  draw(sim, view, moving, real, goal, say) {
    const { gl, canvas, programs: G } = this, { w, h, scale, cx, cy, left, mid, lens, turn, at: pivot } = view;
    this.slow = real > SLOW ? this.slow + real : Math.max(0, this.slow - real); if (this.slow > 3 && this.sharp > 1) { this.sharp -= 0.5; this.slow = 0; }
    const d = Math.min(this.sharp, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const { scene } = sim.cfg, L = lightOf(scene), place = PLACES[scene.place] ?? PLACES.hills, snowy = sim.cfg.terrain.snow ? 1 : 0, ox = 2 * scale / w, oy = 2 * scale / h, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], D = lens.d, C = [cx, cy, 0], where = EYE.map((v, i) => C[i] + v * D);
    // Right and up on the screen, depth, and the distance along the line of sight, by which all is divided
    const n = D * 0.3, f = 5000, A = (f + n) / (f - n), R = 2 * left - 1, U = 1 - 2 * mid, away = D + dot(EYE, C), V = new Float32Array(16);
    for (let i = 0; i < 3; i++) V.set([ox * D * RIGHT[i] - R * EYE[i], oy * D * UPWARD[i] - U * EYE[i], -A * EYE[i], -EYE[i]], i * 4);
    V.set([-ox * D * dot(RIGHT, C) + R * away, -oy * D * dot(UPWARD, C) + U * away, A * away - 2 * f * n / (f - n), away], 12);
    if (turn) { const [p, q] = turned(turn, pivot, w, h); for (let i = 0; i < 16; i += 4) { const [x, y, z] = [V[i], V[i + 1], V[i + 3]]; V[i] = p[0] * x + p[1] * y + p[2] * z; V[i + 1] = q[0] * x + q[1] * y + q[2] * z; } }
    const bones = this.pose.update(sim, this.rider.B, moving), shown = [...this.wheel.parts.filter((p) => !p.seated || sim.seated), ...this.rider.parts];

    // The shadow of rider and wheel, seen from the sun
    const S = L.sun, side = sunk([S[1], -S[0], 0]), over = [S[1] * side[2] - S[2] * side[1], S[2] * side[0] - S[0] * side[2], S[0] * side[1] - S[1] * side[0]], at = sim.fallen ? sim.rider.torso : sim.wheel, O = [at.x - 0.15, at.y + (sim.fallen ? 0 : 0.5), 0], k = 1 / REACH;
    const M = new Float32Array([side[0] * k, over[0] * k, -S[0] / 12, 0, side[1] * k, over[1] * k, -S[1] / 12, 0, side[2] * k, over[2] * k, -S[2] / 12, 0, -dot(side, O) * k, -dot(over, O) * k, dot(S, O) / 12, 1]);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.viewport(0, 0, MAP, MAP); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(G.shadow.p); gl.uniform4fv(G.shadow.at('B'), bones); gl.uniformMatrix4fv(G.shadow.at('V'), false, M); for (const p of shown) p.mesh.draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.depthMask(false); gl.useProgram(G.sky.p); { const m = 16 / (D * scale); gl.uniform4f(G.sky.at('win'), w / 2 * m, h / 2 * m, (0.5 - left) * w * m, (mid - 0.5) * h * m - horizon(lens) * 16 / D); } gl.uniform1f(G.sky.at('time'), sim.t); { const [p, q] = turned(-turn, pivot, w, h); gl.uniform3fv(G.sky.at('tx'), p); gl.uniform3fv(G.sky.at('ty'), q); }
    for (const n of ['top', 'low', 'far', 'disc', 'glow']) gl.uniform3fv(G.sky.at(n), L[n]); for (const n of ['clouds', 'fog', 'stars']) gl.uniform1f(G.sky.at(n), L[n]); gl.uniform1f(G.sky.at('share'), 1 - L.lit); gl.uniform1f(G.sky.at('snowy'), snowy); gl.uniform1i(G.sky.at('kind'), place.sky); this.screen.draw(); gl.depthMask(true);

    const lamp = sim.chassis.toWorld(sim.cfg.wheel.radius, sim.cfg.euc.top * 0.5), tilt = sim.chassis.a - 0.1;
    if (this.ride !== sim) { this.ride = sim; this.seen = -1; } this.seen = Math.max(this.seen, sim.wheel.x + (sim.fallen ? 0.7 : 0.02)); // how far he knows what lies under snow, water and grass
    const lights = (q) => {
      gl.useProgram(q.p); gl.uniformMatrix4fv(q.at('V'), false, V); gl.uniformMatrix4fv(q.at('L'), false, M); gl.uniform1i(q.at('S'), 0); gl.uniform1i(q.at('T'), 1);
      for (const n of ['sun', 'SUN', 'SKY', 'EARTH']) gl.uniform3fv(q.at(n), L[n]); gl.uniform3fv(q.at('eye'), EYE); gl.uniform3fv(q.at('haze'), L.fog ? L.low : L.far); gl.uniform3fv(q.at('place'), where); gl.uniform1f(q.at('sight'), L.sight); gl.uniform1f(q.at('snowy'), snowy);
      gl.uniform4f(q.at('beam'), lamp.x, lamp.y, 0, L.night); gl.uniform3f(q.at('aim'), Math.cos(tilt), Math.sin(tilt), 0);
    };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.map);
    const ground = this.#ground(sim, view, place, goal, L, say);
    lights(G.land); { const [look, colour] = mainGround(sim.terrain); gl.uniform1i(G.land.at('base'), look); gl.uniform3fv(G.land.at('baseC'), colour); }
    gl.uniform1f(G.land.at('seen'), this.seen); gl.uniform1f(G.land.at('wet'), L.wet); gl.uniform1f(G.land.at('time'), sim.t); gl.uniform1i(G.land.at('side'), sim.cfg.terrain.ground === 'beach' && place.side === 'meadow' ? LOOKS.sand : LOOKS[place.side]); for (const n of ['none', 'low', 'top']) gl.uniform3fv(G.land.at(n), L[n]); for (const p of ground) p.land?.draw();
    gl.activeTexture(gl.TEXTURE1); this.signs.use(); lights(G.prop); for (const p of ground) p.things?.draw();
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.useProgram(G.soft.p); gl.uniformMatrix4fv(G.soft.at('V'), false, V); gl.uniform3fv(G.soft.at('place'), where); gl.uniform1f(G.soft.at('sight'), L.sight); for (const p of ground) p.soft?.draw();
    gl.disable(gl.BLEND); gl.depthMask(true);

    lights(G.body); gl.uniform4fv(G.body.at('B'), bones);
    for (const p of shown) { gl.uniform1f(G.body.at('pat'), p.pat); gl.uniform3fv(G.body.at('C2'), p.second); p.mesh.draw(); }

    this.dust.update(sim, moving);
    gl.enable(gl.BLEND); gl.depthMask(false); gl.useProgram(G.soft.p); gl.uniformMatrix4fv(G.soft.at('V'), false, V); gl.uniform3fv(G.soft.at('place'), where); gl.uniform1f(G.soft.at('sight'), L.sight); this.dust.draw(sim); gl.disable(gl.BLEND); gl.depthMask(true);
  }
}
