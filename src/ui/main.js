import { FAILS } from '../game/fails.js';
import { MISSIONS, MissionRun, missionConfig } from '../game/missions.js';
import { Progress } from '../game/progress.js';
import { set } from '../sim/presets.js';
import { Simulator } from '../sim/simulator.js';
import { bindControls } from './controls.js';
import { buildPanel, randomSeed } from './panel.js';
import { Renderer, Traces } from './render.js';
import { fromQuery, toQuery } from './settings.js';
import { buildMissions, clock, doneCard, introCard } from './story.js';

const $ = (s) => document.querySelector(s);
const cfg = fromQuery(location.hash.slice(1)); // the free ride
if (!location.hash.includes('terrain.seed')) cfg.terrain.seed = randomSeed();
let storage = null;
try { storage = localStorage; } catch { /* the browser forbids it: progress lasts until the page is closed */ }
const progress = new Progress(storage, MISSIONS);

const view = new Renderer($('#scene')), traces = new Traces($('#traces'));
let noticed = -1, dived = false, kick = 0, sim, paused = false, slow = false, data = null; // data: charts and extra gauges; null: shown in free rides only
let mission = null, run = null, counted = false; // the mission being ridden, this attempt, and whether it counts as a try yet

function newRide() {
  sim = new Simulator(mission ? missionConfig(mission, progress.level) : cfg);
  run = mission ? new MissionRun(mission) : null; counted = false;
  view.goal = mission?.distance ?? null;
  traces.clear(); dived = false; noticed = -1;
  view.snap(sim);
  paused = false;
  $('#fall').hidden = true; $('#fall .tale').hidden = true; $('#card').hidden = true; $('#fall [data-act=continue]').hidden = true;
  $('#fall [data-act=newseed]').hidden = !!mission; $('#fall [data-act=missions]').hidden = !mission;
  try { history.replaceState(null, '', mission ? `#mission=${mission.id}` : `#${toQuery(cfg)}`); } catch { /* not allowed in some previews */ }
}

/** Opens or closes the menu. tab: 'missions' or 'free'. */
function panelOpen(open, tab = mission ? 'missions' : 'free') {
  $('#setup').classList.toggle('closed', !open); $('[data-act=setup]').classList.toggle('on', open);
  if (!open) return;
  $('#missions').hidden = tab !== 'missions'; $('#setup form').hidden = tab === 'missions';
  for (const k of ['missions', 'free']) $(`#tabs [data-act=${k}]`).classList.toggle('on', k === tab);
  if (tab === 'missions') buildMissions($('#missions'), progress, mission, pick, () => { pick(MISSIONS[0]); actions.missions(); }, () => { if (mission) newRide(); actions.missions(); });
}

/** Shows a mission's story, with its road waiting behind the card. */
function pick(m) {
  mission = m; newRide(); panelOpen(false);
  introCard($('#card'), m, progress, { ride() { $('#card').hidden = true; }, list: actions.missions });
  $('#card').hidden = false; $('#card .main').focus();
}

function finish() {
  const result = progress.finish(mission, run.time), at = MISSIONS.findIndex((m) => m.id === mission.id);
  doneCard($('#card'), mission, run, result, progress.tries[mission.id] ?? 1, MISSIONS[at + 1] ?? null, { pick, again: actions.restart, list: actions.missions });
  $('#card').hidden = false;
}

const refresh = () => buildPanel($('#fields'), cfg, (item, value) => {
  if (item.live) set(sim.cfg, item.path, value);
  // Terrain and hardware need a new ride; before setting off, show the change straight away.
  else if (sim.fallen || sim.maxSpeed < 0.3) newRide();
}, () => { newRide(); refresh(); });

const actions = {
  setup() { panelOpen($('#setup').classList.contains('closed')); },
  missions() { $('#card').hidden = true; panelOpen(true, 'missions'); },
  free() { if (mission) { mission = null; newRide(); } panelOpen(true, 'free'); },
  restart() { newRide(); panelOpen(false); },
  /** He kept his feet: he picks up the wheel and rides on from there. */
  continue() {
    if (!sim.canContinue || run?.over) return;
    sim = sim.continued(); run?.resume();
    traces.clear(); dived = false; noticed = -1; view.snap(sim);
    $('#fall').hidden = true; panelOpen(false);
  },
  newseed() { if (mission) return; cfg.terrain.seed = randomSeed(); refresh(); newRide(); panelOpen(false); },
  pause() { if (!sim.fallen) paused = !paused; },
  slow() { slow = !slow; },
  forces() { view.forces = !view.forces; },
  data() { data = !(data ?? !mission); },
};
const controls = bindControls({
  onAction: (a) => actions[a](),
  onRide() { if (run?.over) return; $('#card').hidden = true; panelOpen(false); paused = false; document.activeElement?.blur?.(); },
});
$('#setup form').addEventListener('submit', (e) => { e.preventDefault(); actions.restart(); document.activeElement.blur(); });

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

