# Tests

Headless rides that check the measured criteria. Needs Node 20 or newer; there are no packages to install.

The page steps at 1 ms. Ride tests other than `euc.test.js` use that same step. `euc.test.js` steps at **5 ms**.

## Run

```sh
npm test                              # every tests/*.test.js
node scripts/test.js ride             # files whose path contains "ride"
node scripts/test.js missions-to-work # one random-road mission
node scripts/test.js --dt=0.001       # every ride at the page step
node scripts/test.js euc --dt=0.01    # euc tests at another step
node tests/euc.test.js --dt=0.01      # one file, without the pool
```

`npm test` runs `node scripts/test.js`. The runner starts one test process per free core, up to the number of files. Longer files go first. As soon as one process ends, the next unfinished file starts on that core. A line `run tests/ride.test.js` means that file has started; its TAP follows when the file ends. A full run takes about two minutes. A file that runs longer than five minutes is stopped and counted as failed.

A filter is a substring of the path, so `missions-to-work` runs `tests/missions-to-work.test.js` and `euc` runs `tests/euc.test.js`.

`--dt` or `EUCSY_DT` sets the simulation step in seconds for every file that steps a simulator. `--dt 0.01` and `--dt=0.01` both work. `node --test` does not put `--dt` on the test file's `process.argv`, so for a single file either set `EUCSY_DT` or run the file directly:

```sh
EUCSY_DT=0.001 node --test tests/euc.test.js
node tests/ride.test.js --dt=0.001
```

Flags that start with `--test-` are passed through to `node --test`.

The last line looks like:

```
# files 26, pass 26, fail 0, 167.0 s, workers 16
```

With `--dt=0.005` it ends with `, dt 0.005`.

## Files

| File | What it checks |
|---|---|
| `euc.test.js` | Wheel, motor, presets, sensors, momentum |
| `ride.test.js` | Lean, hold, jump, fall, careful riding |
| `mouse.test.js` | Riding with the mouse: up and down, one flick one jump, steep slopes, letting go, awareness, how low he goes |
| `deep.test.js` | 3D picture: camera, the drawn body, road, covers and low signs against the simulation, every rider and every place as a mesh |
| `riders.test.js` | Figure from height, weight, muscle and sex; every rider on his wheels; Max against Boris |
| `terrain.test.js` | Seed, roughness, obstacles |
| `environment.test.js` | Surfaces, weather, tyre, air |
| `suspension.test.js` | Suspension types and bump shock |
| `axle.test.js` | Lever axle and back-EMF |
| `bail.test.js` | Save, jump-off, fall report |
| `onfoot.test.js` | Coming to a stand on a slope after leaving the wheel |
| `tilt.test.js` | Phone tilt to pointer: any way of holding it, leaning as far as the phone, the picture level with the real horizon, what it ignores, moving it up and down, the Jump button |
| `judgement.test.js` | Awareness and experience |
| `settings.test.js` | Address round trip and clamps |
| `i18n.test.js` | English and Russian packs |
| `missions-story.test.js` | Story, progress, scenery |
| `missions-special.test.js` | Laid-out missions: mud, hills, pumptrack, continue, last ride |
| `missions-<id>.test.js` | Easy, Normal and Hard rides of one random-road mission |

`helpers.js` builds a simulator at the test step and runs a ride. `missions-ride.js` is the shared rider for mission files; it is not a test file.

A random-road mission file is only:

```js
import { rideMission } from './missions-ride.js';
rideMission('to-work');
```

## Step

`src/sim/config.js` keeps `dt: 0.001` for the page. Tests put their step on through `helpers.js`. Setups built with `defaults()` still carry the page step until `sim()` or `ride()` puts the test step on.

`euc.test.js` passes at 5 ms: 14 of 14, about 4 s. At 10 ms City+ misses the landing after a jump.

Other ride files keep the page step of 1 ms. A full run at 5 ms fails eight files, among them a lever axle, a 10 cm jump, mission rides and awareness. `--dt=0.005` still runs those files at 5 ms.
