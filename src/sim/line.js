/** A line the UI looks up in the language pack. Other modules emit keys, never display text. */
export const line = (key, vars) => (vars ? { key, vars } : { key });

/** An obstacle or overhead thing, with optional size in metres and a cover that hid it. */
export const thing = (kind, size, hidden) => ({
  kind, role: 'obstacle',
  sizeCm: size == null ? null : Math.round(size * 100),
  hidden: hidden || null,
});

/** A surface id from the terrain, including "snow over ice". */
export const surf = (name) => {
  if (!name) return null;
  const at = name.indexOf(' over ');
  if (at >= 0) return { type: 'over', cover: surf(name.slice(0, at)), ground: surf(name.slice(at + 6)) };
  return { kind: name, role: 'surface', sizeCm: null, hidden: null };
};

/** Soft cover the wheel is pushing through. */
export const wade = (kind, depth) => ({ type: 'wade', kind, depthCm: Math.round(depth * 100) });
