/**
 * The camera of the room. Every picture stands at one distance, so moving the camera only shifts and scales it:
 * near things move more than far ones. Distances are in metres, measured from where the camera rests.
 */
export type Camera = { x: number; y: number; forward: number };
export type Layer = { el: HTMLElement; depth: number };
export type Point = [x: number, y: number];

/** Moves a layer to where the camera sees it. `focal` is how many pixels one metre takes up at a distance of one metre. */
export function place(layer: Layer, camera: Camera, focal: number) {
  const near = Math.max(0.05, layer.depth - camera.forward);
  const scale = layer.depth / near;
  const x = (-camera.x * focal) / near;
  const y = (camera.y * focal) / near;
  layer.el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(5)})`;
}

/** The gloves swing like the pendulum they are. `push` is how hard the room pulls at them. */
export function swing(angle: number, speed: number, push: number, dt: number) {
  const pull = -14 * Math.sin(angle) - 0.7 * speed + push;
  return [angle + speed * dt, speed + pull * dt];
}

/** A path through the stops that never halts on the way (Catmull and Rom). `at` counts in stops. */
export function along(stops: Camera[], at: number): Camera {
  const i = Math.min(stops.length - 2, Math.max(0, Math.floor(at))), t = Math.min(1, Math.max(0, at - i));
  const [a, b, c, d] = [stops[Math.max(0, i - 1)], stops[i], stops[i + 1], stops[Math.min(stops.length - 1, i + 2)]];
  const mix = (k: keyof Camera) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
  return { x: mix("x"), y: mix("y"), forward: mix("forward") };
}

/** The CSS matrix that puts a flat w by h element onto four corners, clockwise from the top left. */
export function onto(w: number, h: number, [a, b, c, d]: Point[]) {
  const sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1], dx1 = b[0] - c[0], dy1 = b[1] - c[1], dx2 = d[0] - c[0], dy2 = d[1] - c[1], det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det;
  const m = [(b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w, (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h, 0, 0, 1, 0, a[0], a[1], 0, 1];
  return `matrix3d(${m.map((n) => +n.toFixed(9)).join(",")})`;
}
