import { MISSIONS, MissionRun, missionConfig, ownedWheels } from '../game/missions.js';
import { Progress } from '../game/progress.js';
import { set } from '../sim/presets.js';
import { Simulator } from '../sim/simulator.js';
import { bindControls } from './controls.js';
import { applyDom, getLang, has, LANGS, list, onLang, say, setLang, surfaceName, t } from './i18n.js';
import { buildPanel, randomSeed } from './panel.js';
import { Renderer, Traces } from './render.js';
import { fromQuery, toQuery } from './settings.js';
import { buildMissions, clock, doneCard, introCard, titleOf } from './story.js';

const $ = (s) => document.querySelector(s);
const asked = location.hash; // as the page was opened: the first ride writes its own address over it
const cfg = fromQuery(asked.slice(1)); // the free ride
if (!asked.includes('terrain.seed')) cfg.terrain.seed = randomSeed();
let storage = null;
try { storage = localStorage; } catch { /* the browser forbids it: progress lasts until the page is closed */ }
const progress = new Progress(storage, MISSIONS);
const START = 'eucsy.start.v1', LOOK = 'eucsy.look.v2'; // v1 was the trial with one mission

const view = new Renderer($('#scene'), $('#deep')), traces = new Traces($('#traces'));
// On an upright phone the ride data is a panel at the bottom, and the view makes room for it.
const upright = matchMedia('(orientation: portrait) and (max-width: 760px)'), room = () => {
  const panel = $('#gauges'), charts = $('#traces'), inside = upright.matches;
  if (inside !== panel.contains(charts)) { if (inside) panel.insertBefore(charts, $('#load')); else $('#chrome').after(charts); }
  traces.cols = inside ? 2 : 1;
  view.floor = inside ? panel.getBoundingClientRect().top : null;
};
new ResizeObserver(room).observe($('#gauges')); room(); addEventListener('resize', room); upright.addEventListener('change', room);
let noticed = -1, dived = false, kick = 0, sim, paused = false, slow = false, data = null; // data: charts and extra gauges; null: shown in free rides only
let mission = null, run = null, counted = false; // the mission being ridden, this attempt, and whether it counts as a try yet
let rideWheel = null; // the preset chosen on the mission card
let look = null; // 'flat' if the player does not want depth
try { look = storage?.getItem(LOOK) ?? null; } catch { /* ignore */ }
let starting = false, booted = false, tab = 'missions', lastDone = null, startTab = 'ride';

function newRide() {
  if (mission) {
    const wheels = ownedWheels(progress);
    if (!wheels.includes(rideWheel)) rideWheel = mission.wheel;
  }
  sim = new Simulator(mission ? missionConfig(mission, progress.level, rideWheel) : cfg);
  run = mission ? new MissionRun(mission) : null; counted = false;
  view.goal = mission?.distance ?? null; view.deepOn = look !== 'flat';
  traces.clear(); dived = false; noticed = -1;
  view.snap(sim);
  paused = false;
  $('#fall').hidden = true; $('#fall .tale').hidden = true; $('#card').hidden = true; $('#fall [data-act=continue]').hidden = true;
  $('#fall [data-act=newseed]').hidden = !!mission; $('#fall [data-act=missions]').hidden = !mission;
  try { history.replaceState(null, '', mission ? `#mission=${mission.id}` : `#${toQuery(cfg)}`); } catch { /* not allowed in some previews */ }
}

/** Opens or closes the menu. which: 'missions' or 'free'. */
function panelOpen(open, which = mission ? 'missions' : 'free') {
  tab = which;
  $('#setup').classList.toggle('closed', !open); $('[data-act=setup]').classList.toggle('on', open);
  if (!open) return;
  $('#missions').hidden = which !== 'missions'; $('#setup form').hidden = which === 'missions';
  for (const k of ['missions', 'free']) $(`#tabs [data-act=${k}]`).classList.toggle('on', k === which);
  if (which === 'missions') buildMissions($('#missions'), progress, mission, pick, () => { pick(MISSIONS[0]); actions.missions(); }, () => { if (mission) newRide(); actions.missions(); });
}

/** The card before a ride, with the wheels he already owns. */
function introActs() {
  return {
    ride() { $('#card').hidden = true; }, list: actions.missions,
    wheels: ownedWheels(progress), wheel: rideWheel,
    onWheel(key) { rideWheel = key; newRide(); paintIntro(); $('#mission-wheel')?.focus(); },
  };
}

function paintIntro() {
  introCard($('#card'), mission, progress, introActs());
  $('#card').hidden = false;
}

