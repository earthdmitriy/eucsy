# Feature Specification: Better Looks

**Feature Branch**: `004-visuals`
**Created**: 2026-12-30
**Status**: Style B is agreed after riding it, with a lower camera, perspective (FR-242) and a cut beside the path (FR-274 to FR-278). The pictures below that compare the styles still show 15°. The riders are agreed and their bodies are **built into the simulation** (FR-260 to FR-267, FR-269), in the 2D graphics too. The 3D look was tried in one mission, Uphill bet, and was fast enough on the user's machine. Then he made it the baseline: it is **built for every mission and the free ride** (FR-271), and is finetuned later where needed.

**Input, after riding it**: "earth slice looks unnatural", "background seems disconnected to path. in uphill bet it can be explained by cliff, but in city - i dont know". Of seven ways to do it, the user chose a lower camera, a cut close to the rider, only a thin crust and one dark colour below it.

**Input, later the same day**: "with 3d spike is rider itself. it should look natural, otherwise it don't worth it", "at least height and weight of rider adjustable", "pre-made riders to show how wheel behave under different bodies", "male/female switch, it affects weight distribution"

**Input**: "I want to make this simulator looking better, but keeping it in browser and simulation is in 2d. I consider more juicy 2d graphics, isometric 3d - can't decide"

## The choice

The same moment, City+ climbing 30° crouched, in four styles. A, B and C are quick sketches made from the real positions of the body, not finished art.

![Today, richer 2D, 3D from the side, isometric 3D](./styles.jpg)

| | A. Richer 2D | B. 3D, camera 15° up and 15° back | C. Isometric 3D |
|---|---|---|---|
| Flat road looks like | Flat | A 4° climb | **A 30° climb** |
| 30° climb looks like | 30° up | 33° up | 51° up |
| 30° descent looks like | 30° down | 27° down | **5° down, almost flat** |
| Lean, knees, pads | Exact | Within 1° | Hard to read |
| Pointer and its zone | As they are | As they are, tilted by 4° | Badly skewed |
| Holes and obstacles | Seen in profile | Profile, and the road seen from above | Seen from above |
| Feeling of a place | Good, by layers | Best | Good |
| What has to be drawn anew | Improves what is there | Road, rider, wheels, hazards and things near the road. Far layers stay flat pictures | Everything |
| Dependencies | None | None. The rider needs WebGL 2, which every current browser has, written by hand | None or a 3D library |

**Recommended: B.** It was the user's idea to lower the camera to 15° and 15°. That keeps nearly everything the side view tells about slopes and lean, and adds a road with a width, a place around it, and shadows. The same camera on a climb, on the flat and on a descent, with the isometric one for comparison:

![15° camera on a climb, flat and a descent, and the isometric view](./camera-15.jpg)

**The rider decides.** If he does not look natural, B is dropped. He was therefore made first, as a trial: [rider-spike.html](./rider-spike.html). Open it in a browser and ride. He is not finished art, but he is a person:

![The riders: riding, crouched, from the front](./riders.jpg)

**A is the way back** if the trial of a whole mission is too slow on a phone or reads worse while riding. Light, layers, weather and effects are the same work for both.

**C is not recommended.** It hides the very thing the player has to read. How the numbers were found: [research](./research.md).

## User stories

### 1. The ride looks good (P1)

1. **Given** any mission, **when** it starts, **then** place, time of day and weather are recognised at first sight, without reading.
2. **Given** a ride, **when** the rider bends, leans, jumps or lands, **then** he looks like a person in clothes, not like sticks, and he is still in exactly the pose of the simulation.
3. **Given** each of the four wheels, **then** they are told apart by shape and colour.

4. **Given** another height, weight, build or sex, **then** the figure changes to match, and so does the ride.

### 2. What happens is seen (P1)

1. **When** the tyre slips, sinks, splashes or lands hard, **then** dust, sand, mud, water or snow flies, as much as the physics says.
2. **When** he jumps, **then** his shadow on the ground shows how high he is.
3. **When** something dangerous comes, **then** it is seen in time, also at night and in fog.

### 3. It runs everywhere (P2)

1. **Given** a slow phone, **then** the picture gets simpler by itself and stays smooth.
2. **Given** a player who asked his system for less motion, **then** nothing shakes.

## Requirements

### What must not change

