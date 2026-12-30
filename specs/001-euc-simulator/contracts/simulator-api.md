# Contract: Simulator

```js
import { Simulator } from './src/sim/simulator.js';
const sim = new Simulator({ terrain: { seed: 'abc', roughness: 0.5 } }); // partial setup over defaults
Object.assign(sim.input, { lean: 1, hard: false, careful: false, crouch: 0, extend: false, swing: 0, chest: null });
sim.step();          // advances exactly cfg.dt (1 ms)
sim.telemetry();     // plain snapshot
```

**Input**

| Field | Meaning |
|---|---|
| `lean` | -1..1, back and forward |
| `hard` | Shift: allows over-lean, overrides awareness |
| `careful` | Ctrl: leans slower and less, bends the knees a little more, stays inside the wheel's limit |
| `crouch` | 0..1 |
| `extend` | Straightens the legs: a jump when crouched |
| `swing` | +1 boosts forward, -1 back. For experiments; the rider swings by himself when needed |
| `chest` | `{x, y}` in metres from the anchor, the ground under the tyre: where his chest should go. `null`: the fields above ride |

While `chest` is set it replaces `lean`, `crouch` and `extend`; `hard` and `careful` still count. Set back to `null`, the pointer glides to standing before the
other fields take over; a `lean`, `crouch` or `extend` ends that at once on the ground. See [One Pointer](../../003-analog-controls/spec.md).

**Agreed, not built yet** (FR-230): `lean`, `hard`, `careful`, `crouch` and `extend` stay as the state of the keys, but only move the pointer. `sim.pointer`
will give the place it has, `{x, y}` from the anchor, with every control. Given back as `chest` in a new ride with awareness off, it repeats the ride.

- `sim.stand`: `{x, y}`, the chest of the standing rider, from the anchor.
- `sim.zones()`: outlines of places for his chest, as `{x, y}` from the anchor: `reach`, where his joints and the pads let it go, the same during the whole ride, and `safe`, where he goes without fear. `feared` and `loose` are lists, empty when there is none: where he is afraid to go, and where feet, pads and motor could not hold him.
- `sim.canContinue`: he is off the wheel and on his feet. `sim.continued()`: a new `Simulator` on the same road from there.

**Telemetry**: `t, x, speed, slip, pitch, setpoint, wobble, axleAngle, kick, lean, leanTarget, torque, load, rise, riseReason, knee,
suspension, travel, airborne, surface, sensorError, wade, wadeDepth, sink, air, pedalAcc, padForce [front, rear], hookForce (ankle pads),
fallen, reason, notice, why, tip, saving, onFoot, exitSpeed`.

- `kick` is the torque a turning axle puts on the wheel. `wobble` is the RMS body turning rate over about 1 s.
- `wade` and `air` are drag in N, `wadeDepth` is the depth of snow, water or grass and `sink` how far the wheel has dug in, in m.
- `reason`, `notice`, `tip` and each step of `why` are texts to be translated: a key, or `{ key, vars }`. The simulator holds no wording.

**Guarantees**: no DOM, clock or global randomness; same setup and inputs give the same `fingerprint()`.
After a fall `step()` keeps working. `onFoot` goes from `leap` through `run` to `stood`, or through `dive` to `limp`.
