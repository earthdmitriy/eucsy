# Data Model

All values are SI; angles in radians. x is forward, y is up, body angles are counter-clockwise.
Pitch and lean are nose-down / forward positive.

## Ride setup (`src/sim/config.js`)

| Group | Fields |
|---|---|
| terrain | seed (text), roughness 0..1, obstacles, dirt, sand, dirtMu, sandMu, flatStart |
| wheel | all derived: radius, mass, inertia, tyreK, tyreC |
| euc | wheelInch, mass, bodyHeight, pedalHeight, pedalLength, pads, frontGap, frontAngle, rearGap, anklePad, grip |
| suspension | type (rigid, linear, trailing, leading, fourbar), travel, stiffness, damping |
| motor | diameter, power, batteryPower, voltage, winding, maxCurrent, resistance, currentLag, riseSpeed, riseTorque, riseMax |
| pid | kp, ki, kd |
| air | drag |
| rider | mass, height, kneeBend, maxLean, hardLean, holdSpeed, armSpeed, armTorque |

## Terrain

40 m chunks, each a pure function of seed, options and index: vertices `X[], Y[]`, obstacles
`{ kind, from, to, pts }` (kerb, ramp, log, rock, hole, bumps), patches `{ from, to, surface }`.
Surface: `{ name, mu, roll }`.

## Bodies

| Part | Count | Joined to |
|---|---|---|
| wheel (tyre, rotor) | 1 | axle |
| lever (lever, axle, stator) | 1 on single levers | chassis at the pivot, wheel at the hub |
| chassis (shell, pedals, pads) | 1 | wheel through the suspension |
| foot, shin, thigh | 2 each | ankle, knee, hip |
| torso, head | 1 each | hip, neck |
| upper arm, forearm with hand | 2 each | shoulder, elbow |

## States

- **Ride**: riding ⇄ saving balance → off the wheel (with cause) → new ride. No way back onto the wheel.
- **On foot**: leap → run → stood, or → dive → limp.
- **Jump**: none → load → push → carry → reach → absorb → stand → none.
