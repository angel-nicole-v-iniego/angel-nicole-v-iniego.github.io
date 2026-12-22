import { CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry, Vector3, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Character, D, INK, PAPER, STAGE, part, type Pose } from './Character.ts';

/**
 * The ten frames, staged. Each scene puts Angel beside her frame's numeral in a
 * pose that acts out its value, with one prop and a small idle loop.
 * Props sit on her root (so they turn with her) and are moved to her hands
 * every frame after the pose is applied.
 */

const box = (w: number, h: number, d: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 3, r);

/* ---------- props ---------- */

function laptop(): Group {
  const g = new Group();
  part(g, box(0.3, 0.018, 0.21, 0.006), STAGE);
  // lid stands up at the far edge, screen facing her
  const lid = new Group();
  lid.position.set(0, 0.009, 0.105);
  lid.rotation.x = 100 * D;
  g.add(lid);
  part(lid, box(0.3, 0.012, 0.2, 0.006), INK, { at: [0, 0, -0.1] });
  return g;
}

function book(open: boolean): Group {
  const g = new Group();
  if (open) {
    for (const s of [1, -1]) {
      const page = new Group();
      page.rotation.z = s * 14 * D;
      g.add(page);
      part(page, box(0.13, 0.012, 0.18, 0.004), PAPER, { at: [s * 0.068, 0, 0] });
      part(page, box(0.135, 0.006, 0.185, 0.003), INK, { at: [s * 0.07, -0.009, 0], outline: false });
    }
  } else {
    part(g, box(0.16, 0.035, 0.22, 0.006), INK);
    part(g, box(0.15, 0.03, 0.2, 0.004), PAPER, { at: [0.008, 0, 0], outline: false });
  }
  return g;
}

function umbrella(): Group {
  const g = new Group(); // origin at the grip
  part(g, new CylinderGeometry(0.008, 0.008, 0.5, 8).translate(0, 0.25, 0), INK, { outline: 0.004 });
  part(g, new CapsuleGeometry(0.014, 0.06, 4, 8).translate(0, -0.02, 0), INK);
  part(g, new ConeGeometry(0.5, 0.2, 10, 1).translate(0, 0.58, 0), INK);
  part(g, new SphereGeometry(0.014, 8, 6), INK, { at: [0, 0.69, 0] });
  return g;
}

function wrench(): Group {
  const g = new Group(); // origin in the hand, head pointing up
  part(g, new CapsuleGeometry(0.016, 0.24, 4, 10).translate(0, 0.1, 0), STAGE);
  const head = new Group();
  head.position.y = 0.25;
  g.add(head);
  for (const s of [1, -1]) part(head, box(0.022, 0.07, 0.03, 0.006), STAGE, { at: [s * 0.03, 0.02, 0] });
  part(head, box(0.085, 0.03, 0.03, 0.006), STAGE, { at: [0, -0.01, 0] });
  return g;
}

function lectern(): Group {
  const g = new Group();
  part(g, box(0.42, 0.86, 0.26, 0.02), STAGE, { at: [0, 0.43, 0] });
  part(g, box(0.5, 0.045, 0.34, 0.015), INK, { at: [0, 0.885, -0.01], rot: [-12, 0, 0] });
  return g;
}

function stairs(): Group {
  const g = new Group(); // in her own space: she stands on the first step, the rest rise ahead of her (+z)
  for (let i = 0; i < 3; i++) {
    const h = 0.16 * (i + 1);
    part(g, box(0.6, h, 0.3, 0.012), PAPER, { at: [0, h / 2, i * 0.3] });
  }
  return g;
}

function car(): Group {
  const g = new Group();
  part(g, box(0.3, 0.09, 0.15, 0.03), INK, { at: [0, 0.075, 0] });
  part(g, box(0.15, 0.07, 0.13, 0.025), STAGE, { at: [-0.02, 0.15, 0] });
  for (const x of [-0.09, 0.09]) part(g, new CylinderGeometry(0.032, 0.032, 0.16, 12), PAPER, { at: [x, 0.032, 0], rot: [90, 0, 0] });
  g.scale.setScalar(1.6);
  return g;
}

/* ---------- scene type ---------- */

export interface Scene {
  /** which side of the numeral she stands on, and the gap in character heights */
  side: 'left' | 'right';
  gap: number;
  /** turn, degrees: negative faces the viewer's left */
  yaw: number;
  pose: Pose;
  /** props used by this scene (built once, shown only here) */
  props: Object3D[];
  /** scenery: the props stay by the numeral when she walks off. Otherwise she carries on as she is, prop in hand. */
  fixed?: boolean;
  /** called every frame after the pose: t in seconds */
  tick(c: Character, t: number): void;
}

