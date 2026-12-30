# Feature Specification: Missions and Scenery

**Feature Branch**: `002-missions`

**Created**: 2026-12-24

**Status**: Implemented

**Input**: User description: "Missions: a set of pre-defined conditions with seeds and target distances to pass through. Keep progress in local storage (to survive between sessions). Mission = set of conditions + short funny intro + funny completion text. Overall line: a man purchased a city EUC, starts riding, improves his skill, purchases better and better rigs, but meets harder conditions. First mission: just purchased the EUC and learning to ride in the park, then road to job, road home, mountain park, road home after sudden snowfall, road to work after sudden road works (a lot of dirt, sand and potholes), etc. Slice of life for a regular city commuter. As step 0: make the background customizable (city, suburb, park, mountains + various conditions: rain, snowfall, etc)." Added later: "hardest mission - should be hardest conditions + careless rider (didn't sleep, exhausted on the job, but need to reach destination ASAP)".

## User Stories

### User Story 1 - Play the story (Priority: P1)

The player reads a short text, rides a given road on a given wheel to the finish, and reads how it went. The next mission opens.

1. **Given** a new player, **When** the page opens, **Then** the first mission is offered and the others are locked.
2. **Given** an intro on screen, **When** the player reads it, **Then** neither the clock nor the ride runs.
3. **Given** a ride past the finish, **Then** the completion text, the time and the best time appear, and the rider brakes by himself.
4. **Given** a fall, **Then** the same road can be tried again at once, or, if the rider kept his feet, the ride goes on from there.

### User Story 2 - Come back later (Priority: P1)

**Given** finished missions, **When** the page is closed and opened again, **Then** the story goes on where it stopped. An address that names an open mission leads to that mission.

### User Story 3 - Choose the scenery (Priority: P2)

In a free ride the player picks place, time of day and weather.

## Requirements

- **FR-101**: There MUST be an ordered list of missions, each with a fixed road (seed), distance, wheel, scenery, rider skill, intro and completion text. Wheels and rider skill MUST only get better along the way, and a new wheel MUST be announced.
- **FR-118**: The card before a mission MUST let the player pick any ready-made wheel he has already bought: a wheel is bought once the mission that announces it is open. The story wheel is the default. A custom wheel MUST NOT be offered. A later road MAY be impossible on an earlier wheel. Finishing on any owned wheel MUST count.
- **FR-102**: On Easy, every mission with a random road MUST be finishable at two thirds of the usual speed: the rider looks far enough to brake when the key is released. Holding the lean key all the way MUST NOT be required, because while → is held he stands upright and does not brake. Laid-out roads (second lesson, uphill, downhill, muddy slopes, pumptracks) and the last mission are exceptions: they are about choosing a speed.
- **FR-103**: Missions MUST open one by one. Best times and tries MUST be kept in the browser's local storage. Damaged or missing storage MUST NOT break the game. The player MUST be able to reset progress.
- **FR-104**: Places (open hills, park, forest, suburb, city, city with road works, mountains), times of day (day, sunset, night) and weather (clear, cloudy, rain, snowfall, fog) MUST be selectable. They MUST NOT affect the ride, except that rain lowers the grip of the road.
- **FR-105**: Free ride MUST stay available with all settings, and missions MUST NOT change its setup.
- **FR-106**: The last mission MUST be the hardest: every hazard at once, at night in the rain, with a rider too tired to react to anything, and a deadline. It MUST be impossible by leaning alone, and possible for a player who brakes, ducks and jumps at the right time.
- **FR-107**: The second mission MUST teach that the wheel climbs steep hills only at low speed: climbs of 10, 20 and 30 degrees with cobbles and sand in between, each announced by a sign. It MUST be passable at 5 to 9 km/h on the climbs and fail at 18 km/h. The fall message MUST explain why.
- **FR-110**: There MUST be three levels, Easy, Normal (the default) and Hard, which limit how far the rider looks by himself. Holding the lean key MUST fail on Normal in every mission but the first, while riding at two thirds of the usual speed succeeds. On Hard a third of the usual speed MUST succeed. The last mission MUST always be hard. Best times are kept per level; a mission done at any level opens the next. Progress from before the levels counts as Easy.
- **FR-111**: Every mission in a park MUST have a climb of 15 degrees or more, and the mountain park more than 30.
- **FR-112**: There MUST be a grip trap: a climb with a stretch of mud that no wheel can drive up. A run-up of about 18 to 30 km/h carries the rider over. Slower, the tyre slips and he slides back; faster, the motor runs out of torque on the climb. The fall message MUST say which it was.
- **FR-113**: There MUST be a short steep uphill mission and a downhill mission in a forest. Both MUST be passable at a middle speed and fail with the key held.
- **FR-114**: One pumptrack MUST appear three times, for the City, City+ and Offroad wheels, so that the player can compare them on the same waves.
- **FR-115**: If the rider stays on his feet after a fall, the player MUST be able to continue from there. He gets on at the nearest spot, at or before the place of the fall, that is not steep, slippery or blocked. In a mission the clock runs on and 5 seconds are added.
- **FR-116**: Every mission MUST have a short funny text for a fall that ends the attempt, and at least three for falls he can go on from, told in turn.
- **FR-117**: Every mission MUST have a ground that fits its place: a forest trail in the mountains and the forest, with bare rock on the steepest climbs and on the uphill bet, gravel at the road works, asphalt in the city and the park. The card before the ride MUST name it.

## Assumptions

- Falling snow is scenery. Lying snow and puddles stay terrain settings; missions switch them on.
- Progress belongs to one browser. There is no account and no copy elsewhere.
