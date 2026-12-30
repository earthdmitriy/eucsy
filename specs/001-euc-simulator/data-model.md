# Data Model

All values are SI; angles in radians. x is forward, y is up, body angles are counter-clockwise.
Pitch and lean are nose-down / forward positive.

## Ride setup (`src/sim/config.js`)

| Group | Fields |
|---|---|
| scene | place, weather, time |
| terrain | seed (text), roughness 0..1, maxSteep (degrees), ground, patches 0..0.6, track (laid-out roads); on or off: obstacles, kerbs, potholes, overhead, gravel, dirt, sand, ice, snow, water, grass, mixed; dirtMu, sandMu, iceMu, snowDepth, waterDepth, grassHeight, viscosity, flatStart |
| wheel | all derived: radius, mass, inertia, tyreK, tyreC, edge, float, wide |
| euc | wheelInch, tyreInch, tread, mass, bodyHeight, pedalHeight, pedalLength, pads, frontGap, frontAngle, rearGap, anklePad, grip |
| suspension | type (rigid, linear, trailing, leading, fourbar), travel, stiffness, damping |
| motor | diameter, power, batteryPower, voltage, winding, maxCurrent, resistance, currentLag, riseSpeed, riseTorque, riseMax |
| pid | kp, ki, kd |
| sensor | type, settle |
| air | drag |
| rider | mass, height, muscle 0..1.6, sex (man, woman), own (the player's own rider, for his clothes), kneeBend, maxLean, hardLean, holdSpeed, experience 0..1, awareness (m), armSpeed, armTorque |

Riding by the pointer has its own constants, `POINTER` in `src/sim/simulator.js`. Phone tilt has `TILT` in `src/ui/tilt.js`.

## Terrain

40 m chunks, each a pure function of seed, options and index: vertices `X[], Y[]`, obstacles
`{ kind, from, to, pts }` (kerb, ramp, log, rock, hole, bumps, potholes, cobbles, low signs and branches), patches `{ from, to, surface }`.
Surface: `{ name, mu, roll }`, and where it applies `wet`, `hard`, `grain`, `soft`, `thick`, `muddy`; see `SURFACES`. Snow, water and grass lie on top, see `COVERS`.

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

- **Ride**: riding ⇄ saving balance → off the wheel (with cause) → new ride. If he kept his feet, he can go on from there: that too is a new `Simulator`, on the same road.
- **On foot**: leap → run → stood, or → dive → limp.
- **Jump with the keys**: none → load → push → carry → reach → absorb → stand → none. With the pointer there are no phases.