export const breathe = (c: Character, t: number) => {
  c.joints.spine.rotation.x += Math.sin(t * 1.7) * 0.012;
  c.joints.head.rotation.x += Math.sin(t * 1.7 + 0.6) * 0.01;
};

/** world → her root space, from a point in a joint's frame */
const at = (c: Character, j: Object3D, p = new Vector3(0, -0.045, 0)) =>
  c.root.worldToLocal(p.applyMatrix4(j.matrixWorld));

/** midpoint of both hands, in her root space */
const hands = (c: Character) => {
  c.root.updateMatrixWorld(true);
  return at(c, c.joints.wristL).add(at(c, c.joints.wristR)).multiplyScalar(0.5);
};

export function buildScenes(c: Character): Record<number, Scene> {
  const P = {
    laptop: laptop(),
    reading: book(true),
    gift: book(false),
    umbrella: umbrella(),
    wrench: wrench(),
    lectern: lectern(),
    stairs: stairs(),
    cars: [car(), car(), car()],
  };
  const all = [P.laptop, P.reading, P.gift, P.umbrella, P.wrench, P.lectern, P.stairs, ...P.cars];
  for (const p of all) {
    p.visible = false;
    c.root.add(p);
  }

  const scenes: Record<number, Scene> = {
    // 1 · Curious: at the foot of the 1, looking up at it, hand on her chin
    1: {
      side: 'right', gap: 0.06, yaw: -28, props: [], fixed: true,
      pose: {
        head: [-26, -18, 6],
        shoulderR: [-34, 0, 44], elbowR: [-140, 0, 0], wristR: [0, 0, 0],
        shoulderL: [-14, 0, -12], elbowL: [-78, 0, 0],
      },
      tick(c, t) {
        breathe(c, t);
        c.joints.head.rotation.z += Math.sin(t * 0.9) * 0.06; // turning the question over
      },
    },
    // 2 · Driven: climbing a small staircase toward the 2
    2: {
      side: 'right', gap: 0.02, yaw: -62, props: [P.stairs], fixed: true,
      pose: {
        lift: 0.16,
        thighL: [-48, 0, 0], kneeL: [52, 0, 0], ankleL: [-4, 0, 0],
        thighR: [8, 0, 0], kneeR: [14, 0, 0],
        shoulderL: [22, 0, 4], elbowL: [-20, 0, 0],
        shoulderR: [-26, 0, -4], elbowR: [-30, 0, 0],
        spine: [8, 0, 0], head: [-6, 0, 0],
      },
      tick(c, t) {
        breathe(c, t);
        const k = Math.sin(t * 2.2);
        c.joints.hips.position.y += Math.max(0, k) * 0.012;
        c.joints.shoulderL.rotation.x += k * 0.06;
        c.joints.shoulderR.rotation.x -= k * 0.06;
        P.stairs.position.set(0, 0, -0.02);
      },
    },
    // 3 · Bold: the MIT summer, a laptop on her forearms, typing
    3: {
      side: 'right', gap: 0.06, yaw: -22, props: [P.laptop],
      pose: {
        head: [22, 0, 0],
        shoulderL: [-14, 0, -10], elbowL: [-78, 0, 0],
        shoulderR: [-14, 0, 10], elbowR: [-78, 0, 0],
      },
      tick(c, t) {
        breathe(c, t);
        c.joints.elbowL.rotation.x += Math.sin(t * 14) * 0.02;
        c.joints.elbowR.rotation.x += Math.sin(t * 14 + 2) * 0.02;
        const h = hands(c);
        P.laptop.position.set(h.x, h.y + 0.02, h.z + 0.02);
      },
    },
    // 4 · Rigorous: reading closely, an open book held up at her chest
    4: {
      side: 'right', gap: 0.06, yaw: -24, props: [P.reading],
      pose: {
        head: [24, 0, 0],
        shoulderL: [-30, 0, -14], elbowL: [-96, 0, 0],
        shoulderR: [-30, 0, 14], elbowR: [-96, 0, 0],
      },
      tick(c, t) {
        breathe(c, t);
        c.joints.head.rotation.y += Math.sin(t * 0.7) * 0.08; // reading across the line
        const h = hands(c);
        P.reading.position.set(h.x, h.y + 0.03, h.z + 0.01);
        P.reading.rotation.set(-55 * D, 0, 0);
      },
    },
    // 5 · Complex: traffic at her feet, stop and go; she points at the jam
    5: {
      side: 'right', gap: 0.12, yaw: -18, props: P.cars, fixed: true,
      pose: {
        head: [22, -16, 0],
        shoulderR: [-68, 0, 22], elbowR: [-4, 0, 0],
        shoulderL: [-6, 0, -6], elbowL: [-60, 0, 0],
      },
      tick(c, t) {
        breathe(c, t);
        // a little traffic wave: cars bunch up and spread out as they cross
        P.cars.forEach((car, i) => {
          const u = (t * 0.16 + i * 0.22) % 1;
          const wave = Math.sin(u * Math.PI * 2) * 0.05;
          car.position.set(1.1 - u * 2.2 + wave, 0, 0.45);
          car.rotation.y = Math.PI;
          car.visible = true;
        });
      },
    },
    // 6 · Safe: an umbrella held over her head
    6: {
      side: 'right', gap: 0.08, yaw: -20, props: [P.umbrella],
      pose: {
        shoulderR: [-82, 0, 24], elbowR: [-62, 0, 0],
        shoulderL: [-6, 0, -6], elbowL: [-14, 0, 0],
        head: [-4, -8, 0],
      },
      tick(c, t) {
        breathe(c, t);
        c.root.updateMatrixWorld(true);
        const h = at(c, c.joints.wristR);
        P.umbrella.position.copy(h);
        P.umbrella.rotation.set(0, 0, Math.sin(t * 1.1) * 0.05);
      },
    },
    // 7 · Civic: at a lectern, making the case
    7: {
      side: 'right', gap: 0.08, yaw: -14, props: [P.lectern], fixed: true,
      pose: {
        shoulderR: [-34, 0, 12], elbowR: [-44, 0, 0],
        shoulderL: [-58, 0, 38], elbowL: [-48, 0, 0],
        head: [-4, -10, 0],
      },
      tick(c, t) {
        breathe(c, t);
        const k = Math.sin(t * 1.6);
        c.joints.shoulderL.rotation.x += k * 0.12;
        c.joints.elbowL.rotation.x += k * 0.1;
        c.joints.head.rotation.y += Math.sin(t * 0.8) * 0.08;
        P.lectern.position.set(0, 0, 0.38);
      },
    },
    // 8 · Generous: holding a book out, passing it on
    8: {
      side: 'right', gap: 0.06, yaw: -36, props: [P.gift],
      pose: {
        spine: [6, 0, 0],
        shoulderL: [-66, 0, -10], elbowL: [-18, 0, 0],
        shoulderR: [-66, 0, 10], elbowR: [-18, 0, 0],
        head: [6, 0, 4],
      },
      tick(c, t) {
        breathe(c, t);
        const k = Math.sin(t * 1.4) * 0.04;
        c.joints.shoulderL.rotation.x += k;
        c.joints.shoulderR.rotation.x += k;
        const h = hands(c);
        P.gift.position.set(h.x, h.y + 0.03, h.z + 0.02);
        P.gift.rotation.set(-14 * D, 0, 0);
      },
    },
    // 9 · Builder: tightening something on the 9 with a wrench
    9: {
      side: 'right', gap: 0.02, yaw: -58, props: [P.wrench],
      pose: {
        shoulderR: [-92, 0, 8], elbowR: [-40, 0, 0],
        shoulderL: [-20, 0, -8], elbowL: [-60, 0, 0],
        head: [-6, 0, 0], spine: [4, 0, 0],
      },
      tick(c, t) {
        breathe(c, t);
        const k = Math.sin(t * 3.2);
        c.joints.shoulderR.rotation.x += k * 0.14;
        c.joints.elbowR.rotation.x += k * 0.12;
        c.root.updateMatrixWorld(true);
        const h = at(c, c.joints.wristR);
        P.wrench.position.copy(h);
        P.wrench.rotation.set(-30 * D + k * 0.25, 0, -20 * D);
      },
    },
    // 10 · Patient: the Kodak M38 at her glasses, waiting for the shot
    10: {
      side: 'right', gap: 0.08, yaw: -26, props: [],
      pose: {
        head: [4, 0, 0],
        shoulderL: [-58, 0, -34], elbowL: [-100, 0, 0],
        shoulderR: [-58, 0, 34], elbowR: [-100, 0, 0],
      },
      tick(c, t) {
        breathe(c, t);
        // a shutter press every few seconds
        const click = Math.max(0, Math.sin(t * 2.4) ** 40);
        c.joints.head.rotation.x += click * 0.05;
        c.holdCamera(true);
      },
    },
  };

  return scenes;
}

/** Show only this scene's props (and the camera for frame 10). */
export function showProps(c: Character, scenes: Record<number, Scene>, n: number) {
  for (const s of Object.values(scenes)) for (const p of s.props) p.visible = false;
  for (const p of scenes[n].props) p.visible = true;
  c.camera.visible = n === 10;
}
