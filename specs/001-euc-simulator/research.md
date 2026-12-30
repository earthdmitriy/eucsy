# Research and Decisions

## Physics engine: own, small, sequential impulses at 1 kHz

- **Why**: A stiff PID loop, torque-limited muscles and one-sided contacts need control over the step order. Small steps
  with warm starting keep a 75 kg rider stable on light feet and pedals.
- **Rejected**: Matter.js and Planck.js (a dependency, and little say over motor and muscle rows); reduced coordinates
  (awkward once feet leave pedals and the rider becomes a ragdoll).

## Balance: nothing holds the rider up from outside

- The wheel's PID sees only sensor pitch. Rider lean loads the front of the pedals, pitch goes nose-down, torque rises,
  and the wheel accelerates under the centre of mass.
- The rider's ankles run a balance reflex on the centre-of-mass angle. Pad contact takes over when the shin reaches the pad.
- To lean forward the wheel first rolls back a little, as in reality. Speed hold therefore tracks the body's speed, not the wheel's.

## Suspension: one path, several shapes

- Each variant is a path for the axle inside the shell, plus a shock leverage curve.
- **Single levers** (trailing, leading): lever + axle + stator is a rigid body pinned to shell and wheel. The motor
  pushes against it. Trailing levers extend under drive, leading levers squat. This needs no special term.
- **Four-bar lever**: same arc, but the axle stays level with the shell.
- **Linear**: straight sliders. **Rigid**: locked at sag height.

## From headline figures to an EUC

`derive()` in `src/sim/config.js` turns the figures in the EUC section into bodies:

- Motor and tyre are 37% of the mass. Of that, 36% is the stator, which does not spin; it used to be counted as spinning, which made the wheel's inertia about 1.5 times too large. The tyre's mass sits near the outside, the magnet ring at the motor's edge.
- Heights are given with the suspension relieved. The body then sits 30% of the travel higher than at normal sag.
- Torque per amp and back-EMF both grow with motor diameter, so a wider motor pulls harder and spins slower. It is trimmed if it does not fit the tyre.
- Drive torque is capped by motor power at speed, and by the battery at any speed: `k·ω·i + r·i² ≤ 95% of battery power`. Braking is not capped by power.
- Tyre stiffness grows with the square of the diameter. Levers scale with the wheel.
- Lean is capped by what pedals can push back, plus an allowance for pads. Without pads the rider leans only until the vertical through his weight reaches the pedal edge, unless Shift is held.

| Preset | Wheel | Mass | Peak torque | Power | Free spin | Travel | Levels off at |
|---|---|---|---|---|---|---|---|
| City | 14″ | 16 kg | 135 N·m | 2 kW | 45 km/h | rigid | 24 km/h |
| City+ | 15″ | 30 kg | 197 N·m | 6 kW | 105 km/h | 80 mm | 73 km/h |
| Offroad | 16″ | 40 kg | 307 N·m | 10 kW | 80 km/h | 130 mm | 55 km/h |
| Road | 18″ | 50 kg | 304 N·m | 20 kW | 150 km/h | 90 mm | 76 km/h |

- The presets describe typical wheels of their class, not specific models. Their figures are estimates.
- **Offroad and 70°**: holding 115 kg on that slope takes 215 N·m; the motor gives 307 N·m. Tyre grip is the real limit:
  a road-like surface with friction 0.95 lets go at 44°, whatever the motor.
- **City** is rigid and falls on kerbs that suspended wheels take: 3 of 6 rides at roughness 0.1 and 18 km/h.

## Motor limits and pedal rise

- `Ke = Kt = 1.26 x winding`, `resistance ~ winding²`, `torque = Kt * min(current limit, (voltage - Ke * speed) / resistance)`.
  Defaults: 126 V, 220 A, 0.16 ohm, giving a 90 km/h natural limit and 277 N·m. These are estimates.
- **Speed trigger**: pedals start to rise at 70% of the natural limit and are fully up (9°) at 82%.
- **Torque trigger**: 75% of the torque available at the current speed, averaged over 0.25 s so that bumps and launches do not count. Braking does not count.
- **Raised pedals**: the rise is a warning that speed or torque is at the limit. With the keys the rider eases off and holds the speed that goes with it, unless Shift is held.
- Shift still asks for the harder lean.
- Raising the pedals itself needs torque. A rider who keeps leaning into a motor that is far too weak will still fall.