- **FR-241**: The picture MUST only read the simulation. The same settings, seed and input MUST give the same ride whatever is drawn, and with nothing drawn at all.
- **FR-242**: The picture MUST have perspective: what is far looks small and moves slowly. The camera MUST stand 15° behind the side view and look 5° down from 2 to 2.5 m above the road, so that the road beside the rider is seen from about 8° above, and never turn. It MUST stand far enough off, 16 m on a wide screen, that in the plane of the ride a slope never looks more than 5° different from the real one, wherever it is on the screen, and lengths there differ by a fifth at most. Zooming out moves it away.
- **FR-259**: The pointer MUST be read in the plane of the ride: a cursor over a place there gives exactly that place in metres, and the zone is drawn in the same plane.
- **FR-243**: What is drawn MUST be where the physics has it. The tyre touches the road that is seen. Ornament on the road MUST NOT look like an obstacle: it stays below 1 cm, or it is plainly soft, like tufts of grass or the unevenness of sand and mud (FR-284).
- **FR-244**: Every hazard that the simulation does not hide on purpose MUST stand out from the ground in every place, at every time of day and in every weather. Nothing in front may cover the rider, the wheel or the line that the wheel rides on. A hole or a bump MUST go across the whole road, because he cannot steer around it.
- **FR-245**: The pointer, the control zone and the forces MUST stay on top and readable on every background, and as faint as FR-215 asks.
- **FR-246**: It MUST stay one HTML file without dependencies that works offline. Everything is drawn by code: no pictures or fonts to load, no brands.

### The trial

![Uphill bet in 3D: before the climb, on it, near the top, at the finish](./uphill.jpg)

- **FR-271**: Every mission and the free ride MUST be shown in 3D from the start: all places, times of day, weathers, grounds, covers, obstacles and wheels. A button (3D, key V) goes to the flat picture and back at any moment, also while riding, and the choice MUST be remembered.
- **FR-272**: Without WebGL 2, or when it breaks off, the flat picture MUST appear by itself. While the rider is still being made, the flat picture is shown too, and nothing waits for him.
- **FR-273**: Signs with the distance, the warning before the climb and the finish MUST be there as in the flat picture.

### Light and place

- **FR-247**: Each time of day MUST have one light: a direction, a colour and a colour of the shade. Sky, hills, ground, rider and wheel all use it.
- **FR-248**: Behind the road there MUST be real land out to the horizon, with what stands on it at its true distance and size. Haze grows with distance: in clear air one sees some hundred metres sharply, in rain and snow a hundred, in fog thirty. On the near side there is nothing: the road ends there (FR-274). Only hills, mountains, woods and houses at the horizon itself MAY be painted.
- **FR-249**: Each surface MUST have a look of its own: a lit upper edge, a body with some texture, and below it a little earth with stones. The texture keeps its place as the view moves.
- **FR-274**: The ground MUST be cut at the near edge of the road, so that the cut shows what he rides on. It shows a crust of about 20 cm: the surface itself, then earth. Everything below MUST be one calm dark colour that says "nothing to see here".
- **FR-275**: What lies under snow, water or tall grass MUST NOT be given away by the picture. Ahead of the wheel the cut shows only the cover, and the dark colour below it. Where the wheel has been, it shows the cover in its true thickness and what was under it: a hole, a log, a rock. After a fall it opens a little further, so that he sees what he hit.
- **FR-276**: The land beside the road follows it, and farther behind becomes the country around, which lies as low as the lowest place of the road, with hills of its own. On a climb one looks out over it. Nothing high may stand up right behind the road and shut the view.
- **FR-277**: In the city the houses MUST begin about 50 m behind the road, with depth: a side with windows, a roof, balconies, shops, and rows of taller ones behind them. Between them and the road lie a pavement, a lawn with some trees and a street with cars. In the suburb there are family houses in gardens, a street behind them and more houses there. At the road works it is the road that is dug up, not the houses: the same city lies behind the fence of the site, and between them stand excavators, seen in part over the fence.
- **FR-278**: On an upright phone the ride MUST be lower on the screen than on a wide one, so that the dark part does not take more than about a quarter of it, as long as no panel covers the bottom.
- **FR-279**: The road that is drawn MUST go through every point of the simulation's ground, so that kerbs, holes and stones are exactly where the wheel meets them. Each kind of obstacle MUST look like what it is: a log, a rock, a slab, a ramp, a hole, a broken road, cobbles, a kerb.
- **FR-280**: Low signs and branches MUST hang over the road at the height of the simulation, and their posts and trunks stand behind it.
- **FR-282**: A sign that hangs low enough to hit MUST face the rider, not the camera, and still be readable: turned towards him, 25° off his way, so that it takes just the length of road that the simulation has for it. All other signs (distance, slope, finish) face the camera.
- **FR-283**: The low signs MUST be of several kinds (blue, white, orange, wooden, warning yellow) and carry dry jokes about what is about to happen to his head, in every language of the game, some of them only in fitting places or weather, none twice on a ride before all were seen. A black and yellow edge at the bottom MUST tell them all from harmless signs.
- **FR-281**: At night the wheel's lamp MUST light the road ahead, street lamps and some windows shine, and the road stays readable outside the light too.
![All missions in 3D](./missions.jpg)

