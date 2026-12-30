# Feature Specification: 2D Physics-Based EUC Simulator

**Feature Branch**: `001-euc-simulator`

**Created**: 2026-12-24

**Status**: Implemented

**Input**: User description: "2d physics-based EUC (electric unicycle) simulator. Graphics: 2d, primitive shapes, side view. Physics: wheel, body, pads, simulate PID, body momentum, different variants of suspension (linear, levers). Terrain: flat + random hills and obstacles (defined by roughness factor and seed at start), option to add dirty and sandy gaps where friction is not 100%. Human body: feet, legs, torso, head, hands (assume momentum - spinning hands can act as short-time lean boost). Runs in the browser." Added later: "with lever suspension the axle of the wheel rotates with the lever; on rough terrain it might induce PID noise and I want to see if it affects balancing. The sensor should be on the EUC body in both cases. Swinging the lever up or down causes the wheel to roll back and forward. Default stance: knees bent 5-10 degrees as natural suspension. Reaching the motor's natural speed limit (voltage, winding density) or 75% torque should raise the pedals, informing the rider and limiting speed. Ctrl bends the knees to prepare a jump, Space straightens them and jumps; with Space held the rider rides on straight legs. Up and down arrows are fine for jump and crouch. The front pad should be angled and moved forward. Add an ankle pad so the rider can catch the wheel with the feet. After a fall the wheel should turn off, not ride on without the rider. Crouch then jump should be a single upward movement, with the feet keeping contact with the pedals: the rider jumps with the wheel, not over it. When the pedals lean too much the rider should not faceplant but lean the opposite way with a hand swing; if that is not enough, jump off: at zero or slow speed stand beside the wheel, up to about 25 km/h run to a stop, at high speed try to run and catch the ground with the hands. Minor cheating is fine there, this is not a walking simulator. Feet must not fall through the pedals. Front pad distance 90 mm by default. A collapsible EUC section: wheel diameter over the tyre, motor diameter, motor power (tied to torque and battery power), mass, height above axle with relieved suspension. Four presets: city (14 inch commuter), city+ (15 inch, compact but powerful, 80 mm suspension, 105 km/h free spin), offroad (16 inch, over 100 mm travel, torque enough for a 70 degree climb at low speed), road (18 inch, suspension, 150 km/h free spin, powerful battery). City wheels have no pads and short pedals, so the rider cannot lean much. No manual control of the arm swing: the rider should do it automatically to prevent falling in risky situations. When the pedals rise, and unless Shift is pressed, the rider should reduce his own lean to a safe value and keep the pedals up at a small angle, feeling the limit and not accelerating any more."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ride by leaning (Priority: P1)

A player opens the simulator in a browser and rides an electric unicycle by shifting the rider's body. Leaning
forward loads the front of the pedals; the wheel's self-balancing controller answers with motor torque and the
wheel accelerates. Leaning back brakes. The pose stays continuous as the wheel slows and changes direction. Leaning more than the motor can answer ends in a fall.

**Why this priority**: The lean → controller → motor loop is what makes it an EUC. Without it nothing else matters.

**Independent Test**: On flat ground, stand still, lean forward, ride, brake to a stop, then over-lean and fall.

**Acceptance Scenarios**:

1. **Given** flat ground and no input, **When** 20 seconds pass, **Then** the rider is still standing on the wheel.
2. **Given** a standing rider, **When** the player leans forward, **Then** the wheel accelerates forward and speed keeps rising while the lean is held.
3. **Given** a moving wheel, **When** the player leans back, **Then** it slows down.
4. **Given** a weak motor, **When** the rider leans hard, **Then** the motor saturates, the wheel's body tips and the rider falls.
5. **Given** a fall, **When** the player presses restart, **Then** the ride begins again on the same terrain.

---

### User Story 2 - Terrain from a roughness factor and a seed (Priority: P2)

Before starting, the player picks a roughness factor and a seed. The ride starts on flat ground and moves into
hills and obstacles whose size and density follow the roughness.

**Why this priority**: Gives the ride variety and a repeatable challenge.

