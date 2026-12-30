# Implementation Plan: One Pointer for Every Control

**Spec**: [spec.md](./spec.md) | **Date**: 2026-12-30 | **Status**: Not started. The specs come first; no code has been changed for it.

## Summary

Mouse and phone tilt already move the pointer. The keys, and the rider when nothing is held, still have a control path of their own: `#intent()` and
`Rider.update()`, with its own poses, jump phases, sitting mode and saving mode. That path is removed. What it knew about riding moves in front of the pointer.

```text
now:     keys ──► #intent ──► lean, crouch, phase ──► Rider.update ──► muscles
         mouse, tilt ──► chest ──► #pull ──► Rider.pull ──► muscles

target:  keys, rider himself, mouse, tilt ──► chest ──► #pull ──► Rider.pull ──► muscles
```

## What happens to each piece

| Today, keys only | Becomes |
|---|---|
| Lean from → ←, Shift, Ctrl, air | The place of that key (FR-231) |
| Crouch from ↓ | The low place (FR-231) |
| Jump phases load, push, carry, reach, absorb, stand | Removed. ↑ is a flick (FR-232) |
| Sitting mode, hand on the shell | Removed as a mode. The place far behind and low; the hand follows from the place (FR-237) |
| Speed hold | The rider moves the pointer (FR-234) |
| Rolling down a steep hill with nothing held | He brakes to a stop, as with the mouse (FR-223) |
| Awareness: brake, stand upright, bend the knees, duck, hop | The rider moves the pointer (FR-233) |
| Easing off when the pedals rise | The rider moves the pointer (FR-235) |
| Counter-lean and lower stance when balance goes | The rider moves the pointer (FR-235) |
| Limits by slope, toes, pedal edge, motor | Removed. FR-213 has them for every control |
| Folding at the hips to brake | Removed, see Open 6 in the spec |
| Decision to jump off | Kept, outside of the control, and the same for every control (FR-238) |
| Gliding back after the mouse is let go | No longer a special case: nobody holds the pointer (FR-216) |

## Steps

Each step ends with a measurement. If it fails, the next one does not start.

1. **Baseline.** Record what the keys do today: speeding up, braking distance, jump height on every wheel, speed held on the flat and down 10 to 25 degrees, falls on rough roads, results of all missions.
2. **Keys alone.** Awareness off, flat and sloping road. Gate: the tests of FR-211 to FR-213 still pass, SC-209, SC-211.
3. **The rider himself.** Speed hold, raised pedals, balance, then awareness: brake, knees, duck, hop. Gate: falls on rough roads not above the baseline by more than 1 in 10.
4. **Remove the old path**: `#intent()`, `Rider.update()` and what only they used. Gate: SC-206, SC-210.
5. **Missions.** Run them all with the keys. A road that no longer fits gets a new `road` number, a laid-out one a small change. Gate: the tests of `specs/002-missions`.
6. **Documents**: contract, data model and research of 001, `physics_rider.md`, help texts if a key does something else.

No long searches for settings. If a step cannot be passed by hand, it comes back to the user with the numbers.

## Risks

- **Everything rides on it**: 24 uses of the keys in `tests/ride.test.js` alone, and every mission. There is no way to switch half of it.
- **Awareness was tuned for the old jump.** The pointer jumps with another delay and other heights, so the moment to hop changes.
- **City** has the least to spare. It brakes with a fold at the hips today, which the pointer has no place for.
