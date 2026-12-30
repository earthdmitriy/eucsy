# Contract: Page address

The setup is stored after `#` as a query string, e.g.
`#terrain.seed=demo&terrain.roughness=0.6&suspension.type=trailing&motor.currentLag=0.04`.

- Keys are the `path` values in `src/ui/settings.js`. Only values that differ from the defaults are written; the seed always is.
- Checkboxes are `1` or `0`. Numbers are clamped to the slider range. Unknown keys and invalid values are ignored.
- `#mission=<id>` opens a mission instead, if it is unlocked (see `specs/002-missions`).
- Without a seed, the page picks a random one.
- An address with a setup opens a free ride. An empty one goes on with the story.
- Progress, language and whether the help has been seen are kept in the browser, not in the address.
