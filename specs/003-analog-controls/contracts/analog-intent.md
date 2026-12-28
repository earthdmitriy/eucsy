# Contract: Analog intent

The page maps devices to a head target. The keyboard sets the same kind of target. Inverse kinematics turns the head into the body pose. The simulator sees:

```js
{ head: { x, y } | null, lean: -1..1, hard, careful, crouch: 0..1, extend, swing }
```

`head` is a world point. When it is set, it is the target. The simulator keeps that point in the chassis frame. The page writes that point from the mouse. When it is null, the keys still set the head inside the simulator, so a headless ride can use the same keys. Inverse kinematics then chooses crouch and lean. A jump comes from a quick drop of that crouch. In the air a crouch pulls the wheel up. The simulator does not run jump phases.

## Mapping (`src/ui/analog.js`)

Plain numbers in, analog intent out. No DOM.

```js
fromOffset(dx, dy, travel, dead)  // CSS pixels or circle units; +dx forward, +dy down
fromMotion({ ax, ay, az }, rest)  // gravity sample; rest captured on the first sample
mix(keys, analog)                // farther lean, larger crouch, extend if either
```

`fromOffset` returns rest inside the dead zone, then grows to ±1 lean and 0..1 crouch, or extend when the offset is up. The circle uses this map. The mouse does not: the page turns the pointer into a world point and asks `aimHead`.

## Page

- Mouse hold on `#scene` writes the pointer world point as `input.head`. The simulator aims the head there.
- Held ride keys write the matching key head as `input.head`. The mouse replaces that point while it is held.
- The circle uses its centre as rest.
- `devicemotion` uses the rest pose and the shake peak.
- How to ride describes mouse, circle and tilt. Allow tilt is the only tap that opens the system permission dialog.
- `controls.read(input)` writes the intent.

## Guarantees

- Same intent samples give the same ride as the same key samples.
- Releasing the pointer or the finger clears that source.
- Motion refused or missing leaves the circle and the keys able to ride.
