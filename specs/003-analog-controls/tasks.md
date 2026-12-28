# Tasks: Analog Controls

**Input**: [Design documents](./)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Included; the constitution requires them.

## Phase 1: Setup

- [ ] T201 Note the analog feature in `README.md` beside the other specs

## Phase 2: Foundational

- [x] T202 Scale forward lean by `input.lean` in `src/sim/simulator.js`, so `1` stays the keyboard ride and a half value is a half lean (FR-201, SC-202)
- [x] T203 [P] Mapping without DOM in `src/ui/analog.js`: `fromOffset`, `fromMotion`, `mix` (FR-201, FR-208, FR-210)
- [x] T204 [P] Mapping tests in `tests/analog.test.js`: dead zone, half way to the edge, full pull at the edge, mix, rest pose, shake (SC-202, SC-206)

## Phase 3: User Story 1 - Ride by pointing on a desktop (P1) 🎯 MVP

**Goal**: Hold the mouse on the canvas; the rider leans and crouches so that his head goes toward the pointer.

**Independent Test**: Hold on the head, drag down, and watch the head follow. Release.

- [x] T205 [US1] Camera: screen pixels to world in `src/ui/render.js`
- [x] T206 [US1] Mouse hold on `#scene` in `src/ui/controls.js`, `src/ui/main.js` (FR-202, FR-203)
- [x] T207 [US1] Head-aim ride check in `tests/analog.test.js` (SC-201, SC-202)

## Phase 4: User Story 2 - Circle on a phone (P1)

**Goal**: A circle at the bottom of a coarse pointer; a finger maps like the mouse.

**Independent Test**: Phone-sized window held upright: rider visible, gauges clear of him, then drag right, down, up, then lift.

- [ ] T208 [US2] Circle markup and style in `index.html`, `src/ui/style.css` (FR-204)
- [ ] T209 [US2] Finger in the circle in `src/ui/controls.js`; hold buttons stay (FR-204, FR-208)
- [ ] T217 [US2] Portrait bands: compact gauges, free scene, circle and buttons all on screen, in `src/ui/style.css`, `src/ui/render.js` (FR-211, SC-208)

## Phase 5: User Story 3 - Tilt and shake (P2)

**Goal**: Roll leans; pitch and shake crouch and jump. Refusal still leaves the circle.

**Independent Test**: Motion samples in tests; permission and fallback on a phone if one is at hand.

- [ ] T210 [US3] `devicemotion` listener, rest pose, Allow tilt, session refusal, in `src/ui/controls.js`, `src/ui/main.js`, `index.html` (FR-205, FR-206, FR-207)
- [ ] T211 [US3] Motion mapping cases in `tests/analog.test.js` (SC-204, SC-205)

## Phase 6: Polish

- [ ] T212 Describe mouse pull, the circle and tilt on How to ride, both languages, in `index.html`, `src/ui/locales/en.js`, `src/ui/locales/ru.js` (FR-209, SC-207)
- [ ] T216 Allow tilt and the Tilt fallback on a returning phone ride, with the refusal line, in `index.html`, `src/ui/main.js`, locales (FR-207)
- [ ] T213 `tests/README.md` lists `analog.test.js`
- [ ] T214 `npm test`, then `npm run build`
- [ ] T215 Check the mouse ride in the browser; check the circle and portrait layout at a phone-sized window held upright; check How to ride texts and Allow tilt

## Dependencies

- T202 before any ride that uses a partial lean
- T203 before T204, T206, T209, T210
- US1 can ship without the circle or motion
- US2 needs T203, T208 and T217
- US3 needs T203 and T210
- T212 and T216 with the start screen, before the browser check
- T214 and T215 last
