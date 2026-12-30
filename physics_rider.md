# Physics of the rider

What the simulator computes about the rider, and how his movements control the wheel. The wheel has its own file: [physics_euc.md](physics_euc.md).

## The body

Twelve rigid bodies, each with its own mass and moment of inertia. For 75 kg and 1.78 m:

| Part | Mass | Inertia about its own centre |
|---|---|---|
| Trunk | 37.3 kg | 0.90 kg·m² |
| Head | 6.1 kg | 0.04 |
| Thigh, each | 7.5 kg | 0.13 |
| Shin, each | 3.5 kg | 0.06 |
| Foot, each | 1.1 kg | 0.01 |
| Upper arm, each | 2.1 kg | 0.02 |
| Forearm with hand, each | 1.7 kg | 0.02 |

- They are joined at ankles, knees, hips, neck, shoulders and elbows. Knees, hips, neck and elbows have anatomical stops.
- Other bodies differ from this one: weight moves between trunk, legs and arms with fat, muscle and sex, legs get stronger with muscle, and he holds himself stiffer the heavier and taller he is. The figure behind it is worked out so that its volume weighs what is set.
- Muscles are torques at the joints with a limited strength. Each pushes both neighbours, equally and in opposite directions. The rider can therefore move his parts against each other, but cannot push himself off thin air.
- Because every part has its own inertia, a quick movement of one part is felt by the others. This is what hips and arms are for, below.
- Height and weight are settings; the parts follow from them.

The feet stand on the pedals by friction, and ankle pads keep them there. Without pads, the reach of the toes and heels is all he has to push with.

## How he controls the wheel

The rider has no throttle. He only decides where his centre of mass is relative to the axle, and how hard his feet press front or back.

### Steady lean

- **Weight ahead of the axle**: the toes press the pedals down, the motor answers, the wheel accelerates. He "falls" forward and the wheel keeps catching him.
- **Weight behind the axle**: the same backwards. The wheel brakes.
- At a constant speed the lean only makes up for air, rolling drag and slope.

### Changing the lean

To put his weight behind the axle, the wheel must first get ahead of him. It briefly speeds up before it brakes. To lean forward it first drops back a little. An upside-down broom on a palm works the same way.

This short burst is **not** the same as normal acceleration:

| | What the motor has to speed up |
|---|---|
| Accelerating | everything: EUC and the whole rider |
| Leaning back | the EUC and mostly his legs. The trunk nearly stays where it is |

He makes it cheaper still:

- **Hips**: he folds, so the trunk turns forward and the legs, by reaction, turn back. That carries feet and wheel forward.
- **Arms**: he throws the hands back. They turn the same way as the trunk and add to the reaction.

Measured from a steady ride, compared with a rider who keeps his body stiff: the motor gives 55% less extra push on City+ at 25 km/h, and 45% less on Offroad at 35 km/h. If he is still leaning far forward when ← is pressed, he comes upright first and folds only then, so there the gain is smaller.

If this burst asks for more torque than the motor has left, the pedals tip and he falls. So he shifts his weight only as fast as the motor can answer at that speed and on that ground. In sand at 20 km/h on a City wheel that is slow. **Brake before the sand, not in it.**

### Lean harder (Shift)

- **→ with Shift**: he leans further, supported by shins against the pads, and ignores the raised pedals. This can overload the motor.
- **← with Shift**: he sits down low and holds the shell with one hand. A lower centre of mass further back brakes harder: about 19 m instead of 30 from 36 km/h.

### Knees

- Bent knees let the wheel move up while the body stays. Crouching (↓) adds travel.
- **Jump** (↓, then ↑): legs push off, then pull the wheel up by pads and grip. Height comes from muscle and body mass; a heavy wheel gets a stronger effort.
- In the air his feet only steady the shell. After landing the knees damp the hit.

### Posture and air

- Each part catches wind by its length across the wind and its width. A heavier build is wider.
- Drag grows with the square of speed. Standing tall has the most; a far lean about 13% less, a crouch about 25% less.
- Air helps for safety: it pushes the upper body back and carries part of the forward lean. At 65 km/h the same lean takes about 20% less motor torque than it would without air.

## Reflexes

These run by themselves, with a small delay as in a person.

| What he feels | What he does |
|---|---|
| Pedals starting to tilt | The arms swing |
| More tilt, or the body going past the lean he wanted | Throws his weight the other way, bends the knees |
| Pedals rising | Eases off to a speed the motor can hold (not with Shift) |
| A steep climb | Leans less, so tyre and motor keep something in reserve. He does **not** feel how much torque is missing at speed |
| No pads | Leans only until the vertical through his weight reaches the pedal edge. Short pedals are there so he cannot load the motor past that |
| Thrown into the air | Stays with the wheel, prepares to land, fights for balance after landing |
| Saving it clearly fails | Jumps off |

**Awareness** (how far ahead he looks) and **experience** (what he knows to do) add braking, hopping, ducking and care on slippery ground. While → is held he stands upright instead of braking. With the mouse held he only takes back a lean forward. Difficulty levels limit the awareness. He cannot see what lies under snow, grass or water.

**Careful** (Ctrl) is the player's own caution: he leans slower and less, bends his knees a little more, stays inside the grip and the pull the wheel still has, and reacts sooner. The bent knees soak up bumps. That is what keeps a wheel from digging into dirt or mud and from overloading on a slope.

## After a fall

The motor stops and he runs his speed off on his own legs, or lands on his hands. This is the one place with **outside help**: an invisible hand steadies him, fully up to 25 km/h and not at all above 31. On the wheel he gets no such help.

## Out of scope because the simulation is 2D

| Missing | What it does in life | What this means here |
|---|---|---|
| **Leaning to the side** | Shifts weight over one foot and tilts the wheel, which starts a turn | He cannot lean sideways, so he cannot steer |
| **Turning the body** (yaw) | Shoulders and hips turn one way so that the feet turn the wheel the other. This is how one turns on the spot and corrects small direction errors | No twisting. Look, shoulders and hips always point along the road |
| **Side lean and yaw together** | A lean makes the wheel turn towards it, by the shape of the tyre and by precession. The turn pushes the rider back up. This loop keeps him upright at speed | The loop does not exist. Side balance is simply assumed |
| **Arms out to the sides** | The usual way to balance at low speed | Arms swing only forward and back |
| **Different pressure per foot** | One foot steers and tilts the wheel; the stance is often staggered | Both feet do the same thing |
| **Squeezing with the legs** | Pads and shell are held between the legs, which also damps speed wobble | Only an upper limit for the grip along the shell |
| **Falling sideways** | Many real falls go to the side, or into a turn | All falls are forward or back |

So the simulator is good for speed, torque, braking, slopes, bumps and jumps. It teaches nothing about steering, cornering, riding slowly without falling over, or speed wobble.

## Out of scope for other reasons

- Fatigue, fear, pain and injuries. "Tired" in the last mission only means that he does not react by himself.
- The trunk is one stiff piece: no bending spine, no separate pelvis.
- Limbs are straight bars, shoes do not flex, clothing does not flap.
- After he has left it, the wheel passes through him.
- Body proportions are averages, not a particular person.
