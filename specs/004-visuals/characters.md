# How to Make a Character

What was learned while making Bob, Max, Boris and Lena, as instructions. Follow it for a new rider, and for any change of the figure. The numbers of the body are in `src/sim/figure.js` and drive the ride; the picture is in [spike/](./spike/), which has its own copy of the same tables: change both. The reasons are in [research.md](./research.md), the requirements in [spec.md](./spec.md) (FR-260 to FR-268).

## 1. Describe him in one line

Height, weight, muscle, sex, age and what he is there to show. If he shows nothing about the ride that the others do not, do not make him.

> Boris, 176 cm, 110 kg, little muscle, middle-aged: the same weight as Max without the strength.

- Not a real person, and not a known character. A name of his own, ordinary in both languages.
- Adults only. Ordinary riding clothes, helmet, gloves, knee pads.
- Check the numbers against each other. Weight divided by height squared below 18.5 or above 40 kg/m² looks ill, not sporty or stout. If the user wants it anyway, keep his number and tell him.

## 2. Set the numbers, not the shape

| Setting | Range | Max | Boris | Lena | Bob |
|---|---|---|---|---|---|
| Height, m | 1.5 to 2 | 1.95 | 1.76 | 1.6 | 1.78 |
| Weight, kg | 45 to 120 | 115 | 110 | 45 | 75 |
| Muscle | 0 to 1.6 | 1.45 | 0.25 | 0.35 | 0.35 |
| Sex | man, woman | man | man | woman | man |

**Fat is never set.** It is found: the figure gets fatter until its volume times 1010 kg/m³ is the weight. If even without fat he is too heavy, everything gets thinner; that is `thin`. Max has 0.91. Below about 0.85 the muscle is too much for this weight: lower it.

Do not make a character by changing the tables of the body. They belong to everybody. If one person looks wrong, look for a wrong rule, and check all the others after the change.

## 3. Dress him

`look` holds skin, clothes and gear. What matters:

| Piece | Rule |
|---|---|
| Colours | One strong colour on the trunk, quiet ones on the legs, a helmet that stands out from both. That tells riders apart at a glance |
| Shirt | `ease` 6 to 12 mm wider than the body, `hem` 6 cm below the hips. It must cover the trousers with room to spare, in a crouch too |
| Vest, tucked in | The trousers go over it: they need 9 mm more than the vest, the belt 7 mm more again. The vest ends under the belt |
| Trousers | `legs` 3 mm for tights, 12 to 20 mm for cloth. Folds at most 5 mm: more looks like worms |
| Full gear, `moto` | For somebody without a name: no skin, no face. Plates lie 24 to 28 mm over the suit and end steeply, or their edges fray. One bright colour in thin stripes keeps the dark body readable |
| Face | Sunglasses always. Beard, moustache, hair and jaw are enough to tell people apart. No time for eyes and mouth: the camera looks from behind and above |

## 4. Where the shape comes from

- **Cross-sections, not capsules.** Trunk, thigh, shin, upper arm and forearm are rows of ellipses with a width, a depth in front and another behind. Round limbs look like a doll. Calf behind, thigh in front, belly in front: that is what the eye knows a person by.
- **Four sums per number**: average man + muscle + fat + woman.
- **Fat goes to different places**: on a man to belly and trunk, on a woman to hips and thighs. Fat in front of the belly grows more slowly above a point, or a short heavy man gets a spike.
- **The seat is small.** Hip joint to the back of a man in trousers is about 10 cm. The first figure had 13, and it was the first thing the user saw.
- **Shoulders**: a round muscle on top of the arm, and a slope from the neck. Fat does not make them wider, or he looks square.
- **The head stands at the full height.** Skeleton tables leave out part of the neck: 5 cm at 178 cm. Put the top of the skull at the height that is set, and let the neck have what is left.
- **Head size hardly grows with height** (power 0.35), or tall people look like children.

## 5. How he bends

The mesh hangs on the bones of the simulation. Every joint that bends far needs help:

| Place | Without | With |
|---|---|---|
| Knee, elbow, hip, shoulder | The joint gets thin and folds like a hose | A helper bone in the joint, turned half way |
| Back | A plank | Three pieces: hips tilt less, chest more than the trunk of the simulation; both ends stay where they are |
| Neck | The throat bulges when he looks up | Two joints: base of the neck and top of the neck. The neck leans half way between back and head |
| Head | Looks at his feet | Follows 60% of the tilt, 23° down at most. In the deepest bow that is still a little down, and it is fine |
| Arms | A sleepwalker: straight ahead | Hanging lower and wider, elbows bent |
| Between the thighs | Cloth like a web | Each leg belongs to its own side only, with a gap from the crotch down |
| Clothes over the hips | Shirt and trousers pierce each other | Both use the same weights there |

All of this is only in the picture. If a bend must differ from the simulation by more than a few centimetres, change the simulation instead.

## 6. Look at him

Nothing here was found by thinking. It was found by looking, and most of it by the user. Look before showing, always at all four riders and the one in full gear:

1. **Four poses**: standing, deep crouch, leaning far ahead, leaning ahead and crouched. A neck that is right while standing was broken in all the others.
2. **Four views**: the camera of the game, exact side, from behind, from the front.
3. **Close**: head and shoulders, waist, knees. Cloth going through cloth shows only there.
4. **In plain grey** (`plain`): colours hide wrong proportions.
5. **The ends of the scale**: 150 cm with 120 kg, 200 cm with 60 kg, both sexes. Tables that suit three people break there.
6. **Beside the picture from before**, at the same moment.

Ask in this order: is he a person? Is he *this* person? Is anything through anything? `spike/shots.py` takes such pictures.

| Looks like | Is probably |
|---|---|
| Rings around elbows and knees | The two halves of the limb are blended too softly there |
| Frayed edges of cloth | The edge is sharper than the grid of the mesh. Round it by more than one step, 12 to 16 mm |
| Patches of another colour | Two layers less than 5 mm apart |
| A line on the skin | Two meshes meet in sight. Move the seam under clothes |
| Head between the shoulders | The neck got no height |
| Pieces missing | A part thinner than two steps of the grid |

## 7. Let him ride

The body is not finished when it looks right. Run him over every wheel: flat, braking, a jump, up and down, climbs of 10, 20 and 30°, a rough road. Write the numbers into `research.md`. Strength is not set either: it follows from muscle, height and fat. Look at strength for each kilo, `strength / (weight / 75)`: Max 1.06, average 1, Lena 0.93, Boris 0.81.

- He must ride at least one wheel well. On others he may fail, but for a reason that his body explains.
- What he was made to show must be seen in the numbers. If Boris jumps higher than Max, something is wrong with the strength, not with Boris.
- The average rider must ride exactly as before, bit for bit. The missions are made for him. `tests/riders.test.js` checks it, and rides every rider on every wheel that he is offered.

## 8. Write it down

A line in `RIDERS` in `src/sim/presets.js`, a row in the table of FR-264, his numbers in section 2 here, his names in both languages, new pictures in `riders.jpg`, and what went wrong in `research.md`.
