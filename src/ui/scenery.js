import { noise1 } from '../sim/random.js';

/** Sky, distant and near colours and the strip of ground behind the road, by time of day. */
const TIME = {
  day: { sky: ['#bcd6df', '#e3ecea'], tint: null },
  sunset: { sky: ['#8d8fb3', '#f3b48a'], tint: ['214,112,74', 0.2] },
  night: { sky: ['#141d30', '#33425c'], tint: ['16,24,48', 0.62] },
};
const GREY = { clouds: 0.4, rain: 0.7, snowfall: 0.6, fog: 0.75, clear: 0 };
const VERGE = { park: '#93ad7c', suburb: '#9db386', city: '#a3a9a8', works: '#a9a291', mountains: '#8fa07f', forest: '#7f936c' };
const WINDOW = { day: '#8fa5ae', sunset: '#e8c88f', night: '#f2d486' };

/** Fixed pseudo-random number for item i of layer k. */
const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/**
 * Everything behind and in front of the ride that has no effect on it. Drawn in screen pixels: each layer
 * slides past at its own speed (px per metre). u is 1% of the window height.
 */
export class Scenery {
  /** Behind the road. cx: camera position in metres. */
  back(g, w, h, cx, scene, snowy) {
    this.g = g; this.w = w; this.h = h; this.cx = cx; this.u = h / 100; this.scene = scene; this.snowy = snowy;
    const T = TIME[scene.time], grey = GREY[scene.weather];
    const sky = g.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, T.sky[0]); sky.addColorStop(1, T.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    if (grey) { g.fillStyle = scene.time === 'night' ? `rgba(48,56,70,${grey * 0.6})` : `rgba(176,187,192,${grey})`; g.fillRect(0, 0, w, h); }
    if (!grey) this.#sun(scene.time);
    if (scene.weather !== 'fog') this.#clouds(grey);

    this[scene.place]();
    if (T.tint) {
      const [c, a] = T.tint, f = g.createLinearGradient(0, 0, 0, h * 0.45);
      f.addColorStop(0, `rgba(${c},0)`); f.addColorStop(1, `rgba(${c},${a})`);
      g.fillStyle = f; g.fillRect(0, 0, w, h);
    }
    if (scene.weather === 'fog') this.#veil(0.78); else if (grey > 0.5) this.#veil(0.28);
  }

  /** In front of everything: rain, snow, fog, darkness. lamp: position and direction of the headlight in pixels; ground: height of the road there. */
  front(g, w, h, t, cx, scene, lamp, ground) {
    if (scene.time === 'night') {
      g.fillStyle = 'rgba(12,18,38,.34)'; g.fillRect(0, 0, w, h);
      if (lamp) {
        const L = w * 0.5, beam = g.createLinearGradient(lamp.x, 0, lamp.x + L, 0);
        beam.addColorStop(0, 'rgba(255,240,196,.5)'); beam.addColorStop(1, 'rgba(255,240,196,0)');
        g.save(); g.translate(lamp.x, lamp.y); g.rotate(lamp.a); g.translate(-lamp.x, -lamp.y);
        g.fillStyle = beam; g.beginPath(); g.moveTo(lamp.x, lamp.y); g.lineTo(lamp.x + L, lamp.y - L * 0.13); g.lineTo(lamp.x + L, lamp.y + L * 0.3); g.fill(); g.restore();
      }
    }
    this.falling(g, w, h, t, cx, scene, ground);
    if (scene.weather === 'fog') { g.fillStyle = 'rgba(206,214,216,.26)'; g.fillRect(0, 0, w, h); }
  }

