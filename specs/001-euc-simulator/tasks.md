# Tasks: 2D Physics-Based EUC Simulator

**Input**: [Design documents](./)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Included; the constitution requires them.

## Phase 1: Setup

- [x] T001 Create `package.json`, folders and dev server in `scripts/serve.js`

## Phase 2: Foundational

- [x] T002 [P] Rigid body in `src/physics/body.js`
- [x] T003 [P] Pins, muscles, limits, grips and contacts in `src/physics/constraints.js`
- [x] T004 Step loop and momentum in `src/physics/world.js`; circle-to-ground contact in `src/physics/ground.js`
- [x] T005 [P] Defaults in `src/sim/config.js`, seeded noise in `src/sim/random.js`

## Phase 3: User Story 1 - Ride by leaning (P1) 🎯 MVP

- [x] T006 [US1] PID, torque curve and tilt-back in `src/sim/motor.js`
- [x] T007 [US1] Jointed rider and balance reflex in `src/sim/rider.js`
- [x] T008 [US1] Pedals, pads, falls and telemetry in `src/sim/simulator.js`
- [x] T009 [US1] Scene, controls, gauges and traces in `index.html`, `src/ui/`
- [x] T010 [US1] Riding, braking and overload tests in `tests/ride.test.js`

## Phase 4: User Story 2 - Terrain (P2)

- [x] T011 [US2] Hills and obstacles in chunks in `src/sim/terrain.js`
- [x] T012 [US2] Setup panel and page address in `src/ui/panel.js`, `src/ui/settings.js`
- [x] T013 [US2] Tests in `tests/terrain.test.js`, `tests/settings.test.js`

## Phase 5: User Story 3 - Body with momentum (P2)

- [x] T014 [US3] Arm swing, crouch and hop in `src/sim/rider.js`, `src/sim/simulator.js`
- [x] T015 [US3] Momentum, boost, hop and ragdoll tests in `tests/ride.test.js`

## Phase 6: User Story 4 - Suspension designs (P3)

- [x] T016 [US4] Rigid, linear, trailing, leading and four-bar paths in `src/sim/suspension.js`
- [x] T017 [US4] Geometry, shock and motor-reaction tests in `tests/suspension.test.js`

## Phase 7: User Story 5 - Dirt and sand (P3)

- [x] T018 [US5] Patches and grip in `src/sim/terrain.js`, slip test in `tests/ride.test.js`

## Phase 8: User Story 6 - Turning axle (P3)

- [x] T019 [US6] Lever, axle and stator as one body, motor acting on it, in `src/sim/suspension.js`, `src/sim/simulator.js`
- [x] T020 [US6] Back-EMF drag in `src/sim/motor.js`; wobble, axle and lever-kick gauges and traces in `src/sim/`, `src/ui/`
- [x] T021 [US6] Comparison in `scripts/pid-noise.js`, tests in `tests/axle.test.js`, findings in `research.md`

## Phase 9: Polish

- [x] T022 One-file page in `scripts/build.js` → `dist/eucsy.html`
- [x] T023 `README.md`, quickstart run-through, visual check in a browser

## Phase 10: Stance, limits and jump controls

- [x] T024 [US3] Standing knee bend and soft knees in `src/sim/rider.js` (FR-024)
- [x] T025 [US1] Voltage and winding motor model, speed and torque pedal rise in `src/sim/motor.js`, warning in `src/ui/main.js` (FR-006, FR-007)
- [x] T026 [US3] ↓ or C to crouch, ↑ or Space to extend and jump in `src/sim/simulator.js`, `src/ui/controls.js` (FR-025)
- [x] T050 Careful modifier on Ctrl: slower smaller lean, knees a little more bent, inside the wheel limit, sooner reactions (FR-050)
- [x] T027 [US3] Angled front pad and ankle pads in `src/sim/simulator.js`, `src/ui/render.js` (FR-026, FR-027)
- [x] T028 [US1] Ankle torque limited by the foot, one-way leg grip in `src/sim/rider.js`, `src/sim/simulator.js`
- [x] T029 [US1] Motor off after a fall in `src/sim/motor.js`, `src/sim/simulator.js` (FR-028)
- [x] T030 [US3] Single jump with the wheel, damped landing, flat soles in `src/sim/simulator.js`, `src/sim/rider.js` (FR-029)
- [x] T031 [US3] Balance reflex and decision to jump off in `src/sim/simulator.js` (FR-030)
- [x] T032 [US3] Rider on foot in `src/sim/runner.js`, outcome text in `src/ui/main.js` (FR-031)
- [x] T033 [US1] Feet coupled to the pedals in `src/sim/simulator.js` (FR-032)
- [x] T034 [US4] EUC section, `derive()` and power limits in `src/sim/config.js`, `src/sim/motor.js`, `src/ui/settings.js` (FR-033, FR-034)
- [x] T035 [US4] Presets, removable pads, pedal length and lean limits in `src/ui/settings.js`, `src/sim/simulator.js` (FR-035, FR-036)
- [x] T036 [US1] Rider heeds raised pedals in `src/sim/simulator.js` (FR-037)
- [x] T037 Tests in `tests/ride.test.js`, `tests/bail.test.js`, `tests/euc.test.js`
- [x] T038 [US3] Quick crouch and jump with leg squeeze, speed kept in `src/sim/simulator.js`, `src/sim/rider.js` (FR-038)
- [x] T039 [US1] Fall explanation in `src/sim/incident.js`, `src/ui/main.js` (FR-039)
- [x] T040 [US3] Jump of 10 cm on every preset, straight before take-off in `src/sim/simulator.js`, `src/sim/rider.js` (FR-040)
- [x] T041 [US3] Awareness and experience in `src/sim/judgement.js`, `src/ui/settings.js` (FR-041)
- [x] T042 [US5] Kerbs, potholes, signs and branches in `src/sim/terrain.js`, `src/sim/simulator.js` (FR-042, FR-043)
- [x] T043 [US5] Ice, snow, puddles, drag and mixed surfaces in `src/sim/terrain.js`, `src/sim/config.js`, `src/ui/render.js` (FR-044, FR-045)
- [x] T045 [US1] Shell keeps its attitude in the air in `src/sim/rider.js` (FR-046)
- [x] T046 [US3] Quick weight shift, seated braking in `src/sim/simulator.js`, `src/sim/rider.js` (FR-047, FR-048)
- [x] T047 [US4] Tyre width in `src/sim/config.js`, `src/physics/ground.js` (FR-049)
- [x] T044 Tests in `tests/environment.test.js`, `tests/judgement.test.js`

## Dependencies

Setup → Foundational → US1 → everything else. US6 needs US4. US2, US3, US4 and US5 are independent of each other.
