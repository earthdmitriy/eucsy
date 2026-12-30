# Research: Better Looks

## How the styles were compared

One moment of Uphill bet, City+ at 15 km/h on the 30° climb, crouched, taken from the simulation with all positions of body, wheel and road. It was then drawn four times: by today's renderer, and by three throwaway sketches on a plain canvas. The sketches of B and C use the same 3D scene and differ only in the camera. No code of the project was changed.

## What a slope looks like

The angle on the screen, worked out from the camera, without perspective:

| Real slope | −30° | −15° | 0° | 15° | 30° |
|---|---|---|---|---|---|
| A. From the side | −30° | −15° | 0° | 15° | 30° |
| B. Turned 15°, seen 15° from above | −27° | −11° | 4° | 19° | 33° |
| First try of B: turned 24°, seen 11° from above | −28° | −11° | 5° | 21° | 35° |
| C. Isometric, turned 45°, seen 35° from above | −5° | 15° | 30° | 42° | 51° |

- **C** makes every road look like a climb, and the steepest descent looks harmless.
- **C, the other way round**, riding down the screen, only mirrors the fault: then climbs look flat.
- **B** keeps the order and nearly the size. A rider leaning 20° looks as if he leaned 19.5°, and lengths shrink by 3%. The first try was turned further and seen from lower: more error, and less of the road to see. Its sketch also had a little perspective, as have those in `camera-15.jpg`; the numbers are without.

The pointer has the same trouble. It gives the place of the chest in metres, in the plane of the ride. In C a move straight ahead is a slanting move of the hand, and one straight up is shortened.

## Cost

- **A** builds on `render.js` and `scenery.js`, about 700 lines together. Gradients, clipping and soft edges are part of Canvas 2D.
- **B** needs no 3D library, as was thought at first. The camera never turns and the ride goes along a line, so everything can be drawn from far to near on Canvas 2D: the sketches are made that way. The rider changed this: a natural body needs smooth light and shadow, so the trial draws him, the wheel and the road with WebGL 2, by hand. Road, hazards, soft ground, rider and wheels are new drawing. Snow, grass, water and the sinking tyre need the most thought, because they lie around the wheel and not only in front of it.
- Blur filters and large gradients are the slow parts of Canvas 2D. Still things, like far layers, can be drawn once and moved. The sketches were timed without a graphics card, 960 × 600 at double density, nothing optimised: B 22 ms a picture, A 1280 ms, because of its blurred grass. A real scene has more in it, so this is a hint and not a promise. No phone has been tried.

## The rider

**How he is made.** Each limb and the trunk are a row of cross-sections, with width, depth in front and depth behind, for an average man, plus what muscle, fat and sex add. They are blended into one body, and clothes are the same shapes, a little wider, with folds. That gives a mesh once per rider. While riding, the mesh hangs on the bones of the simulation. Fat is found by search until the volume weighs what was set. The average man of 178 cm came out at 75 kg without any fitting.

**What it takes**: see "Speed" below. The whole page is about 136 KB, simulation included.

**What helped him look alive**: an elliptic body instead of round capsules; a back that bends; half-turned helper bones at knee, elbow, hip and shoulder, so that joints do not collapse; shade where limbs meet; sunglasses, because eyes are the hardest part. The arms of the simulation point straight ahead in a crouch and looked like a sleepwalker's, so they are drawn lower and wider.

**Sex and weight.** From the figure, 172 cm and 90 kg:

| | Trunk | Thighs | Shins and feet | Arms | Head | Centre of mass |
|---|---|---|---|---|---|---|
| Man | 49% | 23% | 12% | 12% | 4% | 96.0 cm |
| Woman | 44% | 31% | 11% | 10% | 4% | 92.2 cm |

The first figure had too much behind, above all the men. Seat and upper thighs were made flatter; the weight went elsewhere, so the total stayed.

**Heads sat on the shoulders**, worst on Max. The skeleton of the simulation ends at 93% of the height plus the ankle: 5 cm short at 178 cm, 6 to 7 at 195. In the picture the head now stands nearly where the height says, and the neck gets the difference. In the simulation he also fitted under signs that would have hit his real height. There the top of the head was lifted, and nothing else.

**The neck bulged at the throat in a crouch.** Neck and head turned about one point, the end of the trunk, so looking up folded the neck. Now the head has a joint of its own at the top of the neck, the neck leans half way between back and head, and the head keeps looking ahead: it follows 60% of the tilt in the simulation, by 23° at most.