**Independent Test**: Generate terrain twice with one seed and compare; change the seed or the roughness and compare again.

**Acceptance Scenarios**:

1. **Given** the same seed and roughness, **When** a ride is started twice, **Then** the terrain is identical.
2. **Given** a different seed, **When** a ride is started, **Then** the terrain is different.
3. **Given** roughness 0, **When** a ride is started, **Then** the ground is flat everywhere.
4. **Given** a higher roughness, **When** terrain is generated, **Then** hills are steeper and obstacles larger and closer together.

---

### User Story 3 - A body with momentum (Priority: P2)

The rider is a jointed body: feet, lower and upper legs, torso, head, upper arms and forearms with hands. Each part
has mass and inertia. The player can crouch to absorb hits and hop over obstacles. The rider swings the arms in circles on his own
to push the torso the other way for a moment.

**Why this priority**: Body momentum separates riding from steering a point mass, and the arm swing was asked for explicitly.

**Independent Test**: Spin the arms in free fall and check total angular momentum; spin them while riding and check the lean changes briefly.

**Acceptance Scenarios**:

1. **Given** the rider in free fall, **When** the arms spin, **Then** the torso rotates the other way and total angular momentum stays constant.
2. **Given** a rider on the wheel, **When** the arms start to spin, **Then** the reaction gives a short boost to the lean, and the effect fades while they keep spinning.
3. **Given** a crouched rider, **When** the player straightens the legs, **Then** the wheel leaves the ground and the rider can land and ride on.
5. **Given** a rider in the normal stance, **When** the player keeps the legs straight, **Then** the rider rides on straight legs without jumping, and bumps reach the torso harder.
4. **Given** a fall too fast to run out, **When** the hands have touched down, **Then** the body tumbles as a jointed ragdoll.

---

### User Story 4 - Compare suspension designs (Priority: P3)

The player chooses how the wheel is attached to the body: rigid, linear sliders, or one of several lever designs,
and tunes stiffness, damping and travel.

**Why this priority**: Makes the simulator useful for understanding why EUC suspensions differ.

**Independent Test**: Ride each variant over the same bump and compare the vertical shock at the pedals.

**Acceptance Scenarios**:

1. **Given** each available variant, **When** the rider stands still, **Then** the suspension settles inside its travel.
2. **Given** the same bump and speed, **When** ridden rigid and suspended, **Then** the suspended pedals see a lower vertical shock.
3. **Given** a single-lever variant, **When** the motor pulls hard, **Then** the suspension height changes because of motor reaction; linear sliders do not show this.

---

### User Story 5 - Dirt and sand gaps (Priority: P3)

The player can switch on dirt patches, sand patches, or both. Grip drops there, and sand also drags.

**Why this priority**: Optional extra challenge on top of a working ride.

**Independent Test**: Accelerate hard on each surface and compare wheel slip and drag.

**Acceptance Scenarios**:

1. **Given** both options off, **When** terrain is generated, **Then** the whole surface has full road grip.
2. **Given** an option on, **When** terrain is generated, **Then** patches of that surface appear after the flat start, visibly different.
3. **Given** a low-grip patch, **When** torque exceeds available grip, **Then** the wheel spins faster than the ground passes.

---

---

### User Story 6 - See what a turning axle does to balance (Priority: P3)

On a lever suspension the axle is clamped to the lever and turns with it. The motor's stator turns too and drags
the wheel, so a swinging lever rolls the wheel back and forward. The balance sensor stays on the body. The player
wants to see how much of this reaches the balance on rough ground.

**Why this priority**: A question the user wants answered. It needs the lever suspensions of User Story 4.

**Independent Test**: Ride the same terrain on a trailing lever and on a four-bar lever, which moves alike but keeps the axle level, and compare body wobble.

**Acceptance Scenarios**:

1. **Given** a single lever, **When** the suspension moves, **Then** the axle visibly turns with the lever, by the travel divided by the lever length.
2. **Given** sliders or a four-bar lever, **When** the suspension moves, **Then** the axle stays level with the body.
3. **Given** a single lever and a motor that is slow to correct itself, **When** the lever swings, **Then** the wheel is pushed in the direction the axle turns, and the push fades as the motor corrects.
4. **Given** any ride, **When** it is under way, **Then** body pitch, axle angle, lever kick and wobble are shown together.

