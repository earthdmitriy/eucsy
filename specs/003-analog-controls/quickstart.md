# Quickstart

1. Open `dist/eucsy.html` in a browser, or run `npm start` and open http://localhost:5173.
2. Hold the mouse button on the scene and move the pointer. The rider leans and crouches so that his head goes toward the pointer. Ahead he leans forward; behind, he leans back; below, he crouches. A quick move down and then up jumps. A pointer at head height does not jump. If the pointer is farther than the head can reach, he takes the nearest pose. Release: he holds speed.
3. On a phone held upright, the rider stays fully visible and the gauges do not cover him. Drag in the circle at the bottom. Right, left, down and up do the same as the mouse. The old hold buttons still work and all fit on the screen.
4. Open How to ride: it describes mouse pull, the circle and tilt. On a phone that asks for motion, tap Allow tilt, then the system dialog. Hold the phone as you will ride. Roll right to lean forward, roll left to lean back. Tip the top away to crouch, tip the other way or shake to jump. Refuse motion: the circle still rides, and the page does not ask again in that session.

## Check each story

| Story | Do this | Expect |
|---|---|---|
| 1 Mouse | Hold on the head and drag down | The head drops with the pointer |
| 1 Mouse | Hold ahead of the rider, then behind | Speeds up, then slows |
| 1 Mouse | Crouch, then raise the pointer quickly to head height | A jump |
| 1 Mouse | Release the button | Analog lean and crouch stop |
| 2 Circle | Phone held upright, then drag in the circle | Rider fully visible, gauges clear of him, buttons all on screen; same lean, crouch and jump as the mouse |
| 3 Motion | Roll and pitch the phone, or refuse the permission | Lean and crouch follow; refused motion still leaves the circle |
| Mix | Hold → and hold the mouse | Mouse lean and crouch replace the key |
| Help | Open Help, How to ride, both languages | Mouse pull to the edge, circle and tilt are described |
| Permission | Phone that asks for motion: How to ride, then Allow tilt | System dialog only after that tap; refuse and the circle still rides |

`npm test` runs the mapping and ride checks; see [`tests/README.md`](../../tests/README.md).
