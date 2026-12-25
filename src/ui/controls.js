const KEYS = {
  ArrowRight: 'fwd', KeyD: 'fwd', ArrowLeft: 'back', KeyA: 'back', ShiftLeft: 'hard', ShiftRight: 'hard',
  ControlLeft: 'crouch', ControlRight: 'crouch', ArrowDown: 'crouch', KeyS: 'crouch', ArrowUp: 'extend', KeyW: 'extend', Space: 'extend',
};
const ACTIONS = { KeyR: 'restart', KeyN: 'newseed', KeyC: 'continue', KeyP: 'pause', Escape: 'pause', KeyT: 'slow', KeyF: 'forces', KeyG: 'data' };

/** Keyboard and touch. onRide fires when a riding control is used, onAction for commands. */
export function bindControls({ onRide, onAction }) {
  const held = new Set();
  const typing = (e) => e.target.matches?.('input[type=text], input[type=range], select');
  addEventListener('keydown', (e) => {
    if (typing(e) || e.metaKey || e.altKey) return;
    if (e.ctrlKey && !KEYS[e.code]) return; // Ctrl is the crouch key; leave shortcuts like Ctrl+R to the browser
    if (e.code === 'Space' && e.target.matches?.('#setup *, #card *')) return; // let Space work the form
    if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) { held.add(KEYS[e.code]); if (KEYS[e.code] !== 'hard') onRide(); } }
    else if (ACTIONS[e.code] && !e.repeat) onAction(ACTIONS[e.code]);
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
      input.hard = held.has('hard');
      input.crouch = on('crouch');
      input.extend = held.has('extend');
    },
  };
}
