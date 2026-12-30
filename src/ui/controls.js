import { Pointer } from './analog.js';
import { Tilt } from './tilt.js';

const KEYS = {
  ArrowRight: 'fwd', KeyD: 'fwd', ArrowLeft: 'back', KeyA: 'back', ShiftLeft: 'hard', ShiftRight: 'hard',
  ControlLeft: 'careful', ControlRight: 'careful',
  ArrowDown: 'crouch', KeyS: 'crouch', KeyC: 'crouch', ArrowUp: 'extend', KeyW: 'extend', Space: 'extend',
};
const ACTIONS = { KeyR: 'restart', KeyN: 'newseed', KeyC: 'continue', KeyP: 'pause', Escape: 'pause', KeyT: 'slow', KeyF: 'forces', KeyG: 'data', KeyV: 'look' };
const QUIET = new Set(['hard', 'careful']); // modifiers alone do not start the ride

/** Keyboard, mouse, touch and the tilt of a phone. onRide fires when a riding control is used, onAction for commands. */
export function bindControls({ scene, onRide, onAction, onTilt }) {
  const held = new Set(), mouse = new Pointer(), tilt = new Tilt(() => onTilt(null));
  const typing = (e) => e.target.matches?.('input[type=text], input[type=range], select');
  addEventListener('keydown', (e) => {
    if (typing(e) || e.metaKey || e.altKey) return;
    if (e.ctrlKey && !KEYS[e.code]) return; // Ctrl is careful; leave shortcuts like Ctrl+R to the browser
    if (e.code === 'Space' && e.target.matches?.('#setup *, #card *, #start *')) return; // let Space work the form
    if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) { held.add(KEYS[e.code]); if (!QUIET.has(KEYS[e.code])) { if (!mouse.active) mouse.on = false; onRide(); } } }
    else if (ACTIONS[e.code] && !e.repeat) onAction(ACTIONS[e.code]);
    if (e.code === 'KeyC' && !e.repeat) onAction('continue'); // after a fall C still continues; continue() ignores a ride that is still going
  });
  addEventListener('keyup', (e) => {
    if (!KEYS[e.code]) return;
    if (held.has(KEYS[e.code])) e.preventDefault();
    held.delete(KEYS[e.code]);
  });
  addEventListener('blur', () => { held.clear(); mouse.release(); });
  // Hold the mouse on the scene: his chest goes to the pointer. The drag goes on outside the window.
  scene.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    e.preventDefault(); scene.setPointerCapture(e.pointerId);
    mouse.press(e.clientX, e.clientY);
    onRide();
  });
  scene.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') mouse.move(e.clientX, e.clientY); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) scene.addEventListener(t, (e) => { if (e.pointerType !== 'touch') mouse.release(); });
  for (const b of document.querySelectorAll('[data-hold]')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); held.add(b.dataset.hold); onRide(); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => held.delete(b.dataset.hold));
  }
  for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('click', () => { b.blur(); onAction(b.dataset.act); });

  let asking = false, jumping = false;
  document.querySelector('#neutral').addEventListener('click', () => { tilt.setNeutral(); onTilt('set'); });
  document.querySelector('#tilt').addEventListener('click', async () => {
    if (asking) return;
    if (tilt.on) { tilt.stop(); return; }
    asking = true; const why = await tilt.start(); asking = false;
    if (why) onTilt(why); else onRide();
  });

  const on = (k) => (held.has(k) ? 1 : 0);
  /** With the tilt on, the buttons move the same pointer. */
  const tilted = ({ stand, rider }) => {
    if (held.has('extend') && !jumping) tilt.jump();
    jumping = held.has('extend');
    const p = tilt.read(rider.crouch, stand.y), push = on('fwd') - on('back');
    if (push) p.x = push * 0.35;
    if (on('crouch') && !tilt.hop.phase) p.y = -0.34;
    return { x: stand.x + p.x, y: stand.y + p.y };
  };
  return {
    mouse, tilt,
    /** Writes the current intent into the simulator's input object. place(x, y): a point of the screen in metres from the anchor; sim: the ride. */
    read(input, place, sim) {
      input.lean = on('fwd') - on('back');
      input.careful = held.has('careful');
      input.hard = held.has('hard') && !input.careful; // careful wins: the wheel stays inside its limit
      input.crouch = on('crouch');
      input.extend = held.has('extend');
      input.chest = mouse.active ? place(mouse.x, mouse.y) : tilt.on ? tilted(sim) : null; // it replaces the lean, crouch and jump keys
      if (input.chest) { input.lean = input.crouch = 0; input.extend = false; } // Shift and Ctrl still count
    },
  };
}
