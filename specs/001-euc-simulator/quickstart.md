# Quickstart

1. Open `dist/eucsy.html` in a browser, or run `npm start` and open http://localhost:5173.
2. Press → to ride, ← to brake, Shift+→ to over-lean. Hold Ctrl to ride carefully: he leans slower and less, and bends his knees a little more. Hold ↓ or C to crouch, then press ↑ to jump; hold ↑ to ride on straight legs. The arms swing on their own. Or hold the mouse button on the scene: his chest follows the pointer.
3. Press F for forces and a see-through leg; T for slow motion.

## Check each story

| Story | Do this | Expect |
|---|---|---|
| 1 Ride | Hold →, then ← | Speeds up, slows down; Shift+→ goes faster until the pedals rise; with an 80 A current limit it ends in a motor overload |
| 2 Terrain | Same seed twice, then another | Same hills, then different ones |
| 3 Body | Hit a kerb at speed | Arms swing on their own, "Catching balance" if it is serious |
| 4 Suspension | Trailing, then leading, hold → | Suspension reading falls, then rises |
| Presets | Pick City, then Road, and hold → on each | City levels off near 24 km/h with "Pedals up", Road near 76 km/h |
| Limits | Under EUC set 84 V, hold → | "Pedals up: speed limit", speed levels off near 43 km/h with the pedals 2° up |
| 5 Surfaces | Turn on sand, Shift+→ in it | "slipping": the tyre spins faster than you move |
| Mouse | Hold the button ahead of him, then behind, then low, then flick up | He speeds up, brakes, crouches, jumps once; a faint zone shows how far he can go, a second one inside it what he finds safe |
| Phone | Turn it upright; press Ride by tilting and tilt | The data panel is at the bottom, below the wheel; he follows the tilt. Needs https |
| Bail-out | Ride at 15 km/h, then drop the motor current limit under EUC to 40 A and press → | "Catching balance", then he jumps off and runs to a stop |
| 6 Axle noise | Trailing lever, roughness 0.4; under Motor set the time to cancel drag to 40 ms, then ride again on the four-bar lever | Lever kick spikes on every bump with the trailing lever, and stays at zero on the four-bar |

`npm test` runs every measured criterion; see [`tests/README.md`](../../tests/README.md). `node scripts/pid-noise.js 0.4` prints the axle comparison.