| Motor | Natural limit | Held at normal lean |
|---|---|---|
| Standard, 126 V | 90 km/h | 65 km/h |
| 84 V | 60 km/h | 43 km/h |
| 150% winding | 60 km/h | 43 km/h |
| 70% winding | 129 km/h | 76 km/h |

## Knees as suspension

The standing bend is held at 8° at any lean by a slow posture correction; quick hits still flex the knee.
RMS vertical torso acceleration over ten terrains at roughness 0.4:

| | Straight legs | Bent 8° | Partly crouched |
|---|---|---|---|
| Rigid wheel | 0.637 g | 0.610 g | 0.585 g |
| Linear sliders | 0.333 g | 0.329 g | 0.314 g |

The 8° bend lowers jolts by 4% on a rigid wheel and 1% on sliders, a partial crouch by 8% and 6%. Almost straight legs are
stiff by geometry, and a kerb at speed is over in about 30 ms. Softer muscles did not improve this.

## Pads and feet

- **Front pad**: 17° forward, 90 mm ahead of the standing shin by default. It takes load in a hard lean, which builds up slowly so that the shins arrive before the balance is lost. The gap also leaves room for a deep crouch, so the knees can go toward the toes and the head can drop over the feet.
- **Ankle pad**: a wedge in front of the ankle with its face pointing down and back, 3 mm clear when standing. Lifting the feet lifts
  the wheel: it leaves the ground by about 7 cm with the pads and 4 cm without, and the soles stay within 2 cm of the pedals.
- **Ankle torque** is limited to what the foot can carry between heel and toes. Without this limit the foot tipped up and the rider got stuck leaning back.
- **Leg squeeze** resists the wheel dropping away, and carries the rider only while the feet are light.

## Jump and crouch

- With the keys a crouch has phases: load, push, carry, reach, absorb, stand. With the mouse there are none: the pointer holds the chest and inverse kinematics finds the pose, see [One Pointer](../003-analog-controls/research.md).
- A jump is a quick straighten from a crouch: the legs push, the feet stay on the pedals, and the wheel leaves with him.
- In the air a crouch pulls the wheel up: the bent legs and the squeeze lift the shell toward the body.
- On landing the knees act as dampers under the hit. Before, they acted as springs and threw the rider into a second jump as high as the first.
- The legs squeeze the shell during a crouch or jump, so the body can drop faster than it would fall while the feet stay put: 20 cm down in 0.24 s, before 0.37 s.
- **Keeping speed**: the motor used to spin the wheel up during the push-off, so the wheel left the ground faster than the rider, ran ahead in the air, and he landed leaning back 13° and braked. He now pushes with the weight on the heels and steers by speed, not position. At 17 km/h the dip is about 2%, before 16%.
- The balance reflex is off while the tyre is off the ground. It used to take a hop for a loss of balance.
- Every preset clears 10 cm.
- The effort grows with wheel weight, and is lower on rigid wheels. In the air the legs hold the shell level.
- In a crouch the arms reach forward, which keeps the weight over the feet while the hips go back. The soles stay flat.
- Checked over 120 combinations of crouch time, key press, speed and suspension: always one take-off, soles at most 2.5 cm off the pedals. On the light 14″ wheel the hard tyre skips once or twice after landing.

## Awareness and experience

What he sees ahead limits the lean, bends his knees, makes him duck and hop. With the mouse held it only takes back a lean forward.

20 rough rides per wheel and rider (roughness 0.3 and 0.6, dirt and sand, 40 s each). Falls:

| Rider | City | Default | City+ | Offroad | Road |
|---|---|---|---|---|---|
| Any, looks 0 m | 20 | 9 | 15 | 9 | 5 |
| Novice, 40 m | 14 | 5 | 7 | 3 | 6 |
| Half way, 40 m | 13 | 0 | 2 | 1 | 0 |
| Expert, 40 m | 6 | 0 | 1 | 0 | 0 |

