# Rules for agents

eucsy is a 2D physics-based electric unicycle simulator for the browser: plain JavaScript, no dependencies.
[README](README.md) says what it does, [the constitution](.specify/memory/constitution.md) sets the principles.

## The rule: no code change without a spec change

**Changing code without changing the specs is forbidden.** There are no exceptions for small, urgent or obvious changes.

- *Code* is `src/`, `scripts/`, `tests/`, `index.html` and `package.json`.
- *Specs* are the files under `specs/`.
- Change the spec **first**, then the code. Deliver both together.
- If you cannot say what to write in the spec, you do not understand the change yet. Ask the user.
- If the user asks for code only, still update the spec, and say what you wrote there.
- If you find code that no spec covers, or that contradicts one, tell the user. Do not silently bend the spec to fit the code.

| Change | What to write in the specs |
|---|---|
| New or different behaviour, UI included | Add or edit a requirement (`FR-…`) in `spec.md` |
| Bug fix | The requirement that was broken, made sharper if it allowed the bug. Cause and fix in `research.md` |
| Tuning a number | The number, if the spec names it. What was measured before and after in `research.md` |
| New simplification or cheat in the physics | `research.md`, always |
| Refactoring, tooling, tests only | `plan.md` or `research.md`: what changed in the structure and why |
| Inputs or outputs of the simulator, page address | The file in `specs/001-euc-simulator/contracts/` |
| Behaviour removed | Remove or rewrite its requirement. Do not leave it standing |

Changing only the specs or other documents is fine.

## Which spec

| Folder | Covers |
|---|---|
| `specs/001-euc-simulator` | Wheel, rider, physics, terrain, setup, gauges |
| `specs/002-missions` | Missions, story, progress, scenery |
| `specs/003-analog-controls` | Mouse and phone tilt, the pointer that holds the chest |
| `specs/004-visuals` | The riders and their bodies (built; new ones by `characters.md`). The 3D look (`src/ui/deep`): the baseline for every mission and the free ride; the flat picture is the way back |

A new requirement takes the next free number across **all** specs. Never reuse or renumber one: tests are named after them. Find the highest:

```sh
grep -oh "FR-[0-9]*" specs/*/spec.md | sort -u | tail -1
```

FR-117 and FR-118 exist in both 001 and 002 by mistake. Name the spec when you refer to them.

## Order of work

1. Read the requirements that the request touches, and `research.md` next to them: many ideas were already tried and dropped there.
2. If the request is unclear or contradicts a requirement, ask before writing code.
3. Change the spec.
4. Write or change the test, named after the requirement: `test('FR-212: one flick above his reach is one jump', …)`.
5. Change the code.
6. Run `npm test`. While working, run only what you need: `node scripts/test.js mouse ride`.
7. Run `npm run build`. `dist/eucsy.html` is generated: never edit it by hand.
8. Update what the change made untrue: `README.md`, `tests/README.md`, `physics_euc.md`, `physics_rider.md`, and the help texts.

## Code

- Modules depend one way only: `ui → game → sim → physics`.
- `src/physics` and `src/sim` never touch the DOM, the clock or `Math.random`. The same settings, seed and input give the same ride.
- On the wheel, everything comes from forces and torques. No hidden force may hold the rider or the wheel. Only a rider on foot may be helped.
- SI units inside. Degrees and km/h only in the UI.
- No dependencies.
- `scripts/build.js` understands only `import { a } from './b.js';` on one line and `export const`, `export function` and `export class`.
- Every text the player sees goes into both `src/ui/locales/en.js` and `ru.js`.
- No brand or model names of real wheels, anywhere.
- Some files end lines with CRLF. Keep the line endings a file already has.

## Before you say it is done

- [ ] The specs changed together with the code
- [ ] A test covers the requirement
- [ ] `npm test` passes, or you named every failure and its cause
- [ ] `npm run build` was run
- [ ] You told the user which requirements changed, and what is still weak

Report measured results, not hopes. If something was not tested, say so.

`npm run pages` publishes the site. Never run it unless the user asks.

## Known failure

`tests/missions-road-works.test.js` failed on the user's ARM Mac on 2026-12-28 and passed on x86: on Normal, holding the key wins a ride
that should end in a fall. Do not loosen the test to make it pass. Remove this section once it is fixed.