**The camera looks from behind and above**, so the face is hardly seen. Shoulders, back, neck, hems and the way he bends matter more than eyes and mouth.

These are the shares of our figure, not of a table.

**The bodies in the simulation before that**, pointer control, flat road and slopes, awareness off:

| | Jump on City / City+ / Offroad / Road | Climb of 30° | Rough road, falls of 4: City / the others |
|---|---|---|---|
| 178 cm, 75 kg | 20 / 20 / 14 / 13 cm | All but City | 3 / 0 |
| Max | falls / 2 / 2 / 1 cm | City+ | 4 / 0 |
| Boris | falls / 1 / 2 / 1 cm | City+, Road | 4 / 0 |
| Lena | 23 / 14 / 6 / 6 cm | All but City | 4 / 0 |

**Why the heavy ones cannot jump**: the legs of all riders are equally strong. Tried in a copy, with strength in proportion to weight: Max 21 cm on City+ and 8 on Offroad, Boris 24 and 15, both climb 30° on both, no new falls. But then Boris jumps better than Max, which is wrong: strength has to come from muscle, not from weight (FR-263).

## The bodies in the physics

`src/sim/figure.js` works out the figure as numbers: the same tables, without the mesh. Everything goes in as a ratio to the average rider, so for him all are exactly 1 and his rides did not change by a bit. The simulation keeps its own table of shares for him.

| | Fat | Legs, against average | Legs for each kilo | Tone to stand |
|---|---|---|---|---|
| Max | 0 | 1.62 | 1.06 | 1.68 |
| Boris | 0.8 | 1.19 | 0.81 | 1.45 |
| Lena | 0 | 0.56 | 0.93 | 0.54 |

Strength is the cross-section of the thigh without fat times the length of the bones; a woman has 12% less for the same size, and fat adds a third of its amount. These three factors are estimates. Tone, weight times height, sets how stiffly he holds himself.

**Measured with the pointer**, 18 km/h, awareness off, jump from a 32 cm crouch:

| | Jump on City / City+ / Offroad / Road | Stops in, m | 30° climb |
|---|---|---|---|
| Bob, the average | 20 / 20 / 14 / 13 cm | 14 to 16 | All but City |
| Max | 20 / 21 / 11 / falls | 12 to 15 | Offroad, Road |
| Boris | 18 / 13 / 5 / falls | 11 to 14 | All but City |
| Lena | 17 / 12 / 6 / 5 cm | 13 to 16 | City+, Offroad |

- **Heavy riders fall on Road from the deepest crouch**, Max in 9 and Boris in 7 of 24 jumps, and on City in 5 and 8. The body tips about 10° forward in the air and the motor cannot catch it. From 25 cm they fell once in 16 jumps on Road. A stronger grip against landing was tried and changed nothing.
- **With the keys** Boris jumps as high as Max, 19 and 18 cm on City+. There the speed of the push is set and not its force. Taking strength into the speed brought Boris down from 25. More is not worth it: that way of riding goes.
- **Rough roads**: nobody falls on City+, Offroad and Road. On City all do, the average one too in 3 of 4.
- **Missions**: those with low signs were ridden again, by script with mouse and keys. The same ones pass as before.

**Left out**: a belly lies in front, but its weight is on the line of the trunk.

## Speed

Traced on 30 December, without a graphics card, so the graphics are counted and compared, not timed for a real device. Screen of a phone, 390 × 844 at double density, the rider in full gear, who is the heaviest to draw. Processor: a server at 2.1 GHz, one core.

| | First version | Now |
|---|---|---|
| Triangles, rider and wheel | 206 000 | 95 000 |
| The same, drawn for picture and shadow | 412 000 | 190 000 |
| Simulation, per picture | 1.7 to 2.1 ms | the same |
| Road, per picture | 1.3 ms | 0 |
| Processor, per picture, without the graphics calls | 3.1 ms | 2.2 ms |
| The same at a quarter of the speed | 14.7 ms | 8.4 ms |
| Picture without a graphics card | 584 ms | 301 ms |
| Growing a rider | 2.3 to 2.7 s | 1 to 1.2 s |

At 60 pictures a second there are 16.7 ms for each.

