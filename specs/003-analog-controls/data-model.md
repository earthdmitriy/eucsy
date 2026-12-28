# Data Model

Analog control adds no physics bodies. The mouse and the keys set a head target. Inverse kinematics turns that target into crouch and lean. In the air a crouch pulls the wheel up.

## Rider intent (`sim.input`)

| Field | Range | Analog source |
|---|---|---|
| head | world point or null | mouse pointer; keys when the page writes the key head |
| lean | −1..1 | circle x, device roll; keys when `head` is null |
| crouch | 0..1 | circle down, device pitch; keys when `head` is null |
| extend | bool | circle up, opposite pitch, or a shake; keys when `head` is null |
| hard, careful | bool | keys and buttons only |

## Analog intent

`{ lean, crouch, extend }` from one source, before mixing.

## Pointer hold

- `active`: mouse button held on the canvas, or a finger in the circle
- `x, y`: last pointer, in CSS pixels
- mouse: world point of the pointer; rest is the drawn head
- circle: centre is rest; travel is the circle radius
- dead: a small band around the head, or the same share of the circle radius

## Device motion

- rest roll and rest pitch, captured from the first gravity sample
- roll, pitch: degrees from that rest
- shake: a vertical acceleration peak

## Mix

While the mouse is held, the pointer head replaces the key head. Circle, motion, keys and buttons are mixed once per frame, then written into `sim.input`.
