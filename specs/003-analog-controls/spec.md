# Feature Specification: One Pointer

**Feature Branch**: `003-analog-controls`
**Created**: 2026-12-27, rewritten the same day
**Status**: Built for the mouse and for phone tilt, 2026-12-28. Agreed for every control, 2026-12-30: the keys are to move the same pointer, and their own control path goes. That part is **not built yet**, see [plan](./plan.md). The pointer holds the chest, not the head. How it was found: [research](./research.md).

**Input**: "pointer control position of rider's head, inverse kinematics do the actual body position", "key presses and awareness hooks should translate to virtual pointer position", "one system to rule everything", "no silent control interruption", "no separate control path", and after the first trial: "change pointer anchor from head to torso, to keep balance when moving up and down".

## The idea

```text
mouse ───────────┐
tilt ────────────┤
keys, buttons ───┼─► virtual pointer ─► inverse kinematics ─► joint angles ─► muscles, physics
rider himself ───┘   (chest, from the anchor)
```

Today the keys and the rider himself still go around the pointer, with lean, crouch and jump of their own.

- **Anchor**: the point where the wheel meets the ground. In a jump, the ground below the wheel.
- **Virtual pointer**: where his chest should be, in metres from the anchor. The chest is 70% of the way from the hips to the shoulders, close to his centre of mass. It is the only thing that steers the rider.
- **Body**: pedals and chest are the two ends. Shin, thigh and trunk make a Z between them. The head goes along.
- Lean, crouch, braking, sitting back and jumping are not commands. They are what the body does when the chest goes there.

## Who moves the pointer

| Situation | The pointer |
|---|---|
| Mouse button held | Is the cursor. Keys that lean, crouch or jump are ignored |
| Tilting switched on, on a phone | Follows the tilt, all the time. Buttons move the same pointer: ahead, behind, low, a jump. The mouse wins |
| Key or touch button held | Moves to the place of that key at a limited speed. The rider himself may correct it |
| Nothing held | Goes back to standing. The rider himself moves it, to hold the speed and look after himself |

Below, "mouse held" also means tilting, unless it says otherwise.

**Awareness with the keys, or with nothing held**: he brakes, bends his knees, ducks and hops, all by moving the pointer. A key is only on or off, so he has to add the finer part. Mouse and tilt are fine enough for the player to do it.

**Awareness with the mouse held** only corrects a pointer that is in the wrong place. Pointer ahead and an obstacle coming: it is pulled back towards neutral, never past it, and only half of the way. "It is scary, but I have to push": the player can still insist. Pointer neutral or behind: nothing happens. He does not duck or hop on his own: that is up to the player.

**Pointer above the wheel, mouse held**: he coasts. Air and rolling slow him down. On a descent steeper than about 24° he stands up onto the rear pads and brakes, because his heels alone cannot hold him there. With the pointer ahead he leans forward and lets it run, also from a standstill.

**Pointer within his reach**: the tyre stays on the ground, however fast the pointer goes up and down. **Pointer flicked above his reach**: his legs run out and he takes off towards it.

**How low he can go** is set by his ankles: until the heels would lift off the pedals. On a climb that is low enough to press the shins into the front pads.

**Only the body and the wheel set the limits.** He leans as far as his feet, the pads and the motor can hold at that speed and slope, no further. A sudden steep slope or a hard hit can still overload the wheel.

**Visible while the mouse is held**: the anchor, the pointer, a line between them, and faintly the zone that the chest can reach. Its outline stays the same; amber in it is what he fears, red is where nothing would hold him. On a clear, level road neither is there. A ring marks the chest. A faint line of balance goes straight down from the standing chest.

## User stories

### 1. Ride with the mouse (P1)

1. **Given** the button is held, **when** the cursor rests anywhere, **then** the chest goes there and stays, at any speed.
2. **When** the cursor is out of reach, **then** the chest goes as near to it as the body allows, towards it.
3. **When** the cursor goes ahead of balance, **then** he speeds up, the more the further. **When** behind, he brakes the same way.
4. **When** the cursor is far behind and low, **then** he ends up sitting back, because that is the only pose with the chest there.
5. **When** the cursor goes from a crouch quickly to above his reach, **then** he jumps. **When** slowly, or not above his reach, he stands up.
6. **When** the cursor moves smoothly along any path, **then** the body moves smoothly too.
7. **When** the button is released, **then** he comes back to standing smoothly and holds the speed.

