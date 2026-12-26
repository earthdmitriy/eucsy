const KEYS = {
  ArrowRight: 'fwd', KeyD: 'fwd', ArrowLeft: 'back', KeyA: 'back', ShiftLeft: 'hard', ShiftRight: 'hard',
  ControlLeft: 'careful', ControlRight: 'careful',
  ArrowDown: 'crouch', KeyS: 'crouch', KeyC: 'crouch', ArrowUp: 'extend', KeyW: 'extend', Space: 'extend',
};
const ACTIONS = { KeyR: 'restart', KeyN: 'newseed', KeyC: 'continue', KeyP: 'pause', Escape: 'pause', KeyT: 'slow', KeyF: 'forces', KeyG: 'data' };
const QUIET = new Set(['hard', 'careful']); // modifiers alone do not start the ride

/** Keyboard and touch. onRide fires when a riding control is used, onAction for commands. */
export function bindControls({ onRide, onAction }) {
  const held = new Set();
  const typing = (e) => e.target.matches?.('input[type=text], input[type=range], select');
  addEventListener('keydown', (e) => {
    if (typing(e) || e.metaKey || e.altKey) return;
    if (e.ctrlKey && !KEYS[e.code]) return; // Ctrl is careful; leave shortcuts like Ctrl+R to the browser
    if (e.code === 'Space' && e.target.matches?.('#setup *, #card *, #start *')) return; // let Space work the form
    if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) { held.add(KEYS[e.code]); if (!QUIET.has(KEYS[e.code])) onRide(); } }
    else if (ACTIONS[e.code] && !e.repeat) onAction(ACTIONS[e.code]);
    if (e.code === 'KeyC' && !e.repeat) onAction('continue'); // after a fall C still continues; continue() ignores a ride that is still going
  });
  addEventListener('keyup', (e) => {
    if (!KEYS[e.code]) return;
    if (held.has(KEYS[e.code])) e.preventDefault();
    held.delete(KEYS[e.code]);
  });
  addEventListener('blur', () => held.clear());
  for (const b of document.querySelectorAll('[data-hold]')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); held.add(b.dataset.hold); onRide(); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => held.delete(b.dataset.hold));
  }
  for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('click', () => { b.blur(); onAction(b.dataset.act); });

  const on = (k) => (held.has(k) ? 1 : 0);
  return {
    /** Writes the current intent into the simulator's input object. */
    read(input) {
      input.lean = on('fwd') - on('back');
      input.careful = held.has('careful');
      input.hard = held.has('hard') && !input.careful; // careful wins: the wheel stays inside its limit
      input.crouch = on('crouch');
      input.extend = held.has('extend');
    },
  };
}
