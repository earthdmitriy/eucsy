# Research: One Pointer

Calculated for the body of the simulator, 1.78 m, and tried in a scratch copy where it says so.

## Why the earlier attempt failed

The pointer was added beside the jump phases and the awareness limits, not in place of them. Both kept changing lean and crouch after the pose had been found, so control was taken away at moments the player could not see. A trial on 27 December had the same fault in another form: the mouse was translated back into the lean and crouch of the keys.

So the old paths go first (FR-204), and the pointer is built on what is left.

## Does the Z have one solution?

Nearly. Three parts, shin, thigh and trunk with head, have three angles. A pinned head fixes two of them. One is left: with feet and head in place, the hips can still slide forward and back. That moves the weight, and the weight decides whether he speeds up or brakes:

| Head | Lean of the body weight that is possible |
|---|---|
| Standing | −1° to 5° |
| 20 cm down | −9° to −2° |
| 40 cm down | −13° to −6° |
| 30 cm behind, 40 cm down | −24° to −15° |

One more rule closes it, and then every place has exactly one pose. Two rules were compared:

| Rule | 40 cm down | 45 cm behind, 40 cm down |
|---|---|---|
| Bend the joints as little as possible | Shins lean back 8°, trunk 55°, knees 39° | Shins back 8°, knees 76° |
| **Trunk tilts with the shin, 1.5 times as much** | Shins 19° forward, knees 85°, trunk 39° | Shins upright, knees 89°, trunk 12°: he sits |

The second looks like a rider. With both, the weight moves forward whenever the head does, at every height, and never by more than 1.7° per centimetre. When a shin meets a pad it stops there, and the other two parts have a single solution without any rule.

**Sitting back needs no rule of its own.** Head far behind and low gives knees at 90° and an upright trunk.

## Straight down is not neutral, for the head

Solved by holding the chest, see the second trial.

With the head lowered straight down, the hips go back and so does the weight: −5° at 20 cm, −7° at 40. No pose avoids this, the table above shows that 0° is out of the range. So a cursor pulled straight down brakes gently. In balance the head goes down **and forward**, by about 12 cm at 20 cm down and 17 at 40.

- For ↓ and for the rider on his own, the pointer follows this line of balance.
- For the mouse there are two ways: show the line (suggested), or bend the place of the head behind the player's back (tried on 27 December: it rides well, but the head then misses the cursor by up to 18 cm).

## Can a jump do without phases?

It should follow from the anchor staying on the ground:

| Moment | What the pointer asks |
|---|---|
| Pointer goes up fast | Legs straighten as fast as the muscles can, and the feet take the wheel along |
| Wheel in the air | Pedals are higher, the head place is still measured from the ground, so there is less room between them: the knees bend and pull the wheel up |
| Coming down | The room grows again: the legs reach for the ground |
| Landing | Knees give under the hit, because their strength is limited |

### Trial, 27 December

Built in a scratch copy: one pose from the head, no phases, no seat, no balance override. Flat road.

**It rides.** The head keeps within about 6 cm of a pointer in reach. He sits back by himself. A slow rise never jumps.

**Up and down, falls of 192 patterns each**

| | City | City+ | Offroad | Road |
|---|---|---|---|---|
| First version | about 145 | 38 | 32 | 34 |
| Now | 149 | 1 | 0 | 0 |

What made the difference:

1. **The feet have to carry him.** While he crouched, his legs squeezed the shell so hard that it carried his weight. His ankles then had nothing to balance with. This was the cause of nearly all falls on the wheels with pads.
2. **Limits for his weight, not for his head.** Near standing the hips drop much faster than the head.
3. **Within reach he starts and stops softly**, so that the tyre stays on the ground. Take-off only when the pointer is above his reach.
4. **Joints are damped against the speed he means to have**, so a landing does not turn into a spring.

## Second trial: chest instead of head

**Why the chest.** The trunk is half of his weight. A point on it, 70% of the way from the hips to the shoulders, stays above the axle all the way down:

| Pointer straight down by | Head: lean | Head: balance is at | Chest: lean | Chest: balance is at |
|---|---|---|---|---|
| 10 cm | −1.7° | 4 cm ahead | 0.1° | 0 cm |
| 20 cm | −3.0° | 7 cm | −0.1° | 0 cm |
| 30 cm | −4.2° | 9 cm | −0.3° | 0 cm |
| 40 cm | −5.3° | 12 cm | −0.8° | 1 cm |

Lower on the trunk is worse again: at half its length he tips 2 to 3° forward.

**Result with the chest**, all numbers with one set of settings for all wheels:

| | City | City+ | Offroad | Road |
|---|---|---|---|---|
| Up and down within reach, falls of 192 | 0 | 0 | 0 | 0 |
| Random smooth paths, 20 s, falls of 10 | 0 | 0 | 0 | 0 |
| Single jump, falls of 18 | 2 | 0 | 0 | 0 |
| Height of the jump | 18–21 cm | 17–18 | 10–11 | 10–11 |
| Height with today's keys | 14 cm | 19 | 12 | 13 |
| Flicks above reach, repeated for 6 s, falls of 192 | 118 | 30 | 4 | 28 |