- A rigid 14″ wheel cannot roll over 7 cm at any speed, so a novice cannot save it there. Hopping can.
- Looking further than 20 m changes little at these speeds: he needs about 15 m to brake.

## Snow, ice and water

- Drag = tyre width × depth × (firm + thick·v + dense·v²), plus thick·v for sand and mud. At 10 / 20 / 30 km/h:
  10 cm of water 27 / 106 / 237 N, 5 cm of snow 35 / 63 / 104 N, 15 cm of snow 104 / 188 / 313 N.
  Water bites only at speed, snow also at a crawl. The constants are plausible estimates, not measurements.
- The wheel rolls on the ground under the snow. Snow is not packed down and leaves no ruts; water does not float the tyre.
- The rider judges snow by its look, so ice underneath surprises him, and buried obstacles are not seen.
- Falls in 12 rides of 35 s, roughness 0.35, default wheel, careless / novice 40 m / expert 40 m: ice 12 / 12 / 0, snow 11 / 5 / 1,
  puddles 1 / 0 / 0, low signs and branches 10 / 0 / 0, everything at once 12 / 8 / 3.

## Momentum of the shell

- The shell is a rigid body of its own: 24 kg and 1.0 kg·m² on the default wheel. After a hit it used to tip 13° all the same,
  because the rider's ankles kept pressing with 200 N·m in the air as if he stood on solid ground. In the air he now only steadies
  the shell, and its inertia and the motor's reaction keep it level: 3° over a 9 cm rock at 40 km/h.

## Shifting weight and seated braking

- Weight shift was limited to 1.1 rad/s, and past 11° with Shift to 0.3 rad/s even on the way back to the middle, so a full swing took
  2.4 s and more. Now 1.8 rad/s, slower only while leaning further out: about 0.7 s, and 1.1 s with Shift. Faster still overloads the motor.
- Pendulum with a swing every 1.2 / 1.6 / 2 s: the wheel moves 77 / 88 / 108 cm end to end. The balance physics allowed this before; only the rider was slow.
- Seated braking from 36 km/h: 18 m instead of 29 m on the default wheel. The hand pulls with up to 250 N. Without pads it also lets him
  lean 7° further back. Low shells get a handle that pulls up.

## Climbing on the city wheel

- The motor gives 135 N·m up to about 9 km/h; its 2 kW then halve that by 20 km/h. A 30° climb takes about 80 N·m plus a reserve for balance.
  Measured: 5 to 9 km/h gets up, 14 km/h mostly stalls or falls, 18 km/h always falls. This matches the user's own riding experience.
- Holding 30° uses 86% of the reach of the toes on 22 cm pedals. Leaning on as on the flat would topple him over them, so he feels the limit
  (`#toeLimit`). It uses the slope under the wheel, which stands in for the pressure he would feel.
- Without pads he also stops leaning once the vertical through his weight reaches the pedal edge (`#pedalEdge`). Past that the foot tips over the edge. Short pedals exist so that he cannot load the motor past that.

## Tyre width

- 2.5 inches is the reference. Stiffness falls with width^1.5 (lower pressure), and again by the same factor on sharp edges, which a fat
  tyre wraps around. Peak tyre load over a 5 cm rock at 29 km/h: 2″ 6.3 kN, 2.5″ 5.6, 3″ 4.9, 4″ 4.2.
  Over a 9 cm rock the gain mostly ends at 3″.
- Simplification: the tyre never bottoms out on the rim, so very hard hits are milder than in life, most of all on narrow tyres.
- Offroad and Road have 3″ tyres, the others 2.5″.

## Explaining a fall

- `BlackBox` records tyre hits, flights and slides without affecting the ride. The slide is usually the last step: the wheel hits something, flies, the motor spins up with nothing to push against, and the tyre lands spinning.
- Replays of 71 obstacle falls: easing off a second early prevented 57, riding a third slower 44, a hop 38, a deep crouch 30.

## Losing balance and leaving the wheel

- **Reflex**: the rider feels pedal tilt and its rate. From about 4° the arms start to swing, from about 7° he also leans the other way. The early arms cut falls on 45 rough rides from 10 to 6. He gives up only if
  the danger lasts 0.1 s, because kerbs jolt the pedals for an instant without any real danger. Jumping at the first
  jolt gave 23 falls on the same rides.
