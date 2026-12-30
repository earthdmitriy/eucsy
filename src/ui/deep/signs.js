import { chance } from './heap.js';

const W = 256, H = 128, ROWS = 8, COLS = 8; // points of one picture; how many the sheet has

/** Jokes on signs that hang too low: the key of the text (joke.* in the language packs), the kind of board, and where it may hang: 'any', a place, a weather, 'night' or 'snow'. */
export const JOKES = [
  ['face', 'warn', 'any'], ['duck', 'warn', 'any'], ['read', 'rule', 'any'], ['tall', 'info', 'any'], ['self', 'warn', 'any'], ['last', 'rule', 'any'], ['teeth', 'info', 'any'], ['brakes', 'rule', 'any'], ['hello', 'info', 'any'], ['bow', 'rule', 'any'],
  ['dentist', 'info', 'city'], ['open', 'wood', 'city'], ['dentist', 'info', 'suburb'], ['open', 'wood', 'suburb'], ['since', 'works', 'works'], ['limit', 'works', 'works'],
  ...['mountains', 'forest', 'park', 'hills'].flatMap((p) => [['branch', 'wood', p], ['shade', 'wood', p]]),
  ['night', 'works', 'night'], ['rain', 'info', 'rain'], ['fog', 'warn', 'fog'], ['snow', 'info', 'snow'],
];
/** The joke for the low sign o of this ride. Those about the place and the weather take turns with the rest. */
export function jokeOn({ cfg, terrain }, o) {
  const { place, weather, time } = cfg.scene, near = [place, time, weather, cfg.terrain.snow && 'snow'], seed = terrain.seed % 9973;
  const shuffled = (all) => all.map((j, i) => [chance(i + 1, seed), j]).sort((a, b) => a[0] - b[0]).map((e) => e[1]), own = shuffled(JOKES.filter((j) => near.includes(j[2]))), any = shuffled(JOKES.filter((j) => j[2] === 'any')); // in another order on every road
  const deck = any.flatMap((j, i) => (i < own.length ? [own[i], j] : [j]));
  return deck[terrain.features(0, o.from).overhead.filter((q) => q.kind === 'sign' && q.from < o.from).length % deck.length];
}

const LOOK = { info: ['#1f5fa8', '#ffffff', '#ffffff'], rule: ['#f7f5ee', '#c0392b', '#1b2126'], works: ['#e8862a', '#1b2126', '#1b2126'], wood: ['#a67c50', '#6b4a2c', '#3a2614'], warn: ['#f0c022', '#16191c', '#16191c'] };
const triangle = (g) => { g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(70, 12); g.lineTo(130, 118); g.lineTo(10, 118); g.closePath(); g.fillStyle = '#f7f5ee'; g.fill(); g.strokeStyle = '#c0392b'; g.lineWidth = 13; g.stroke(); g.fillStyle = g.strokeStyle = '#1b2126'; };

/** Text in as many lines as it needs, as large as it fits into w x h around the middle. */
function write(g, text, x, y, w, h) {
  for (let size = 46; ; size -= 2) {
    g.font = `800 ${size}px system-ui, sans-serif`; const lines = [''];
    for (const word of text.split(' ')) { const next = `${lines.at(-1)} ${word}`.trim(); if (g.measureText(next).width <= w || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(word); }
    if (size > 14 && (lines.length * size * 1.08 > h || lines.some((l) => g.measureText(l).width > w))) continue;
    lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.08 + size * 0.04)); return;
  }
}

/** The pictures on the signs, drawn once each on one sheet. */
export class Signs {
  constructor(gl) {
    this.gl = gl; this.cells = new Map(); this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.g = this.canvas.getContext('2d', { willReadFrequently: true }); this.fresh = [];
    this.texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W * COLS, H * ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }

  /** The place on the sheet of a picture w x h; when the sheet is full, the oldest is painted over. */
  #cell(key, w, h, paint) {
    let i = this.cells.get(key);
    if (i === undefined) {
      this.next = ((this.next ?? -1) + 1) % (ROWS * COLS); i = this.next; for (const [k, v] of this.cells) if (v === i) this.cells.delete(k);
      this.cells.set(key, i);
      const { g } = this; g.save(); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; paint(g); g.restore(); this.fresh.push([i, g.getImageData(0, 0, W, H)]);
    }
    const x = (i % COLS) * W, y = Math.floor(i / COLS) * H, e = 1; return [(x + e) / (W * COLS), (y + e) / (H * ROWS), (x + w - e) / (W * COLS), (y + h - e) / (H * ROWS)];
  }

  distance(x, unit) { return this.#cell(`${x}${unit}`, 256, 128, (g) => { g.fillStyle = '#f4f1e6'; g.beginPath(); g.roundRect(2, 2, 252, 124, 18); g.fill(); g.fillStyle = '#39454d'; g.font = '800 82px system-ui, sans-serif'; g.fillText(`${x} ${unit}`, 128, 69, 232); }); }

  slope(degrees) { return this.#cell(`s${degrees}`, 140, 128, (g) => { triangle(g); g.font = '800 38px system-ui, sans-serif'; g.fillText(`${Math.abs(degrees)}°`, 73, 90); }); }

  /** The board of a low sign, with words and a striped edge at the bottom. */
  board(look, text) {
    return this.#cell(look + text, 256, 128, (g) => {
      const [back, rim, ink] = LOOK[look]; g.fillStyle = back; g.beginPath(); g.roundRect(1, 1, 254, 126, 5); g.fill();
      if (look === 'wood') { g.strokeStyle = rim; g.globalAlpha = 0.45; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(4, 12 + i * 13); g.bezierCurveTo(80, 6 + i * 13 + 5 * (i % 3), 170, 20 + i * 13 - 4 * (i % 2), 252, 11 + i * 13); g.stroke(); } g.globalAlpha = 1; } else { g.strokeStyle = rim; g.lineWidth = look === 'rule' ? 9 : 5; g.beginPath(); g.roundRect(7, 7, 242, 94, 6); g.stroke(); }
      g.fillStyle = ink; write(g, text, 128, 54, 224, 86);
      g.fillStyle = '#f0c022'; g.fillRect(1, 106, 254, 21); g.fillStyle = '#16191c'; for (let x = -8; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 127); g.lineTo(x + 16, 127); g.lineTo(x + 32, 106); g.lineTo(x + 16, 106); g.fill(); }
    });
  }

  finish() { return this.#cell('finish', 256, 48, (g) => { for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) { g.fillStyle = (i + k) & 1 ? '#15191c' : '#f4f3ee'; g.fillRect(i * 16, k * 16, 16, 16); } }); }

  use() {
    const { gl } = this; gl.bindTexture(gl.TEXTURE_2D, this.texture); if (!this.fresh.length) return;
    for (const [i, picture] of this.fresh) gl.texSubImage2D(gl.TEXTURE_2D, 0, (i % COLS) * W, Math.floor(i / COLS) * H, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D); this.fresh = [];
  }
}