### 2. Ride with the keys through the same pointer (P1, not built yet)

1. **Given** a key is held, **then** the pointer moves to that key's place at a limited speed, and the body follows.
2. **Given** the path that the pointer took in a ride with the keys, **when** the same path is given as a mouse, **then** the ride is the same.
3. **Given** ↓ is held, **when** ↑ is pressed, **then** he jumps once, whatever is held afterwards.
4. **Given** Shift and ← at speed, **then** he sits back and holds the shell, because the pointer is far behind and low.
5. **Given** a key is held, **when** the player takes the mouse, or lets it go again, **then** the body moves on from where it is, without a jerk.
6. **Given** nothing is held and an obstacle is near, **then** he brakes, ducks or hops as his skill allows, as with the keys today.

### 3. See the rider step in (P2)

1. **Given** the cursor is ahead and an obstacle is near, **when** awareness pulls the pointer back, **then** the player sees the safe zone shrink and the ring leave the cursor, and return when the way is clear.
2. **Given** awareness says to stand still, **when** the cursor stays at the full lean, **then** he leans half as far.

## Requirements

- **FR-201**: The virtual pointer MUST be the only way to act on the rider, for every control. Nothing may set lean, crouch or a jump directly, and the control MUST NOT be interrupted. *(target)*
- **FR-202**: The same pointer place, body and pads MUST always give the same pose. Nearby places MUST give nearby poses. Nothing but the pointer may choose between poses: no modes for riding, sitting, hopping or saving. The only exceptions are the limits of FR-213 and the steep descent of FR-223.
- **FR-203**: The pads and the joints MUST be the limits of the legs. With a shin on a pad, the thigh and the trunk do the rest.
- **FR-204**: There MUST be no state machine of the jump: load, push, carry, reach, absorb, stand. Nor any rule that overrides lean or crouch after the pose is found, except the limits of FR-213 and FR-223. *(target; today only with mouse and tilt)*
- **FR-205**: What the body does by itself MUST be physics or arms only: muscles have limited strength, knees give under a hit, raised pedals push him back, arms swing to keep balance. None of it may move the pointer or replace the pose, but on a steep descent he stands up to brake (FR-223).
- **FR-206**: Awareness MUST only take back a lean forward, never further than to standing, and only softly: of what the pointer asks beyond the safe lean he MUST still do half. It MUST NOT act on a pointer at standing or behind, nor make him duck or hop. It MUST be shown: the front edge of the safe zone moves in, and the ring on the chest leaves the pointer.
- **FR-211**: Moving the pointer up and down within reach MUST NOT make him fall on a flat road, whatever the height, the speed and the rhythm.
- **FR-212**: One flick above his reach MUST give one jump. A pointer that stays up there MUST NOT start another.
- **FR-213**: The pointer MUST NOT bring his weight further out than toes or heels, pads and motor can hold at this speed and slope. This limit is hard, and it MUST show in the control zone.
- **FR-214**: With the mouse held he MUST still answer dropping pedals with his feet and swing his arms to keep his balance.
- **FR-215**: The marks and the control zones MUST be drawn only while the mouse is held or tilting is on. All of them MUST be barely visible.
- **FR-221**: The control zone MUST have one outline that keeps its shape during the ride: where his joints and the pads let the chest go. Whatever takes a part of it away MUST be seen as a colour inside it: amber where he is afraid to go (awareness, FR-206), red where feet, pads and motor could not hold him at this speed and slope (FR-213, also behind him). Where both hold, it is red. The rest is safe, and its edge MUST be drawn. With nothing to take away it is one zone. All parts MUST move smoothly. They MUST NOT depend on where the pointer is, nor on a wheel that spins freely in the air.
- **FR-240**: He MUST go no lower than his ankles and knees bend with the whole foot on the pedal: beyond that the heels would lift. On wheels with pads this MUST be low enough to press the shins into the front pads on a 30° climb.
- **FR-223**: On a steep descent a pointer ahead of standing MUST make him go and a pointer at standing or behind MUST make him brake, at any speed and from a standstill. Steep is more than about 24°. To brake he stands up, because with bent knees his shins do not reach the rear pads. It holds for wheels with pads.
- **FR-207**: With the mouse held, but not with tilt, the anchor MUST stay in one place on the screen and the scale MUST not follow the speed, so that a cursor at rest is a rider at rest.
- **FR-208**: A held mouse MUST win over the keys, and tilt too, except for the buttons that move its pointer. With the mouse, Shift MUST override awareness and Ctrl MUST keep the lean careful.
- **FR-216**: When a control is let go, the pointer MUST stay where it is and move from there: to the place of a key that is held, or back to standing. It MUST NOT jump, and there MUST be no handing over between two ways of riding. *(target; today the keys take over after a glide)*
- **FR-209**: The simulator MUST get the pointer in metres. It knows nothing of the screen, and the same pointer path MUST give the same ride.
- **FR-210**: Every mission MUST be passable with the mouse on Normal, at a third or two thirds of the usual speed or both. Where he is scared the player may have to keep the pointer inside the safe zone and bend the knees. Once every control moves the same pointer, the mission tests with the keys cover the body for the mouse too. No separate mouse test is needed then.