/** Shows a mission's story, with its road waiting behind the card. */
function pick(m) {
  mission = m; rideWheel = m.wheel; newRide(); panelOpen(false);
  paintIntro(); $('#card .main').focus();
}

function paintDone() {
  const at = MISSIONS.findIndex((m) => m.id === mission.id);
  doneCard($('#card'), mission, run, lastDone, progress.tries[mission.id] ?? 1, MISSIONS[at + 1] ?? null, { pick, again: actions.restart, list: actions.missions });
  $('#card').hidden = false;
}

function finish() {
  lastDone = progress.finish(mission, run.time);
  paintDone();
}

const refresh = () => buildPanel($('#fields'), cfg, (item, value) => {
  if (item.live) set(sim.cfg, item.path, value);
  // Terrain and hardware need a new ride; before setting off, show the change straight away.
  else if (sim.fallen || sim.maxSpeed < 0.3) newRide();
}, () => { newRide(); refresh(); });

function closeLang() {
  $('#lang-menu').hidden = true;
  $('#lang-btn').setAttribute('aria-expanded', 'false');
}

function fillLangs() {
  const id = getLang();
  $('#lang-btn').textContent = t(`lang.${id}Short`);
  $('#lang-btn').setAttribute('aria-label', t('menu.lang'));
  $('#lang-menu').replaceChildren(...LANGS.map((code) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t(`lang.${code}`), role: 'option' });
    b.classList.toggle('on', code === id);
    b.setAttribute('aria-selected', code === id);
    b.addEventListener('click', () => { setLang(code); closeLang(); });
    return b;
  }));
}

function seenStart() {
  try { return !!storage?.getItem(START); } catch { return false; }
}

function showStartTab(which = startTab) {
  startTab = which;
  for (const b of document.querySelectorAll('#start-tabs [data-start]')) {
    const on = b.dataset.start === which;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
  }
  for (const id of ['ride', 'screen', 'menu']) $(`#start-${id}`).hidden = id !== which;
}

function showStart() {
  starting = true; $('#start').hidden = false; $('#card').hidden = true; panelOpen(false);
  applyDom($('#start')); showStartTab('ride'); $('#start .go').focus();
}

function hideStart() {
  starting = false; $('#start').hidden = true;
  try { storage?.setItem(START, '1'); } catch { /* ignore */ }
  if (!booted) boot();
}

/** A link to a free ride or an open mission leads there; otherwise the story goes on where it stopped. */
function boot() {
  booted = true;
  const linked = MISSIONS.find((m) => asked === `#mission=${m.id}` && progress.open(m.id));
  if (asked.includes('=') && !asked.startsWith('#mission=')) { newRide(); panelOpen(true); } else {
    mission = linked ?? progress.next ?? MISSIONS[0]; rideWheel = mission.wheel;
    if (progress.count || linked) pick(mission); else { newRide(); panelOpen(true); }
  }
}

function redraw() {
  applyDom();
  fillLangs();
  refresh();
  if (!$('#setup').classList.contains('closed')) panelOpen(true, tab);
  if (mission && !$('#card').hidden) {
    if (run?.done && lastDone) paintDone();
    else paintIntro();
  }
  if (starting) { applyDom($('#start')); showStartTab(); }
}

const actions = {
  setup() { if (starting) return; panelOpen($('#setup').classList.contains('closed')); },
  missions() { $('#card').hidden = true; panelOpen(true, 'missions'); },
  free() { if (mission) { mission = null; newRide(); } panelOpen(true, 'free'); },
  restart() { if (starting) return; controls.tilt.center(); newRide(); panelOpen(false); },
  /** He kept his feet: he picks up the wheel and rides on from there. */
  continue() {
    if (!sim.canContinue || run?.over) return;
    sim = sim.continued(); run?.resume();
    traces.clear(); dived = false; noticed = -1; view.snap(sim);
    $('#fall').hidden = true; panelOpen(false);
  },
  newseed() { if (mission) return; cfg.terrain.seed = randomSeed(); refresh(); newRide(); panelOpen(false); },
  pause() { if (!sim.fallen && !starting) paused = !paused; },
  slow() { slow = !slow; },
  forces() { view.forces = !view.forces; },
  data() { data = !(data ?? !mission); },
  look() {
    if (view.deep === null) return;
    view.deepOn = !view.deepOn; look = view.deepOn ? 'deep' : 'flat';
    try { storage?.setItem(LOOK, look); } catch { /* ignore */ }
  },
  howto() { showStart(); },
  begin() { hideStart(); },
};
/** The tilt button, and for a few seconds why it does not work. */
function showTilt(why) {
  const b = $('#tilt'), note = $('#tilt-note'), on = controls.tilt.on;
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); $('#neutral').hidden = !on;
  const key = why ?? (on ? 'on' : null);
  note.hidden = !key; if (!key) return;
  note.textContent = t(`tilt.${key}`);
  clearTimeout(showTilt.timer); showTilt.timer = setTimeout(() => { note.hidden = true; }, 7000);
}
const controls = bindControls({
  scene: $('#scene'),
  onTilt: showTilt,
  onAction: (a) => actions[a](),
  onRide() { if (starting || run?.over) return; $('#card').hidden = true; panelOpen(false); paused = false; document.activeElement?.blur?.(); },
});
$('#setup form').addEventListener('submit', (e) => { e.preventDefault(); actions.restart(); document.activeElement.blur(); });
for (const b of document.querySelectorAll('#start-tabs [data-start]')) b.addEventListener('click', () => { showStartTab(b.dataset.start); b.blur(); });
$('#lang-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  const open = $('#lang-menu').hidden;
  $('#lang-menu').hidden = !open;
  $('#lang-btn').setAttribute('aria-expanded', open);
});
addEventListener('click', (e) => { if (!e.target.closest?.('#lang')) closeLang(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('#lang-menu').hidden) { closeLang(); e.stopPropagation(); } }, true);