- **Jump off**: both legs push off, then one steps down while the other trails. If the feet are already behind the body, the first step
  is carried high with a folded knee, or it lands behind and pushes the runner forward.
- **Falling body**: he also reacts when his own lean runs 8° past what he meant, and jumps at 17°, since on ice the body goes over while the pedals still look level.
- **Run**: the standing leg turns a wanted ground push into joint torques; the feet are placed ahead to brake.
  Gait constants came from an automated search over simulated falls.
- **Slopes**: with nearly straight legs the lower foot did not reach the ground in time, so every step ended lower than the last and he walked backwards down the hill for ever. Nearly stopped on a slope he now bends his knees more, and the outside hand that steadies him holds him there.
- **Outside help**: with joint torques alone, clean exits worked up to 25 km/h, but only about half of the exits from a tipping wheel did.
  So the body is steadied from outside: fully up to 25 km/h, fading to nothing at 31 km/h.
- **Result**: from a dead motor or an iced wheel, 59 of 60 test exits up to 25 km/h end standing. At 32 km/h and above none do.
  In 80 rough rides with an earlier version, 51 of the 53 falls below 25 km/h ended standing.
- **Feet and pedals**: the pedal used to stop pushing once a foot was 8 cm deep, so hard hits dropped feet through it in 19 of 72 rough rides.
  It is now solid at any depth, and cups on the ankle pads hold each foot fore and aft with up to 900 N. Now 0 of 72.

## Does a turning axle disturb balancing?

Question from the user. The balance sensor is on the body for every suspension.

**Mechanism.** On a single lever the stator turns with the lever. Back-EMF opposes any change of speed between rotor
and stator, so the wheel is dragged after the stator: lever up, wheel rolls one way; lever down, the other.
Motor firmware cancels this, but only for the speed it already knows. The model is
`torque = command - drag * (motor speed - speed known to firmware)`, where the known speed lags by `currentLag`.
The same drag acts on every suspension; "lever kick" is the part caused by the axle turning.

**Values.** `drag` is Kt·Ke/R, about 10 N·m·s with the default winding resistance. `currentLag` defaults to 10 ms.
Winding resistance and lag are estimates, and both are sliders. Lag 0 is an ideal motor.

**Result** of `node scripts/pid-noise.js 0.4`: ten terrains, 20 s each, 18 km/h. All values RMS.
The four-bar lever is the control: it moves on a similar arc but its axle stays level.

| Suspension | Lag ms | Wobble °/s | Axle ° | Kick N·m | Surge m/s² | Falls |
|---|---|---|---|---|---|---|
| rigid | 0 | 25.4 | 0.0 | 0.0 | 6.6 | 0/10 |
| rigid | 10 | 39.9 | 0.0 | 0.0 | 7.6 | 2/10 |
| rigid | 40 | 53.3 | 0.0 | 0.0 | 7.6 | 4/10 |
| linear | 0 | 5.2 | 0.0 | 0.0 | 2.7 | 0/10 |
| linear | 10 | 5.9 | 0.0 | 0.0 | 2.7 | 0/10 |
| linear | 40 | 6.8 | 0.0 | 0.0 | 2.8 | 0/10 |
| trailing | 0 | 5.4 | 2.0 | 0.0 | 2.8 | 0/10 |
| trailing | 10 | 6.3 | 2.0 | 2.6 | 2.9 | 0/10 |
| trailing | 40 | 7.7 | 2.0 | 5.3 | 2.9 | 0/10 |
| leading | 0 | 6.4 | 1.5 | 0.0 | 2.9 | 0/10 |
| leading | 10 | 7.3 | 1.5 | 2.7 | 3.0 | 0/10 |
| leading | 40 | 8.2 | 1.5 | 5.1 | 3.0 | 0/10 |
| fourbar | 0 | 5.2 | 0.0 | 0.0 | 2.8 | 0/10 |
| fourbar | 10 | 5.9 | 0.0 | 0.0 | 2.9 | 0/10 |
| fourbar | 40 | 6.8 | 0.0 | 0.0 | 2.9 | 0/10 |

