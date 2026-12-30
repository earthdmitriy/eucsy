# Implementation Plan: 2D Physics-Based EUC Simulator

**Branch**: `001-euc-simulator` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

A browser simulator in plain JavaScript. A small rigid-body engine (warm-started sequential impulses, 1 ms steps)
carries 16 bodies, or 17 with a single lever: wheel, chassis, lever, and a 14-part rider. A PID controller applies motor torque
between wheel and axle. The rider balances through joint torques only. Canvas 2D draws primitives.

## Technical Context

**Language/Version**: JavaScript (ES2022 modules)

**Primary Dependencies**: None at runtime or for development

**Storage**: The ride setup lives in the page address. Mission progress, language and the seen help screen are kept in the browser's local storage

**Testing**: `node scripts/test.js`, headless scenario rides, one process per file and free core

**Target Platform**: Current browsers on computers and phones; Node 20+ for tests, dev server and build

**Project Type**: Client-side web app, no server

**Performance Goals**: 60 fps drawing; physics at least 5x real time

**Constraints**: Works offline and from `file://`; deterministic

**Scale/Scope**: One screen, about 30 modules

## Constitution Check

| Principle | Status |
|---|---|
| I. Physics first | Pass. Joints, muscles, motor and pads are equal-and-opposite. Simplifications are listed in research.md |
| II. Deterministic | Pass. Fixed step, seeded hash; tested by comparing final states |
| III. Headless and tested | Pass. `src/sim` and `src/physics` never touch the DOM |
| IV. Simplicity | Pass. No dependencies; the build only packs files into one page |
| V. Tunable, observable | Pass. `config.js`, setup panel, gauges, traces, force overlay |

Re-checked after design and after adding FR-021 to FR-023: no violations.

## Project Structure

### Documentation (this feature)

```text
specs/001-euc-simulator/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── simulator-api.md
│   └── page-address.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
index.html
src/
├── physics/    body.js, constraints.js, ground.js, world.js   (generic engine)
├── sim/        config.js, presets.js, random.js, terrain.js, line.js, suspension.js, motor.js, imu.js, rider.js, runner.js, judgement.js, incident.js, simulator.js
├── game/       missions.js, progress.js   (see specs/002-missions)
└── ui/         main.js, story.js, scenery.js, render.js, controls.js, analog.js (mouse), tilt.js (phone), panel.js, settings.js, i18n.js, locales/, style.css
scripts/        serve.js, build.js, test.js, pages.js, pid-noise.js
tests/          *.test.js, helpers.js, missions-ride.js
dist/eucsy.html (built, one file)
```

**Structure Decision**: One project. Dependencies point one way: `ui → game → sim → physics`.