### One path for every control

Agreed on 30 December 2026: no separate control path for the keys. **Not built yet**: these requirements, and those marked *(target)*, say how it will be. Until then the keys ride as described in [001](../001-euc-simulator/research.md). See the [plan](./plan.md).

- **FR-230**: Keys, touch buttons, mouse, tilt and the rider himself MUST act only by moving the one pointer. One piece of code turns its place into a pose, and one drives the muscles.
- **FR-231**: Each key MUST have a place: → ahead, ← behind, ↓ low. Shift puts it further out, Ctrl nearer. Keys held together add up. "Ahead" and "behind" are given as a lean, so that they mean the same standing and crouched. The pointer MUST move there no faster than a man shifts his weight, slower with Ctrl.
- **FR-232**: ↑ from a crouch MUST be a flick to above his reach: one jump, as sharp as a flick can be. Held on, or pressed while standing, it MUST put the pointer at the full height of straight legs, without a jump.
- **FR-233**: While no mouse or tilt holds the pointer, the rider himself MAY move it anywhere for what he sees: back to brake, to standing while → is held, down to bend his knees or duck, down and up to hop. His skill, his awareness and Shift decide as in FR-041 and FR-102. With mouse or tilt he MUST only do what FR-206 allows.
- **FR-234**: With nothing held and speed hold on, he MUST move the pointer a little ahead of standing to keep the speed against air and ground. Behind standing he MUST NOT go for that. With speed hold off, the pointer rests at standing. On a steep descent FR-223 holds here too: with nothing held he MUST brake to a stop.
- **FR-235**: While no mouse or tilt holds the pointer, he MUST take it back when the pedals rise, until they rest at a small angle, and move it against a fall when the pedals tip. With mouse or tilt he answers with feet and arms only (FR-214).
- **FR-236**: One hand at a time holds the pointer: mouse, then tilt with its buttons, then keys and touch buttons together with the rider himself. Another one taking over MUST start from where the pointer is.
- **FR-237**: Whether his hand holds the shell MUST follow from the place of the chest alone, far behind and low, with every control.
- **FR-238**: The decision that a fall can no longer be prevented, and the jump off the wheel, MUST be the same with every control. Today he decides early only with the keys.
- **FR-239**: The marks and the zone MUST stay hidden when only keys are used, and the camera of the keys MUST look ahead as before.

### Phone tilt

- **FR-217**: Tilt MUST be one more source of the same pointer: turning the phone like a steering wheel, right side down, is ahead, left side down is behind; top edge away is low. It MUST work the same whichever way the picture is turned. A phone that is held nearly flat cannot be turned like that; there it counts how far its side hangs down.
- **FR-288**: The phone is the body of the rider. Its turn against the real horizon MUST be his lean, one to one: turned by 10°, his chest is to go where a body leaning by 10° has it, on an arc around the wheel. A dead zone of a degree and a half keeps him still in a hand that is never quite still.
- **FR-289**: While tilting is on, the 3D picture MUST turn against the phone, around the wheel, so that the horizon in the game stays level with the real one, and a rider who leans as he is told stays upright on the screen. Numbers, buttons and panels stay with the screen. It MUST follow at once, without trembling, also during a pause, and come back to straight when tilting is switched off. Held nearly flat, or more than 50° from level, the picture turns less or no further. The flat picture does not turn.
- **FR-218**: Moving the phone up MUST push the pointer down, by how fast it speeds up against gravity; moving it down MUST lift the pointer. The pointer is the tilt plus this push, and there is no other sign for a jump: a jump comes only when the pointer flicks above his reach (FR-212). A trembling hand MUST NOT move him. The Jump button on the screen MUST give one jump while tilting, also from standing.
- **FR-219**: Up and down, standing MUST be the way the phone is held when the ride starts or goes on after a pause, a fall or a turn of the screen. A button MUST make the present pitch the neutral one, and it MUST stay so until it is pressed again, the screen turns or tilting is switched off. Small movements of the hand MUST be ignored. Sideways MUST count from the real horizon, not from the start of the ride, so that the picture is level (FR-289). Only who holds the phone more than 35° off level when the ride starts, because he lies down, has that as his level.
- **FR-220**: Tilting MUST be off until the player presses its button. If the sensors are missing, refused or need https, the page MUST say so. The screen MUST stay lit while tilting where the browser allows it.

