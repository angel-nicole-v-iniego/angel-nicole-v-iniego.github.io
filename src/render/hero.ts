/**
 * The hero: "ANVI" drawn as hairline strokes (a thin geometric sans, Futura-like),
 * with Angel's character living *between* the letters.
 *
 * Units: cap height = 100, baseline at y = 100. Draw order sets occlusion:
 *   V, I  →  figure  →  A, N
 * so she starts behind the N (its strokes cross her) and walks out in front of the V.
 */

export const HERO = {
  stroke: 1.6,
  /** figure scale: her 200-unit drawing becomes ~57 units, a bit over half the cap height */
  figScale: 0.3,
  /** feet line inside the figure drawing */
  figFeet: 190,
  /** walk path (x of her centre, in hero units) */
  startX: 126, // inside the N
  stopX: 243, // in the gap between V and I
  viewBox: '-4 -6 272 110',
} as const;

const letters = {
  A: 'M0 100 L39 0 L78 100 M12.5 68 H65.5',
  N: 'M94 100 V0 L158 100 V0',
  V: 'M170 0 L205 100 L240 0',
  I: 'M262 0 V100',
};

const letter = (k: keyof typeof letters) =>
  `<g class="hero-letter" data-letter="${k}"><path d="${letters[k]}"/></g>`;

/**
 * Angel, side view facing right, in a 100 × 200 box (feet at y≈190).
 * Faceless, bob haircut, film camera on a strap. Solid white with black
 * "inverted hull" linework, stage-grey trousers, black camera on top.
 * Each moving part is a <g data-part> that the rig rotates about a joint.
 */
export function figureSVG(): string {
  const W = '#fff';
  const K = '#000';
  const G = '#a8a8a8';
  // Flat toon: solid white/grey shapes, separated by black hairline "inverted hull" outlines.
  const limb = (x1: number, y1: number, x2: number, y2: number, fill: string, w: number) =>
    `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${K}" stroke-width="${w + 3.2}" stroke-linecap="round"/>` +
    `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;
  const shoe = `<path d="M43 183 H58 a5 5 0 0 1 0 9.5 H43 Z" fill="${K}" stroke="${W}" stroke-width="1.8"/>`;
  const hand = `<circle cx="50" cy="96" r="4" fill="${W}" stroke="${K}" stroke-width="1.6"/>`;
  const arm = (part: 'armB' | 'armF') =>
    `<g data-part="${part}">${limb(50, 54, 50, 76, W, 7.5)}<g data-part="${part}Lo">${limb(50, 76, 50, 93, W, 6.5)}${hand}</g></g>`;
  const leg = (part: 'legB' | 'legF') =>
    `<g data-part="${part}">${limb(50, 104, 50, 181, G, 12)}${shoe}</g>`;

  return `
<g data-part="body">
  ${arm('armB')}
  ${leg('legB')}
  ${leg('legF')}
  <path d="M39 50 Q50 44 61 50 L64 109 Q50 113 36 109 Z" fill="${W}" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M50 37 V49" stroke="${W}" stroke-width="7"/>
  <g data-part="head">
    <circle cx="52" cy="26" r="14" fill="${W}"/>
    <path d="M37.5 32 C33.5 13 46 7 56 9.5 C64.5 11 68.5 18 67 23.5 L57 21 C53.5 23 51.5 28 51.5 36 L50.5 42.5 C43.5 42.5 39.5 38 37.5 32 Z"
          fill="${K}" stroke="${W}" stroke-width="1.8" stroke-linejoin="round"/>
  </g>
  <path data-part="strap" d="M45 46 Q47 60 55 64" fill="none" stroke="${K}" stroke-width="1.4"/>
  ${arm('armF')}
  <g data-part="camera">
    <rect x="52" y="62" width="15" height="10" rx="1.6" fill="${K}" stroke="${W}" stroke-width="1.5"/>
    <rect x="67" y="63.5" width="4.5" height="7" fill="${K}" stroke="${W}" stroke-width="1.3"/>
    <rect x="54.5" y="59.6" width="4" height="2.4" fill="${K}" stroke="${W}" stroke-width="0.8"/>
    <circle cx="63" cy="64.6" r="1" fill="${W}"/>
  </g>
</g>`;
}

export function heroSVG(): string {
  return `
<svg class="hero-svg" viewBox="${HERO.viewBox}" aria-hidden="true" focusable="false"
     data-start-x="${HERO.startX}" data-stop-x="${HERO.stopX}">
  <defs>
    <clipPath id="hero-clip"><rect x="-10" y="-10" width="290" height="114"/></clipPath>
  </defs>
  <g clip-path="url(#hero-clip)" fill="none" stroke="currentColor" stroke-width="${HERO.stroke}" stroke-linejoin="miter" stroke-miterlimit="12">
    ${letter('V')}${letter('I')}
    <g class="hero-figure" stroke="none"
       transform="translate(${HERO.stopX - 50 * HERO.figScale} ${100 - HERO.figFeet * HERO.figScale}) scale(${HERO.figScale})">
      ${figureSVG()}
    </g>
    ${letter('A')}${letter('N')}
  </g>
</svg>`;
}
