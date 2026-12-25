/**
 * Poses of the figure. He faces the viewer (+z), his left is +x, the floor is y = 0 and he is about 1.75 tall.
 * Wrists and ankles are places to reach; elbows and knees only say which way the joint points.
 */
type P3 = readonly number[];
export type Pose = {
  /** Offset of the hips from standing, and their turn in degrees: pitch, yaw, roll. */
  hip: P3; hipTurn: P3; spine: P3; chest: P3; head: P3;
  wristL: P3; wristR: P3; elbowL: P3; elbowR: P3;
  /** Where the fingers point and where the back of the hand faces. `grip` 0 lets the hand follow the forearm. */
  fingersL: P3; fingersR: P3; backL: P3; backR: P3; grip: P3;
  ankleL: P3; ankleR: P3; kneeL: P3; kneeR: P3; footL: P3; footR: P3;
};

const guard: Pose = {
  hip: [0, -0.045, 0], hipTurn: [4, -30, 0], spine: [5, -4, 0], chest: [5, -4, 0], head: [4, 32, 0],
  wristL: [0.125, 1.15, 0.27], wristR: [-0.1, 1.14, 0.2], elbowL: [0.5, -1, 0], elbowR: [-0.6, -1, 0],
  fingersL: [0, 1, 0], fingersR: [0, 1, 0], backL: [1, 0, 0], backR: [-1, 0, 0], grip: [0, 0],
  ankleL: [0.13, 0.085, 0.17], ankleR: [-0.15, 0.1, -0.17], kneeL: [0.2, 0, 1], kneeR: [-0.4, 0, 1], footL: [0, 5], footR: [-14, -48],
};
const load: Pose = { ...guard, hip: [-0.02, -0.075, -0.02], hipTurn: [4, -38, 0], chest: [6, -12, 0], wristL: [0.14, 1.12, 0.2] };
const jab: Pose = {
  ...guard, hip: [0.03, -0.05, 0.06], hipTurn: [4, -44, 0], chest: [4, -18, 0], spine: [6, -8, 0], head: [6, 62, 4],
  wristL: [0.04, 1.225, 0.66], elbowL: [0.6, -1, 0], wristR: [-0.12, 1.17, 0.2],
};
const cross: Pose = {
  ...guard, hip: [0.02, -0.07, 0.08], hipTurn: [5, 24, 0], spine: [6, 14, 0], chest: [6, 20, 0], head: [6, -48, -4],
  wristR: [0, 1.225, 0.68], elbowR: [-0.7, -1, 0], wristL: [0.16, 1.16, 0.16], ankleR: [-0.13, 0.13, -0.13], footR: [-34, -12],
};
/** The left hook: he coils to his left, the fist swings round at shoulder height with the elbow level, and runs on past the middle. */
const coil: Pose = {
  ...guard, hip: [0.05, -0.085, 0.03], hipTurn: [5, -6, -3], spine: [7, 6, -3], chest: [5, 12, -3], head: [4, -10, 2],
  wristL: [0.33, 1.1, 0.24], elbowL: [0.9, -0.7, -0.4], wristR: [-0.09, 1.17, 0.22],
};
const swing: Pose = {
  ...guard, hip: [0.03, -0.06, 0.05], hipTurn: [4, -28, 0], spine: [5, -6, 0], chest: [4, -6, 0], head: [5, 34, 0],
  wristL: [0.29, 1.17, 0.46], elbowL: [1, -0.05, -0.1], wristR: [-0.11, 1.17, 0.2], ankleL: [0.13, 0.1, 0.16], footL: [-12, -14],
};
const hook: Pose = {
  ...swing, hip: [0, -0.055, 0.06], hipTurn: [4, -48, 2], spine: [5, -10, 2], chest: [4, -12, 2], head: [5, 62, -2],
  wristL: [-0.03, 1.17, 0.55], elbowL: [1, 0.05, 0.1], wristR: [-0.13, 1.17, 0.16], ankleL: [0.13, 0.115, 0.15], footL: [-22, -42],
};
const past: Pose = {
  ...hook, hip: [-0.02, -0.06, 0.05], hipTurn: [4, -58, 2], chest: [4, -18, 2], head: [5, 74, -2], wristL: [-0.17, 1.15, 0.44], elbowL: [1, -0.1, 0.3],
};
/** Tucked in, so that he can turn fast. */
const tuck: Pose = {
  ...guard, hip: [0, -0.03, 0], hipTurn: [2, 0, 0], spine: [4, 0, 0], chest: [4, 0, 0], head: [8, 0, 0],
  wristL: [-0.03, 1.02, 0.2], wristR: [0.03, 1.07, 0.21], elbowL: [1, -0.6, 0.2], elbowR: [-1, -0.6, 0.2],
  ankleL: [0.06, 0.1, 0], ankleR: [-0.06, 0.1, 0], footL: [-10, 0], footR: [-10, 0], kneeL: [0, 0, 1], kneeR: [0, 0, 1],
};
/** Laptop on the left arm, right hand at the glasses. */
const stand: Pose = {
  ...tuck, hip: [0, 0, 0], hipTurn: [0, 0, 0], spine: [2, 0, 0], chest: [0, 4, 0], head: [2, -4, 5],
  wristL: [0.12, 0.93, 0.24], elbowL: [0.5, -1, -0.5], fingersL: [-0.75, 0, 0.65], backL: [0, -1, 0],
  wristR: [-0.155, 1.335, 0.235], elbowR: [-1, -0.7, 0.2], fingersR: [0.35, 0.93, -0.1], backR: [-0.4, 0.1, 0.9], grip: [1, 1],
  ankleL: [0.12, 0.085, 0.03], ankleR: [-0.12, 0.085, -0.01], footL: [0, 14], footR: [0, -14], kneeL: [0.2, 0, 1], kneeR: [-0.2, 0, 1],
};
/** Cross-legged on the mat, laptop in his lap. */
const sit: Pose = {
  hip: [0, -0.615, -0.04], hipTurn: [-6, 0, 0], spine: [10, 0, 0], chest: [8, 0, 0], head: [-2, 0, 0],
  wristL: [0.085, 0.262, 0.215], wristR: [-0.085, 0.262, 0.215], elbowL: [1, -0.7, -0.5], elbowR: [-1, -0.7, -0.5],
  fingersL: [-0.16, -0.12, 1], fingersR: [0.16, -0.12, 1], backL: [0, 1, 0.1], backR: [0, 1, 0.1], grip: [1, 1],
  ankleL: [-0.1, 0.065, 0.29], ankleR: [0.1, 0.06, 0.2], kneeL: [1, 0.12, 0.42], kneeR: [-1, 0.12, 0.42], footL: [10, -62], footR: [10, 62],
};
/** On the way down. */
const drop: Pose = {
  ...sit, hip: [0, -0.3, -0.05], hipTurn: [14, 0, 0], head: [6, 0, 0], wristL: [0.13, 0.72, 0.25], wristR: [-0.13, 0.72, 0.25],
  ankleL: [0.02, 0.085, 0.17], ankleR: [-0.02, 0.085, 0.05], footL: [0, -20], footR: [0, 20], kneeL: [0.8, 0, 1], kneeR: [-0.8, 0, 1],
};
export const poses = { guard, load, jab, cross, coil, swing, hook, past, tuck, stand, drop, sit };

