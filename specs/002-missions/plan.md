# Implementation Plan: Missions and Scenery

**Spec**: [spec.md](./spec.md)

- `src/game/missions.js`: conditions as data, with the wheel each mission brings; the texts are in `src/ui/locales/`; `missionConfig()` turns one into a full setup; `MissionRun` watches an attempt.
- `src/game/progress.js`: what is done, best times, tries. The storage is passed in, so tests need no browser.
- `src/sim/presets.js`: the ready-made wheels, moved out of the UI because missions need them.
- `src/ui/scenery.js`: sky, places and weather. `src/ui/story.js`: mission list and cards. `src/ui/main.js`: free ride and mission modes.
- Dependencies: `ui → game → sim → physics` (constitution 1.2.0).
- Storage: `localStorage`, key `eucsy.progress.v2`, `{ level, best: { level: { id: seconds } }, tries: { id: count } }`. `v1` had no levels and is read as Easy. Ids are permanent; renaming one loses its record.
- Address: `#mission=<id>` opens a mission if it is unlocked.

## Changing a mission

Any change to its terrain, wheel or skill, or to the physics, can make a road impossible. `tests/missions-<id>.test.js` rides each random road, `tests/missions-special.test.js` the laid-out ones.
If one fails, raise its `road` number until all of them come out right.

This will be needed when the keys move the pointer, step 5 of the [plan of 003](../003-analog-controls/plan.md): the requirements here stay, the roads may change.

## Levels

On 5 roads each of 6 missions, holding the key and riding at two thirds and one third of the usual speed: looking 3 m ahead, the held key mostly fails
and two thirds mostly succeeds. At 0.7 m a third succeeds; two thirds fails on some roads only. Awareness limits braking, hopping and knees; hanging signs are noticed three times further away.
A rider who looks less than 10 m ahead does not slow down for hills by himself.
