import { mixPose, poses, type Pose } from "./poses";

/**
 * What happens on stage, in seconds. He shadowboxes, and two punches land the name. He spins out of the gloves
 * and into a hoodie, sits down in the ring, opens the laptop, and the key he presses starts the site.
 */
export type Cue = "jab" | "cross" | "hook" | "boxer" | "coder" | "enter";
type Key = [at: number, pose: Pose, ease?: (t: number) => number];
export type Script = { keys: Key[]; cues: [number, Cue][]; spins: [number, number, number][]; laptop: { land: number; open: number }; close: [number, number]; end: number };

const smooth = (t: number) => t * t * (3 - 2 * t);
const snap = (t: number) => 1 - (1 - t) ** 4;
const spring = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const { guard, load, jab, cross, hook, tuck, stand, drop, sit } = poses;

function bout(at: number): Key[] {
  return [
    [at, guard], [at + 0.14, load, smooth], [at + 0.25, jab, snap], [at + 0.35, jab], [at + 0.55, guard, smooth],
    [at + 0.66, { ...load, wristL: guard.wristL }, smooth], [at + 0.78, cross, snap], [at + 0.9, cross], [at + 1.12, guard, smooth],
    [at + 1.24, load, smooth], [at + 1.38, hook, snap], [at + 1.48, hook], [at + 1.7, tuck, smooth],
  ];
}
function change(at: number): Key[] {
  return [
    [at + 0.62, tuck], [at + 0.92, stand, spring], [at + 1.4, stand], [at + 1.62, drop, smooth], [at + 1.84, { ...sit, hip: [0, -0.635, -0.04], head: [6, 0, 0] }, (t) => t * t],
    [at + 2.08, sit, spring],
  ];
}
function build(start: number, before: Key[], spins: Script["spins"], cues: Script["cues"]): Script {
  const turn = start + 1.42;
  return {
    keys: [...before, ...bout(start), ...change(turn)],
    cues: [...cues, [start + 0.24, "jab"], [start + 0.77, "cross"], [start + 1.37, "hook"], [turn + 0.46, "coder"], [turn + 2.62, "enter"]],
    spins: [...spins, [turn + 0.04, turn + 0.92, 2]],
    laptop: { land: turn + 1.62, open: turn + 1.95 }, close: [start - 0.2, start + 0.3], end: turn + 3.4,
  };
}
export const opening = build(0.7, [[0, guard]], [], [[0, "boxer"]]);
/** Asked for again: he jumps up out of the hoodie first. */
export const encore = build(1.15, [[0, sit], [0.16, { ...sit, hip: [0, -0.64, -0.04], head: [10, 0, 0] }, smooth], [0.42, tuck, snap], [0.85, tuck], [1.1, guard, smooth]], [[0.2, 1.0, 1]], [[0.6, "boxer"]]);

/** The pose at a moment, between the two keys around it. */
export function poseAt(keys: Key[], t: number): Pose {
  let n = keys.findIndex((k) => k[0] > t);
  if (n < 0) return keys[keys.length - 1][1];
  n = Math.max(1, n);
  const [from, a] = keys[n - 1], [to, b, ease = (x: number) => x] = keys[n];
  return a === b ? a : mixPose(a, b, ease(Math.min(1, Math.max(0, (t - from) / (to - from)))));
}
/** How far round he is, in turns. */
export const turnAt = (spins: Script["spins"], t: number) => spins.reduce((sum, [a, b, n]) => sum + n * smooth(Math.min(1, Math.max(0, (t - a) / (b - a)))), 0);
export const ramp = (a: number, b: number, t: number) => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