const keys = Object.keys(guard) as (keyof Pose)[];
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  const out = {} as Record<keyof Pose, P3>;
  for (const k of keys) out[k] = a[k].map((n, i) => n + (b[k][i] - n) * t);
  return out;
}

/**
 * How quickly each part goes after its pose. Hips and feet lead, the chest follows and the head comes last, so
 * a movement runs through the body instead of stopping dead at every pose.
 */
const pull: Record<keyof Pose, number> = {
  hip: 26, hipTurn: 25, spine: 21, chest: 19, head: 19, wristL: 38, wristR: 38, elbowL: 20, elbowR: 20, fingersL: 22, fingersR: 22,
  backL: 22, backR: 22, grip: 24, ankleL: 34, ankleR: 34, kneeL: 22, kneeR: 22, footL: 26, footR: 26,
};
const LOOSE = 0.78, STEP = 1 / 240;
export function createFollower() {
  let at: Record<keyof Pose, number[]> | null = null;
  const speed = {} as Record<keyof Pose, number[]>;
  return (to: Pose, dt: number): Pose => {
    if (!at) {
      at = {} as Record<keyof Pose, number[]>;
      for (const k of keys) { at[k] = [...to[k]]; speed[k] = to[k].map(() => 0); }
    }
    for (let left = Math.min(dt, 0.1); left > 0; left -= STEP) {
      const s = Math.min(STEP, left);
      for (const k of keys) for (let n = 0; n < to[k].length; n++) {
        speed[k][n] += (pull[k] ** 2 * (to[k][n] - at[k][n]) - 2 * LOOSE * pull[k] * speed[k][n]) * s;
        at[k][n] += speed[k][n] * s;
      }
    }
    return at;
  };
}