**Not only the chest.** Moving the head further forward on the way down did not help City: 32 to 35 falls of 48 on every path. The falls had other causes, and with them removed, and nearly the same settings, the head works as well: 6 falls of 192 on City, none on the others, jumps of 16, 13, 6 and 7 cm. The chest was kept because straight down is neutral, no line has to be learned, and the jumps are higher.

**What the falls came from**

1. The ankles were limited by the torque of the motor, but measured from the ankle and not from the axle. City had half its ankle strength.
2. The legs shortened by themselves when the wheel rose, which pulled it higher, and so on: he hopped on his own. The idea of a tuck that follows from the geometry, above, was wrong. The knees are now a little bent whenever the tyre is off the ground.
3. Straight knees at touchdown, and legs so strong that the tyre was squashed instead and threw him back. The legs have less than half the strength now, and the jumps are as high.
4. The ankles answered his standing weight, not the load of the landing.

All of them hold at any time and depend on contact and load only. There is no phase, no seat and no saving mode in the trial.

## Second trial: flicks, overload, brakes

**Several jumps after one flick.** The pointer rested above his reach and pushed him off again after each landing. The push now follows the speed of the flick, and after a landing he stands up from where he really is. One flick gives one jump on all wheels.

**Leaning over the pointer on a climb.** The lean was limited by a fixed angle only. On 30 degrees his weight went past the toes, the motor was asked for several times its torque, the pedals dropped and he folded over. The lean is now limited by the torque that toes, pads and 75 % of the motor give, less what the slope takes. The slope is read 0.6 s ahead. The same rule holds behind him: heels, or 130 N·m through the rear pads, and half of the motor.

Climb of 30 degrees with a kink at the foot, pointer 25 cm ahead or far ahead:

| Wheel | Standing | Crouched 20 cm, on the pads |
|---|---|---|
| City+ | climbs from 8 to 20 km/h | climbs |
| Offroad | mostly runs out of toes and stops | climbs from 8 to 20 km/h |

Entering the kink at 25 km/h still ends in a fall on most wheels.

| | City | City+ | Offroad | Road |
|---|---|---|---|---|
| Up and down within reach, falls of 192 | 0 | 0 | 0 | 0 |
| Single jump, falls of 18 | 1 | 0 | 0 | 0 |
| Flicks above reach, repeated for 6 s, falls of 192 | 108 | 24 | 24 | 18 |

**Braking down a steep slope.** On 30 degrees the heels alone cannot hold him back even if he stands upright, so with the pointer a little behind him he tipped over backwards. Steeper than about 24 degrees there are now only two places for him: shins on the rear pads, braking, or leaning forward and letting it run. A pointer in between brings him to the pads. He moves over at a limited speed, and he stands up for it: with bent knees his shins do not reach the pads.

With the pointer 5, 12, 30 cm or far behind neutral, City+ and Offroad at 10, 15 and 20 km/h did not fall on 20, 25 or 30 degrees. City has no pads and a weak motor. It falls on 30 degrees at any speed, also with the keys.

## Built into the project

**Letting go.** The keys used to take the body over in whatever pose it was. Now the pointer glides back to standing first. Grabbing and letting go at random places every 0.2 to 1 s for 20 s, falls of 24: City 5, before 11. The other wheels 0.

**Rough and soft ground.** City+ and Offroad, eight grounds, two roughnesses, 10 to 30 km/h: the mouse fell only where the keys fell too, City+ in sand and mud.

**Missions.** A simple script held the mouse at a third and two thirds of the usual speed and ducked under signs, on Normal. The first round showed falls on the 25 degree descent of Downhill, because he braked with bent knees. That is where the rule of standing up comes from.

**The zone jumped during the ride**, by up to 56 cm from one frame to the next. Four causes: awareness counted only while the pointer was ahead of neutral, so the front edge flipped each time the pointer crossed it; the motor was read at the speed of the wheel, which spins up in a jump; the limit behind was not smoothed; and the outline was drawn in steps of 2 degrees. Now one rule moves both limits, at most 2.5 rad/s in and 1 rad/s out.

**Stuck on a steep descent.** He chose between braking and going by how near the pointer was to the lean that lets it run, 12 to 15 degrees. A pointer a little ahead therefore braked, and after a stop he hung on the pads. Now anything clearly ahead of standing means go. The rule also holds at a standstill, and he moves over to either side at the same speed: faster, and City+ fell back onto the pads. The wheel first rolls back under him, at up to 8 km/h for about a second.

## Camera

The camera of the keys looks ahead and backs off with speed. At 20 km/h it moves the rider 39 cm back on the screen, more than a full lean. With the mouse held the anchor therefore stays at one place on the screen and the scale is fixed. Tried on 27 December: with the cursor left 25 px ahead for 12 s the lean stayed even.