- **Too many points.** Most triangles were smaller than a pixel. Smooth parts now have a grid 1.4 to 1.9 times coarser, thin and sharp ones hardly. In the view of the game no difference is seen; close up, edges of plates and cloth fray a little. `?fine` in the address gives the old ones.
- **The road** was made anew for every picture. Now it is made in pieces of 8 m that are kept.
- **The shadow** is looked up 9 times for every pixel instead of 25, and its map has a quarter of the size.
- **A slow device** gets a less sharp picture by itself: below 45 pictures a second for 3 s, double density goes to 1.5, then to 1 (the first part of FR-258).
- **The simulation**: 45% of its time is the search for the pose that puts the chest where the pointer is. Writing it without objects gained nothing, and it was left alone. Fewer steps of the search would change every ride by a little.

**Not known**: what a real phone does with it. SC-213 is open until somebody has looked.

## Uphill bet in 3D

Built on 30 December in `src/ui/deep/`, about 1700 lines and 90 KB of the page, which is now 507 KB.

- **Two canvases.** The deep picture lies under the old canvas. The zone, the pointer and the forces are drawn on the old one as before, slanted like the plane of the ride. Without perspective that is one matrix, so all of that code stayed.
- **The camera** follows the same rules as before, with mouse and keys, and only the last step to the screen differs.
- **One body.** The mesh takes its cross-sections from `src/sim/figure.js`. The copy of the tables in `spike/` is history.
- **Land in pieces of 8 m**, made when they come near. Across the way the height is that of the simulation; beside it, grass goes up and down freely. Trees stand behind, only tufts and small stones in front.
- **Speed**, traced as above: 174 000 triangles for a picture, both passes and the land together, 0.2 ms of processor time besides the ride. A new piece of land takes 8 ms, once in 8 m. The rider is made in 15 steps, about 1.1 s in all, while the story is read; until then the flat picture is there.
- **Cracks** drawn from the borders of smooth noise looked like marble. Now they are the borders of cells, like broken slabs.
- **Not done yet**: tracks in soft ground, sparks, moving clothes, the choice of Auto, Full and Simple, all other places, weathers, hazards and times of day. In the free ride's snow, grass, sand, mud and water there is nothing in 3D yet.

**A bug found on the way**: a link to a mission, and coming back to the story, always led to a free ride. The first ride wrote its own address over the one the page was opened with, before that was read. Now it is read first.

## The cut and the background

Tried on the real climb after the user's words "earth slice looks unnatural" and "background seems disconnected to path".

| Way | Seen |
|---|---|
| Cut 3 m in front, camera 15° up, as first built | A brown wall that fills up to a third of the screen, like a slice of cake |
| Camera at 8° alone | Even more brown |
| Cut close to the road alone | Shows what he rides on, still a brown wall |
| Thin crust, pale colour below | Clean, but the hill floats in fog |
| Bones and other things in the earth | Funny once, and takes the eye off the road |
| No cut, grass to the bottom of the screen | Natural, but shows nothing of what is under the wheel |
| **8°, cut at the edge of the road, 20 cm of crust, dark below** | Chosen. The road reads like a side view again, with depth behind it |

- Of the dark, grey and cream colours the user chose dark. It is close to the ground of the flat picture.
- **Snow** was tried with a hidden slab, hole, log and rock. A cut at the road gives them away, so it stays closed ahead of the wheel and opens where he has been (FR-275). That also shows what he fell over.
- **Background**: the land stopped 5 m behind the road and painted hills began. Land that goes on far behind hides the sky, because without perspective it only climbs up the screen. Treetops behind the ridge join both and keep the sky. In a city, houses close the view.

## Every place in 3D

Built on 30 December, after "every mission and free ride should be isometric". The camera stays the one of FR-242; true isometric hides slopes, see the top of this file.

