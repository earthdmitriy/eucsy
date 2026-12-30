import { distance, FLAT, inPlane, lens, onScreen } from './deep/camera.js';
import { Deep } from './deep/deep.js';
import { t } from './i18n.js';
import { Scenery } from './scenery.js';
import { currentRider } from '../sim/presets.js';

const C = {
  post: '#53646f',
  road: '#4a545c', gravel: '#8f8b83', trail: '#6d5038', meadow: '#6f8a45', rock: '#7b8289', 'damp sand': '#c2a262', soil: '#333c43', dirt: '#7a5a3c', sand: '#d9b566', ice: '#a9d6e8', mud: '#54402c', snow: '#f7fafb', snowEdge: '#c9d8de', water: '#3f86a8', sign: '#1f5fa8', leaf: '#4d7a45', grass: '#7f9c54', grassDark: '#5f7d3e', bark: '#6b4a30', obstacle: '#8d3f2a',
  tyre: '#1b2126', rim: '#9aa7ae', shell: '#e8b13a', shellEdge: '#8a6413', metal: '#2f3a42', shock: '#d9480f',
  skin: '#c98f6b', skinFar: '#a87353', trousers: '#2d4a66', trousersFar: '#1f364c', shirt: '#c2412d', shirtFar: '#8f2e20',
  shoe: '#20262b', helmet: '#f6f4ec', force: '#0b7a75', com: '#111',
};

/** What the riders wear. far: the arm and leg on the other side. full: a helmet with a visor, and plates over the suit; '' is the player's own rider. */
const BOB = { skin: C.skin, skinFar: C.skinFar, trousers: C.trousers, trousersFar: C.trousersFar, shirt: C.shirt, shirtFar: C.shirtFar, shoe: C.shoe, helmet: C.helmet };
const CLOTHES = {
  bob: BOB,
  max: { ...BOB, shirt: '#2b3037', shirtFar: C.skinFar, sleeve: C.skin, trousers: '#5c634c', trousersFar: '#434938', helmet: '#1b1e22' },
  boris: { ...BOB, shirt: '#2f7f86', shirtFar: '#205a60', trousers: '#a58e67', trousersFar: '#7d6b4c', helmet: '#d8452e' },
  lena: { ...BOB, shirt: '#e2574c', shirtFar: '#a83c34', trousers: '#2a3042', trousersFar: '#1d2230', shoe: '#e9e4da', hair: '#5a3420' },
  '': { ...BOB, full: true, skin: '#24292e', skinFar: '#191d21', shirt: '#343b42', shirtFar: '#24292e', trousers: '#343b42', trousersFar: '#24292e', shoe: '#1b1f23', helmet: '#e8eae8', plate: '#77828b', flash: '#c3d034' },
};

const MOUSE = { x: 0.36, y: 0.74, far: 1.25 }; // with the mouse: where the anchor stays, as a share of the screen, and how much further off the camera is