/** The panel for a ride that failed: what happened, the steps that led there, and a tip or a remark. */
function showEnd(text, why, tip) {
  if ($('#fall p').textContent !== text || $('#fall').hidden) {
    $('#fall p').textContent = text;
    $('#fall ol').replaceChildren(...why.map((step) => Object.assign(document.createElement('li'), { textContent: step })));
    $('#fall ol').hidden = !why.length;
    $('#fall .tip').textContent = tip ?? ''; $('#fall .tip').hidden = !tip;
  }
  $('#fall').hidden = false;
}

function surfaceLine(m) {
  if (m.airborne) return t('hud.inAir');
  const depth = m.wadeDepth > 0.005 ? `${(m.wadeDepth * 100).toFixed(0)} ${t('hud.cm')} ` : '';
  const name = surfaceName(m.surface === 'road' ? 'asphalt' : m.surface);
  const sink = m.sink > 0.015 ? `, ${t('hud.deep', { n: (m.sink * 100).toFixed(0) })}` : '';
  const slip = Math.abs(m.slip) > 0.6 ? `, ${t('hud.slipping')}` : '';
  return depth + name + sink + slip;
}

function failTale() {
  if (!mission || !has(`fail.${mission.id}.out`)) return '';
  if (sim.canContinue) {
    const on = list(`fail.${mission.id}.on`);
    return on.length ? on[run.falls % on.length] : '';
  }
  const m = sim.telemetry();
  return m.onFoot === 'limp' ? t(`fail.${mission.id}.out`) : '';
}

