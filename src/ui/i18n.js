import { en } from './locales/en.js';
import { ru } from './locales/ru.js';

/**
 * Language packs. To add a language, write a pack with the same keys as `en`
 * in `locales/` and put it here. Missing keys fall back to English.
 */
export const PACKS = { en, ru };
export const LANGS = ['en', 'ru'];

const STORE = 'eucsy.lang';
const listeners = [];
let storage = null;
try { storage = globalThis.localStorage ?? null; } catch { /* the browser forbids it */ }

function detect() {
  try {
    const saved = storage?.getItem(STORE);
    if (saved && PACKS[saved]) return saved;
  } catch { /* ignore */ }
  const nav = (globalThis.navigator?.language || 'en').toLowerCase();
  const short = nav.slice(0, 2);
  return PACKS[short] ? short : 'en';
}

let lang = detect();

const lookup = (pack, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), pack);
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
const isThing = (v) => v && typeof v === 'object' && (v.kind || v.type) && !v.key;

/** Current language id. */
export const getLang = () => lang;

/** Registers a callback for language changes. */
export function onLang(fn) { listeners.push(fn); }

/** Switches language, remembers it, and refreshes the page chrome. */
export function setLang(id) {
  if (!PACKS[id] || id === lang) { applyDom(); return; }
  lang = id;
  try { storage?.setItem(STORE, id); } catch { /* ignore */ }
  applyDom();
  for (const fn of listeners) fn(id);
}

/** Looks up a string. `{name}` in the text is replaced from `vars`. */
export function t(key, vars, fallback) {
  let s = lookup(PACKS[lang], key) ?? lookup(en, key) ?? fallback ?? key;
  if (typeof s !== 'string') return fallback ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v ?? '');
  return s;
}

/** Mission, chapter or fail text. */
export function mt(kind, id, field) {
  return t(`${kind}.${id}.${field}`);
}

/** True when the current pack, or English, has a string at `key`. */
export function has(key) {
  return typeof lookup(PACKS[lang], key) === 'string' || typeof lookup(en, key) === 'string';
}

/** A list of strings at `key`, such as the remarks after a fall. */
export function list(key) {
  const v = lookup(PACKS[lang], key) ?? lookup(en, key);
  return Array.isArray(v) ? v : [];
}

const fill = (pack, msg, vars) => {
  const out = {};
  for (const [k, v] of Object.entries(vars)) {
    if (v && typeof v === 'object' && v.key) out[k] = say(v);
    else if (isThing(v)) {
      const cse = pack.cases?.[msg.key]?.[k] ?? 'nom';
      const text = pack.name(v, cse);
      out[k] = text;
      out[k[0].toUpperCase() + k.slice(1)] = cap(text);
      out.gender = pack.gender(v);
    } else out[k] = v ?? '';
  }
  if (out.part && pack.part) {
    const id = vars.part;
    out.part = pack.part[id] ?? id;
    out.Part = cap(out.part);
    if (pack.hitPart?.[id]) { out.hit = pack.hitPart[id]; out.Hit = cap(out.hit); }
  }
  if (out.what && pack.what) out.what = pack.what[vars.what] ?? out.what;
  if (vars.kind && pack.climb) out.climb = pack.climb[vars.kind] ?? vars.kind;
  if (typeof vars.faster === 'boolean') out.faster = vars.faster ? pack.faster : pack.slower;
  if (vars.times != null && pack.timesWord) out.timesWord = pack.timesWord(+vars.times);
  return out;
};

/** Renders a `{ key, vars }` line the simulator emitted. A bare key is looked up as it is. */
export function say(msg) {
  if (msg == null || msg === '') return '';
  if (typeof msg === 'string') return t(msg);
  const pack = PACKS[lang];
  const vars = fill(pack, msg, msg.vars ?? {});
  const node = lookup(pack, msg.key) ?? lookup(en, msg.key);
  if (node && typeof node === 'object') {
    const sub = msg.vars?.part && node[msg.vars.part] ? msg.vars.part : vars.gender;
    if (typeof node[sub] === 'string') return t(`${msg.key}.${sub}`, vars);
  }
  return t(msg.key, vars);
}

/** Surface name from the simulator, including "snow over road". */
export function surfaceName(name) {
  if (!name) return '';
  const over = name.match(/^(.+) over (.+)$/);
  if (over) return t('surf.over', { cover: surfaceName(over[1]), ground: surfaceName(over[2]) });
  const key = `surf.${name.replaceAll(' ', '_')}`;
  return lookup(PACKS[lang], key) ?? lookup(en, key) ?? name;
}

/** Fills every marked node and the document language. */
export function applyDom(root = globalThis.document) {
  if (!root) return;
  if (root === document) {
    document.documentElement.lang = lang;
    document.title = t('app.title');
  }
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
}

if (globalThis.document) applyDom();