### Edge Cases

- Wheel airborne: the controller can only spin the wheel against the body; it must stay stable on landing.
- Suspension bottoms out or tops out: end stops carry the load.
- Player holds lean forever: speed approaches the motor's limit; the wheel tilts back as a warning before it runs out of torque.
- Feet leave the pedals: treated as a fall when separation persists.
- Browser tab loses focus or the computer is slow: the simulation slows or pauses and never takes one huge step.
- Any text is accepted as a seed, including an empty one.
- Riding backwards behind the start: ground continues flat.

## Requirements *(mandatory)*

### Functional Requirements

**Presentation**

- **FR-001**: The simulator MUST run in a current web browser, without installing anything or needing a network connection.
- **FR-002**: The scene MUST be a side view drawn by code, without picture or model files, with a camera that follows the rider. The ride itself is 2D. Where the picture is 3D, specs/004-visuals says how it looks.
- **FR-003**: Speed, distance, body pitch, rider lean, motor torque and motor load MUST be visible while riding, with a short history graph. The player MUST be able to hide all but speed, distance, surface and motor load. They start shown in a free ride and hidden in a mission.
- **FR-224**: On an upright phone or in a narrow upright window the ride data and the charts MUST be one panel at the bottom, above the buttons, where the road is empty. The rider and the wheel MUST stay visible above it, and the view MUST make room when the panel grows. Messages go to the sky. A value that a chart shows MUST NOT be repeated as a number. On very short screens the other numbers are left out.
- **FR-225**: On a touch screen there MUST be buttons to lean back, lean forward, ride carefully, crouch and jump. Held sideways, a phone shows no charts.
- **FR-226**: Every text MUST exist in English and Russian. The page starts in the language of the browser, English if it knows no other. The player MUST be able to change it at any time, also during a ride, and the choice MUST be kept.
- **FR-227**: On the first visit a help screen MUST explain how to ride, what is on the screen and what the menu holds. The ride MUST wait until it is closed. It MUST be possible to open it again.
- **FR-228**: The player MUST be able to zoom with the mouse wheel, and to show the forces on wheel and rider as arrows.

**Wheel**

- **FR-004**: The EUC MUST be simulated as a separate wheel and body, with their own mass and inertia, joined by the suspension. Only tyre, rim and magnets spin; the stator travels with the wheel but turns with the body, or with the lever if there is one.
- **FR-005**: A PID controller MUST keep the body level using only motor torque between wheel and body; its P, I and D gains MUST be adjustable.
- **FR-006**: Motor torque MUST be limited by current and by the voltage left after back-EMF. Battery voltage and winding density MUST set the natural speed limit, and both MUST be adjustable.
- **FR-007**: The pedals MUST rise when speed nears the natural limit, or when sustained drive torque passes a share of what is available: 75%, on City 60%. This MUST be shown with its cause, tip the body, and have adjustable thresholds.
- **FR-008**: Front and rear pads MUST carry force between shins and body on contact, and provide limited grip. Pad distance MUST be adjustable.
- **FR-009**: The player MUST be able to choose rigid, linear, and at least two lever suspension variants, and adjust stiffness, damping and travel.

- **FR-021**: On single-lever suspensions the axle and motor stator MUST turn with the lever, and motor torque MUST push against the lever. Four-bar and linear variants MUST keep the axle level with the body.
- **FR-022**: The controller MUST take its pitch reading from the body on every suspension. Motor speed MUST be taken between wheel and axle, and a turning axle MUST drag the wheel until the motor corrects for it. Strength and correction time MUST be adjustable.
- **FR-023**: Body wobble, axle angle and lever kick MUST be shown while riding, and a repeatable comparison across suspensions MUST be available.

**Terrain**

