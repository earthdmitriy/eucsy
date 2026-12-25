# Physics of the EUC

What the simulator computes about the wheel, and what each part does to the ride. The rider has his own file: [physics_rider.md](physics_rider.md).

The simulator is a side view. The EUC can move forward and back, up and down, and tip nose-down or nose-up (pitch).
It cannot lean sideways, turn or slide sideways. See [Out of scope](#out-of-scope-because-the-simulation-is-2d).

## How it is computed

- Time runs in steps of 1 ms. Every moving part is a rigid body with a mass and a moment of inertia, so it resists both being pushed and being spun up.
- Motor, joints, springs and contacts always push on two bodies at once, equally and in opposite directions. Nothing inside the system can create momentum or angular momentum.
- This is checked by tests: the change of momentum of rider and wheel equals what tyre, air, ground drag and gravity put in, and half the time step gives the same ride.
- Nothing holds the EUC upright from outside. Without the motor it falls over.

## The parts

| Part | Share of the mass | Turns with |
|---|---|---|
| Spinning part of the wheel: tyre, rim, magnet ring | about 24% | the road |
| Stator: coils on the axle | about 13% | the EUC body, or the lever (see [Suspension](#suspension)) |
| EUC body: shell, battery, electronics, pedals, pads | 63% | itself |

The stator travels up and down with the wheel, but does not spin. A tyre wider than 2.5″ makes the wheel heavier by 1.2 kg per inch (on a 16″ wheel), and the body lighter, because the total is what you set.

| Wheel | Total mass | Wheel with stator | Inertia of the spinning part | EUC body | Inertia of the body, stator included |
|---|---|---|---|---|---|
| City, 14″ | 16 kg | 5.9 kg | 0.08 kg·m² | 10.1 kg | 0.30 kg·m² |
| City+, 15″ | 30 kg | 11.1 kg | 0.18 | 18.9 kg | 0.60 |
| Offroad, 16″ | 40 kg | 15.4 kg | 0.29 | 24.6 kg | 1.07 |
| Road, 18″ | 50 kg | 19.2 kg | 0.46 | 30.8 kg | 1.47 |

**Effect on control**

- *Inertia of the spinning part*: the motor must spin it up besides moving everything forward. A light wheel answers faster. It also breaks loose faster on ice.
- *Inertia of the body*: keeps the pedals level for the moment after a bump or in the air, before the motor can react.
- *Mass of the wheel*: it is under the springs, so a heavy one follows bumps worse and hits them harder.

## Balance controller

The controller works out how far the pedals tilt, and how fast, from a motion sensor in the EUC body and the angular speed of the motor (see [Tilt sensor](#tilt-sensor)). A PID controller turns this into motor torque, 1000 times a second:

`torque = P × tilt + I × tilt added up over time + D × speed of tilting`

Loading the front of the pedals tips the body nose-down. The motor then drives the wheel forward, back under the load. This is the whole trick: **the rider does not command speed or torque, he only shifts his weight, and the wheel follows.**

- Motor torque turns the wheel one way and the EUC body the other. The same torque that drives the wheel is what holds the pedals level under the rider's toes.
- So if the motor runs out of torque, the pedals tip and nothing holds the rider any more. This is a cut-out.
- Above about 50° of tilt the controller switches off, as real ones do.

## Tilt sensor

The controller never knows the true tilt. It works it out from a small chip in the body, the kind used on EUC and other balancing boards:

| Sensor | What it measures | Good at | Bad at |
|---|---|---|---|
| Gyro | How fast the body turns (angular *speed*, not angular acceleration) | Quick changes; works in the air | Small errors add up, so the tilt slowly drifts away |
| Accelerometer | Which way it is being pushed: gravity **and** every acceleration together | Knowing "up" in a steady ride | Speeding up looks like a nose-up tilt, braking like nose-down. In the air it feels nothing |
| Motor angular speed | How fast the rotor turns against the stator. Its change over time is the angular acceleration | Times the wheel radius, it tells how fast the EUC speeds up, so that part can be subtracted | Wrong as soon as the tyre slides or leaves the ground |

These three are all the controller has. It does not know the true tilt, the real speed over the ground, or whether the tyre grips.

They are combined: the acceleration that follows from the motor is subtracted from what the accelerometer feels; the gyro is trusted from moment to moment, and the accelerometer pulls the result straight over a few seconds. If the accelerometer feels much more or less than 1 g, it is ignored.

Largest error of the believed tilt on the Offroad wheel. The first two rows are only for comparison:

| Controller uses | Speeding up hard | Spinning on ice |
|---|---|---|
| The true tilt (impossible in life) | 0° | 0° |
| Gyro + accelerometer | 6°, the pedals really dip that much | small |
| **Gyro + accelerometer + motor speed** (the simulator) | under 1° | up to 8° |

**Effect on control**

- *Normal riding*: hardly any. The pedals dip about a degree under hard acceleration and rise a little under braking.
- *In the air*: the gyro alone keeps the tilt well. The trouble there is not the sensor but the missing ground: any small tilt makes the controller spin the wheel, and it lands at the wrong speed.
- *On ice, mud and wet leaves*: a spinning wheel looks like strong acceleration. The controller "corrects" for a push that never happened, and tilts the pedals for real. This comes on top of the lost grip.
- *Rough ground*: bumps make the accelerometer useless for moments. A correction that is too quick (1 s) lets these errors in and the EUC becomes unstable; a slow one (4 s) rides them out.

How sure this is: that balancing boards use a gyro with an accelerometer is well documented. Makers do not publish their firmware, so whether a given EUC also subtracts the acceleration of the motor, and how quickly it corrects, is an assumption. Noise and drift are typical values for such chips.

## Motor and battery

| What | How | Effect on control |
|---|---|---|
| Back-EMF | The faster the motor turns, the more its own voltage works against the battery | Torque shrinks with speed and reaches zero at the free-spin speed |
| Current limit | Caps torque at low speed | Decides how hard the wheel can climb and launch |
| Power limit of the motor | Torque × speed. Braking is not limited by it | On small wheels torque drops early: City has 133 N·m at 5 km/h, 85 at 15 and 43 at 30 |
| Power limit of the battery | It pays for the ride **and** for the heat in the windings, which grows with the square of the torque; a twentieth is lost on the way | A hard pull costs a lot even when hardly moving: Offroad has 307 N·m standing still, but 251 at 15 km/h |
| Winding | More turns: more torque per amp, lower top speed | Trades climbing for speed |
| Motor diameter | A wider motor pulls harder and spins slower | The same trade |
| Pedal rise | The nose comes up close to the speed limit, or when more than 60–75% of the available torque is used for a while | Tells the rider to slow down while there is still torque to do so |

**Torque is shared.** Rolling, climbing, wind, sand and balancing all take their part of the same supply. That is why a slope that is easy at 5 km/h throws the rider at 25.

## Suspension

Spring and damper work along a fixed path between wheel and body. They bottom out against hard stops.

| Type | Axle and stator | Effect |
|---|---|---|
| Rigid | fixed in the body | Every bump goes straight to pedals and controller |
| Linear sliders | stay level with the body | The body is calm; motor torque acts on the body |
| Trailing or leading lever | **turn with the lever**: lever, axle and stator are one body with its own mass and inertia, hinged to the EUC body | Motor torque pushes on the lever. Trailing levers extend when accelerating, leading ones squat. A bump turns the stator, which drags the wheel a little forward or back ("lever kick") |
| Four-bar lever | stay level with the body | The arc of a lever without the kick |

The controller cancels lever kick only after a short delay (`Current lag`). The motion sensor is on the body in every case, not on the lever.

## Tyre and ground

- The tyre is a spring and damper against the ground. A wider one is softer and wraps around sharp edges, so small obstacles hit less hard. Up to 6″ is possible, as on home-built wheels. The motor then has to be smaller to fit inside the tyre, which costs torque.
- **Grip** is limited: no more force along the ground than `grip × load`. With a mixed tyre: asphalt 0.95 (0.6 wet), dirt 0.4 (0.32 wet), sand 0.25, mud 0.22, ice 0.08. Driving, braking and holding a slope share it.
- The tread needs a moment (0.03 s) under load to get its hold, but loses it at once. On smooth ground the load is steady and all the grip is there. After a landing, a kerb or on cobbles part of it is missing for an instant.
- Water on the ground makes it as slippery as rain does.
- When the tyre slides, the motor can no longer move the wheel back under the rider, however strong it is.
- In the air there is no grip at all. The motor can then only turn wheel and body against each other, so the tyre often lands spinning too fast or too slowly.
- **Drag of the ground**: rolling resistance everywhere, plus pushing through sand, mud, snow, grass and water. It uses up torque and pulls the wheel back from under the rider.
- **Digging in**: see below.
- **Slopes**: gravity acts along the slope and takes torque and grip. On mud steeper than about 12° no torque can climb; only a run-up carries over.

### Main ground

`Main ground` in the settings says what lies where nothing else does. `Patches of other ground` says how much of the way is covered by the kinds ticked below it.

| Ground | Grip, mixed tyre | In the rain | What it is like |
|---|---|---|---|
| Asphalt | 0.95 | 0.6 | Smooth, easiest rolling |
| Gravel road | 0.55 | 0.5 | Loose stones on a hard bed |
| Forest trail | 0.65 | 0.42, and stretches of mud | Packed earth and roots |
| Meadow | 0.5 | 0.35, and stretches of mud | Soft: the wheel sinks a little and rolls harder |
| Bare rock | 1.0 | 0.65 | Best grip, rough. The only ground here for climbs near 30° |
| Beach | 0.4 | 0.4 | Damp, fairly firm sand. A standing wheel sinks in |

### Rough ground at speed

Gravel and rock are not flat lines: the ground has stones up to 2 cm high. The faster the wheel goes, the more it skips over them, and the load on the tyre jumps up and down. Since the tread needs its moment to bite again each time, part of the grip is gone. Share that is left on average:

| Wheel | Gravel, 9 / 25 / 43 km/h | Rock, 9 / 25 / 43 km/h |
|---|---|---|
| No suspension, 2.5″ tyre | 86 / 67 / 55% | 96 / 88 / 80% |
| No suspension, 4″ tyre | 90 / 77 / 59% | 97 / 93 / 89% |
| No suspension, 6″ tyre | 93 / 82 / 68% | 98 / 95 / 93% |
| With suspension, 2.5″ tyre | 91 / 74 / 57% | 97 / 94 / 89% |

**Effect on control**: less is left in reserve. An ordinary brake needs about 0.15 g and even a hard one about 0.3 g, so on level ground the stopping distance is nearly the same as on asphalt. But a push, a bump or a slope on top of it makes the tyre slide. A suspension helps, a fat tyre helps more, since the tyre reacts before any spring does. Stone size and the 0.03 s are estimates, chosen to give a believable loss.

### Digging in

Sand and mud give way under the wheel. How deep it sinks is a balance:

| Makes it sink | Brings it up |
|---|---|
| Time: a standing wheel settles 6–8 cm, a slow one 3–5 | Speed: at 15 km/h and more it is on fresh ground before that gives way, and sinks about 1 cm |
| A sliding tyre throws the ground out from under itself: hard acceleration, hard braking | Rolling without sliding |
| Weight | A bigger wheel and a wider tyre: both spread the weight |

A sunken wheel has to climb out of its own hole all the time. At 2 cm that takes about a tenth of the weight as push, at 8 cm a fifth or more. When it takes more push than the tyre has grip, the tyre slides, digs, and needs still more. From there it only gets worse, down to 60% of the wheel's radius.

**Effect on control**: enter sand and mud at a steady 15–20 km/h and hold it. No hard push, no braking inside. A slick tyre gets stuck below about 7 km/h in sand, and on a small wheel below about 15 in mud; with knobs even 5 km/h gets through.

### Tread

| Tread | Asphalt, rock | Gravel, earth, sand, mud, snow, grass | Ice | Rolling |
|---|---|---|---|---|
| Road (slick) | +5% grip | −25% | −10% | easiest |
| Mixed | reference | reference | reference | a little harder |
| Off-road (knobs) | −6% | +30% | +10% | hardest |

City and Road come with slicks, City+ with a mixed tyre, Offroad with knobs. `EUC → Tyre tread` changes it. The percentages are estimates.

## Air

Shell and wheel have a small drag area; most of the drag is the rider's.

## Out of scope because the simulation is 2D

In a side view the only axis of rotation points at the viewer. Everything that needs another axis is missing, not simplified.

| Missing | What it does in life | What this means here |
|---|---|---|
| **Side balance** (roll) | The EUC can fall sideways. At speed the rider keeps it up by steering under his weight | It never falls sideways, not even standing still |
| **Turning** (yaw) | The rider turns by leaning, and by twisting the wheel with feet and hips | There are no turns. The road is a line |
| **Side lean causing a turn** | A leaning tyre rolls like a cone and curves towards the lean. This, with gyroscopic precession, is how an EUC steers | No carving, no cornering limits, no pedal scraping the ground in a turn |
| **Precession** | A spinning wheel tilted to the side answers with a turn, and a turned one with a tilt. It steadies the ride at speed and makes the wheel feel stubborn in quick direction changes. Fast heavy wheels do it most | No gyroscopic effect at all. The spin of the wheel matters only for speeding up, braking and pitch |
| **Wobble** (speed wobbles) | At speed the wheel can start to swing left and right between the rider's legs. A common cause of real falls | Cannot happen. High speed is safer here than in life |
| **Side forces of the tyre** | Grip is shared between braking and cornering. Tyres slip out sideways, and follow ruts, tram rails and road edges | All grip is there for driving and braking. Ruts, rails and camber have no effect |
| **Sensor in three axes** | A real chip measures turning and pushing in all directions. In a curve the accelerometer feels the side force, and a turn mixes into the pitch | Only pitch, forward and up are measured. Errors from curves do not exist |
| **Side wind** | Pushes the rider off his line | Air acts only against the direction of travel |

"Wobble" in the data panel is the pitching of the EUC body, not the left-right wobble described above.

## Out of scope for other reasons

- A sliding tyre grips as well as one about to slide. In life it has some 10–30% less.
- How deep the wheel sinks goes by the weight standing on it, not by the jolts of bumps and landings.
- Tyre pressure as a setting, a punctured tyre, the rim hitting the ground. Very hard hits are milder than in life.
- Battery charge, voltage sag, overheating, over-voltage while braking downhill.
- Magnet cogging, play and flex in lever and bearings. Sensor drift with temperature, and a sensor that was calibrated wrongly.
- Ruts that stay: the hole a wheel digs closes behind it. Snow slows the wheel down but does not pack or let it dig in.
- The figures of the four wheels are estimates for their class, not measurements of real models.
