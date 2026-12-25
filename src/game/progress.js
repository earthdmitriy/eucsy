import { LEVELS, levelOf } from './missions.js';

const KEY = 'eucsy.progress.v2', OLD = 'eucsy.progress.v1'; // v1 knew no levels: everything was easy
const time = (v) => Number.isFinite(v) && v > 0;

/**
 * Which missions are done, the best times at each level, the number of tries and the chosen level. Kept in the browser's storage.
 * storage: anything with getItem and setItem. Without one, or if it refuses, progress lasts until the page is closed.
 */
export class Progress {
  constructor(storage, missions) {
    this.storage = storage; this.missions = missions; this.saved = true; this.level = 'normal';
    this.#clear();
    try {
      const now = storage.getItem(KEY), d = JSON.parse(now ?? storage.getItem(OLD)) ?? {};
      if (d.level in LEVELS) this.level = d.level;
      for (const m of missions) { // take only what makes sense
        for (const level of Object.keys(LEVELS)) if (time(d.best?.[level]?.[m.id])) this.best[level][m.id] = d.best[level][m.id];
        if (now === null && time(d.best?.[m.id])) this.best[levelOf(m, 'easy')][m.id] = d.best[m.id];
        if (Number.isInteger(d.tries?.[m.id]) && d.tries[m.id] > 0) this.tries[m.id] = d.tries[m.id];
      }
    } catch { /* nothing stored, or it is damaged: start afresh */ }
  }

  #clear() { this.best = Object.fromEntries(Object.keys(LEVELS).map((k) => [k, {}])); this.tries = {}; }

  #save() {
    try { this.storage.setItem(KEY, JSON.stringify({ level: this.level, best: this.best, tries: this.tries })); this.saved = true; } catch { this.saved = false; }
  }

  choose(level) { this.level = level; this.#save(); }

  /** Best time at the chosen level, or undefined. */
  bestOf(m, level = this.level) { return this.best[levelOf(m, level)][m.id]; }

  /** The hardest level at which a mission has been done, or null. */
  medal(id) { return Object.keys(LEVELS).reverse().find((k) => id in this.best[k]) ?? null; }

  /** Done at any level. */
  done(id) { return this.medal(id) !== null; }

  /** A mission opens once the one before it is done. */
  open(id) {
    const i = this.missions.findIndex((m) => m.id === id);
    return i === 0 || (i > 0 && (this.done(id) || this.done(this.missions[i - 1].id)));
  }

  /** The mission to play next: the first one not done, or null after the last. */
  get next() { return this.missions.find((m) => !this.done(m.id)) ?? null; }

  get count() { return this.missions.filter((m) => this.done(m.id)).length; }

  attempt(id) { this.tries[id] = (this.tries[id] ?? 0) + 1; this.#save(); }

  /** Notes a mission finished at the chosen level. Returns { first, record, best } for the completion card. */
  finish(m, seconds) {
    const table = this.best[levelOf(m, this.level)], before = table[m.id], record = before === undefined || seconds < before;
    if (record) table[m.id] = seconds;
    this.#save();
    return { first: before === undefined, record, best: table[m.id] };
  }

  reset() { this.#clear(); this.#save(); }
}
