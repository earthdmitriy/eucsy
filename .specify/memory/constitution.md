# EUC Simulator Constitution

## Core Principles

### I. Physics First, No Hidden Hands
Everything that happens on screen MUST come from forces, torques and constraints. Balance, acceleration,
over-lean faceplants, wheel-spin and the arm-swing boost are *emergent*. External "stabilising" forces on the
rider or wheel are forbidden: muscles and motor act only as equal-and-opposite internal torques.
Any simplification MUST be written down in `research.md`.

**One exception**: once the rider has left the wheel, outside help may steady the run (`Runner.#steady`). This is a
wheel simulator, not a walking simulator. The help MUST NOT act while the rider is on the wheel.

### II. Deterministic Simulation
Physics advances with a fixed time step and never reads the clock, the DOM or `Math.random`.
The same settings, seed and input sequence MUST give the same ride, bit for bit.

### III. Headless and Tested
The simulation MUST run in Node without a browser. Every physical claim in the spec has an automated
scenario test that measures it.

### IV. Simplicity
Runs in a current desktop browser. No runtime dependencies, no framework, no build step needed for development.
Graphics are drawn by code, flat or 3D, without picture or model files.

### V. Tunable and Observable
Physical parameters live in one config module in SI units. Player-facing ones are exposed in the UI, and the
quantities that explain a crash (pitch, lean, torque, motor load) are visible while riding.

## Technical Constraints

- SI units internally; km/h and degrees only in the UI.
- Module direction: `ui → game → sim → physics`. Never the reverse.
- Real time on an ordinary laptop: a physics step must cost far less than the time it simulates.

## Development Workflow

Spec Kit order: constitution → spec → plan → tasks → implement. Behaviour changes start in `spec.md`.
`npm test` MUST pass before a task is ticked.

## Governance

This constitution overrides other practices. Amendments need a version bump and a note of what changed.

Amendment 1.1.0: added the exception for the rider on foot, at the user's request.
Amendment 1.2.0: added the `game` layer for missions and progress.
Amendment 1.3.0: graphics may be 3D, still drawn by code, for the 3D look the user asked for.

**Version**: 1.3.0 | **Ratified**: 2026-12-24 | **Last Amended**: 2026-12-30
