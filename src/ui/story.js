import { CHAPTERS, LEVELS, levelOf, MISSIONS } from '../game/missions.js';
import { getLang, has, t } from './i18n.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export const titleOf = (m) => t(`mission.${m.id}.title`);

/** "one step" / "3 steps", with Russian agreement for 2–4 and 5+. */
function stepsOff(n) {
  if (n === 1) return t('story.step');
  if (getLang() !== 'ru') return t('story.steps', { n });
  const a = n % 10, b = n % 100;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return t('story.steps', { n });
  return t('story.stepsMany', { n });
}
const chapterOf = (i) => t(`chapter.${i}`);
const levelName = (k) => t(`level.${k}`);

/** "Park, day, cloudy" and "350 m on dirt, sand". */
function conditions(m) {
  const [place, weather, time] = m.scene, laid = (m.terrain.track ?? []).map(([kind]) => kind);
  const on = Object.keys({ gravel: 1, dirt: 1, sand: 1, potholes: 1, kerbs: 1, overhead: 1, ice: 1, snow: 1, grass: 1, water: 1, mud: 1, roller: 1 })
    .filter((k) => m.terrain[k] || laid.includes(k)).map((k) => t(`thing.${k}`));
  if (laid.includes('cobbles')) on.unshift(t('story.cobbles'));
  if (m.terrain.track?.some((p) => Math.abs(p[2]) > 12)) on.unshift(t('story.slopes', { n: Math.max(...m.terrain.track.map((p) => Math.abs(p[2] ?? 0))) }));
  const ground = m.terrain.ground ?? 'road';
  const where = `${t(`place.${place}`)}, ${t(`time.${time}`).toLowerCase()}, ${t(`weather.${weather}`).toLowerCase()}, ${t(`ground.${ground}`).split(':')[0].toLowerCase()}${laid.includes('stone') && ground !== 'stone' ? t('story.rock') : ''}`;
  return [where, on.length ? t('story.watch', { what: on.join(', ') }) : t('story.nothing')];
}

/** Fills the mission list. onPick(mission) fires for an open mission, onReset() after a confirmed reset, onLevel() after a change of difficulty. */
export function buildMissions(root, progress, current, onPick, onReset, onLevel) {
  const next = progress.next;
  root.replaceChildren(el('p', { className: 'note', textContent: next ? t('story.done', { n: progress.count, all: MISSIONS.length }) : t('story.allDone') }),
    el('div', { className: 'levels' }, ...Object.keys(LEVELS).map((k) => {
      const b = el('button', { type: 'button', textContent: levelName(k), onclick: () => { progress.choose(k); onLevel(); } });
      b.classList.toggle('on', k === progress.level); b.setAttribute('aria-pressed', k === progress.level);
      return b;
    })), el('p', { className: 'note', textContent: t(`level.${progress.level}Note`) }));
  CHAPTERS.forEach((c, i) => {
    const list = el('ol', { className: 'missions' });
    for (const m of MISSIONS.filter((x) => x.chapter === i)) {
      const open = progress.open(m.id), best = progress.bestOf(m), medal = progress.medal(m.id);
      const b = el('button', { type: 'button', disabled: !open, onclick: () => onPick(m) },
        el('span', { textContent: open ? titleOf(m) : t('story.locked') }), el('small', { textContent: best ? `✓ ${clock(best)}` : medal ? `✓ ${levelName(medal).toLowerCase()}` : open ? `${m.distance} ${t('hud.m')}` : '' }));
      b.classList.toggle('next', m === next); b.classList.toggle('on', m === current);
      if (m === current) b.setAttribute('aria-current', 'true');
      list.append(el('li', {}, b));
    }
    root.append(el('h2', { textContent: chapterOf(i) }), list);
  });
  if (!progress.saved) root.append(el('p', { className: 'note', textContent: t('story.noStore') }));
  if (progress.count) {
    let sure = false;
    const b = el('button', { type: 'button', className: 'quiet', textContent: t('story.reset'), onclick: () => { if (sure) { progress.reset(); onReset(); } else { sure = true; b.textContent = t('story.resetSure'); } } });
    root.append(b);
  }
}

/** The card before a ride. act.wheels: presets he already owns; act.wheel: the one chosen; act.onWheel(key) when he picks another. */
export function introCard(root, m, progress, act) {
  const [where, what] = conditions(m), best = progress.bestOf(m), level = levelOf(m, progress.level);
  const wheels = act.wheels ?? [m.wheel], chosen = act.wheel ?? m.wheel;
  const pick = el('select', { id: 'mission-wheel', onchange: () => act.onWheel?.(pick.value) },
    ...wheels.map((k) => el('option', { value: k, textContent: t(`preset.${k}`) })));
  pick.value = chosen;
  root.replaceChildren(
    el('p', { className: 'over', textContent: `${chapterOf(m.chapter)} · ${t('story.missionN', { n: MISSIONS.findIndex((x) => x.id === m.id) + 1 })} · ${levelName(level).toLowerCase()}${level === progress.level ? '' : t('story.always')}` }),
    el('h2', { textContent: titleOf(m) }), el('p', { className: 'tale', textContent: t(`mission.${m.id}.intro`) }),
    ...(m.buys ? [el('p', { className: 'new', textContent: t('story.newWheel', { name: t(`preset.${m.wheel}`) }) })] : []),
    el('p', { className: 'facts', textContent: `${m.limit ? t('story.inTime', { n: m.distance, time: clock(m.limit) }) : t('story.length', { n: m.distance })}. ${where}. ${what}.${best ? ` ${t('story.best', { time: clock(best) })}` : ''}` }),
    ...(has(`mission.${m.id}.hint`) ? [el('p', { className: 'new', textContent: t(`mission.${m.id}.hint`) })] : []),
    ...(m.skill[1] ? [] : [el('p', { className: 'new', textContent: t('story.tired') })]),
    el('label', { className: 'pick', htmlFor: 'mission-wheel' }, t('story.wheel'), pick),
    el('div', {}, el('button', { type: 'button', className: 'main', textContent: t('story.ride'), onclick: act.ride }), el('button', { type: 'button', textContent: t('story.all'), onclick: act.list })),
  );
}

/** The card after the finish. */
export function doneCard(root, m, { time, falls: fell }, result, tries, following, act) {
  const falls = tries - 1;
  const off = fell ? t('story.off', { what: stepsOff(fell) }) : '';
  const score = `${clock(time)}${result.first ? '' : result.record ? t('story.newBest') : t('story.yourBest', { time: clock(result.best) })}. ${falls < 1 ? t('story.first') : t('story.tryN', { n: tries })}${off}.`;
  root.replaceChildren(
    el('p', { className: 'over', textContent: t('story.complete') }), el('h2', { textContent: titleOf(m) }),
    el('p', { className: 'tale', textContent: t(`mission.${m.id}.done`) }), el('p', { className: 'facts', textContent: score }),
    el('div', {}, following ? el('button', { type: 'button', className: 'main', textContent: t('story.next', { title: titleOf(following) }), onclick: () => act.pick(following) }) : el('button', { type: 'button', className: 'main', textContent: t('story.all'), onclick: act.list }),
      el('button', { type: 'button', textContent: t('story.again'), onclick: act.again }), ...(following ? [el('button', { type: 'button', textContent: t('story.all'), onclick: act.list })] : [])),
  );
}