- **Files** in `src/ui/deep/`: `land.js` the ground, covers, signs and the cut; `places.js` what stands beside the road, one entry for each place; `light.js` light by time and weather; `heap.js` trees, boxes, posts; `gl.js` patterns of the ground, the painted distance, haze and lamp. A new place is one entry in `places.js`, a new surface one colour in `land.js` and one pattern in `gl.js`.
- **The ground** is no longer sampled every 12 cm but goes through every point the simulation has, so a kerb of 1.5 cm width is sharp. The land beside the road is sampled every 25 cm.
- **Light and shade** of the road leave out the grain of gravel and earth: it is the same across the whole road, and lit truly it looked like a washboard.
- **Rocks** were nearly invisible on earth and asphalt. They are pale on dark ground and dark on pale ground, and everything solid has a dark line where it stands.
- **Rain and snow in the air** are those of the flat picture, drawn over the 3D one.
- **Speed**, traced as above: 160 000 to 200 000 triangles for a picture, as in Uphill bet (180 000 the same way), 0.1 to 0.3 ms of processor time, 2 to 12 ms for a new piece of road, once in 8 m. Not measured on a phone.
- **The page** is about 545 KB of the 600 allowed.
- **The build** once packed a page that could not start, because of an import it does not understand, and said nothing. It reads its own result now and stops.
- **Not there yet**: drops on puddles, splashes, tracks of the tyre in deep sand beyond a line, moving leaves and clothes, ponds, a choice of detail.

## Perspective

Up to here the camera had none. It came from the first question about an isometric view and was kept for good reasons: a slope looks the same everywhere, the pointer is one simple formula, the marks of the flat picture lie over it unchanged. Its price was the background. Without perspective nothing gets smaller with distance, so far things were either huge or painted flat, and the user felt it three times: "background seems disconnected to path", "building and cars are very close", "background ruin the immersion". The city got a layer of its own at a quarter of the size, which was a patch. Then he asked for perspective in the main version.

- **Long lens**: the camera stands 12.8 m off with the keys at rest and 16 m with the mouse. On a level road the scale at the edges of the screen differs by about 8%, on a slope of 35° by up to 20%, near the edge with the keys. No slope looks more than 5° different.
- **Looking 5° down, not 8°**: the horizon is always as high as the eye. At 8° it stood 3.2 m above the road and left little sky. At 5° it is about 2.4 m, and the road beside the rider still looks as if seen from 8° above, as the user chose it.
- **The pointer**: a point of the screen gives one place in the plane of the ride by solving two equations, exact to the last digit. Zone, pointer and marks use the same two functions of `camera.js`. The arrows of the forces are drawn with the slant around the rider, which is a centimetre or two off at the end of a long arrow.
- **The land in three bands**: near (14 m, pieces of 8 m), middle (to 112 m, 40 m) and far (to 2.6 km, 320 m), each coarser than the last. The far trees have 18 to 50 triangles.
- **The country** lies as low as the lowest place of the road. So a climb opens a view over a valley. If the land behind followed the road, it would rise as a wall of the same slope to the horizon.
- **No stutter**: a new piece is made ahead of the rider in steps of 1 to 10 ms, one for each picture. The first version took 40 ms at once for a street, because each car was added 84 times by mistake.
- **Speed**, traced as above: 180 000 to 330 000 triangles for a picture, 0.1 to 0.5 ms of processor time. Not measured on a phone.

## Trees, soft ground, scattered snow

- **Crowns** were seven balls stuck into each other, each of another green. From near that was a mess of facets. Now one closed skin lies over a big ball and eleven smaller ones: from the middle, the farthest point of any ball in each direction, rounded where they meet. Dark goes where the skin is near the middle, so the clumps show. The edge is frayed by leaving out points where the skin is seen edge on. Pines were liked and stayed.
- **Soft ground** was exact but the same across the whole road, "like after road roller". Beside the 8 cm that the wheel needs it now has clods, ripples and ruts, 3 to 6 cm. From 8° above, gentle bumps are not seen; steep small ones are.
- **Scattered snow** is a pattern on the road, not a cover: up to 80% white in spots, thinner where the wheel rolls. It hides nothing, because the real snow has thickness on the cut and this has none.
- **The site of the road works** had concrete frames and cranes, but its story is about the road only. Now the city stands behind it unchanged, with excavators and heaps of earth behind the fence.

## Signs

- First every sign was turned to the rider, and about thirty jokes stood beside the road. The user meant only the signs that are obstacles, so the others face the camera again and the jokes moved to those.
- **Turned to the rider**: a board that faces him exactly shows the camera a quarter of its width, because the camera stands only 15° behind the side view. At 25° off his way it shows 64%. A board 1.2 m wide then covers 0.5 m of road, which is what the simulation has for a low sign: picture and collision agree.
- **Jokes** come from `JOKES` in `src/ui/deep/signs.js` (kind of board, where it may hang) and `joke` in the language packs. A new one is a line there and a text in each language.
