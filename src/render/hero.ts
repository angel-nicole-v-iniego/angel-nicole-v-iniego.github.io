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
 * Faceless, with round glasses and long hair down her back; a black
 * double-breasted coat to mid-thigh over a white shirt, grey trousers, black
 * shoes, and her Kodak M38 on a strap. Same look as the 3D character.
 * Linework flips with the fill: black shapes get a white edge, light ones a
 * black edge, so black hair still reads over the black coat.
 * Each moving part is a <g data-part> that the rig rotates about a joint
 * (shoulder 50,54 · elbow 50,76 · hip 50,104 · neck 51,40).
 */
export function figureSVG(): string {
  const W = '#fff';
  const K = '#000';
  const G = '#a8a8a8';
  const edge = (fill: string) => (fill === K ? W : K);
  const limb = (x1: number, y1: number, x2: number, y2: number, fill: string, w: number) =>
    `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${edge(fill)}" stroke-width="${w + 3.2}" stroke-linecap="round"/>` +
    `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;
  const shoe = `<path d="M43 183 H58 a5 5 0 0 1 0 9.5 H43 Z" fill="${K}" stroke="${W}" stroke-width="1.8"/>`;
  const hand = `<circle cx="50" cy="96" r="4" fill="${W}" stroke="${K}" stroke-width="1.6"/>`;
  // coat sleeve to the wrist, white shirt cuff, white hand
  const arm = (part: 'armB' | 'armF') =>
    `<g data-part="${part}">${limb(50, 54, 50, 76, K, 8)}<g data-part="${part}Lo">${limb(50, 76, 50, 91, K, 7)}` +
    `<path d="M46.6 92 H53.4" stroke="${W}" stroke-width="2.2"/>${hand}</g></g>`;
  const leg = (part: 'legB' | 'legF') =>
    `<g data-part="${part}">${limb(50, 104, 50, 181, G, 12)}${shoe}</g>`;

  return `
<g data-part="body">
  ${arm('armB')}
  ${leg('legB')}
  ${leg('legF')}
  <path d="M51 36 V49" stroke="${W}" stroke-width="6.5"/>
  <!-- the coat: broad shoulders, nipped waist, flared skirt to mid-thigh -->
  <path d="M38 50 Q49 43 61 48 L64 63 L61.5 98 L67 141 Q50 145 32.5 141 L36.5 98 L37 62 Z"
        fill="${K}" stroke="${W}" stroke-width="1.8" stroke-linejoin="round"/>
  <!-- white shirt in the V, peak lapel, the double-breasted button rows -->
  <path d="M55.5 46.5 L61.5 48.3 L60 59 Z" fill="${W}"/>
  <path d="M55.5 46.5 L59 53.5 L63.2 52.5 L60.4 58.6 L63.4 73" fill="none" stroke="${W}" stroke-width="1.3" stroke-linejoin="round"/>
  <g fill="${W}"><circle cx="59.6" cy="80" r="1.35"/><circle cx="59.4" cy="88" r="1.35"/><circle cx="59.3" cy="96" r="1.35"/></g>
  <path d="M37 99 Q49 101.5 61.5 99" fill="none" stroke="${W}" stroke-width="0.9" opacity=".55"/>
  <g data-part="head">
    <circle cx="52" cy="26" r="14" fill="${W}"/>
    <!-- long hair: crown, a side-swept fringe, and a fall down her back past the shoulder blades -->
    <path d="M62.5 15.5 C58 7.5 42 6.5 37.5 17 C35 25 35.5 35 35.5 45 C34.5 60 34.5 74 37.5 88 L45.5 87.5 C44.5 73 44.5 57 46 45 C47 38 48.3 33.5 49.2 29.5 C50.5 22.5 55 18 62.5 15.5 Z"
          fill="${K}" stroke="${W}" stroke-width="1.8" stroke-linejoin="round"/>
    <!-- round glasses: the near lens and its temple back to the ear -->
    <circle cx="61.6" cy="25.6" r="3.4" fill="${W}" stroke="${K}" stroke-width="1.5"/>
    <path d="M58.2 25.2 L48.5 24.2" stroke="${K}" stroke-width="1.3"/>
  </g>
  <path data-part="strap" d="M45 46 Q47 60 55 64" fill="none" stroke="${W}" stroke-width="1.1"/>
  ${arm('armF')}
  <g data-part="camera">
    <rect x="52" y="62" width="15" height="10" rx="1.6" fill="${K}" stroke="${W}" stroke-width="1.5"/>
    <rect x="67" y="63.5" width="4.5" height="7" fill="${G}" stroke="${W}" stroke-width="1.3"/>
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