- Trailing lever wobble against the four-bar: +4% with an ideal motor (geometry alone), +7% at 10 ms, +13% at 40 ms.
- So the effect is real and visible in the lever-kick trace, but small unless the motor is slow to correct. It caused no falls here.
- Slow correction hurts every suspension, because bumps change wheel speed too. The rigid wheel suffers most.
- An earlier version, without ankle pads and with feet that could tip on their heels, showed a larger gap (31% at 40 ms). How firmly the feet hold the wheel matters more than the lever.
- **Limits**: magnet cogging, lever play and flex, gyro noise and sampling are not modelled.

## Simplifications

| Simplification | Effect |
|---|---|
| Leg squeeze is a fixed friction limit, not a contact force | Side view cannot show inward force |
| Springs, links and four-bar arms have no mass | Slightly livelier suspension |
| Sand and mud close behind the wheel; snow and dirt do not give way | No ruts, no digging in snow |
| A fallen wheel gets 14 N·m of extra drag | Stands in for scraping on its side |
| A rider on foot is steadied from outside below 31 km/h | Running off looks easier than it is |
| No contact between the wheel and a rider who left it | He passes beside it; a side view cannot show that |
| Rider and EUC figures are typical values | Not a model of a specific wheel |

## Upright phones

- **Problem**: the panel at the top left often covered the rider on small screens, while the bottom, below the road, was empty.
- **Now** the panel is at the bottom, and the view is lifted so that the ground stays 45 px above it. Checked at 390×844, 360×640 and 320×568, in both languages.
- **Charts** went into the same panel, in two columns, and replaced the numbers they show.
- **Held sideways** the old layout remains: the panel at the top left is partly under the buttons. Not solved.

## Delivery

ES modules need a server, so `npm run build` packs everything into `dist/eucsy.html`, which opens with a double-click. `npm run pages` publishes the same file on GitHub Pages.

## Tilt sensor

Question from the user: real controllers have accelerometers; what about sensors of angular motion, and would it matter in the air and on low grip?

- **What is used**: motion chips with a three-axis accelerometer and a three-axis gyro (angular speed, not acceleration). Open firmware for generic EUC boards has an IMU module with Kalman and complementary filters: <https://forum.electricunicycle.org/topic/1109-firmware/page/9/>.
- **Fusion**: a published study of balancing robots subtracts the robot's own acceleration, worked out from the wheel encoder, before trusting the accelerometer: <https://arxiv.org/abs/2309.12169>.
- **Not known**: commercial firmware is closed. Whether it uses motor speed for this, and its time constants, are assumptions. Riders report wheels spinning up in the air, and suggest jump detection by accelerometer as an idea, not as something that exists: <https://forum.electricunicycle.org/topic/19876-why-not-cap-the-motor-speed-via-the-imu-accelerometer/>.
- **Model** (`src/sim/imu.js`): chip at 80% of body height, 1 ms low-pass, small noise and gyro bias; accelerometer ignored beyond 25% from 1 g; correction over `settle` seconds; minus the acceleration that follows from the motor's angular speed and the wheel radius. Adding the gyro to correct for the turning stator was tried and changed nothing useful.
- **Chosen**: gyro + accelerometer + motor speed, 4 s. This is the only version in the settings; the others remain in the code for comparison. Falls in 10 rough / 10 rough with dirt / 10 ice and snow rides: perfect 0/0/8, chosen 0/0/8, with 2 s 3/2/10, with 1 s 8/10/10. Without motor speed 4 s gives 1/0/8, but the pedals dip 5°.
- Letting the firmware trust the corrected instead of the raw reading was much worse in the air: a wheel that speeds up freely then looks like gravity, 11° off.

## Digging in and tread

- **Depth**: settles towards `soft × load / (width × radius) / (1 + (v / 1.5 m/s)²)`; sliding adds 6 cm per metre slid; rolling brings it back within 0.8 m, on firm ground within 0.3 m. Most: 60% of the radius.
- **Drag**: `0.5 × load × sqrt(depth / (2 × radius))`, the push needed to climb the front wall of its own hole. The old fixed rolling drag of sand equals 2 cm by this formula.
- **Measured** through 12 m at 4 / 5 / 7 / 9 / 11 / 14 km/h: slicks on City get stuck in sand up to 5 km/h and in mud up to 14; knobs get through from 5 in both.
- The wheel is really lower by that depth, so the pedals come closer to the ground.
- Muddy slopes became harder: the grip trap now needs 18 to 30 km/h, so its mud is shorter and less steep. The last two missions have a tyre with knobs.
- All figures are estimates; no measurements of EUC tyres were found or used.

