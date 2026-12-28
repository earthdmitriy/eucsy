# Contract: Simulator

```js
import { Simulator } from './src/sim/simulator.js';
const sim = new Simulator({ terrain: { seed: 'abc', roughness: 0.5 } }); // partial setup over defaults
Object.assign(sim.input, { lean: 1, hard: false, careful: false, crouch: 0, extend: false, swing: 0 });
sim.step();          // advances exactly cfg.dt (1 ms)
sim.telemetry();     // plain snapshot
```

**Input**: `chest` {x, y} in metres from the anchor (the ground under the tyre), where the mouse holds the chest, or null: then the keys ride, `lean` -1..1, `hard` allows over-lean, `careful` leans slower and less, bends the knees a little more and stays inside the wheel's limit, `crouch` 0..1, `extend` straightens the legs (a jump when crouched), `swing` +1 boosts forward, -1 back (for experiments; the rider swings by himself when needed). When `head` is set it is the target. When it is null, `lean`, `crouch` and `extend` become that same head target. Awareness offsets that head relative to the player target; it does not replace lean or crouch.

**Telemetry**: `t, x, speed, slip, pitch, setpoint, wobble, axleAngle, kick, lean, leanTarget, torque, load, rise, riseReason, knee,
suspension, travel, airborne, surface, pedalAcc, padForce [front, rear], hookForce (ankle pads), fallen, reason, saving, onFoot, exitSpeed`.
`kick` is the torque a turning axle puts on the wheel. `wobble` is the RMS body turning rate over about 1 s.

**Guarantees**: no DOM, clock or global randomness; same setup and inputs give the same `fingerprint()`.
After a fall `step()` keeps working. `onFoot` goes from `leap` through `run` to `stood`, or through `dive` to `limp`.