- **FR-010**: Terrain MUST be generated from a seed and a roughness factor from 0 to 1, chosen at the start.
- **FR-229**: The steepest hill MUST be adjustable from flat to 45 degrees, apart from the roughness.
- **FR-011**: Every ride MUST begin on flat ground.
- **FR-012**: Obstacles MUST include several kinds, and MUST be possible to switch off.
- **FR-013**: Dirt and sand patches MUST be independently optional, each with less than full grip; sand MUST have more rolling drag.

**Rider**

- **FR-014**: The rider MUST be simulated as jointed parts: feet, legs, torso, head and arms with hands, each with mass and inertia.
- **FR-015**: Rider control MUST act only through joint torques; body lean MUST reach the wheel only through feet and pads.
- **FR-016**: The player MUST be able to lean forward and back, crouch, jump, and ride on straight legs, with the keys, with buttons on a touch screen, by holding the mouse on the scene, or by tilting a phone. The arm swing MUST NOT be a player control. Every one of them moves the same pointer, the place of his chest, and none has a control path of its own, see [One Pointer](../003-analog-controls/spec.md). For the keys this is agreed but not built yet.
- **FR-017**: Arm spin MUST produce its boost purely by reaction torque.
- **FR-024**: In the normal stance the knees MUST stay bent by 5 to 10 degrees and give under load, so the legs act as suspension.
- **FR-033**: A collapsible EUC section MUST offer wheel diameter over the tyre, motor diameter, motor and battery peak power, voltage, winding, current limit, total mass, body height above the axle and pedal height, both with the suspension relieved, and pedal length. Mass, inertia, drawing and contacts MUST follow from them.
- **FR-034**: Motor diameter MUST raise torque and lower free-spin speed alike. Drive torque at speed MUST be capped by the weaker of motor and battery power. The section MUST state the resulting free-spin speed, peak torque, power and climbing ability.
- **FR-035**: Presets City, City+, Offroad and Road MUST be available and leave terrain and rider alone. Any later change MUST show the wheel as custom.
- **FR-036**: Front and rear pads MUST be removable. Pads and pedal length MUST limit how far the rider leans.
- **FR-037**: When the pedals rise, the rider MUST ease off and hold the speed that goes with it, unless Shift asks for more. With the mouse held or a phone tilted the lean stays the player's, within what feet, pads and motor can hold.
- **FR-030**: When the pedals tilt away from where the controller wants them, the rider MUST swing the arms by himself at the first sign of it, and add a counter-lean if it gets worse. This MUST be shown on screen.
- **FR-031**: When that fails, the rider MUST jump off: at a crawl step off and stand, up to 25 km/h run to a stop, at higher speed fall forward onto the hands. The outcome MUST be stated.
- **FR-032**: The feet MUST stay coupled to the pedals and MUST never pass through them.
- **FR-038**: Crouching and jumping MUST be quick, with the legs squeezing the shell to keep the feet on the pedals. A crouch and jump MUST NOT throw the rider back, and speed MUST stay within 8% (15% on the light rigid city wheel).
- **FR-040**: Every preset MUST jump at least 10 cm, measured under the tyre, from any crouch. The rider MUST straighten legs and body first; the wheel then leaves the ground, in one move.
- **FR-041**: The rider MUST have awareness (how far ahead he looks) and experience (what he does about it). Without awareness he MUST react to nothing. A novice MUST brake, or stand more upright while → is held; with experience he also eases off on slippery ground, bends his knees over bumps, slows down for steep hills, and hops what he can. With the mouse held or a phone tilted he MUST only take back a lean forward, never further than to standing. Shift MUST override him.
- **FR-042**: Kerbs (a lasting change of street level, up or down) and potholes (0.2 to 1.8 m long, up to about 15 cm deep) MUST be optional obstacles.
- **FR-043**: Low signs and branches MUST be optional, hang where they hit a standing rider's head, and be passed by crouching. A rider who sees one MUST duck, unless the mouse is held or a phone tilted.
- **FR-044**: Ice, snow (up to 30 cm, lying on the ground and burying kerbs), tall grass and puddles (up to 10 cm, with a level surface) MUST be optional. Grass MUST be harmless in itself, slow the wheel a little and hide what is in it. Snow, water, mud and sand MUST hold the wheel back with a force that depends on speed and depth. Its strength MUST be adjustable.
- **FR-045**: Surfaces MUST combine: snow or water over road, dirt, sand or ice, and over any obstacle. The rider MUST NOT see, or react to, a surface or obstacle hidden under snow, water or grass. The fall message MUST say that it was hidden.
- **FR-046**: The EUC body MUST have its own mass and moment of inertia. When the wheel is knocked off the ground, that momentum MUST help keep the body level: at most 6° over a 9 cm rock at 40 km/h.
- **FR-047**: The rider MUST shift his weight quickly: from full lean back to full lean forward in under 0.8 s, with Shift in about 1.1 s. Swinging to and fro like a pendulum, the wheel MUST move about a metre at most.
- **FR-048**: Shift with ← MUST brake hard: he sits back as on a chair, bends his knees past 90 degrees, and holds the top of the shell with one hand. He MUST stay in that crouch while the keys are held, including when slow or rolling back, and stand up when the keys are let go. The sit-back pose MUST stay continuous while the keys are held, including as the wheel slows and changes direction.
- **FR-049**: Tyre width MUST be adjustable. A fat tyre (3 inches and more) MUST soften the hit of small obstacles, plough more snow and water, and sink less into sand and mud.
- **FR-108**: The city wheel MUST climb 30 degrees at 5 to 9 km/h and MUST fail to at 18 km/h or more. On wheels without pads the rider MUST lean only until the vertical through his weight reaches the pedal edge, unless Shift is held. Short pedals exist so that he cannot load the motor past that.
- **FR-109**: Air drag MUST follow from speed, the rider's height and build (weight for his height), and his posture: most when standing tall, less when leaning far with Shift, least when crouching. It MUST be shown while riding, and its strength MUST be adjustable. By pushing the rider back it MUST lower the torque needed to hold him up at speed.
- **FR-117**: Thrown into the air, the rider MUST stay with the wheel until it lands, unless he hits something or has turned over. In the air a crouch MUST pull the wheel up. On landing the knees MUST give under the hit. He MUST fight for his balance longer than usual just after it.
- **FR-222**: A rider who left the wheel and kept his feet MUST come to a stand, also on a slope of up to 30°. He MUST NOT keep stepping backwards down the hill.
- **FR-118**: Leaning back to slow down MUST NOT overload the motor. The wheel first has to run ahead of the rider, which takes torque; he MUST shift his weight only as fast as the motor can still answer at that speed and on that ground.
- **FR-119**: The rider MUST lean back with his whole body: he folds at the hips and throws his arms back, so that trunk and arms turn one way and the legs carry the feet and the wheel forward. The motor then speeds up little more than the wheel and the legs, not the whole rider. This holds for the keys as built today. It ends when they move the pointer (FR-230); FR-118 stays.
- **FR-120**: The controller MUST work from three things only: a simulated gyro and accelerometer in the EUC body, and the angular speed of the motor (rotor against stator), from which it also gets the angular acceleration. It MUST NOT know the true tilt, its speed over the ground or whether the tyre grips. Speeding up, bumps, flight and a sliding tyre MUST mislead it as they would a real one. The error MUST be shown in the data panel.
- **FR-121**: In sand and mud the wheel MUST sink: deeper when slow, standing, heavy or sliding, less with speed, a bigger wheel or a wider tyre. A sunken wheel MUST need more push, up to getting stuck. A steady 15 to 20 km/h MUST get through. The depth MUST be shown, and the fall message MUST say when the wheel dug itself in.
- **FR-122**: The tyre tread MUST be selectable: road (best on asphalt, weak on loose ground), off-road (a little less on asphalt, clearly better on loose ground) and mixed in between. Presets and missions choose a fitting one.
- **FR-123**: The main ground MUST be selectable: asphalt, gravel road, forest trail, meadow, bare rock or beach. A slider MUST set how much of it is covered by patches of the chosen other kinds. Rain MUST take grip from each ground by its own measure, and turn parts of a trail or meadow to mud.
- **FR-124**: On stony ground a wheel MUST have less effective grip the faster it goes. A suspension or a wider tyre MUST reduce that loss. The tyre width MUST go up to 6 inches.
- **FR-125**: The parts of the simulation MUST agree with each other. Slip MUST be measured where the tyre touches the ground and along it, so a wheel that rolls up a slope shows none. The motor MUST never take more from the battery than it can give, heat in the windings included. The same rules for grip MUST hold on every ground, and a puddle MUST be as slippery as rain. A wider tyre MUST be heavier. The momentum of rider and wheel MUST change only by what tyre, air, ground and gravity put in.
- **FR-039**: After a fall the screen MUST name what started it (obstacle, size, speed), list the steps that followed, and give a tip when one applies.
- **FR-029**: A crouch followed by a jump MUST be one take-off and one landing without rebound. The rider MUST carry the wheel along, with the soles within 2.5 cm of the pedals throughout.
- **FR-028**: A fall MUST switch the motor off at once. The wheel MUST NOT balance or drive itself, and MUST coast to rest.
- **FR-026**: The front pad MUST lean forward and stand ahead of the shin, meeting it when the rider leans. Its distance and angle MUST be adjustable.
- **FR-027**: Ankle pads MUST sit over the feet so that lifting the feet lifts the wheel. They MUST be possible to remove.
- **FR-025**: ↓ (or C) MUST bend the knees. Holding ↓ MUST keep him crouched on the wheel, with no jump. A full crouch MUST bend the knees past 90 degrees. ↑ (or Space) MUST straighten the legs at once: from a crouch this is a jump; held, the rider stays on straight legs. Letting ↓ go MUST bring him back to standing without a jump.
- **FR-050**: Ctrl MUST be a careful modifier. While it is held the rider MUST lean slower and to a smaller angle, bend his knees a little more than when standing, stay inside the grip and torque the wheel still has, and react sooner. Shift MUST NOT override careful.
- **FR-018**: The simulator MUST detect a fall, state its cause, release the muscles and offer a restart.

