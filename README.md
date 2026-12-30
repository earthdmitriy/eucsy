# eucsy

**Play:** [earthdmitriy.github.io/eucsy](https://earthdmitriy.github.io/eucsy/)

![The rider leaning into a ride on asphalt](screenshots/ride.png)

A 2D physics-based electric unicycle simulator that runs in the browser.

**Offline:** open `dist/eucsy.html`. It is one file, works offline and needs no install.

| Key | Action |
|---|---|
| → / ← (D / A) | Lean forward / lean back to brake |
| Shift | Lean harder: faster, and enough to overload a weak motor. With ←: sit back, hold the shell and brake hard |
| Ctrl | Careful: lean slower and less, knees a little more bent, so bumps are softer and the wheel stays inside its limit on dirt, mud and slopes. He reacts sooner |
| ↓ (S, C) | Bend the knees: soak up bumps, prepare a jump |
| ↑ (W, Space) | Straighten the legs: jumps from a crouch; hold to ride on straight legs |
| Mouse, button held | His chest goes to the pointer: ahead to speed up, behind to brake, down to crouch. A quick flick up, above his chest, is a jump. A faint outline shows how far he can go |
| R / N | Restart / new terrain |
| C | Continue after a fall, if he kept his feet |
| P / T / F / G | Pause / slow motion / forces / charts and data |
| V | 3D or flat picture |
| Mouse wheel | Zoom |

**On a phone**, use the buttons, or press **Ride by tilting**: turn it like a steering wheel, right side down to lean forward, left side down to brake, top edge away from you to
crouch. Moving the phone up and down moves his body too: dip it and lift it to jump. Hold the phone flat or upright as you like and press **Set neutral**: that pitch is standing
from then on. Phones give their motion sensors only to pages opened over https, so use the link above, not the local server.

The rider swings his arms on his own when balance is at risk. He also brakes for obstacles, or hops them, depending on his
experience and awareness (Setup, Rider). While → is held he stands upright instead. Shift overrides him.
With the mouse held he only takes back a lean forward: ducking and jumping are up to you. Let go and he straightens up smoothly and holds the speed.

**Riders:** pick Bob, Max, Boris or Lena beside the wheel, or choose your own and set height, weight, muscle and build. Your own rider wears full motorcycle gear. The body changes the ride: how high he jumps, how he climbs, how he lands.

The main ground can be asphalt, gravel, a forest trail, a meadow, bare rock or a beach, with patches of other ground on it.
The road can have kerbs, potholes, low signs and branches, dirt, sand, ice, snow, tall grass and puddles, also on top of each other
(ice under snow, mud under water). What is hidden, the rider cannot see either. Crouch to get under signs and branches.

On a Mac, the system may take Ctrl+← / → (switch desktops) and Ctrl+Space (switch keyboard language) before the page
sees them. Hold Ctrl and use D / A if the arrows never arrive.

The page address holds the whole setup, so a bookmark or link reproduces a ride.

**Missions** follow a commuter from his first metres in the park to an ordinary day in snow, ice and road works, on better and better
wheels. On **Easy** he looks after himself at two thirds of the usual speed, on **Normal** only up to that same two thirds, on **Hard** up to a third. While → is held he stands upright and does not brake. In the last mission he is too tired to help you.
If he falls but stays on his feet, **Continue** (C) puts him back on the wheel there, for 5 seconds. Progress is kept in the browser. **Free ride** has every setting, including place, time of day and weather.

## Develop

Needs Node 20 or newer; there are no packages to install.

```sh
npm start        # http://localhost:5173, reload to see changes
npm test         # headless rides that check the measured criteria; see tests/README.md
npm run build    # rebuild dist/eucsy.html
npm run pages    # rebuild and publish to GitHub Pages
node scripts/pid-noise.js 0.4   # does a turning axle disturb balancing?
```

`npm run pages` pushes `index.html` to the `gh-pages` branch. The first time, open
Settings → Pages and set the source to that branch, folder `/ (root)`. The site is then
at https://earthdmitriy.github.io/eucsy/.

Requirements and design use [Spec Kit](https://github.com/github/spec-kit) and live in
[`specs/001-euc-simulator`](specs/001-euc-simulator/spec.md), [`specs/002-missions`](specs/002-missions/spec.md) and [`specs/003-analog-controls`](specs/003-analog-controls/spec.md). Simplifications and findings are in `research.md` there.
All physical parameters are in `src/sim/config.js`.

**Physics:** [the wheel](physics_euc.md) and [the rider](physics_rider.md): what is simulated, how it affects the ride, and what a 2D side view cannot show.