The browser's orientation event is used: it already joins the gyroscope and the accelerometer. The push up or down is read from the accelerometer, and gravity in the same event tells the sign, which differs between browsers. A phone that does not take gravity out itself works too.

## Success criteria

- **SC-201**: A chest at rest is within 7 cm of a pointer in reach, for all four wheels, from standing to a deep crouch. Measured: 4 cm on City and City+, 6 on Offroad and Road.
- **SC-202**: A pointer moved 1 cm never moves the weight by more than 2° of lean, and no joint by more than 10°. Measured: 0.6° of lean and 9° at a joint, near straight legs.
- **SC-203**: A cursor resting for 15 s keeps the lean within 1°.
- **SC-204**: A quick move up from a crouch clears 15 cm on City and City+ and 8 cm on Offroad and Road. Measured: 17 to 21 cm and 8 to 11, by how sharp the flick is. A slow one leaves the tyre on the ground. A jump with the keys is the sharpest flick and MUST clear 10 cm on every wheel (FR-040).
- **SC-207**: 192 patterns of up and down (smooth and sudden, 15 to 60 cm, 0.5 to 5 times a second, standing and at 14 km/h, straight down and along the line of balance) give no fall.
- **SC-205**: Half a minute of random smooth pointer paths within normal lean gives no fall on a flat road.
- **SC-208**: With the phone held at neutral, dipping it 12 cm and lifting it 25 cm, all within 0.7 s, clears 8 cm on every wheel. Measured: 10 to 20 cm. Trembling and putting it down gently leave the tyre on the ground.
- **SC-206**: The code has no phase of the jump, no sitting mode and no saving mode of the pose. *(target; today only the mouse path)*
- **SC-209**: The pointer of a ride with the keys, recorded and given back as a mouse with awareness off, ends in exactly the same state. *(target)*
- **SC-210**: One function makes the pose and one drives the muscles while he is on the wheel. *(target)*
- **SC-211**: With the keys, the measured criteria of [001](../001-euc-simulator/spec.md) for speeding up, braking, jumping and climbing still hold. The rides themselves may differ from today's. *(target)*

## Closed

- The pointer holds the chest. Straight down is then neutral within 1°.
- Awareness: only the pull towards neutral with mouse and tilt. With the keys he may do all he can.
- The mouse may ask for the full lean. A fall from overload is acceptable.
- The trunk tilts 1.5 times as much as the shin.
- No separate control path for the keys. This replaces the decision of 28 December to leave them as they were. Key rides may change, and the missions are tuned again.
- Going down a steep hill with nothing held, he brakes to a stop, with every control (FR-223, FR-234).
- Shaking the phone is not a sign for a jump. Moving it up and down moves his body, and a jump comes from that alone (FR-218).
- City is not slowed down. It passes the same patterns as the others.

## Open

1. **Jumping again and again.** Flicks above his reach several times in a row, up to five a second, still end in falls, most often on City. Single jumps are safe, but for 1 of 18 on City.
2. Entering a 30° climb fast and standing, with the pointer far ahead: at 20 km/h City+ falls. Crouched by 20 cm or more City+ and Offroad mostly get up; Road falls when crouched by 30 cm.
3. Grabbing and letting go wildly on City.
4. Riding slowly in a deep crouch where a 25° descent flattens out: 1 fall in 9 rides.
5. Tilt and moving the phone up and down have only been tried on a simulated phone and by the user, not measured on a real one. Shaking it hard twice a second for a second and a half still moves the pointer above his reach: two hops, and a fall on City.
6. **Braking with the keys without the fold.** Today he folds at the hips to lean back with little torque (FR-119). The pointer has one pose for each place, so there is no fold. If City then falls when braking, its pointer has to go back more slowly. To be measured in step 2 of the plan.
7. **When to hop.** The moment he starts a hop was tuned for the old jump.