/** Draws the scene with circles, capsules and polygons, or hands it to the deep picture and draws only the marks on top. World metres in, y up. */
export class Renderer {
  /** under: a canvas below this one for the deep picture. */
  constructor(canvas, under = null) {
    this.canvas = canvas; this.under = under; this.g = canvas.getContext('2d'); this.deepOn = false; this.deep = undefined; this.lens = FLAT; this.roll = this.turn = 0; // roll: how far the picture is to be turned against the phone, rad; turn: how far it is
    // deepOn: the player wants depth; deep: undefined before the first try, null if the browser cannot
    this.floor = null; this.mid = 0.55; // floor: top of what covers the bottom of the screen, px; mid: height of the middle of the view, as a share of the screen
    this.mouse = null; this.mix = 0; // the mouse, and how far the camera has gone over to it, 0..1
    this.cx = 0; this.cy = 0.9; this.zoom = 1; this.forces = false; this.goal = null; this.scenery = new Scenery();
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.min(3, Math.max(0.35, this.zoom * Math.exp(-e.deltaY * 0.0015)));
    }, { passive: false });
  }

  resize() {
    const d = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    if (this.canvas.width !== Math.round(w * d) || this.canvas.height !== Math.round(h * d)) {
      this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d);
    }
    this.w = w; this.h = h; this.d = d;
  }

  snap(sim) { this.cx = sim.wheel.x; this.cy = sim.wheel.y + 0.6; }

  /** Can this ride be shown in depth right now? Starts to make what is needed for it. */
  #deepReady(sim) {
    if (!this.deepOn || !this.under) return false;
    if (this.deep === undefined) this.deep = Deep.on(this.under);
    if (this.deep?.lost) this.deep = null;
    return !!this.deep && this.deep.prepare(sim);
  }

  /** moving: s that the ride went on since the last picture, 0 in a pause. */
  draw(sim, dt, moving = dt) {
    this.resize();
    const { g, w, h } = this;
    const v = sim.fallen ? 0 : sim.speed;
    const follow = sim.fallen ? sim.rider.torso : sim.wheel;
    // Riding with the mouse, the anchor stays put on the screen and the zoom does not follow the speed, so a pointer at rest
    // is a rider at rest. With the keys the camera looks ahead and backs off.
    this.mix = Math.min(1, Math.max(0, this.mix + (this.mouse?.on && !sim.fallen ? 1 : -1) * dt / 0.4));
    const m = this.mix * this.mix * (3 - 2 * this.mix), blend = (a, b) => a + (b - a) * m;
    const scale = this.scale = Math.min(w / 7, h / 3.6) * this.zoom / blend(1 + Math.min(0.5, Math.abs(v) * 0.022), MOUSE.far);
    // The ground under the wheel stays above a panel at the bottom.
    const floor = this.floor ?? h, low = this.deepOn && this.deep && h > w ? 0.7 : 0.55; // on an upright phone the road goes further down: below it there is nothing to see in the deep picture
    const to = Math.max(0.2, Math.min(low, (floor - 45 - 0.62 * scale) / h));
    this.mid += (to - this.mid) * Math.min(1, dt * 6);
    // The wheel is an anchor; the camera leads it a little and smooths the height.
    this.lead = (this.lead ?? 0) + (v * 0.07 - (this.lead ?? 0)) * Math.min(1, dt * 2);
    this.cx = sim.fallen ? this.cx + (follow.x - this.cx) * Math.min(1, dt * 4) : follow.x + this.lead;
    this.cy += ((sim.fallen ? follow.y + 0.4 : follow.y + 0.62) - this.cy) * Math.min(1, dt * 6);

    const own = { x: this.cx, y: this.cy }, deep = this.#deepReady(sim), S = this.lens = deep ? lens(distance(w, h, scale)) : FLAT; // own: where the camera of the keys is
    if (m > 0) {
      const at = { x: sim.wheel.x, y: sim.groundAt() }; // the anchor
      const off = inPlane(S, (MOUSE.x - 0.44) * w / scale, (this.mid - Math.min(MOUSE.y, (floor - 45) / h)) * h / scale);
      this.cx = blend(this.cx, at.x - off.x); this.cy = blend(this.cy, at.y - off.y);
    }
    const anchor = onScreen(S, sim.wheel.x - this.cx, sim.groundAt() - this.cy);
    this.at = { x: w * 0.44 + anchor.x * scale, y: h * this.mid - anchor.y * scale }; this.base = { x: sim.wheel.x - this.cx, y: sim.groundAt() - this.cy }; // the anchor on the screen, and from the place that the camera looks at
    if (this.under) this.under.hidden = !deep; this.turn = deep && Math.abs(this.roll) > 0.002 ? this.roll : 0;
    if (deep) {
      this.deep.draw(sim, { w, h, scale, cx: this.cx, cy: this.cy, left: 0.44, mid: this.mid, lens: S, turn: this.turn, at: this.at }, moving, dt, this.goal, t);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      { const more = this.turn ? Math.hypot(w, h) - Math.min(w, h) : 0; this.#straight(); g.translate(-more / 2, -more / 2); this.scenery.falling(g, w + more, h + more, sim.t, this.cx, sim.cfg.scene, this.at.y + more / 2); } // so much more that the corners are filled when it is turned
      // The forces are drawn in metres. Around the rider the plane of the ride is as good as only slanted
      this.#straight(); const O = this.#put(0, 0.9), a = this.#put(0.5, 0.9), b = this.#put(-0.5, 0.9), u = this.#put(0, 1.4), v = this.#put(0, 0.4), X = sim.wheel.x, Y = sim.groundAt() + 0.9, m = [a.x - b.x, a.y - b.y, u.x - v.x, u.y - v.y];
      g.transform(...m, O.x - m[0] * X - m[2] * Y, O.y - m[1] * X - m[3] * Y); g.lineCap = g.lineJoin = 'round';
      if (this.forces) this.#overlay(sim);
      if (this.steered && sim.input.chest && !sim.fallen) this.#aim(sim);
      if (!sim.fallen) { this.cx = own.x; this.cy = own.y; }
      return;
    }
    g.setTransform(this.d, 0, 0, this.d, 0, 0);
    const { scene } = sim.cfg;
    this.scenery.back(g, w, h, this.cx, scene, sim.cfg.terrain.snow);
    const s = scale * this.d;
    g.setTransform(s, 0, 0, -s, (w * 0.44 - this.cx * scale) * this.d, (h * this.mid + this.cy * scale) * this.d);
    g.lineCap = g.lineJoin = 'round';
    const x0 = this.cx - w * 0.44 / scale - 0.5, x1 = this.cx + w * 0.56 / scale + 0.5, y0 = this.cy - h * (1 - this.mid) / scale - 0.5;
    this.#posts(sim, x0, x1);
    this.#slopes(sim.terrain, x0, x1);
    if (this.goal !== null && this.goal > x0 - 2 && this.goal < x1 + 2) this.#finish(sim.terrain);
    this.#ground(sim.terrain, x0, x1, y0);
    this.#overhead(sim.terrain, x0, x1, false);
    this.#ride(sim);
    this.#sunk(sim);
    this.#covers(sim.terrain, x0, x1);
    this.#overhead(sim.terrain, x0, x1, true);
    g.setTransform(this.d, 0, 0, this.d, 0, 0);
    const lamp = sim.chassis.toWorld(sim.cfg.wheel.radius, sim.cfg.euc.top * 0.5);
    this.scenery.front(g, w, h, sim.t, this.cx, scene, { x: w * 0.44 + (lamp.x - this.cx) * scale, y: h * this.mid - (lamp.y - this.cy) * scale, a: -sim.chassis.a }, h * this.mid - (sim.terrain.height(this.cx) - this.cy) * scale);
    g.setTransform(s, 0, 0, -s, (w * 0.44 - this.cx * scale) * this.d, (h * this.mid + this.cy * scale) * this.d);
    if (this.forces) this.#overlay(sim);
    if (this.steered && sim.input.chest && !sim.fallen) this.#aim(sim);
    if (!sim.fallen) { this.cx = own.x; this.cy = own.y; }
  }

  /** From here on it is drawn in points of the screen, turned around the wheel as the picture is. */
  #straight() { const { g, d, at, turn } = this; g.setTransform(d, 0, 0, d, 0, 0); if (turn) { g.translate(at.x, at.y); g.rotate(-turn); g.translate(-at.x, -at.y); } }

  /** A point of the screen in metres from the anchor. */
  fromAnchor(X, Y) { const { scale, base, w, h, at } = this, s = Math.sin(this.turn), c = Math.cos(this.turn), x = at.x + c * (X - at.x) - s * (Y - at.y), y = at.y + s * (X - at.x) + c * (Y - at.y), p = inPlane(this.lens, (x - w * 0.44) / scale, (h * this.mid - y) / scale); return { x: p.x - base.x, y: p.y - base.y }; }

  /** And back: metres from the anchor to a point of the screen. */
  #put(x, y) { const { base, scale, w, h } = this, q = onScreen(this.lens, base.x + x, base.y + y); return { x: w * 0.44 + q.x * scale, y: h * this.mid - q.y * scale }; }

  /** While the mouse is held or the phone steers: the anchor on the ground, where his chest can go, the line to the pointer, and a ring on the chest that follows it. */
  #aim(sim) {
    const { g, at, scale } = this, put = (a, b) => this.#put(a, b);
    const P = put(sim.input.chest.x, sim.input.chest.y), H = sim.rider.held, { x, y } = put(H.x - sim.wheel.x, H.y - sim.groundAt());
    this.#straight();
    const both = (draw, width) => { for (const [color, more] of [['#fff', 1.5], [C.force, 0]]) { g.strokeStyle = color; g.lineWidth = width + more; g.beginPath(); draw(); g.stroke(); } };
    // Where his chest can go. Red: nothing would hold him there. Amber: he is afraid to go there. The rest is safe.
    const zones = sim.zones(), area = (points) => { g.beginPath(); points.forEach((p, i) => { const q = put(p.x, p.y); g[i ? 'lineTo' : 'moveTo'](q.x, q.y); }); g.closePath(); };
    const tint = (list, color) => list.forEach((o) => { area(o); g.globalAlpha = 0.24; g.fillStyle = color; g.fill(); });
    area(zones.reach); g.globalAlpha = 0.07; g.fillStyle = '#fff'; g.fill(); tint(zones.loose, '#d2453a'); tint(zones.feared, '#f0a020');
    g.strokeStyle = C.force; g.lineWidth = 1; g.globalAlpha = 0.28; area(zones.reach); g.stroke(); area(zones.safe); g.stroke();
    // Balance: from the standing chest straight down. On this line he neither gains nor loses speed.
    const top = put(sim.stand.x, sim.stand.y), end = put(sim.stand.x, sim.stand.y - sim.tuck);
    g.globalAlpha = 0.18; g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(end.x, end.y); g.stroke();
    g.globalAlpha = 0.16; g.setLineDash([6, 8]); both(() => { g.moveTo(at.x, at.y); g.lineTo(P.x, P.y); }, 1.5); g.setLineDash([]);
    g.globalAlpha = 0.28; both(() => g.arc(P.x, P.y, 9, 0, 7), 2); both(() => g.arc(x, y, 0.07 * scale, 0, 7), 2);
    both(() => { g.moveTo(at.x - 9, at.y + 14); g.lineTo(at.x, at.y + 2); g.lineTo(at.x + 9, at.y + 14); g.closePath(); }, 2);
    g.globalAlpha = 1;
  }

  #line(color, width, ...pts) {
    const { g } = this;
    g.strokeStyle = color; g.lineWidth = width; g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.stroke();
  }

  #disc(p, r, color) { const { g } = this; g.fillStyle = color; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); }

  /** Knobs stand out from an off-road tyre, a mixed one is lightly cut, a slick one is smooth. */
  #tread(W, r, kind) {
    if (kind === 'road') return;
    const { g } = this, knobs = kind === 'offroad', n = knobs ? 26 : 44, out = knobs ? 0.012 : 0.004, half = (knobs ? 0.5 : 0.62) * Math.PI / n;
    g.fillStyle = C.tyre; g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = W.a + i * 2 * Math.PI / n;
      g.moveTo(W.x, W.y); g.arc(W.x, W.y, r + out, a - half, a + half);
    }
    g.fill();
  }

  /** Sand or mud that the wheel has sunk into: it covers the bottom of the tyre and is pushed up on both sides. */
  #sunk(sim) {
    const { terrain, wheel: W, sink: z } = sim, s = terrain.surfaceAt(W.x), color = C[s.ground ?? s.name];
    if (z < 0.004 || !s.soft || !color) return;
    const { g } = this, half = Math.sqrt(2 * sim.cfg.wheel.radius * z) + 0.05, n = 16;
    g.fillStyle = color; g.beginPath(); g.moveTo(W.x - 1.6 * half, terrain.height(W.x - 1.6 * half));
    for (let i = 0; i <= n; i++) {
      const u = 3.2 * i / n - 1.6, x = W.x + u * half; // a lip on each side of the tyre, flat in the middle
      g.lineTo(x, terrain.height(x) + 0.7 * z * Math.exp(-(((Math.abs(u) - 1.05) / 0.25) ** 2)));
    }
    for (let i = n; i >= 0; i--) { const u = 3.2 * i / n - 1.6, x = W.x + u * half; g.lineTo(x, terrain.height(x) - z - 0.03); }
    g.fill();
  }

  #posts(sim, x0, x1) {
    const { g } = this;
    for (let x = Math.ceil(x0 / 10) * 10; x <= x1; x += 10) {
      const y = sim.terrain.height(x);
      this.#line(C.post, 0.025, { x, y }, { x, y: y + 0.75 });
      g.save(); g.translate(x + 0.05, y + 0.6); g.scale(0.01, -0.01);
      g.fillStyle = C.post; g.font = '600 15px system-ui, sans-serif'; g.fillText(`${x} ${t('hud.m')}`, 0, 0); g.restore();
    }
  }

  /** Warning signs before the climbs and steep descents of a laid-out road. */
  #slopes(terrain, x0, x1) {
    const { g } = this;
    for (const p of terrain.pieces) {
      const x = p.from - 9;
      if ((p.degrees < 8 && p.degrees > -15) || x < x0 - 1 || x > x1 + 1) continue;
      const y = terrain.height(x);
      this.#line(C.post, 0.04, { x, y }, { x, y: y + 1.5 });
      g.fillStyle = C.helmet; g.strokeStyle = '#c0392b'; g.lineWidth = 0.05;
      g.beginPath(); g.moveTo(x - 0.4, y + 1.45); g.lineTo(x + 0.4, y + 1.45); g.lineTo(x, y + 2.12); g.closePath(); g.fill(); g.stroke();
      g.save(); g.translate(x, y + 1.53); g.scale(0.01, -0.01); g.fillStyle = C.com; g.font = '700 21px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(`${Math.abs(p.degrees)}${t('unit.deg')}`, 0, 0); g.restore();
    }
  }

  /** The finish: a chequered banner between two poles, high enough to ride under. */
  #finish(terrain) {
    const { g, goal: x } = this, y = terrain.height(x) + 2.5;
    for (const k of [-0.9, 0.9]) this.#line(C.post, 0.05, { x: x + k, y: terrain.height(x + k) }, { x: x + k, y: y + 0.4 });
    for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) { g.fillStyle = (i + k) & 1 ? C.com : C.helmet; g.fillRect(x - 0.9 + i * 0.15, y + k * 0.2, 0.15, 0.2); }
  }

  #ground(terrain, x0, x1, y0) {
    const { g } = this, segs = [];
    terrain.forSegments(x0, x1, (ax, ay, bx, by, surf) => segs.push([ax, ay, bx, by, surf.ground ?? surf.name]));
    const { items } = terrain.features(x0, x1);
    g.fillStyle = C.soil; g.beginPath(); g.moveTo(segs[0][0], y0);
    for (const s of segs) g.lineTo(s[0], s[1]);
    const last = segs.at(-1); g.lineTo(last[2], last[3]); g.lineTo(last[2], y0); g.fill();
    // Surface layer: road is a thin skin, dirt and sand are deep and clearly coloured.
    for (const [name, depth] of [['road', 0.05], ['gravel', 0.12], ['trail', 0.14], ['meadow', 0.06], ['rock', 0.5], ['damp sand', 0.25], ['dirt', 0.16], ['sand', 0.2], ['mud', 0.18], ['ice', 0.07]]) {
      g.fillStyle = C[name];
      for (const [ax, ay, bx, by, n] of segs) {
        if (n !== name) continue;
        g.beginPath(); g.moveTo(ax - 0.003, ay); g.lineTo(bx + 0.003, by); g.lineTo(bx + 0.003, by - depth); g.lineTo(ax - 0.003, ay - depth); g.fill();
      }
    }
    this.#details(terrain, segs, x0, x1);
    g.lineWidth = 0.022; g.strokeStyle = C.obstacle;
    for (const o of items) {
      if (o.to < x0 || o.from > x1) continue;
      g.beginPath();
      o.pts.forEach(([x], i) => { const y = terrain.height(x) - 0.011; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    }
  }

  /** Pebbles in gravel, roots in a trail, short grass on a meadow, cracks in rock. They keep their place as the view moves. */
  #details(terrain, segs, x0, x1) {
    const { g } = this, rand = (i, k) => { const u = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return u - Math.floor(u); };
    const step = 0.09, lines = { trail: [], meadow: [], rock: [] };
    let at = 0;
    for (let i = Math.ceil(x0 / step); i * step < x1; i++) {
      const x = i * step;
      while (at < segs.length - 1 && segs[at][2] < x) at++;
      const kind = segs[at][4], y = terrain.height(x), u = rand(i, 1), v = rand(i, 2);
      if (kind === 'gravel') {
        g.fillStyle = u < 0.5 ? '#b1ada4' : '#6c6962'; g.beginPath(); g.ellipse(x, y - 0.008 - 0.09 * v, 0.012 + 0.018 * u, 0.008 + 0.01 * u, 0, 0, 7); g.fill();
      } else if (kind === 'trail' && i % 5 === 0) lines.trail.push([x, y - 0.02 - 0.03 * u, x + 0.1 + 0.12 * v, y - 0.05 - 0.06 * v]);
      else if (kind === 'meadow') for (const k of [0, 0.045]) lines.meadow.push([x + k, terrain.height(x + k) - 0.01, x + k + 0.03 * (u - 0.5), y + 0.025 + 0.03 * v]);
      else if (kind === 'rock' && i % 7 === 0) lines.rock.push([x, y - 0.01, x + 0.25 * (u - 0.5), y - 0.12 - 0.3 * v]);
    }
    for (const [kind, color, width] of [['trail', '#a07a55', 0.018], ['meadow', '#88a657', 0.012], ['rock', '#565d64', 0.014]]) {
      g.strokeStyle = color; g.lineWidth = width; g.beginPath();
      for (const [a, b, c, d] of lines[kind]) { g.moveTo(a, b); g.lineTo(c, d); }
      g.stroke();
    }
  }

  /** Snow, grass and water lie in front of the wheel, so you see how deep it has sunk. */
  #covers(terrain, x0, x1) {
    const { g } = this;
    for (const p of terrain.features(x0, x1).patches) {
      if (!p.cover || p.to < x0 || p.from > x1) continue;
      if (p.cover === 'grass') { this.#grass(terrain, p, x0, x1); continue; }
      const xs = []; for (let x = p.from; x < p.to; x += 0.05) xs.push(x); xs.push(p.to);
      const top = xs.map((x) => [x, Math.max(p.top(x), terrain.height(x))]);
      g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      for (const x of [...xs].reverse()) g.lineTo(x, terrain.height(x));
      g.closePath(); g.globalAlpha = p.cover === 'snow' ? 1 : 0.6; g.fillStyle = C[p.cover]; g.fill(); g.globalAlpha = 1;
      g.strokeStyle = p.cover === 'snow' ? C.snowEdge : '#cfe6ee'; g.lineWidth = 0.012;
      g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    }
  }

  /** Tall grass: dense enough to hide the ground, with loose tips on top. Blades keep their place as the view moves. */
  #grass(terrain, p, x0, x1) {
    const { g } = this, a = Math.max(p.from, x0), b = Math.min(p.to, x1), xs = [];
    for (let x = a; x < b; x += 0.05) xs.push(x);
    xs.push(b);
    g.fillStyle = C.grass; g.beginPath(); g.moveTo(a, terrain.height(a));
    for (const x of xs) g.lineTo(x, Math.max(p.top(x), terrain.height(x)));
    for (const x of xs.reverse()) g.lineTo(x, terrain.height(x));
    g.fill();
    for (const [color, shift] of [[C.grassDark, 0], [C.grass, 0.5]]) {
      g.strokeStyle = color; g.lineWidth = 0.014; g.beginPath();
      for (let i = Math.ceil(a / 0.05); (i + shift) * 0.05 < b; i++) {
        const x = (i + shift) * 0.05, h = p.top(x) - terrain.height(x), u = Math.sin(i * 127.1 + shift * 9) * 43758.5453, r = u - Math.floor(u);
        if (h < 0.02) continue;
        const y = terrain.height(x);
        g.moveTo(x, y + h * 0.25); g.lineTo(x + (r - 0.5) * 0.12, y + h + 0.07 * r);
      }
      g.stroke();
    }
  }

  /** Low signs on poles and branches of trees. Poles and trunks stand behind the rider. */
  #overhead(terrain, x0, x1, front) {
    const { g } = this;
    for (const o of terrain.features(x0 - 3, x1 + 3).overhead) {
      if (o.kind === 'sign') {
        const m = (o.from + o.to) / 2;
        if (!front) { this.#line(C.post, 0.05, { x: m, y: terrain.height(m) }, { x: m, y: o.y + 0.45 }); continue; }
        g.fillStyle = C.sign; g.beginPath(); g.roundRect(o.from, o.y, o.to - o.from, 0.4, 0.04); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 0.02; g.beginPath(); g.roundRect(o.from + 0.025, o.y + 0.025, o.to - o.from - 0.05, 0.35, 0.03); g.stroke();
        this.#line('#fff', 0.045, { x: m, y: o.y + 0.1 }, { x: m, y: o.y + 0.3 }); this.#line('#fff', 0.045, { x: m - 0.09, y: o.y + 0.21 }, { x: m, y: o.y + 0.3 }, { x: m + 0.09, y: o.y + 0.21 });
      } else {
        const t = o.to + 0.45, y = o.y - o.sag;
        if (!front) { this.#line(C.bark, 0.24, { x: t, y: terrain.height(t) - 0.05 }, { x: t + 0.05, y: o.y + 1.6 }); for (const [dx, dy, r] of [[-0.4, 1.5, 0.6], [0.35, 1.7, 0.65], [0, 2.1, 0.6]]) this.#disc({ x: t + dx, y: o.y + dy }, r, C.leaf); continue; }
        this.#line(C.bark, 0.08, { x: o.from, y: o.y }, { x: o.to, y }, { x: t, y: y - 0.12 });
        for (let i = 0; i < 6; i++) { const k = i / 5; this.#disc({ x: o.from + k * (o.to - o.from), y: o.y - o.sag * k + (i % 2 ? 0.07 : 0.1) }, 0.09, C.leaf); }
      }
    }
  }

  #limb(b, width, color, off = 0) {
    const a = b.toWorld(0, b.lo), z = b.toWorld(0, b.hi);
    a.x += off; z.x += off;
    this.#line(color, width, a, z);
    return { a, z };
  }

  #leg(l, near) {
    const { g } = this, off = near ? 0 : 0.03, t = near ? this.wears.trousers : this.wears.trousersFar;
    const f = l.foot, k = this.thick;
    g.save(); g.translate(f.x + off, f.y); g.rotate(f.a);
    g.fillStyle = this.wears.shoe; g.beginPath(); g.roundRect(f.heel - 0.01, -0.035, f.toe - f.heel + 0.02, 0.06, 0.025); g.fill();
    g.beginPath(); g.roundRect(f.heel - 0.005, -0.01, 0.12, 0.085, 0.03); g.fill(); g.restore();
    this.#limb(l.shin, 0.095 * k.shin, t, off);
    this.#limb(l.thigh, 0.135 * k.thigh, t, off);
  }

  #arm(a, near) {
    const off = near ? 0 : 0.025;
    this.#limb(a.upper, 0.08 * this.thick.upperArm, near ? this.wears.sleeve ?? this.wears.shirt : this.wears.shirtFar, off);
    const { z } = this.#limb(a.fore, 0.06 * this.thick.forearm, near ? this.wears.skin : this.wears.skinFar, off);
    this.#disc(z, 0.045, near ? this.wears.skin : this.wears.skinFar);
  }

  #ride(sim) {
    const { g } = this, { wheel: W, chassis: B, rider: R, suspension: S, cfg } = sim, E = cfg.euc, r = cfg.wheel.radius;
    this.wears = CLOTHES[currentRider(cfg)]; this.thick = R.figure.deep; // his limbs are as thick as his body asks for
    this.#arm(R.arms[0], false);
    this.#leg(R.legs[0], false);

    const m = cfg.motor.fitted / 2;
    this.#tread(W, r, E.tread);
    this.#disc(W, r, C.tyre); this.#disc(W, Math.max(m + 0.008, r - 0.018 * E.tyreInch), '#46525a'); // rim: a fat tyre leaves a thick black band
    this.#disc(W, m, C.rim); this.#disc(W, m - 0.02, '#5b6870');
    for (let i = 0; i < 5; i++) {
      const a = W.a + i * Math.PI * 0.4;
      this.#line(C.rim, 0.022, W, { x: W.x + Math.cos(a) * (m - 0.015), y: W.y + Math.sin(a) * (m - 0.015) });
    }

    g.save(); g.translate(B.x, B.y); g.rotate(B.a); g.translate(0, -E.comY); // now relative to the axle at sag
    g.fillStyle = C.shell; g.strokeStyle = C.shellEdge; g.lineWidth = 0.012;
    const w = Math.max(0.96 * r, 0.19), t = E.top, arch = 0.6 * r;
    g.beginPath(); g.moveTo(-w, 0.02); g.lineTo(-0.98 * w, 0.43 * t); g.quadraticCurveTo(-0.83 * w, 0.96 * t, -0.42 * w, t);
    g.lineTo(0.42 * w, t); g.quadraticCurveTo(0.83 * w, 0.96 * t, 0.98 * w, 0.43 * t); g.lineTo(w, 0.02);
    g.lineTo(arch, 0.02); g.arc(0, 0.02, arch, 0, Math.PI, false); g.closePath(); g.fill(); g.stroke();
    if (sim.seated && sim.handleY > t + 0.05) this.#line(C.metal, 0.022, { x: -0.07, y: t }, { x: -0.07, y: sim.handleY - 0.015 }, { x: 0.05, y: sim.handleY - 0.015 }, { x: 0.05, y: t });
    g.fillStyle = C.metal;
    if (E.pads) for (const side of [1, -1]) {
      const lo = E.padHeight - sim.padHalf, hi = E.padHeight + sim.padHalf, a = sim.padFace(side, lo), b = sim.padFace(side, hi), t = side * 0.045;
      g.beginPath(); g.moveTo(a, lo); g.lineTo(b, hi); g.lineTo(b + t, hi - 0.015); g.lineTo(a + t, lo + 0.015); g.closePath(); g.fill();
    }
    if (E.anklePad) { // wedge whose lower face sits over the instep
      const K = sim.ankleFace, tx = -K.ny, ty = K.nx, L = 0.05;
      const a = { x: K.x - tx * L, y: K.y - ty * L }, b = { x: K.x + tx * L, y: K.y + ty * L };
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x + 0.015, b.y + 0.05); g.lineTo(a.x + 0.035, a.y + 0.03); g.closePath(); g.fill();
    }
    const P = S.path, at = P.at(S.s);
    if (S.cfg.type === 'linear') {
      this.#shock({ x: 0, y: 0.72 * t }, { x: at.x, y: at.y + 0.045 }, 0.72 * t - 0.045);
    } else if (P.pivot) {
      const k = P.shock(S.s);
      if (S.cfg.type === 'fourbar') this.#line(C.metal, 0.024, { x: P.pivot.x, y: P.pivot.y + 0.07 }, { x: at.x, y: at.y + 0.07 }, at);
      this.#line(C.metal, 0.036, P.pivot, at);
      const rest = P.shock(P.sag);
      this.#shock(k.b, k.a, Math.hypot(rest.b.x - rest.a.x, rest.b.y - rest.a.y));
      this.#disc(P.pivot, 0.022, C.rim);
    } else this.#line(C.metal, 0.05, { x: 0, y: 0.65 * t }, at);
    // Axle and stator: fixed to the lever, so on single levers they visibly turn with it.
    g.save(); g.translate(at.x, at.y); g.rotate(S.axleAngle);
    for (let i = 0; i < 3; i++) this.#line(C.metal, 0.026, { x: 0, y: 0 }, { x: 0.085 * Math.cos(Math.PI / 2 + i * 2.094), y: 0.085 * Math.sin(Math.PI / 2 + i * 2.094) });
    this.#disc({ x: 0, y: 0 }, 0.036, C.metal);
    g.fillStyle = C.shock; g.fillRect(-0.024, -0.011, 0.048, 0.022); g.restore();
    this.#line(C.metal, 0.03, { x: 0, y: 0.02 }, { x: 0, y: E.pedalY - 0.017 });
    this.#line(C.metal, 0.03, { x: E.pedalRear, y: E.pedalY - 0.016 }, { x: E.pedalFront, y: E.pedalY - 0.016 });
    g.restore();

    if (this.forces) g.globalAlpha = 0.35; // show the mechanism behind the leg
    this.#leg(R.legs[1], true);
    g.globalAlpha = 1;
    const torso = R.torso, h = R.head;
    this.#line(this.wears.skin, 0.08, h.toWorld(0, h.lo), h.toWorld(0, 0));
    const { fat } = R.figure, broad = 0.2 * (1 + (this.thick.torso - 1) * (fat > 0.1 ? 0.35 : 1)); // fat sits in front, muscle all around
    this.#line(this.wears.shirt, broad, torso.toWorld(0, torso.lo), torso.toWorld(0, torso.hi - 0.1));
    if (fat > 0.1) this.#line(this.wears.shirt, broad * (0.9 + 0.25 * Math.min(1.2, fat)), torso.toWorld(0.075 * Math.min(1.4, fat), torso.lo + 0.13), torso.toWorld(0.05 * Math.min(1.4, fat), torso.lo + 0.24));
    const face = h.toWorld(0.01, h.hi - 0.11), hat = h.toWorld(-0.008, h.hi - 0.085);
    if (this.wears.full) { this.#gear(R, broad, face, h); return; }
    if (this.wears.hair) this.#line(this.wears.hair, 0.045, h.toWorld(-0.1, h.hi - 0.12), h.toWorld(-0.15, h.hi - 0.16), h.toWorld(-0.155, h.hi - 0.26));
    this.#disc(face, 0.098, this.wears.skin);
    g.fillStyle = this.wears.helmet; g.beginPath(); g.arc(hat.x, hat.y, 0.117, h.a - 0.15, h.a + Math.PI + 0.35); g.closePath(); g.fill();
    this.#arm(R.arms[1], true);
  }

  /** The rest of the player's own rider: plates on back, shoulder, elbow, knee and shin, a full-face helmet and the near arm. */
  #gear(R, broad, face, h) {
    const { g, wears: K, thick } = this, T = R.torso, { shin, thigh } = R.legs[1], arm = R.arms[1], back = -broad * 0.42;
    this.#line(K.plate, 0.05, T.toWorld(back, T.lo + 0.08), T.toWorld(back, T.hi - 0.12));
    this.#line(K.plate, 0.035, shin.toWorld(0.045 * thick.shin, shin.lo + 0.14), shin.toWorld(0.05 * thick.shin, shin.hi - 0.06));
    this.#disc(thigh.toWorld(0.035, thigh.lo + 0.01), 0.062 * thick.thigh, K.plate);
    this.#line(K.flash, 0.012, thigh.toWorld(0, thigh.lo + 0.09), thigh.toWorld(0, thigh.hi - 0.06));
    this.#line(K.shoe, 0.105 * thick.shin, shin.toWorld(0, shin.lo + 0.03), shin.toWorld(0, shin.lo + 0.2));
    g.save(); g.translate(face.x, face.y); g.rotate(h.a);
    g.fillStyle = K.helmet; g.beginPath(); g.ellipse(-0.006, 0.022, 0.138, 0.13, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(0.045, -0.055, 0.1, 0.06, 0, 0, 7); g.fill();
    g.fillStyle = '#11161b'; g.beginPath(); g.roundRect(0.035, -0.016, 0.098, 0.066, 0.015); g.fill();
    g.strokeStyle = K.flash; g.lineWidth = 0.014; g.beginPath(); g.ellipse(-0.006, 0.022, 0.13, 0.122, 0, 1, 3.3); g.stroke(); g.restore();
    this.#arm(arm, true);
    this.#disc(arm.upper.toWorld(0, arm.upper.lo - 0.01), 0.068 * thick.upperArm, K.plate); this.#disc(arm.fore.toWorld(-0.012, arm.fore.lo), 0.045 * thick.forearm, K.plate);
    this.#line(K.flash, 0.012, arm.upper.toWorld(0, arm.upper.lo - 0.09), arm.upper.toWorld(0, arm.upper.hi + 0.05));
  }

  /**
   * Coil-over shock from its mount a to its moving end b. The body keeps its length and the shaft
   * slides in it; the spring is wound around both, so everything shares one axis. rest: length at sag.
   */
  #shock(a, b, rest) {
    const L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    const on = (d, side = 0) => ({ x: a.x + ux * d - uy * side, y: a.y + uy * d + ux * side });
    const body = Math.min(0.5 * rest, L - 0.01), from = 0.16 * rest, to = L - 0.012, half = 0.03, turns = 6;
    this.#line(C.rim, 0.016, on(body), b);
    this.#line(C.metal, 0.034, a, on(body));
    const coil = [];
    for (let i = 0; i <= turns * 2; i++) coil.push(on(from + (to - from) * i / (turns * 2), i % 2 ? half : -half));
    this.#line(C.shock, 0.011, ...coil);
    for (const d of [from, to]) this.#line(C.metal, 0.014, on(d, -half - 0.004), on(d, half + 0.004)); // spring seats
  }

  /** Centre of mass, lean line and contact forces (1 m of arrow = 2000 N). */
  #overlay(sim) {
    const { g } = this, R = sim.rider, com = R.com;
    const arrow = (x, y, fx, fy) => {
      const L = Math.hypot(fx, fy) / 2000;
      if (L < 0.02) return;
      const a = Math.atan2(fy, fx), e = { x: x + Math.cos(a) * L, y: y + Math.sin(a) * L };
      this.#line(C.force, 0.018, { x, y }, e);
      this.#line(C.force, 0.018, { x: e.x - 0.06 * Math.cos(a - 0.5), y: e.y - 0.06 * Math.sin(a - 0.5) }, e, { x: e.x - 0.06 * Math.cos(a + 0.5), y: e.y - 0.06 * Math.sin(a + 0.5) });
    };
    for (const c of sim.tyre.live) arrow(c.px, c.py, c.normalForce * c.N.nx + c.tangentForce * c.T.nx, c.normalForce * c.N.ny + c.tangentForce * c.T.ny);
    for (const { c } of [...sim.pedals, ...sim.pads, ...sim.hooks]) if (c.active) arrow(sim.chassis.x + c.N.rax, sim.chassis.y + c.N.ray, c.normalForce * c.N.nx, c.normalForce * c.N.ny);
    if (!com || sim.fallen) return;
    g.setLineDash([0.04, 0.04]);
    this.#line(C.com, 0.01, sim.wheel, com); this.#line(C.com, 0.006, sim.wheel, { x: sim.wheel.x, y: com.y });
    g.setLineDash([]);
    this.#disc(com, 0.045, C.com); this.#disc(com, 0.025, C.helmet);
  }
}