- **FR-284**: Soft ground MUST look soft: sand, mud, earth and gravel are uneven across the road, with ruts in mud and ripples in sand, up to 6 cm. On the line of the wheel the ground stays exactly that of the simulation. The ends of a patch are ragged, not cut with a ruler.
- **FR-285**: Where snow lies around, the bare parts of the road MUST have thin scattered snow too, more at the edges, less where the wheel rolls. It MUST NOT look like the deep snow that hides things, and what is dangerous MUST still stand out.
- **FR-286**: A broadleaf tree MUST read as one crown of leaves with a few clumps, lighter on top and dark between them, with a leafy edge, on a trunk with branches. There are several kinds. The same tree is only simpler when far.
- **FR-287**: Things made to stand level, like benches, MUST NOT stand on a slope where they would sink in.
- **FR-250**: Rain, snowfall and fog MUST change light and distance, not only add drops: a wet road shines, fog swallows the far layers first, and lying snow covers what stands around.

### The riders

How to make a new one, step by step: [characters.md](./characters.md).

- **FR-260**: The figure MUST be grown from height, weight, muscle and sex, not from finished models. Its volume times the density of a body MUST give the set weight within 2%. Height 150 to 200 cm, weight 45 to 120 kg. Below 18.5 kg per square metre of height the figure may stay heavier than he is: nobody is that thin.
- **FR-267**: The figure, helmet apart, MUST be as tall as the height that is set, within 2 cm, with a neck that is seen while he stands. The simulation MUST use the same height, also for what hangs low. The missing neck only lifts the top of the head, not its weight, so that rides without signs stay as they were.
- **FR-270**: The player's own rider MUST look like nobody in particular: a full-face helmet with a dark visor, and a motorcycle suit with full protection: chest, back, shoulders, elbows, hips, knees and shins, high boots and gloves. No skin and no face are seen, so that he fits every height, weight, build and sex. Bob and the others keep their own clothes.
- **FR-269**: The menu MUST offer the ready-made riders beside the wheel, and height, weight, muscle and build in the rider's section. A change of any of them makes him the player's own, and so does choosing "Your own", which keeps the body that is there. The address of the page MUST keep the choice. Missions keep Bob.
- **FR-268**: Detail goes where the camera looks: shape of back, shoulders, neck, arms and legs, clothes and joints. The face stays simple.
- **FR-261**: Sex MUST change build and where fat goes: on a man to belly and trunk, on a woman to hips and thighs.
- **FR-262**: The simulation MUST take the weight of each part of the body from the same figure, so that what is seen is what is ridden. The average rider, 178 cm, 75 kg, MUST ride exactly as before, bit for bit: the missions are made for him. Others differ from the simulation's body by as much as their figure differs from his.
- **FR-263**: Strength of legs and hips MUST follow the muscle he carries, and fat makes them a little stronger, because he carries it all day. What it takes to stand upright follows weight and height. With mouse or tilt Max MUST jump higher than Boris on every wheel. With the keys they jump about the same until the keys move the pointer ([003](../003-analog-controls/plan.md)).
- **FR-264**: There MUST be ready-made riders beside a free one:

| Rider | Height | Weight | Build | Shows |
|---|---|---|---|---|
| Bob | 178 cm | 75 kg | Average | How it is meant to be. The missions are his |
| Max | 195 cm | 115 kg | Tall, very muscular | What a strong and heavy body asks of the motor |
| Boris | 176 cm | 110 kg | Middle-aged, excess weight | The same weight without the strength |
| Lena | 160 cm | 45 kg | Small, sporty | How a light body is thrown about by a heavy wheel |