const waiting = () => !!run && !run.over && !$('#card').hidden; // the story is still being read
const ids = ['dist', 'air', 'drag', 'surface', 'lean', 'pitch', 'knee', 'wobble', 'axle', 'kick', 'torque'].reduce((o, k) => ({ ...o, [k]: $(`#g-${k}`) }), {});
function hud() {
  const m = sim.telemetry(), deg = (r) => `${(r * 57.296).toFixed(0).replace('-0', '0')}°`;
  document.body.classList.toggle('plain', !(data ?? !mission)); $('[data-act=data]').classList.toggle('on', data ?? !mission);
  document.body.classList.toggle('dark', sim.cfg.scene.time === 'night');
  $('#goal').hidden = !run;
  if (run) {
    $('#goal span').textContent = mission.limit ? `${mission.title}, ${clock(Math.max(0, mission.limit - run.time))} left` : `${mission.title}, ${clock(run.time)}`;
    $('#goal b').style.width = `${run.along * 100}%`;
    if (run.late && $('#fall').hidden) showEnd('Too late', [], mission.late);
  }
  $('#speed b').textContent = Math.abs(m.speed * 3.6).toFixed(0);
  ids.dist.textContent = `${m.x.toFixed(0).replace('-0', '0')}${run ? ` of ${mission.distance}` : ''} m`;
  ids.air.textContent = `${Math.abs(m.air).toFixed(0)} N`;
  ids.drag.textContent = `${m.wade.toFixed(0)} N`;
  ids.surface.textContent = m.airborne ? 'in the air' : (m.wadeDepth > 0.005 ? `${(m.wadeDepth * 100).toFixed(0)} cm ` : '') + (m.surface === 'road' ? 'asphalt' : m.surface) + (m.sink > 0.015 ? `, ${(m.sink * 100).toFixed(0)} cm deep` : '') + (Math.abs(m.slip) > 0.6 ? ', slipping' : '');
  ids.lean.textContent = m.fallen ? '–' : deg(m.lean);
  ids.pitch.textContent = m.fallen ? '–' : deg(m.pitch);
  ids.knee.textContent = m.fallen ? '–' : deg(Math.max(0, m.knee));
  ids.wobble.textContent = m.fallen ? '–' : `${(m.wobble * 57.296).toFixed(0)} °/s`;
  ids.axle.textContent = `${(m.axleAngle * 57.296).toFixed(1).replace('-0.0', '0.0')}°`;
  kick = Math.max(Math.abs(m.kick), kick * 0.97); // hold peaks long enough to read
  ids.kick.textContent = `${kick.toFixed(0)} N·m`;
  ids.torque.textContent = `${m.torque.toFixed(0).replace('-0', '0')} N·m`;
  $('#load b').style.width = `${m.load * 100}%`;
  $('#load').classList.toggle('high', m.load > 0.75);
  const rising = !m.fallen && Math.abs(m.rise) > 0.015;
  $('#rise').hidden = !rising;
  if (rising) $('#rise').textContent = `Pedals up ${deg(Math.abs(m.rise))}${m.riseReason ? `: ${m.riseReason} limit` : ''}`;
  $('[data-act=pause]').classList.toggle('on', paused);
  $('[data-act=slow]').classList.toggle('on', slow);
  $('[data-act=forces]').classList.toggle('on', view.forces);
  $('#save').hidden = !m.saving || m.fallen;
  if (m.notice && !m.fallen) { noticed = sim.t; if ($('#notice').textContent !== m.notice) $('#notice').textContent = m.notice; }
  $('#notice').hidden = m.fallen || sim.t - noticed > 0.7; // stays long enough to read
  if (m.fallen && !run?.over) {
    // Wait for the outcome, then say how it went.
    const end = { stood: Math.abs(m.exitSpeed) < 1.5 ? 'You stepped off and stayed on your feet.' : 'You jumped off, ran it out and stayed on your feet.', dive: 'Going down on your hands…', limp: 'You went down.' }[m.onFoot];
    if (m.onFoot === 'dive') dived = true;
    const text = `${m.reason}. ${m.onFoot === 'limp' && dived ? 'You could not stay on your feet and went down on your hands.' : end ?? 'Jumping off…'}`;
    showEnd(text, m.why, m.tip);
    $('#fall [data-act=continue]').hidden = !sim.canContinue;
    // The story's comment comes last, once it is clear whether he can go on.
    const story = mission && FAILS[mission.id], tale = !story ? '' : sim.canContinue ? story.on[run.falls % story.on.length] : m.onFoot === 'limp' ? story.out : '';
    if ($('#fall .tale').textContent !== tale) $('#fall .tale').textContent = tale;
    $('#fall .tale').hidden = !tale;
  }
}

/** Advance the fixed-step simulation by some wall-clock time. */
function advance(seconds) {
  controls.read(sim.input);
  if (run?.over) Object.assign(sim.input, { lean: sim.speed > 1 ? -1 : 0, hard: false, crouch: 0, extend: false }); // past the finish or out of time he brakes by himself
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
  if (!paused && !waiting()) advance(real * (slow ? 0.2 : 1));
  view.draw(sim, real); traces.draw(); hud();
  requestAnimationFrame(frame);
}

// A link to a free ride or an open mission leads there; otherwise the story goes on where it stopped.
const linked = MISSIONS.find((m) => location.hash === `#mission=${m.id}` && progress.open(m.id));
refresh();
if (location.hash.includes('=') && !location.hash.startsWith('#mission=')) { newRide(); panelOpen(true); } else {
  mission = linked ?? progress.next ?? MISSIONS[0];
  if (progress.count || linked) pick(mission); else { newRide(); panelOpen(true); }
}
requestAnimationFrame(frame);
