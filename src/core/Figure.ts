import gsap from 'gsap';
import { HERO } from '../render/hero.ts';

/**
 * A tiny 2D rig for the SVG character. Angles are degrees in the figure's own
 * units; negative = swing forward (she faces right). Rotations are written as
 * `rotate(a cx cy)` attributes so nested joints (shoulder → elbow) compose correctly.
 *
 * The hero keeps this flat drawing; the ten frames use the 3D figure in src/three/.
 */

const J = {
  shoulder: [50, 54],
  elbow: [50, 76],
  hip: [50, 104],
  neck: [51, 40],
} as const;

const LEG_SWING = 28;
const ARM_SWING = 18;
/** hero units travelled per half gait cycle: 2 · leg length · scale · sin(swing) */
const STEP = 2 * 78 * HERO.figScale * Math.sin((LEG_SWING * Math.PI) / 180);

export interface FigureState {
  x: number; // centre, hero units
  amp: number; // 0 = standing, 1 = full walk
  raise: number; // 0 = camera at chest, 1 = camera at eye
  breathe: number; // -1..1
  opacity: number;
}

export class Figure {
  readonly state: FigureState;
  private root: SVGGElement;
  private p: Record<string, SVGGElement>;
  private strap: SVGPathElement;
  private startX: number;

  constructor(root: SVGGElement, x: number) {
    this.root = root;
    this.startX = x;
    const q = (n: string) => root.querySelector<SVGGElement>(`[data-part="${n}"]`)!;
    this.p = Object.fromEntries(
      ['body', 'armB', 'armBLo', 'armF', 'armFLo', 'legB', 'legF', 'head', 'camera'].map((n) => [n, q(n)]),
    );
    this.strap = root.querySelector<SVGPathElement>('[data-part="strap"]')!;
    this.state = { x, amp: 0, raise: 0, breathe: 0, opacity: 1 };
    this.render();
  }

  render = (): void => {
    const s = this.state;
    const phase = ((s.x - this.startX) / STEP) * Math.PI;
    const sw = Math.sin(phase) * s.amp;
    const r = s.raise;
    const lerp = (a: number, b: number) => a + (b - a) * r;
    const rot = (el: SVGGElement, a: number, [cx, cy]: readonly number[]) =>
      el.setAttribute('transform', `rotate(${a.toFixed(2)} ${cx} ${cy})`);

    // whole figure: position, feet on the baseline
    const k = HERO.figScale;
    this.root.setAttribute(
      'transform',
      `translate(${(s.x - 50 * k).toFixed(2)} ${(100 - HERO.figFeet * k).toFixed(2)}) scale(${k})`,
    );
    this.root.style.opacity = String(s.opacity);

    // body bobs down when the legs are apart, and breathes when still
    const bob = Math.abs(sw) * 2.2 + s.breathe * 0.5;
    this.p.body.setAttribute('transform', `translate(0 ${bob.toFixed(2)})`);

    rot(this.p.legF, -sw * LEG_SWING, J.hip);
    rot(this.p.legB, sw * LEG_SWING, J.hip);

    // arms swing against the legs; raising brings the camera to her eye
    rot(this.p.armF, lerp(sw * ARM_SWING, -95), J.shoulder);
    rot(this.p.armFLo, lerp(-8 * s.amp, -75), J.elbow);
    rot(this.p.armB, lerp(-sw * ARM_SWING, -78), J.shoulder);
    rot(this.p.armBLo, lerp(-8 * s.amp, -88), J.elbow);
    rot(this.p.head, lerp(0, 5), J.neck);

    const cx = 6 * r;
    const cy = -35 * r;
    this.p.camera.setAttribute('transform', `translate(${cx.toFixed(2)} ${cy.toFixed(2)})`);
    this.strap.setAttribute('d', `M45 46 Q${47 + cx * 0.3} ${60 + cy * 0.6} ${55 + cx} ${64 + cy}`);
  };

  /** Walk to x, easing in and out of the gait. Returns the tween timeline. */
  walkTo(x: number, duration: number): gsap.core.Timeline {
    const s = this.state;
    return gsap
      .timeline({ onUpdate: this.render })
      .to(s, { x, duration, ease: 'sine.inOut' }, 0)
      .to(s, { amp: 1, duration: duration * 0.18, ease: 'power2.out' }, 0)
      .to(s, { amp: 0, duration: duration * 0.22, ease: 'power2.inOut' }, duration * 0.78);
  }

  raiseCamera(duration = 0.75): gsap.core.Tween {
    return gsap.to(this.state, { raise: 1, duration, ease: 'power3.inOut', onUpdate: this.render });
  }

  breathe(): gsap.core.Tween {
    return gsap.fromTo(
      this.state,
      { breathe: -1 },
      { breathe: 1, duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, onUpdate: this.render },
    );
  }
}
