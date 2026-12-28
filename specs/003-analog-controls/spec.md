# Feature Specification: One Pointer

**Feature Branch**: `003-analog-controls`
**Created**: 2026-12-27, rewritten the same day
**Status**: Built for the mouse, 2026-12-28. The keys keep their own control. The pointer holds the chest, not the head. How it was found: [research](./research.md).

**Input**: "pointer control position of rider's head, inverse kinematics do the actual body position", "key presses and awareness hooks should translate to virtual pointer position", "one system to rule everything", "no silent control interruption", and after the first trial: "change pointer anchor from head to torso, to keep balance when moving up and down".

## The idea

```text
mouse ────┐
tilt ─────┤
awareness ┼─► virtual pointer ─► inverse kinematics ─► joint angles ─► muscles, physics
let go ───┘   (chest, from the anchor)

keys ───────► lean, crouch, jump as before ──────────► joint angles ─► muscles, physics
```

- **Anchor**: the point where the wheel meets the ground. In a jump, the ground below the wheel.
- **Virtual pointer**: where his chest should be, in metres from the anchor. The chest is 70% of the way from the hips to the shoulders, close to his centre of mass. While the mouse is held it is the only thing that steers the rider.
- **Body**: pedals and chest are the two ends. Shin, thigh and trunk make a Z between them. The head goes along.
- Lean, crouch, braking, sitting back and jumping are not commands. They are what the body does when the chest goes there.

## Who moves the pointer

| Situation | The pointer |
|---|---|
| Mouse button held | Is the cursor. Keys that lean, crouch or jump are ignored |
| Tilting switched on, on a phone | Follows the tilt, all the time. Buttons move the same pointer: ahead, behind, low, a jerk up. The mouse wins |
| Just let go | Glides back to standing by itself, in 2 s at most. A key ends that at once, but not in the air |
| Key held, or nothing | Is not used. The keys and the rider himself work as before |

**Awareness with the keys** does what it does today: he brakes, hops and ducks.

**Awareness with the mouse held** only corrects a pointer that is in the wrong place. Pointer ahead and an obstacle coming: it is pulled back towards neutral, never past it. Pointer neutral or behind: nothing happens. He does not duck or hop on his own: that is up to the player.

**Pointer above the wheel, mouse held**: he coasts. Air and rolling slow him down. On a descent steeper than about 24° he stands up onto the rear pads and brakes, because his heels alone cannot hold him there. With the pointer ahead he leans forward and lets it run, also from a standstill.

**Pointer within his reach**: the tyre stays on the ground, however fast the pointer goes up and down. **Pointer flicked above his reach**: his legs run out and he takes off towards it.

**Only the body and the wheel set the limits.** He leans as far as his feet, the pads and the motor can hold at that speed and slope, no further. A sudden steep slope or a hard hit can still overload the wheel.

**Visible while the mouse is held**: the anchor, the cursor, a line between them, and faintly the zone that the chest can reach. A ring marks the chest. A faint line of balance goes straight down from the standing chest.

## User stories

### 1. Ride with the mouse (P1)

1. **Given** the button is held, **when** the cursor rests anywhere, **then** the chest goes there and stays, at any speed.
2. **When** the cursor is out of reach, **then** the chest goes as near to it as the body allows, towards it.
3. **When** the cursor goes ahead of balance, **then** he speeds up, the more the further. **When** behind, he brakes the same way.
4. **When** the cursor is far behind and low, **then** he ends up sitting back, because that is the only pose with the chest there.
5. **When** the cursor goes from a crouch quickly to above his reach, **then** he jumps. **When** slowly, or not above his reach, he stands up.
6. **When** the cursor moves smoothly along any path, **then** the body moves smoothly too.
7. **When** the button is released, **then** he comes back to standing smoothly and holds the speed.

### 2. Ride with the keys through the same pointer (later, if ever)

1. **Given** a key is held, **when** the virtual pointer is shown, **then** it moves to that key's place at a limited speed, and the body follows.
2. **Given** the path that a key gave the pointer, **when** the same path is played by the mouse, **then** the ride is the same.

### 3. See the rider step in (P2)

1. **Given** the cursor is ahead and an obstacle is near, **when** awareness pulls the pointer back, **then** the player sees it leave the cursor, and return when the way is clear.

## Requirements

