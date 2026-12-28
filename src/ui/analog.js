/**
 * The mouse on the scene: whether the button is held, and where. What the place means is up to the simulator: it is where
 * the rider's chest should go. Plain numbers, no DOM. CSS px.
 */
export class Pointer {
  constructor() { this.active = false; this.on = false; this.x = this.y = 0; } // on: the last thing used to ride was the mouse
  press(x, y) { this.active = this.on = true; this.x = x; this.y = y; }
  move(x, y) { this.x = x; this.y = y; }
  release() { this.active = false; }
}
