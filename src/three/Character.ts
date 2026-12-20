import {
  BackSide,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Angel as a small 3D figure, built from primitives so it needs no model file.
 *
 * Look: long black hair, black glasses, a black double-breasted coat with
 * peak lapels and two columns of buttons over a white shirt, grey trousers,
 * black shoes. Faceless, like the hero drawing.
 *
 * Style: flat colour in the site's palette only (black, white, one grey), with
 * "inverted hull" outlines in the opposite tone: black parts get a white
 * edge, light parts a black one, so overlapping black shapes (hair over coat,
 * sleeve over chest) still read, exactly as in the 2D hero.
 *
 * Units are metres, she is about 1.7 tall, feet on y = 0, facing +z.
 * Every joint is a Group; poses are joint rotations in degrees.
 */

export const INK = 0x000000;
export const PAPER = 0xffffff;
export const STAGE = 0xa8a8a8;

export const OUTLINE = 0.0075;

const fills = new Map<number, MeshBasicMaterial>();
export const fill = (c: number) => {
  if (!fills.has(c)) fills.set(c, new MeshBasicMaterial({ color: c }));
  return fills.get(c)!;
};

const hulls = new Map<string, MeshBasicMaterial>();
/** Multiplies every outline, so lines keep about the same on-screen width at any size. */
export const outlineScale = { value: 1 };
/** Back faces pushed out along their normals: a constant-width silhouette line. */
const hull = (c: number, w = OUTLINE) => {
  const key = `${c}:${w}`;
  if (!hulls.has(key)) {
    const m = new MeshBasicMaterial({ color: c, side: BackSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.outlineW = { value: w };
      s.uniforms.outlineK = outlineScale;
      s.vertexShader = 'uniform float outlineW;\nuniform float outlineK;\n' + s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed = position + normalize(normal) * outlineW * outlineK;',
      );
    };
    m.customProgramCacheKey = () => `hull-${w}`;
    hulls.set(key, m);
  }
  return hulls.get(key)!;
};

const opposite = (c: number) => (c === INK ? PAPER : INK);

export interface PartOpts {
  at?: [number, number, number];
  rot?: [number, number, number]; // degrees
  scale?: [number, number, number];
  outline?: boolean | number;
}

export const D = Math.PI / 180;

/** A filled mesh plus its outline hull, added to a joint. */
export function part(parent: Object3D, geo: BufferGeometry, color: number, o: PartOpts = {}): Mesh {
  const m = new Mesh(geo, fill(color));
  if (o.at) m.position.set(...o.at);
  if (o.rot) m.rotation.set(o.rot[0] * D, o.rot[1] * D, o.rot[2] * D);
  if (o.scale) m.scale.set(...o.scale);
  if (o.outline !== false) {
    const w = typeof o.outline === 'number' ? o.outline : OUTLINE;
    m.add(new Mesh(geo, hull(opposite(color), w / Math.max(...(o.scale ?? [1, 1, 1])))));
  }
  parent.add(m);
  return m;
}

export function joint(parent: Object3D, name: string, at: [number, number, number]): Group {
  const g = new Group();
  g.name = name;
  g.position.set(...at);
  parent.add(g);
  return g;
}

/** A capsule hanging down from its joint: top cap centred on the joint. */
export const limb = (r: number, len: number) => new CapsuleGeometry(r, len, 6, 14).translate(0, -len / 2, 0);

/** Closed lathe (profile touches the axis at both ends, so the hull works). */
const lathe = (pts: [number, number][], segs = 28) =>
  new LatheGeometry(pts.map(([r, y]) => new Vector2(Math.max(r, 0.0005), y)), segs);

/* ---------- the coat's body: shared profile so details sit on its surface ---------- */

const TORSO: [number, number][] = [
  [0, 0], [0.132, 0.0], [0.138, 0.08], [0.15, 0.2], [0.162, 0.3], [0.17, 0.39],
  [0.168, 0.44], [0.145, 0.48], [0.07, 0.505], [0, 0.51],
];
const TORSO_X = 1.14; // broad, tailored shoulders
const TORSO_Z = 0.64;

const torsoR = (y: number) => {
  for (let i = 1; i < TORSO.length; i++) {
    const [r0, y0] = TORSO[i - 1];
    const [r1, y1] = TORSO[i];
    if (y >= y0 && y <= y1 && y1 > y0) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return 0.13;
};
/** z of the coat's front surface at (x, y) on the torso, plus a lift */
const frontZ = (x: number, y: number, lift = 0.002) => {
  const a = torsoR(y) * TORSO_X;
  const b = torsoR(y) * TORSO_Z;
  return b * Math.sqrt(Math.max(0, 1 - (x * x) / (a * a))) + lift;
};
const onCoat = (x: number, y: number, lift?: number) => new Vector3(x, y, frontZ(x, y, lift));

/** A white line drawn on the coat's surface (lapel edges, seams). */
function seam(parent: Object3D, pts: [number, number][], color = PAPER, r = 0.0032) {
  const curve = new CatmullRomCurve3(pts.map(([x, y]) => onCoat(x, y, 0.004)), false, 'catmullrom', 0.2);
  parent.add(new Mesh(new TubeGeometry(curve, pts.length * 10, r, 5), fill(color)));
}

/** A flat patch that follows the coat's front, between two edges x = ±w(y). */
function patch(parent: Object3D, y0: number, y1: number, w: (t: number) => [number, number], color: number) {
  const rows = 12;
  const cols = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const y = y0 + (y1 - y0) * t;
    const [xl, xr] = w(t);
    for (let k = 0; k <= cols; k++) {
      const v = onCoat(xl + ((xr - xl) * k) / cols, y, 0.003);
      pos.push(v.x, v.y, v.z);
    }
    if (i > 0) {
      for (let k = 0; k < cols; k++) {
        const a = (i - 1) * (cols + 1) + k;
        const b = a + cols + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  parent.add(new Mesh(g, fill(color)));
}

export type Joint =
  | 'hips' | 'spine' | 'neck' | 'head'
  | 'shoulderL' | 'elbowL' | 'wristL' | 'shoulderR' | 'elbowR' | 'wristR'
  | 'thighL' | 'kneeL' | 'ankleL' | 'thighR' | 'kneeR' | 'ankleR';

/** Joint rotations in degrees [x, y, z]; "root" also takes a position offset. */
export type Pose = Partial<Record<Joint, [number, number, number]>> & { lift?: number };

export class Character {
  readonly root = new Group();
  readonly joints = {} as Record<Joint, Group>;
  /** grey contact shadow, flat on the ground */
  readonly shadow: Mesh;
  /** the Kodak M38, hidden until a pose shows it */
  readonly camera: Group;

  constructor() {
    const j = this.joints;
    const root = this.root;
    root.name = 'angel';

    this.shadow = new Mesh(new CircleGeometry(0.3, 40), fill(STAGE));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.set(1, 0.45, 1);
    this.shadow.position.y = 0.001;
    root.add(this.shadow);

    /* hips, legs */
    j.hips = joint(root, 'hips', [0, 0.92, 0]);
    for (const s of [1, -1] as const) {
      const L = s === 1 ? 'L' : 'R';
      const thigh = (j[`thigh${L}`] = joint(j.hips, `thigh${L}`, [s * 0.085, 0, 0]));
      part(thigh, limb(0.07, 0.4), STAGE);
      const knee = (j[`knee${L}`] = joint(thigh, `knee${L}`, [0, -0.42, 0]));
      part(knee, limb(0.058, 0.38), STAGE);
      const ankle = (j[`ankle${L}`] = joint(knee, `ankle${L}`, [0, -0.4, 0]));
      part(ankle, new CapsuleGeometry(0.046, 0.15, 6, 14), INK, { at: [0, -0.062, 0.045], rot: [90, 0, 0], scale: [1, 1, 0.72] });
    }

    /* the coat's skirt hangs from the hips, over the thighs */
    part(j.hips, lathe([[0, -0.4], [0.196, -0.4], [0.192, -0.36], [0.172, -0.2], [0.15, -0.04], [0.138, 0.05], [0, 0.05]]), INK, {
      scale: [1.08, 1, 0.8],
    });

    /* torso: the double-breasted coat */
    j.spine = joint(j.hips, 'spine', [0, 0.02, 0]);
    part(j.spine, lathe(TORSO), INK, { scale: [TORSO_X, 1, TORSO_Z] });
    // white shirt in the V, down to the button stance
    patch(j.spine, 0.215, 0.512, (t) => [-0.064 * t, 0.064 * t], PAPER);
    // peak lapels: outer edge from the collar out to the peak, notch, then down to the V
    for (const s of [1, -1]) {
      seam(j.spine, [[s * 0.062, 0.5], [s * 0.1, 0.43], [s * 0.142, 0.385], [s * 0.112, 0.37], [s * 0.07, 0.3], [s * 0.004, 0.212]]);
    }
    // double-breasted closing line, slightly off centre, down the front
    seam(j.spine, [[0.004, 0.212], [0.012, 0.12], [0.016, 0.02]], PAPER, 0.0026);
    // two columns of three buttons
    for (const x of [-0.052, 0.052]) {
      for (const y of [0.17, 0.11, 0.05]) {
        part(j.spine, new SphereGeometry(0.0095, 10, 8), PAPER, { at: [x, y, frontZ(x, y, 0.004)], outline: false });
      }
    }
    // pocket square on her left breast pocket
    patch(j.spine, 0.33, 0.355, (t) => [0.1 - 0.012 * t, 0.142 - 0.02 * (1 - t)], PAPER);
    seam(j.spine, [[0.094, 0.33], [0.148, 0.33]], PAPER, 0.0022);

    /* arms in coat sleeves, white cuffs, white hands */
    for (const s of [1, -1] as const) {
      const L = s === 1 ? 'L' : 'R';
      const sh = (j[`shoulder${L}`] = joint(j.spine, `shoulder${L}`, [s * 0.205, 0.44, 0]));
      part(sh, new SphereGeometry(0.056, 16, 12), INK, { at: [s * -0.01, -0.005, 0], scale: [1, 0.85, 1] }); // shoulder
      part(sh, limb(0.054, 0.26), INK);
      const el = (j[`elbow${L}`] = joint(sh, `elbow${L}`, [0, -0.28, 0]));
      part(el, limb(0.049, 0.22), INK);
      const wr = (j[`wrist${L}`] = joint(el, `wrist${L}`, [0, -0.255, 0]));
      part(wr, new CylinderGeometry(0.036, 0.036, 0.02, 20), PAPER, { at: [0, 0.004, 0], outline: false });
      part(wr, new SphereGeometry(0.036, 16, 12), PAPER, { at: [0, -0.04, 0], scale: [0.8, 1.2, 0.62] });
    }

    /* neck, head, hair, glasses */
    j.neck = joint(j.spine, 'neck', [0, 0.49, 0]);
    part(j.neck, new CylinderGeometry(0.033, 0.038, 0.08, 16), PAPER, { at: [0, 0.03, 0] });
    j.head = joint(j.neck, 'head', [0, 0.065, 0]);
    const H = j.head;
    part(H, new SphereGeometry(0.105, 48, 32), PAPER, { at: [0, 0.105, 0.005], scale: [0.92, 1.14, 1] });
    // hair: a cap that frames the face, a long fall down the back, two locks over the shoulders
    part(H, new SphereGeometry(0.122, 48, 32), INK, { at: [0, 0.134, -0.024], scale: [1.08, 1.04, 1] });
    part(H, new CapsuleGeometry(0.1, 0.36, 8, 20), INK, { at: [0, -0.08, -0.06], scale: [1.36, 1, 0.52] });
    for (const s of [1, -1]) {
      part(H, new CapsuleGeometry(0.04, 0.25, 10, 20), INK, { at: [s * 0.104, -0.02, 0.006], rot: [0, 0, s * -5], scale: [1, 1, 0.7] });
    }
    // glasses: two round rims, a bridge, temples back to the ears
    const glasses = new Group();
    glasses.position.set(0, 0.1, 0);
    H.add(glasses);
    for (const s of [1, -1]) {
      part(glasses, new TorusGeometry(0.028, 0.0045, 8, 28), INK, { at: [s * 0.037, 0.012, 0.106], outline: false });
      const temple = new CatmullRomCurve3([new Vector3(s * 0.065, 0.015, 0.1), new Vector3(s * 0.1, 0.01, 0.05), new Vector3(s * 0.104, 0.0, -0.01)]);
      glasses.add(new Mesh(new TubeGeometry(temple, 12, 0.0035, 5), fill(INK)));
    }
    part(glasses, new CylinderGeometry(0.0035, 0.0035, 0.022, 6), INK, { at: [0, 0.016, 0.113], rot: [0, 0, 90], outline: false });

    /* the Kodak M38 (shown by poses that need it) */
    this.camera = new Group();
    this.camera.name = 'kodak-m38';
    part(this.camera, new RoundedBoxGeometry(0.115, 0.062, 0.038, 3, 0.008), INK);
    part(this.camera, new CylinderGeometry(0.019, 0.021, 0.022, 20), STAGE, { at: [0.018, 0, 0.028], rot: [90, 0, 0] });
    part(this.camera, new RoundedBoxGeometry(0.03, 0.018, 0.03, 2, 0.004), INK, { at: [-0.035, 0.038, 0] });
    this.camera.visible = false;
    root.add(this.camera);

    this.rest = this.capture();
  }

  private rest: Record<string, [number, number, number]>;
  private capture() {
    const out: Record<string, [number, number, number]> = {};
    for (const [k, g] of Object.entries(this.joints)) out[k] = [g.rotation.x / D, g.rotation.y / D, g.rotation.z / D];
    return out;
  }

  /** Set every joint: those the pose leaves out go back to rest. */
  pose(p: Pose) {
    for (const [k, g] of Object.entries(this.joints) as [Joint, Group][]) {
      const r = p[k] ?? this.rest[k];
      g.rotation.set(r[0] * D, r[1] * D, r[2] * D);
    }
    this.joints.hips.position.y = 0.92 + (p.lift ?? 0);
  }

  /** Put the camera in her hands (between the wrists), or put it away. */
  holdCamera(on: boolean) {
    this.camera.visible = on;
    if (!on) return;
    this.root.updateMatrixWorld(true);
    const a = new Vector3(0, -0.05, 0).applyMatrix4(this.joints.wristL.matrixWorld);
    const b = new Vector3(0, -0.05, 0).applyMatrix4(this.joints.wristR.matrixWorld);
    const mid = a.add(b).multiplyScalar(0.5);
    this.root.worldToLocal(mid);
    this.camera.position.copy(mid);
    this.camera.rotation.set(0, 0, 0);
  }

  dispose() {
    this.root.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (o.material as Material).dispose();
      }
    });
  }
}

/** A few poses to start with. Angles in degrees; negative x swings a limb forward. */
export const POSES = {
  stand: {
    shoulderL: [0, 0, 6], shoulderR: [0, 0, -6], elbowL: [-8, 0, 0], elbowR: [-8, 0, 0],
  },
  shoot: {
    // camera up to her glasses: both arms forward and up, elbows folded in
    head: [4, 0, 0],
    shoulderL: [-58, 0, -34], elbowL: [-100, 0, 0], wristL: [0, 0, 0],
    shoulderR: [-58, 0, 34], elbowR: [-100, 0, 0], wristR: [0, 0, 0],
  },
  wave: {
    shoulderR: [0, 0, -8], elbowR: [-8, 0, 0],
    shoulderL: [-20, 0, 140], elbowL: [0, 0, 38], head: [0, -10, 4],
  },
} satisfies Record<string, Pose>;
