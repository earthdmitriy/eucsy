import { applyPreset, currentPreset, get, PRESETS, set } from '../sim/presets.js';
import { GROUPS } from './settings.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export const randomSeed = () => Math.random().toString(36).slice(2, 8);

/** Builds the setup form. onChange(item, value) fires for every edit, onPreset() after a ready-made wheel is chosen. */
export function buildPanel(root, cfg, onChange, onPreset) {
  const open = new Set([...root.querySelectorAll('details[open] > summary')].map((s) => s.textContent)); // survive a rebuild
  root.replaceChildren();
  let n = 0;
  const pick = el('select', { id: 'preset', onchange: () => { if (pick.value) { applyPreset(cfg, pick.value); onPreset(); } } },
    el('option', { value: '', textContent: 'Custom' }), ...Object.entries(PRESETS).map(([k, p]) => el('option', { value: k, textContent: p.name })));
  pick.value = currentPreset(cfg);
  root.append(el('div', { className: 'field' }, el('label', { htmlFor: 'preset', textContent: 'Wheel' }), pick));
  for (const g of GROUPS) {
    const box = g.title ? el('details', { open: open.has(g.title) }, el('summary', { textContent: g.title })) : root;
    if (g.title) {
      root.append(box);
      if (g.summary) {
        const p = el('p', { className: 'note', textContent: g.summary(cfg) });
        box.append(p);
        box.addEventListener('input', () => { p.textContent = g.summary(cfg); });
      }
      if (g.items.some((i) => !i.live)) box.append(el('p', { className: 'note', textContent: 'Items marked * take effect on the next ride.' }));
    }
    for (const it of g.items) {
      const id = `f${n++}`, value = get(cfg, it.path), star = g.title && !it.live ? ' *' : '';
      const commit = (v) => { set(cfg, it.path, v); pick.value = currentPreset(cfg); onChange(it, v); };
      if (it.type === 'check') {
        const i = el('input', { type: 'checkbox', id, checked: value, onchange: () => commit(i.checked) });
        box.append(el('div', { className: 'check' }, i, el('label', { htmlFor: id, textContent: it.label + star })));
        continue;
      }
      const row = el('div', { className: 'field' }, el('label', { htmlFor: id, textContent: it.label + star }));
      if (it.type === 'range') {
        const out = el('output', { textContent: it.show(value) });
        const i = el('input', { type: 'range', id, min: it.min, max: it.max, step: it.step });
        i.value = value;
        i.oninput = () => { out.textContent = it.show(+i.value); commit(+i.value); };
        row.append(out, i);
      } else if (it.type === 'select') {
        const i = el('select', { id, onchange: () => commit(i.value) }, ...Object.entries(it.options).map(([v, t]) => el('option', { value: v, textContent: t })));
        i.value = value;
        row.append(i);
      } else {
        row.classList.add('seed');
        const i = el('input', { type: 'text', id, value, maxLength: 40, spellcheck: false, oninput: () => commit(i.value) });
        row.append(i, el('button', { type: 'button', textContent: 'Random', onclick: () => { i.value = randomSeed(); commit(i.value); } }));
      }
      box.append(row);
    }
  }
}
