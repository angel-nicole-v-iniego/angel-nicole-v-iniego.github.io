import type { Joint, Pose } from './Character.ts';

type Angles = Partial<Record<Joint, [number, number, number]>>;

/**
 * A walking pose at a point in the gait. phase: radians, one full cycle (two
 * steps) per 2π; amount: 0 standing … 1 full stride. With `holding`, the arms,
 * head and back are left to the scene's own pose, so she carries what she has.
 */
export function walkPose(phase: number, amount: number, holding: boolean): { legs: Pose; holding: boolean } {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const a = amount;
  // the knee bends most as that leg swings forward underneath her
  const knee = (v: number) => 6 * a + 46 * a * Math.max(0, v);
  const legs: Pose = {
    lift: (Math.abs(c) - 1) * 0.022 * a,
    thighL: [-30 * s * a, 0, 0], kneeL: [knee(c), 0, 0], ankleL: [-4 * a, 0, 0],
    thighR: [30 * s * a, 0, 0], kneeR: [knee(-c), 0, 0], ankleR: [-4 * a, 0, 0],
  };
  if (!holding) {
    Object.assign(legs, {
      spine: [4 * a, 5 * s * a, 0],
      shoulderL: [26 * s * a, 0, 6], elbowL: [-10 - 16 * a, 0, 0],
      shoulderR: [-26 * s * a, 0, -6], elbowR: [-10 - 16 * a, 0, 0],
    } satisfies Angles);
  }
  return { legs, holding };
}

const JOINTS: Joint[] = [
  'hips', 'spine', 'neck', 'head', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR',
  'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR',
];

/** Blend from a scene's pose (k = 0) into the walk (k = 1). */
export function mixPose(scene: Pose, walk: { legs: Pose; holding: boolean }, k: number): Pose {
  const out: Pose = { lift: (scene.lift ?? 0) * (1 - k) + (walk.legs.lift ?? 0) * k };
  for (const j of JOINTS) {
    const a = scene[j] ?? [0, 0, 0];
    const b = walk.legs[j] ?? (walk.holding ? a : [0, 0, 0]);
    out[j] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  return out;
}