  /** Rain and snow in the air. */
  falling(g, w, h, t, cx, scene, ground) {
    if (scene.weather !== 'rain' && scene.weather !== 'snowfall') return;
    g.save(); g.beginPath(); g.rect(0, 0, w, ground + 8); g.clip(); // nothing falls below the road
    const wrap = (v, m) => ((v % m) + m) % m;
    if (scene.weather === 'rain') {
      g.strokeStyle = scene.time === 'night' ? 'rgba(200,215,230,.45)' : 'rgba(88,108,124,.5)'; g.lineWidth = 1.3; g.beginPath();
      for (let i = 0; i < 150; i++) {
        const d = 0.6 + 0.6 * rnd(i, 1), x = wrap(rnd(i, 2) * w * 1.2 - cx * 90 * d - t * 120, w * 1.2) - w * 0.1, y = wrap(rnd(i, 3) * h + t * h * 1.7 * d, h * 1.1) - h * 0.05;
        g.moveTo(x, y); g.lineTo(x - 4 * d, y + 20 * d);
      }
      g.stroke();
    } else if (scene.weather === 'snowfall') {
      g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath();
      for (let i = 0; i < 170; i++) {
        const d = 0.4 + 0.8 * rnd(i, 1), x = wrap(rnd(i, 2) * w * 1.2 - cx * 80 * d + 18 * Math.sin(t * 1.3 + i), w * 1.2) - w * 0.1, y = wrap(rnd(i, 3) * h + t * h * 0.16 * d, h * 1.1) - h * 0.05;
        g.moveTo(x, y); g.arc(x, y, 1 + 2 * d, 0, 7);
      }
      g.fill();
    }
    g.restore();
  }