const waiting = () => starting || (!!run && !run.over && !$('#card').hidden); // the starter or the story is still being read
const ids = ['dist', 'air', 'drag', 'surface', 'lean', 'pitch', 'knee', 'wobble', 'axle', 'kick', 'torque'].reduce((o, k) => ({ ...o, [k]: $(`#g-${k}`) }), {});
function hud() {
  const m = sim.telemetry(), deg = (r) => `${(r * 57.296).toFixed(0).replace('-0', '0')}${t('unit.deg')}`;
  document.body.classList.toggle('plain', !(data ?? !mission)); $('[data-act=data]').classList.toggle('on', data ?? !mission);
  document.body.classList.toggle('dark', sim.cfg.scene.time === 'night');
  $('#goal').hidden = !run;
  if (run) {
    const title = titleOf(mission);
    $('#goal span').textContent = mission.limit ? t('hud.left', { title, time: clock(Math.max(0, mission.limit - run.time)) }) : t('hud.clock', { title, time: clock(run.time) });
    $('#goal b').style.width = `${run.along * 100}%`;
    if (run.late && $('#fall').hidden) showEnd(t('hud.tooLate'), [], has(`mission.${mission.id}.late`) ? t(`mission.${mission.id}.late`) : '');
  }
  $('#speed b').textContent = Math.abs(m.speed * 3.6).toFixed(0);
  ids.dist.textContent = `${m.x.toFixed(0).replace('-0', '0')}${run ? ` ${t('hud.of')} ${mission.distance}` : ''} ${t('hud.m')}`;
  ids.air.textContent = `${Math.abs(m.air).toFixed(0)}${t('unit.n')}`;
  ids.drag.textContent = `${m.wade.toFixed(0)}${t('unit.n')}`;
  ids.surface.textContent = surfaceLine(m);
  ids.lean.textContent = m.fallen ? '–' : deg(m.lean);
  ids.pitch.textContent = m.fallen ? '–' : deg(m.pitch);
  ids.knee.textContent = m.fallen ? '–' : deg(Math.max(0, m.knee));
  ids.wobble.textContent = m.fallen ? '–' : `${(m.wobble * 57.296).toFixed(0)}${t('unit.dps')}`;
  ids.axle.textContent = `${(m.axleAngle * 57.296).toFixed(1).replace('-0.0', '0.0')}${t('unit.deg')}`;
  kick = Math.max(Math.abs(m.kick), kick * 0.97); // hold peaks long enough to read
  ids.kick.textContent = `${kick.toFixed(0)}${t('unit.nm')}`;
  ids.torque.textContent = `${m.torque.toFixed(0).replace('-0', '0')}${t('unit.nm')}`;
  $('#load b').style.width = `${m.load * 100}%`;
  $('#load').classList.toggle('high', m.load > 0.75);
  const rising = !m.fallen && Math.abs(m.rise) > 0.015;
  $('#rise').hidden = !rising;
  if (rising) {
    const why = m.riseReason ? t('hud.limit', { why: t(m.riseReason === 'speed' ? 'hud.speed' : 'hud.torqueLimit') }) : '';
    $('#rise').textContent = `${t('hud.pedals', { deg: deg(Math.abs(m.rise)) })}${why ? `: ${why}` : ''}`;
  }
  $('[data-act=pause]').classList.toggle('on', paused);
  $('[data-act=slow]').classList.toggle('on', slow);
  $('[data-act=forces]').classList.toggle('on', view.forces);
  $('[data-act=look]').classList.toggle('on', view.deepOn); $('[data-act=look]').hidden = view.deep === null;
  $('#save').hidden = !m.saving || m.fallen;
  if (m.notice && !m.fallen) { noticed = sim.t; const note = say(m.notice); if ($('#notice').textContent !== note) $('#notice').textContent = note; }
  $('#notice').hidden = m.fallen || sim.t - noticed > 0.7; // stays long enough to read
  if (m.fallen && !run?.over) {
    // Wait for the outcome, then say how it went.
    const end = { stood: Math.abs(m.exitSpeed) < 1.5 ? t('hud.stoodSlow') : t('hud.stoodFast'), dive: t('hud.dive'), limp: t('hud.limp') }[m.onFoot];
    if (m.onFoot === 'dive') dived = true;
    const text = `${say(m.reason)}. ${m.onFoot === 'limp' && dived ? t('hud.hands') : end ?? t('hud.jumping')}`;
    showEnd(text, (m.why ?? []).map(say), m.tip ? say(m.tip) : m.tip);
    $('#fall [data-act=continue]').hidden = !sim.canContinue;
    // The story's comment comes last, once it is clear whether he can go on.
    const tale = failTale();
    if ($('#fall .tale').textContent !== tale) $('#fall .tale').textContent = tale;
    $('#fall .tale').hidden = !tale;
  }
}

/** Advance the fixed-step simulation by some wall-clock time. */
function advance(seconds) {
  controls.read(sim.input, (x, y) => view.fromAnchor(x, y), sim);
  if (run?.over) Object.assign(sim.input, { chest: null, lean: sim.speed > 1 ? -1 : 0, hard: false, careful: false, crouch: 0, extend: false }); // past the finish or out of time he brakes by himself
  owed = Math.min(owed + seconds, 0.05); // a slow computer slows the ride instead of jumping
  while (owed >= sim.cfg.dt) {
    sim.step(); owed -= sim.cfg.dt;
    if (run) {
      if (run.watch(sim)) finish();
      if (!counted && run.started !== null) { counted = true; progress.attempt(mission.id); }
    }
    if (sim.steps % 20 === 0) traces.push(sim.telemetry());
  }
}

let last = performance.now(), owed = 0;
function frame(now) {
  const real = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  if (paused || waiting() || sim.fallen) controls.tilt.center(); // the way the phone is held when the ride goes on is standing
  if (!paused && !waiting()) advance(real * (slow ? 0.2 : 1));
  view.mouse = controls.mouse; view.steered = controls.mouse.active || controls.tilt.on; view.roll = controls.tilt.roll(real); view.draw(sim, real, paused || waiting() ? 0 : real * (slow ? 0.2 : 1)); traces.draw(); hud();
  requestAnimationFrame(frame);
}

onLang(redraw);
fillLangs();
refresh();
newRide();
if (!seenStart()) showStart(); else boot();
requestAnimationFrame(frame);