/** Rolling strip chart of the last 8 seconds. */
export class Traces {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.cols = 1; this.clear(); }
  clear() { this.data = []; }
  push(m) { this.data.push(m); while (this.data.length && m.t - this.data[0].t > 8) this.data.shift(); }

  draw() {
    const d = Math.min(2, devicePixelRatio || 1), { canvas, g, cols } = this, wide = canvas.clientWidth, h = canvas.clientHeight, gap = cols > 1 ? 8 : 0, w = (wide - gap * (cols - 1)) / cols;
    if (!wide) return;
    const pw = Math.round(wide * d), ph = Math.round(h * d);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, wide, h);
    g.fillStyle = 'rgba(246,244,236,.93)'; for (let c = 0; c < cols; c++) g.fillRect(c * (w + gap), 0, w, h);
    const t1 = this.data.at(-1)?.t ?? 0, rows = [
      ['lean', (m) => m.lean * 57.3, 30, 'unit.deg', '#2d4a66'],
      ['pitch', (m) => m.pitch * 57.3, 12, 'unit.deg', '#111', (m) => m.axleAngle * 57.3],
      ['sensor', (m) => m.sensorError * 57.3, 8, 'unit.deg', '#8a5a00'],
      ['torque', (m) => m.torque, 300, 'unit.nm', '#d9480f'],
      ['kick', (m) => m.kick, 40, 'unit.nm', '#8b3f8f'],
      ['susp', (m) => (m.suspension / m.travel - 0.5) * 200, 100, '', '#0b7a75'],
    ];
    rows.forEach(([key, f, max, unit, color, under], i) => {
      const name = t(`chart.${key}`);
      const rh = h / rows.length * cols, row = Math.floor(i / cols), mid = rh * (row + 0.5);
      g.save(); g.translate((i % cols) * (w + gap), 0); g.beginPath(); g.rect(0, rh * row, w, rh); g.clip();
      g.strokeStyle = '#cfd3cc'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
      const plot = (fn, c, lw) => {
        g.strokeStyle = c; g.lineWidth = lw; g.beginPath();
        for (const m of this.data) g.lineTo(w - (t1 - m.t) / 8 * w, mid - Math.max(-1, Math.min(1, fn(m) / max)) * rh * 0.44);
        g.stroke();
      };
      if (under) plot(under, '#c99a2e', 1.4);
      plot(f, color, 1.6);
      const m = this.data.at(-1);
      g.fillStyle = color; g.font = `600 ${cols > 1 ? 11 : 12}px system-ui, sans-serif`;
      const val = !m ? '' : key === 'susp' ? `${(m.suspension * 1000).toFixed(0)}${t('unit.mm')}` : f(m).toFixed(key === 'sensor' ? 1 : 0) + (unit ? t(unit) : '');
      const left = cols > 1 ? 4 : 8, base = rh * row + (cols > 1 ? 11 : 14);
      // A long name is squeezed rather than cut off.
      const second = under && m ? `${t('chart.axle')} ${under(m).toFixed(1)}${t('unit.deg')}` : '', room = w - 2 * left - (second ? g.measureText(second).width + 6 : 0);
      g.fillText(`${name} ${val}`, left, base, room);
      if (second) { const x = left + 6 + Math.min(room, g.measureText(`${name} ${val}`).width); g.fillStyle = '#8a6413'; g.fillText(second, x, base); }
      g.restore();
    });
  }
}
