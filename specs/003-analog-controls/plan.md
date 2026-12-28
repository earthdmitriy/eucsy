# Implementation Plan: Analog Controls

**Branch**: `003-analog-controls` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

The player can ride by holding the mouse on the canvas, by a circle on a phone, or by tilting the phone. On the canvas the rider leans and crouches so that his head goes toward the pointer; inverse kinematics chooses that pose. The keyboard sets the same kind of head target. The circle and motion still map offset and tilt to lean, crouch and extend until they are moved onto the head. While the mouse is held, the pointer replaces the key head target. The start screen, How to ride, describes these mechanics. Motion permission is asked only from Allow tilt, after the screen has said why. On a phone held upright the gauges sit in a compact strip, the rider stays in the free scene, and the circle and buttons share the bottom band. The simulation stays headless.

## Technical Context

**Language/Version**: JavaScript (ES2022 modules)

**Primary Dependencies**: None. Browser pointer events and `DeviceMotionEvent`

**Storage**: None. A refused motion permission lasts for the session only

**Testing**: `node --test` for mapping and rides; the page checked by hand

**Target Platform**: Current desktop and phone browsers; Node 20+ for tests

**Project Type**: Client-side web app, no server

**Performance Goals**: Mapping once per frame; physics unchanged

**Constraints**: Works offline; `file://` may lack motion; deterministic rides

**Scale/Scope**: One mapping module, controls, circle, start-screen texts, motion permission, portrait layout

## Constitution Check

| Principle | Status |
|---|---|
| I. Physics first | Pass. Analog only asks the rider to lean or crouch. Inverse kinematics chooses that pose. No force pulls the head to the pointer |
| II. Deterministic | Pass. The simulator still reads only `input`. Same intent samples, same ride |
| III. Headless and tested | Pass. Mapping is plain numbers; rides stay in Node |
| IV. Simplicity | Pass. No packages. Circle and motion are page events |
| V. Tunable, observable | Pass. Travel, dead zone and motion bands live with the mapping; lean remains on the gauges |

Re-checked after design: no violations. Scaling forward `lean` by its amount is a player-intent change, not a hidden hand.

## Project Structure

### Documentation (this feature)

```text
specs/003-analog-controls/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── analog-intent.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
index.html                 circle markup, How to ride lines, Allow tilt
src/ui/analog.js           offset, motion and mix; no DOM
src/ui/controls.js         mouse, circle, motion, mix with keys
src/ui/render.js           camera: screen pixels to world, for the mouse aim
src/ui/main.js             pass the pointer world point into the aim; start screen and permission
src/sim/rider.js           head pose and inverse kinematics
src/sim/simulator.js       aimHead: world point to lean, crouch and extend
src/ui/style.css           circle, compact portrait gauges, bottom band
src/ui/locales/en.js, ru.js
src/sim/simulator.js       forward lean uses the amount of input.lean
tests/analog.test.js
tests/ride.test.js         half lean, if a ride check is needed
```

**Structure Decision**: Same one-project layout. Dependencies stay `ui → game → sim → physics`. The page converts the pointer to a world point. The simulator answers with lean and crouch. The ride still reads only `input`.

## Complexity Tracking

None.