**Session**

- **FR-019**: The player MUST be able to pause, slow down time, restart the same terrain, and start on a new seed.
- **FR-020**: A ride setup MUST be reproducible from its web address, so it can be shared or bookmarked.

### Key Entities

- **Ride setup**: seed, roughness, surface options, wheel, suspension, controller and rider settings.
- **Terrain**: ground profile, obstacles and surface patches derived from the setup.
- **EUC**: wheel, body with pedals and pads, suspension, controller and motor.
- **Rider**: body parts, joints and muscles, current posture and player intent.
- **Ride state**: speed, distance, pitch, lean, torque, load, riding or fallen with cause.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With no input on flat ground the rider stays up for at least 20 simulated seconds, with every suspension variant.
- **SC-002**: Holding a forward lean reaches 20 km/h in under 8 seconds, and leaning back then brings it to a stop without a fall.
- **SC-003**: In free fall, total angular momentum changes by less than 1% while the arms spin.
- **SC-004**: At least one suspended variant cuts peak vertical shock at the pedals by 30% or more against rigid on the same bump.
- **SC-005**: Two runs with the same setup and inputs end in exactly the same state.
- **SC-006**: The simulation runs at least 5 times faster than real time on an ordinary laptop, leaving room for drawing.
- **SC-007**: A new player can start riding within 10 seconds of opening the page, without reading documentation.

- **SC-008**: On the same rough terrain with a slow-correcting motor, a trailing lever shows at least 10% more RMS body wobble than a four-bar lever. The four-bar lever shows no lever kick.

## Assumptions

- Side view means steering, sideways balance and falls to the side are out of scope.
- "Dirty gaps" means dirt or mud patches with reduced grip.
- Keyboard and mouse are the main inputs on a computer, buttons and tilt on a phone.
- By default the rider holds the current speed when the player gives no lean input. This can be switched off.
- The strength and correction time of the motor's drag are estimates, not measurements of a real wheel.
- Sensor electronics (gyro noise, filtering, sampling delay) are not simulated; the only noise is real motion.
- Battery drain, heat, sound, scoring and multiplayer are out of scope for this version.
- Default figures are typical of a 20-inch suspension EUC and a 75 kg rider, not a copy of a specific model.