## Consistency check

What was measured, and what came out:

- **Sound**: momentum of all bodies against outside forces, 0.00 N of error along the road; free flight keeps momentum and angular momentum; no gaps in the joints; torque on steady climbs within 5% of `m·g·sin·R`; 1 ms and 0.5 ms steps give the same times and distances within 0.5%.
- **Slip on slopes** (fixed): it compared the turning of the wheel with the horizontal speed, 0.3 m/s of false slip at 25°. That dug the wheel into mud and blamed falls on a sliding tyre. It is now the speed of the tread at the contact.
- **Battery** (fixed): heat in the windings was not counted, so Offroad could draw 23 kW from a 12 kW battery. City and Offroad now have batteries of 5 and 15 kW, so that they keep their torque at low speed. City loses its reserve for 30° earlier, at about 9 km/h.
- **Grip** (fixed): a puddle on a dry day had 0.71 and rain 0.60; rain did not touch dirt; the delay of the tread worked only on stones.
- **Tyre width** (fixed): a 6 inch tyre weighed the same as a narrow one.
- **Speed on a slope** (fixed): the display showed the horizontal part, 13% too little at 30°.
- **Braking** (left): 0.15 g standing, 0.29 g seated, once he has shifted his weight.
- The roads of nine missions were chosen again, and "An ordinary day" is 700 m instead of 800.

## Main ground and stones

- **Selector plus one slider** instead of a share for every ground: one choice and one number say what a ride is like, and the ticks say what the patches are.
- **Loss of grip on stones** comes out of the load on the tyre, not from a formula of speed. With plain friction it does not show: the average load stays the weight, so the average grip does too. The tread therefore gets its hold back only with a delay (time constant 0.03 s). With 0.02 s the loss was small, with 0.05 s a rigid wheel could not ride gravel at 25 km/h. A delay per metre rolled instead of per second gave hardly any effect of speed.
- It applies everywhere. On smooth ground the load is steady, so nothing changes there.
- **Rock** has grip 1.0: with 0.95 and stones a 30° climb failed every other time.
- **Uphill bet** is 100 m of bare rock at 30°. City+ climbs it at a middle speed and fails if the key is held. At 32° the same rock climb slips or overloads.
- **Mud made by rain** is shallower than a mud pit. With the deep one a wet trail stopped nearly every ride within 50 m.
- All figures are estimates.

## Leaning back

- To lean back the wheel must run ahead of the rider. He did this at a fixed rate with a stiff body, so at 20 km/h the City motor (60 N·m left) saturated, the pedals tipped and the reflex made it worse.
- Now the rate follows the acceleration the motor has to spare after ground drag: 0.15 rad/s per m/s², between 0.25 and 1.8 rad/s.
- He also folds 0.3 rad at the hips and throws his hands back, once he is less than 0.08 rad ahead of the axle. Folding earlier only moved more weight forward and made braking out of a forward lean worse.
- City wheel braking around a sandpit, 35 combinations of speed and place: 0 falls. Folding with a faster lean of 0.25 fell in 2.

## Air drag

Each body part is a bar with a length and a width; it turns `length × |cos|` of itself to the wind, never less than its thickness. Widths scale with the
square root of weight / height². With a shape factor of 1 this gives, in N per (m/s)²: standing 0.39, full lean with Shift 0.34, crouched 0.29, standing at 110 kg 0.47.
At 65 to 68 km/h the same lean takes 41 N·m instead of 51 without air. Parts do not shelter each other, and there is no wind.

## Climbing

Pressing → on a 30° climb used to topple the rider even at walking speed: his lean overshoots its target about twice, and that is more than tyre or motor have to spare.
With pads he now leans into a third of the spare grip and torque (as at 5 km/h). He does not sense how much less torque there is at speed, so too fast still fails.
A skilled rider also keeps ← within the grip of a slippery surface; Shift overrides that.