- **FR-265**: Lena is offered City and City+ only, and the menu says why. Chosen on a heavier wheel, she gets City+. Any rider may fail on a wheel that does not suit him, and the page says why.
- **FR-266**: The rider's clothes MUST be ordinary riding clothes with helmet, gloves and knee pads. Names and looks MUST NOT be those of real people.

### Rider and wheel

- **FR-251**: The rider MUST have two legs and two arms side by side, limbs that get thinner, clothes, shoes, gloves, a helmet and simple light and shade. Lengths and angles are those of the simulation, with three exceptions that do not touch the physics: the back bends between hips and chest, the neck bends along its length so that he looks ahead, and the arms spread sideways and hang a little lower than the simulation, which knows no sideways, holds them.
- **FR-252**: Each wheel MUST have its own shape of shell, colour and tyre, true to its size. Pads, pedals and suspension stay visible and move as they do now.
- **FR-253**: At speed the spokes MUST blur instead of seeming to stand still or turn backwards.
- **FR-254**: Rider and wheel MUST cast a soft shadow on the ground below. In a jump it stays on the ground, wider and paler with height.

### Effects

- **FR-255**: Effects MUST follow numbers of the simulation, never a script:

| Effect | Comes from |
|---|---|
| Dust, sand, mud, snow or water thrown up | Slip and speed of the tyre, and the surface it stands on |
| Track left behind in soft ground | How deep the wheel sinks |
| Puff and pebbles at a landing | Force on the tyre when it lands |
| Scrape and sparks | Pedal or shell touching the ground |
| Clothes and loose straps moving | Speed through the air |

- **FR-256**: The camera MAY give a little on a hard landing, by 2 cm at most. It MUST NOT while the mouse is held or the phone steers (FR-207), nor when the player's system asks for less motion.
- **FR-257**: Effects MUST NOT hide the road ahead or the pose of the rider.

### Speed

- **FR-258**: If the browser cannot keep up, the picture MUST drop detail by itself: first the front layer and blur, then particles, then texture. It MUST NOT slow the ride down. The menu MUST offer Auto, Full and Simple.

## Success criteria

- **SC-212**: A recorded ride ends in the same state, bit for bit, with full picture, simple picture and none.
- **SC-213**: 60 pictures a second on an ordinary laptop and at least 30 on a three-year-old middle-class phone, on Auto, in every mission.
- **SC-214**: `dist/eucsy.html` stays below 600 KB. Today it is about 400.
- **SC-215**: In every mission, 3 s before each visible hazard, its edge differs from the ground beside it by a contrast of at least 3 to 1.
- **SC-217**: Five of five people who see 10 seconds of a ride say that he moves like a person.
- **SC-218**: Changing the rider takes less than half a second on an ordinary laptop, or happens while something else is shown. Measured: about one second in the trial.
- **SC-220**: No step of making new land takes longer than a picture at 60 a second on the machine of the [trace](./research.md#speed); new land is made ahead, one step for each picture.
- **SC-219**: The rider with his wheel has at most 100 000 triangles, and the processor needs at most 4 ms for a picture on the machine of the [trace](./research.md#speed).
- **SC-216**: Someone who has never played names place, time of day and weather correctly from one still picture, for every mission.

## Order of work

Each step can be played and stopped after.

1. **The rider**: done as a trial and agreed.
2. **The bodies in the physics**: done, see [research](./research.md).
3. **One mission, all of it**: done and agreed: Uphill bet in the new style: camera, light, layers, ground, rider, City+, shadow, dust.
4. **Everything else as a baseline**: built: all wheels, surfaces, covers and obstacles, seven places, three times of day, five kinds of weather.
5. Finetuning of single missions, where the user asks for it.
6. More effects, a choice of detail, reduced motion.

## Not part of this

- Sound.
- Any change of the physics, the controls or the missions.
- Steering left and right: the ride stays on a line, in every style.
- A choice of clothes or colours for the player.

## Open

1. **Mood**: clean surfaces with simple light, as in the sketches of B, or painted and warm, as in the sketch of A. That one shows a sunset, which flatters.
2. **Riders in missions**: does the story keep the average rider, or does the player choose? The missions are made for 75 kg.
3. **Which phone** counts as the slowest one.