  #veil(a) {
    const { g, w, h } = this, f = g.createLinearGradient(0, h * 0.15, 0, h), c = this.scene.time === 'night' ? '58,68,84' : '200,209,211';
    f.addColorStop(0, `rgba(${c},${a * 0.8})`); f.addColorStop(1, `rgba(${c},${a * 0.5})`);
    g.fillStyle = f; g.fillRect(0, 0, w, h);
  }

  #sun(time) {
    const { g, w, u } = this, at = { day: [0.62, 14, 5, '#fff6d8'], sunset: [0.66, 40, 7, '#ffdf9e'], night: [0.6, 15, 4, '#eef0e2'] }[time];
    if (time === 'night') { g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 70; i++) g.fillRect(rnd(i, 71) * w, rnd(i, 72) * 45 * u, 1.6, 1.6); }
    g.fillStyle = at[3]; g.beginPath(); g.arc(w * at[0], at[1] * u, at[2] * u, 0, 7); g.fill();
  }

  #clouds(grey) {
    const { g, u } = this, night = this.scene.time === 'night';
    g.fillStyle = night ? 'rgba(90,102,124,.5)' : `rgba(${grey ? '222,228,230' : '255,255,255'},.75)`;
    this.#row(1.5, 46 * u, 11, (x, i) => {
      if (rnd(i, 12) > 0.45 + grey) return;
      const y = (8 + 22 * rnd(i, 13)) * u, s = (2.5 + 2.5 * rnd(i, 14)) * u;
      g.beginPath(); g.arc(x, y, s, 0, 7); g.arc(x + 1.3 * s, y - 0.5 * s, 1.2 * s, 0, 7); g.arc(x + 2.7 * s, y, s, 0, 7); g.rect(x, y, 2.7 * s, s); g.fill();
    });
  }

  /** Repeats items along a layer: par px per metre, one item every `step` px, moved about a little. */
  #row(par, step, k, draw) {
    const off = this.cx * par, a = Math.floor(off / step) - 2, b = Math.ceil((off + this.w) / step) + 1;
    for (let i = a; i <= b; i++) draw(i * step - off + (rnd(i, k) - 0.5) * step * 0.4, i);
  }

  /** A rolling silhouette. base, amp: share of the height. */
  #ridge(color, par, amp, base, seed, step = 20, wave = 260) {
    const { g, w, h, cx } = this;
    g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) g.lineTo(x, h * (base - amp * noise1(seed, (x + cx * par) / wave)));
    g.lineTo(w + step, h); g.fill();
  }

  /** The strip of grass or pavement the near things stand on, at `y` % of the height. */
  #verge(y) { const { g, w, h, u } = this; g.fillStyle = this.snowy ? '#e6ecee' : VERGE[this.scene.place]; g.fillRect(0, y * u, w, h - y * u); }

  #tree(x, y, s, color = '#7f9c74', bark = '#8a7462') {
    const { g } = this;
    g.fillStyle = bark; g.fillRect(x - 0.05 * s, y - 0.5 * s, 0.1 * s, 0.5 * s);
    g.fillStyle = color;
    for (const [dx, dy, r] of [[-0.2, 0.62, 0.25], [0.2, 0.6, 0.25], [0, 0.85, 0.28], [0, 0.6, 0.2]]) { g.beginPath(); g.arc(x + dx * s, y - dy * s, r * s, 0, 7); g.fill(); }
    if (this.snowy) { g.fillStyle = '#f3f7f8'; g.beginPath(); g.arc(x, y - 0.93 * s, 0.24 * s, Math.PI, 0); g.fill(); }
  }

  #pine(x, y, s, color) {
    const { g } = this;
    g.fillStyle = color; g.beginPath();
    for (const [k, r] of [[0.12, 0.27], [0.38, 0.21], [0.64, 0.15]]) { g.moveTo(x - r * s, y - k * s); g.lineTo(x + r * s, y - k * s); g.lineTo(x, y - (k + 0.4) * s); }
    g.fill(); g.fillRect(x - 0.03 * s, y - 0.14 * s, 0.06 * s, 0.14 * s);
    if (this.snowy) { g.fillStyle = '#f3f7f8'; g.beginPath(); g.moveTo(x - 0.07 * s, y - 0.86 * s); g.lineTo(x + 0.07 * s, y - 0.86 * s); g.lineTo(x, y - 1.04 * s); g.fill(); }
  }

  #lamp(x, y, s) {
    const { g } = this;
    g.strokeStyle = '#7d8990'; g.lineWidth = 0.045 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s); g.lineTo(x + 0.2 * s, y - s); g.stroke();
    g.fillStyle = this.scene.time === 'day' ? '#dfe4e2' : '#ffe9ad'; g.fillRect(x + 0.1 * s, y - s, 0.16 * s, 0.05 * s);
    if (this.scene.time !== 'day') { g.fillStyle = 'rgba(255,233,173,.18)'; g.beginPath(); g.moveTo(x + 0.12 * s, y - 0.95 * s); g.lineTo(x + 0.24 * s, y - 0.95 * s); g.lineTo(x + 0.55 * s, y); g.lineTo(x - 0.2 * s, y); g.fill(); }
  }

  /** A row of buildings. Sizes in % of the height; lit: share of windows with light in the evening. */
  #houses(par, step, k, base, [low, high], colors, win) {
    const { g, u, scene } = this, lit = { day: 0, sunset: 0.35, night: 0.5 }[scene.time];
    this.#row(par, step * u, k, (x, i) => {
      const bw = step * u * (0.72 + 0.4 * rnd(i, k + 1)), bh = (low + (high - low) * rnd(i, k + 2)) * u, y = base * u - bh;
      g.fillStyle = colors[Math.floor(rnd(i, k + 3) * colors.length)]; g.fillRect(x, y, bw, bh + 2);
      if (rnd(i, k + 4) > 0.6) g.fillRect(x + bw * 0.2, y - 2 * u, bw * 0.25, 2.2 * u);
      if (this.snowy) { g.fillStyle = '#f3f7f8'; g.fillRect(x - 1, y - 0.6 * u, bw + 2, 0.9 * u); }
      if (!win) return;
      const nx = Math.max(2, Math.floor(bw / (win * u))), ny = Math.floor(bh / (win * 1.15 * u));
      for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
        g.fillStyle = rnd(i * 57 + a * 7 + b * 131, k + 5) < lit ? WINDOW.night : WINDOW.day;
        g.fillRect(x + (a + 0.28) * bw / nx, y + (b + 0.4) * win * 1.15 * u, 0.46 * bw / nx, win * 0.6 * u);
      }
    });
  }

  hills() { this.#ridge('#bfd2d4', 9, 0.16, 0.42, 5); this.#ridge('#a9c1c0', 22, 0.1, 0.55, 9); }

  city() {
    this.#houses(4, 9, 20, 62, [18, 42], ['#b9c6cb', '#c3ced2', '#b1c0c7'], 0);
    this.#houses(14, 17, 30, 66, [22, 40], ['#bfae9f', '#a9b4b6', '#c8bca6', '#b59e94', '#9fb0b5'], 3.4);
    this.#verge(66);
    this.#row(34, 62 * this.u, 40, (x, i) => { if (rnd(i, 41) < 0.6) this.#tree(x, 71 * this.u, 15 * this.u); });
    this.#row(34, 45 * this.u, 42, (x) => this.#lamp(x, 72 * this.u, 26 * this.u));
    this.#row(34, 80 * this.u, 43, (x, i) => { if (rnd(i, 44) < 0.7) this.#car(x, 73 * this.u, 12 * this.u, ['#9c6b62', '#6f8794', '#b7a878', '#8b9196'][i & 3]); });
  }

  works() {
    const { g, u } = this;
    this.#houses(4, 9, 20, 62, [16, 38], ['#b9c6cb', '#c3ced2', '#b1c0c7'], 0);
    this.#row(8, 90 * u, 50, (x) => { // tower cranes
      g.strokeStyle = '#c19a4a'; g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(x, 64 * u); g.lineTo(x, 14 * u); g.moveTo(x - 10 * u, 18 * u); g.lineTo(x + 30 * u, 18 * u); g.lineTo(x, 13 * u); g.lineTo(x - 10 * u, 18 * u); g.moveTo(x + 22 * u, 18 * u); g.lineTo(x + 22 * u, 34 * u); g.stroke();
    });
    this.#houses(14, 22, 30, 66, [16, 32], ['#bfae9f', '#a9b4b6', '#c8bca6'], 3.4);
    this.#verge(66);
    this.#row(34, 95 * u, 52, (x, i) => (i & 1 ? this.#digger(x, 73 * u, 16 * u) : this.#heap(x, 73 * u, 20 * u)));
    this.#row(34, 26 * u, 53, (x, i) => { // striped boards and cones
      if (rnd(i, 54) < 0.4) { g.fillStyle = '#d8784a'; g.beginPath(); g.moveTo(x, 74 * u); g.lineTo(x + 3 * u, 74 * u); g.lineTo(x + 1.5 * u, 69 * u); g.fill(); g.fillStyle = '#f0ede2'; g.fillRect(x + 0.95 * u, 71.4 * u, 1.1 * u, 0.9 * u); return; }
      for (let k = 0; k < 6; k++) { g.fillStyle = k & 1 ? '#efece2' : '#c96a5a'; g.fillRect(x + k * 2 * u, 68.5 * u, 2 * u, 2 * u); }
      g.fillStyle = '#7d8990'; g.fillRect(x + u, 70.5 * u, 0.5 * u, 3.5 * u); g.fillRect(x + 10.5 * u, 70.5 * u, 0.5 * u, 3.5 * u);
    });
  }

  #heap(x, y, s) { const { g } = this; g.fillStyle = '#a08a6c'; g.beginPath(); g.moveTo(x - 0.6 * s, y); g.quadraticCurveTo(x - 0.1 * s, y - 0.75 * s, x + 0.1 * s, y - 0.5 * s); g.quadraticCurveTo(x + 0.3 * s, y - 0.45 * s, x + 0.7 * s, y); g.fill(); }

  #digger(x, y, s) {
    const { g } = this;
    g.fillStyle = '#5f686d'; g.beginPath(); g.roundRect(x, y - 0.22 * s, s, 0.22 * s, 0.1 * s); g.fill();
    g.fillStyle = '#d2a84e'; g.fillRect(x + 0.1 * s, y - 0.55 * s, 0.8 * s, 0.32 * s); g.fillRect(x + 0.45 * s, y - 0.9 * s, 0.35 * s, 0.4 * s);
    g.fillStyle = '#b8cbd1'; g.fillRect(x + 0.52 * s, y - 0.84 * s, 0.2 * s, 0.24 * s);
    g.strokeStyle = '#d2a84e'; g.lineWidth = 0.1 * s; g.beginPath(); g.moveTo(x + 0.85 * s, y - 0.5 * s); g.lineTo(x + 1.3 * s, y - 1.05 * s); g.lineTo(x + 1.65 * s, y - 0.4 * s); g.stroke();
    g.fillStyle = '#5f686d'; g.beginPath(); g.moveTo(x + 1.5 * s, y - 0.42 * s); g.lineTo(x + 1.8 * s, y - 0.42 * s); g.lineTo(x + 1.65 * s, y - 0.12 * s); g.fill();
  }

  #car(x, y, s, color) {
    const { g } = this;
    g.fillStyle = color; g.beginPath(); g.roundRect(x, y - 0.42 * s, 2 * s, 0.32 * s, 0.08 * s); g.fill();
    g.beginPath(); g.moveTo(x + 0.35 * s, y - 0.4 * s); g.lineTo(x + 0.6 * s, y - 0.7 * s); g.lineTo(x + 1.35 * s, y - 0.7 * s); g.lineTo(x + 1.65 * s, y - 0.4 * s); g.fill();
    if (this.snowy) { g.fillStyle = '#f3f7f8'; g.fillRect(x + 0.58 * s, y - 0.76 * s, 0.8 * s, 0.09 * s); }
    g.fillStyle = '#4a545a'; for (const k of [0.42, 1.58]) { g.beginPath(); g.arc(x + k * s, y - 0.12 * s, 0.15 * s, 0, 7); g.fill(); }
  }

  suburb() {
    const { g, u } = this;
    this.#ridge('#c3d3cc', 7, 0.08, 0.5, 5); this.#ridge('#b2c6b4', 13, 0.04, 0.58, 9, 12, 60);
    this.#verge(66);
    this.#row(20, 44 * u, 60, (x, i) => {
      const bw = 24 * u, bh = (10 + 4 * rnd(i, 61)) * u, y = 68 * u;
      g.fillStyle = ['#d4c8b0', '#c5cdc9', '#d6bfae', '#ccd2bb'][Math.floor(rnd(i, 62) * 4)]; g.fillRect(x, y - bh, bw, bh);
      g.fillStyle = this.snowy ? '#f3f7f8' : ['#a8705d', '#87808a', '#94765f'][Math.floor(rnd(i, 63) * 3)];
      g.beginPath(); g.moveTo(x - 2 * u, y - bh); g.lineTo(x + bw / 2, y - bh - 10 * u); g.lineTo(x + bw + 2 * u, y - bh); g.fill();
      const lit = { day: 0, sunset: 0.5, night: 0.7 }[this.scene.time];
      for (const k of [0.14, 0.66]) { g.fillStyle = rnd(i + k, 64) < lit ? WINDOW.night : WINDOW.day; g.fillRect(x + k * bw, y - bh + 3 * u, 4.6 * u, 4 * u); }
      g.fillStyle = '#7d6654'; g.fillRect(x + 0.42 * bw, y - 7 * u, 3.6 * u, 7 * u);
      this.#tree(x + bw + 9 * u, 69 * u, (13 + 6 * rnd(i, 65)) * u);
    });
    g.fillStyle = this.snowy ? '#dfe7ea' : '#f0eee4'; // picket fence
    this.#row(34, 5 * u, 66, (x, i) => { if (Math.floor(i / 7) % 4) { const p = i * 5 * u - this.cx * 34; g.fillRect(p, 69 * u, 1.2 * u, 5 * u); g.fillRect(p, 70.4 * u, 5.1 * u, 0.8 * u); } });
  }

  park() {
    const { g, u } = this;
    this.#ridge('#c0d2c4', 6, 0.05, 0.5, 5, 10, 45); this.#ridge('#a9c0a2', 13, 0.05, 0.58, 9, 10, 55);
    this.#verge(65);
    this.#row(16, 105 * u, 70, (x) => { g.fillStyle = this.snowy ? '#cfdfe6' : '#9dbcc6'; g.beginPath(); g.ellipse(x, 68 * u, 26 * u, 2.2 * u, 0, 0, 7); g.fill(); }); // ponds
    this.#row(24, 24 * u, 71, (x, i) => this.#tree(x, (69 + 2 * rnd(i, 72)) * u, (18 + 12 * rnd(i, 73)) * u, ['#7f9c74', '#8da676', '#74917a'][Math.floor(rnd(i, 74) * 3)]));
    this.#row(34, 70 * u, 75, (x) => this.#lamp(x, 73 * u, 20 * u));
    this.#row(34, 90 * u, 76, (x) => { g.fillStyle = '#94785c'; g.fillRect(x, 69.6 * u, 11 * u, 0.9 * u); g.fillRect(x, 67 * u, 11 * u, 1.3 * u); g.fillStyle = '#6f7a80'; for (const k of [1, 9.4]) g.fillRect(x + k * u, 67 * u, 0.7 * u, 6 * u); }); // benches
  }

  mountains() {
    const { g, w, h, u, cx } = this;
    for (const [par, base, amp, k, color] of [[2.5, 40, 28, 80, '#b4c2cd'], [6, 52, 22, 84, '#9fb0b8']]) {
      const step = 26 * u, off = cx * par, peak = (i) => [i * step - off + (rnd(i, k) - 0.5) * step * 0.5, (base - (i & 1 ? 0.25 : 0.55 + 0.45 * rnd(i, k + 1)) * amp) * u];
      const a = Math.floor(off / step) - 1, b = Math.ceil((off + w) / step) + 1;
      g.fillStyle = color; g.beginPath(); g.moveTo(peak(a)[0], h);
      for (let i = a; i <= b; i++) g.lineTo(...peak(i));
      g.lineTo(peak(b)[0], h); g.fill();
      g.fillStyle = '#eef3f4'; // snow caps
      for (let i = a; i <= b; i++) if (!(i & 1)) {
        const [x, y] = peak(i), [lx, ly] = peak(i - 1), [rx, ry] = peak(i + 1), f = 0.3;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rx - x) * f, y + (ry - y) * f); g.lineTo(x + (rx - x) * 0.1, y + (ry - y) * 0.24); g.lineTo(x, y + (ry - y) * f * 1.1); g.lineTo(x + (lx - x) * 0.12, y + (ly - y) * 0.22); g.lineTo(x + (lx - x) * f, y + (ly - y) * f); g.fill();
      }
    }
    this.#ridge('#93a78f', 12, 0.06, 0.6, 9);
    this.#row(12, 9 * u, 88, (x, i) => this.#pine(x, (60 - 5 * noise1(9, (x + cx * 12) / 260) + 3) * u, (9 + 6 * rnd(i, 89)) * u, '#7d957f'));
    this.#verge(67);
    this.#row(30, 30 * u, 90, (x, i) => (rnd(i, 91) < 0.75 ? this.#pine(x, (71 + 2 * rnd(i, 92)) * u, (22 + 14 * rnd(i, 93)) * u, ['#64806b', '#6e8a70'][i & 1]) : this.#rock(x, 73 * u, 9 * u)));
  }

  forest() {
    const { u } = this;
    this.#ridge('#b9cbbd', 5, 0.06, 0.4, 5, 10, 60); this.#ridge('#a3b9a3', 10, 0.05, 0.5, 9, 10, 45);
    this.#row(13, 7 * u, 95, (x, i) => this.#pine(x, 64 * u, (26 + 12 * rnd(i, 96)) * u, ['#8ea68f', '#86a08a'][i & 1]));
    this.#verge(63);
    this.#row(22, 15 * u, 97, (x, i) => (rnd(i, 98) < 0.7 ? this.#pine(x, (67 + 2 * rnd(i, 99)) * u, (36 + 16 * rnd(i, 100)) * u, ['#6d8a70', '#76917a'][i & 1]) : this.#tree(x, 68 * u, 30 * u)));
    this.#row(34, 46 * u, 101, (x, i) => (rnd(i, 102) < 0.6 ? this.#pine(x, 73 * u, (50 + 20 * rnd(i, 103)) * u, '#58745f') : this.#rock(x, 74 * u, 6 * u)));
  }

  #rock(x, y, s) { const { g } = this; g.fillStyle = '#9aa29f'; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - 0.6 * s, y - 0.6 * s); g.lineTo(x + 0.1 * s, y - 0.85 * s); g.lineTo(x + 0.8 * s, y - 0.4 * s); g.lineTo(x + s, y); g.fill(); }
}