- **FR-201**: While the mouse is held the virtual pointer MUST be the only way to act on the rider. Nothing may set lean, crouch or a jump directly, and the control MUST NOT be interrupted.
- **FR-202**: The same pointer place, body and pads MUST always give the same pose. Nearby places MUST give nearby poses. Nothing but the pointer may choose between poses: no modes for riding, sitting, hopping or saving.
- **FR-203**: The pads and the joints MUST be the limits of the legs. With a shin on a pad, the thigh and the trunk do the rest.
- **FR-204**: With the mouse there MUST be no state machine of the jump: load, push, carry, reach, absorb, stand. Nor any rule that overrides lean or crouch after the pose is found, except the limits of FR-213.
- **FR-205**: What the body does by itself MUST be physics or arms only: muscles have limited strength, knees give under a hit, raised pedals push him back, arms swing to keep balance. None of it may move the pointer or replace the pose.
- **FR-206**: Awareness MUST act by moving the pointer. With the mouse held it MUST only move it towards neutral, and only from ahead of it. The shift MUST be shown.
- **FR-211**: Moving the pointer up and down within reach MUST NOT make him fall on a flat road, whatever the height, the speed and the rhythm.
- **FR-212**: One flick above his reach MUST give one jump. A pointer that stays up there MUST NOT start another.
- **FR-213**: The pointer MUST NOT bring his weight further out than toes or heels, pads and motor can hold at this speed and slope. The limit MUST show in the control zone.
- **FR-214**: With the mouse held he MUST still answer dropping pedals with his feet and swing his arms to keep his balance.
- **FR-215**: The marks and the control zone MUST be drawn only while the mouse is held. All of them MUST be barely visible.
- **FR-221**: The control zone MUST show the limits that hold him, and move smoothly. It MUST NOT depend on where the pointer is, nor on a wheel that spins freely in the air.
- **FR-223**: On a steep descent a pointer ahead of standing MUST make him go and a pointer at standing or behind MUST make him brake, at any speed and from a standstill.
- **FR-207**: With the mouse held, the anchor MUST stay in one place on the screen and the scale MUST not follow the speed, so that a cursor at rest is a rider at rest.
- **FR-208**: The keys MUST ride as before. A held mouse MUST win over them. With the mouse, Shift MUST override awareness and Ctrl MUST keep the lean careful.
- **FR-216**: Let go, the pointer MUST glide back to standing by itself before the keys take over. A key MUST end the glide at once, unless he is in the air.
- **FR-209**: The simulator MUST get the pointer in metres. It knows nothing of the screen, and the same pointer path MUST give the same ride.
- **FR-210**: The missions MUST be passable with the mouse.

### Phone tilt

- **FR-217**: Tilt MUST be one more source of the same pointer: right side down is ahead, left side down is behind, top edge away is low. It MUST work the same whichever way the picture is turned and however flat the phone is held.
- **FR-218**: A shake of the phone, or a quick jerk back, MUST make him jump, also from standing: he bends his knees first. One shake is one jump. The Jump button does the same while tilting.
- **FR-219**: Standing MUST be the way the phone is held when the ride starts or goes on after a pause, a fall or a turn of the screen. A button MUST make the present pitch the neutral one, and it MUST stay so until it is pressed again, the screen turns or tilting is switched off. Small movements of the hand MUST be ignored.
- **FR-220**: Tilting MUST be off until the player presses its button. If the sensors are missing, refused or need https, the page MUST say so. The screen MUST stay lit while tilting where the browser allows it.

The browser's orientation event is used: it already joins the gyroscope and the accelerometer. The shove is read from the accelerometer, and gravity in the same event tells the sign, which differs between browsers.

## Success criteria

- **SC-201**: A chest at rest is within 5 cm of a pointer in reach, for all four wheels, from standing to a deep crouch.
- **SC-202**: A pointer moved 1 cm never moves the weight by more than 2° of lean, and no joint jumps. The limit for the joints is set in the first step of the work.
- **SC-203**: A cursor resting for 15 s keeps the lean within 1°.
- **SC-204**: A quick move up from a crouch clears 10 cm on every wheel. A slow one leaves the tyre on the ground.
- **SC-207**: 192 patterns of up and down (smooth and sudden, 15 to 60 cm, 0.5 to 5 times a second, standing and at 14 km/h, straight down and along the line of balance) give no fall.
- **SC-205**: Half a minute of random smooth pointer paths within normal lean gives no fall on a flat road.
- **SC-206**: The mouse path has no phase of the jump and no sitting mode.

## Closed

- The pointer holds the chest. Straight down is then neutral within 1°.
- Awareness: the pull towards neutral is for the mouse. The keys keep today's behaviour.
- The mouse may ask for the full lean. A fall from overload is acceptable.
- The trunk tilts 1.5 times as much as the shin.
- The keys keep their own control: it works, and the missions are tuned for it.
- City is not slowed down. It passes the same patterns as the others.

## Open

1. **Jumping again and again.** Flicks above his reach several times in a row, up to five a second, still end in falls, most often on City. Single jumps are safe, but for 1 of 18 on City.
2. Entering a 30° climb at 25 km/h or more.
3. Grabbing and letting go wildly on City.
