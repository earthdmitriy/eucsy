import { CHAPTERS, LEVELS, levelOf, MISSIONS } from '../game/missions.js';
import { GROUNDS, PLACES, TIMES, WEATHERS } from '../sim/config.js';
import { PRESETS } from '../sim/presets.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

const THINGS = { gravel: 'loose gravel', dirt: 'dirt', sand: 'sand', potholes: 'potholes', kerbs: 'kerbs', overhead: 'low signs and branches', ice: 'ice', snow: 'snow', grass: 'tall grass', water: 'puddles', mud: 'mud', roller: 'waves' };
/** "Park, day, cloudy" and "350 m on dirt, sand". */
function conditions(m) {
  const [place, weather, time] = m.scene, laid = (m.terrain.track ?? []).map(([kind]) => kind);
  const on = Object.keys(THINGS).filter((k) => m.terrain[k] || laid.includes(k)).map((k) => THINGS[k]);
  if (laid.includes('cobbles')) on.unshift('cobbles');
  if (m.terrain.track?.some((p) => Math.abs(p[2]) > 12)) on.unshift(`slopes up to ${Math.max(...m.terrain.track.map((p) => Math.abs(p[2] ?? 0)))}°`);
  const ground = m.terrain.ground ?? 'road';
  return [`${PLACES[place]}, ${TIMES[time].toLowerCase()}, ${WEATHERS[weather].toLowerCase()}, ${GROUNDS[ground].split(':')[0].toLowerCase()}${laid.includes('stone') && ground !== 'stone' ? ' and bare rock' : ''}`, on.length ? `Watch out for ${on.join(', ')}` : 'Nothing special on the road'];
}

/** Fills the mission list. onPick(mission) fires for an open mission, onReset() after a confirmed reset, onLevel() after a change of difficulty. */
export function buildMissions(root, progress, current, onPick, onReset, onLevel) {
  const next = progress.next;
  root.replaceChildren(el('p', { className: 'note', textContent: next ? `${progress.count} of ${MISSIONS.length} done` : 'All done. The neighbour is still practising.' }),
    el('div', { className: 'levels' }, ...Object.entries(LEVELS).map(([k, l]) => {
      const b = el('button', { type: 'button', textContent: l.name, onclick: () => { progress.choose(k); onLevel(); } });
      b.classList.toggle('on', k === progress.level); b.setAttribute('aria-pressed', k === progress.level);
      return b;
    })), el('p', { className: 'note', textContent: LEVELS[progress.level].note }));
  CHAPTERS.forEach((c, i) => {
    const list = el('ol', { className: 'missions' });
    for (const m of MISSIONS.filter((x) => x.chapter === i)) {
      const open = progress.open(m.id), best = progress.bestOf(m), medal = progress.medal(m.id);
      const b = el('button', { type: 'button', disabled: !open, onclick: () => onPick(m) },
        el('span', { textContent: open ? m.title : 'Locked' }), el('small', { textContent: best ? `✓ ${clock(best)}` : medal ? `✓ ${LEVELS[medal].name.toLowerCase()}` : open ? `${m.distance} m` : '' }));
      b.classList.toggle('next', m === next); b.classList.toggle('on', m === current);
      if (m === current) b.setAttribute('aria-current', 'true');
      list.append(el('li', {}, b));
    }
    root.append(el('h2', { textContent: c.title }), list);
  });
  if (!progress.saved) root.append(el('p', { className: 'note', textContent: 'This browser does not let the page store anything, so progress is lost when you close it.' }));
  if (progress.count) {
    let sure = false;
    const b = el('button', { type: 'button', className: 'quiet', textContent: 'Reset progress', onclick: () => { if (sure) { progress.reset(); onReset(); } else { sure = true; b.textContent = 'Press again to erase all progress'; } } });
    root.append(b);
  }
}

/** The card before a ride. */
export function introCard(root, m, progress, act) {
  const [where, what] = conditions(m), best = progress.bestOf(m), level = levelOf(m, progress.level);
  root.replaceChildren(
    el('p', { className: 'over', textContent: `${CHAPTERS[m.chapter].title} · mission ${MISSIONS.findIndex((x) => x.id === m.id) + 1} · ${LEVELS[level].name.toLowerCase()}${level === progress.level ? '' : ', always'}` }),
    el('h2', { textContent: m.title }), el('p', { className: 'tale', textContent: m.intro }),
    ...(m.buys ? [el('p', { className: 'new', textContent: `New wheel! ${PRESETS[m.wheel].name}` })] : []),
    el('p', { className: 'facts', textContent: `${m.distance} m${m.limit ? ` in ${clock(m.limit)}` : ''}. ${where}. ${what}.${best ? ` Your best: ${clock(best)}.` : ''}` }),
    ...(m.hint ? [el('p', { className: 'new', textContent: m.hint })] : []),
    ...(m.skill[1] ? [] : [el('p', { className: 'new', textContent: 'Too tired to react: he will not brake, duck or hop by himself. That is up to you.' })]),
    el('div', {}, el('button', { type: 'button', className: 'main', textContent: 'Ride', onclick: act.ride }), el('button', { type: 'button', textContent: 'All missions', onclick: act.list })),
  );
}

/** The card after the finish. */
export function doneCard(root, m, { time, falls: fell }, result, tries, following, act) {
  const falls = tries - 1;
  const score = `${clock(time)}${result.first ? '' : result.record ? ', a new best' : `, your best is ${clock(result.best)}`}. ${falls < 1 ? 'First try' : `Try number ${tries}`}${fell ? `, with ${fell === 1 ? 'one step' : `${fell} steps`} off the wheel on the way` : ''}.`;
  root.replaceChildren(
    el('p', { className: 'over', textContent: 'Mission complete' }), el('h2', { textContent: m.title }),
    el('p', { className: 'tale', textContent: m.done }), el('p', { className: 'facts', textContent: score }),
    el('div', {}, following ? el('button', { type: 'button', className: 'main', textContent: `Next: ${following.title}`, onclick: () => act.pick(following) }) : el('button', { type: 'button', className: 'main', textContent: 'All missions', onclick: act.list }),
      el('button', { type: 'button', textContent: 'Ride it again', onclick: act.again }), ...(following ? [el('button', { type: 'button', textContent: 'All missions', onclick: act.list })] : [])),
  );
}
