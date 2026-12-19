/**
 * The receding stack.
 *
 * The hero and the ten frames are "cards" on one sticky stage. Scrolling drives a
 * single continuous number, P: card c is full-bleed when P = c. For a card,
 * t = P − c tells its whole state:
 *
 *   t ≤ −1    waiting below the screen
 *  −1 < t < 0 rising from below as a full-bleed sheet, top edge tilted away
 *   t = 0     full-bleed; if its content is taller than the screen, it pans
 *   0 < t ≤ 1 shrinking into a card that recedes up and back onto the grey
 *   1 < t ≤ 2 sliding from the pile into its cell on the contact sheet
 *   t > 2     resting in its cell
 *
 * After Frame 10 nothing rises, so the grey fills into a contact sheet of
 * frames 00–10 with an empty eleventh cell: "Now, still being shot".
 * The sections are ordinary HTML throughout (readable, focusable, indexable);
 * only their transforms change.
 */

const RECEDE = { scale: 0.42, y: -0.18, rot: 4 }; // y in screen heights, rot in degrees
const RISE_ROT = 6;
const COLS = 4;
const ROWS = 3;

interface Seg { start: number; end: number; kind: 'hold' | 'trans' | 'sheet'; card: number }

const ease = (f: number) => (f < 0.5 ? 4 * f * f * f : 1 - (-2 * f + 2) ** 3 / 2); // cubic in-out
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export class Stack {
  /** current position, see above */
  P = 0;
  onLabel: (label: string | null) => void = () => {};
  onCard: (card: number) => void = () => {};

  readonly cards: HTMLElement[];
  private now: HTMLElement | null;
  private segs: Seg[] = [];
  private overflow: number[] = [];
  private holdStart: number[] = [];
  private sheetStart = 0;
  private total = 0;
  private vw = 0;
  private vh = 0;
  private slot = { s: 0.2, cw: 0, ch: 0, g: 0, oy: 0 };
  private lastLabel: string | null | undefined;
  private lastCard = -1;

  constructor(private root: HTMLElement, private stage: HTMLElement) {
    this.cards = [...stage.querySelectorAll<HTMLElement>(':scope > .hero, :scope > .frame')];
    this.now = stage.querySelector('.stack-now');
    root.classList.add('is-stacked');
    this.cards.forEach((c, i) => {
      c.style.zIndex = String(10 + i);
      c.addEventListener('click', (e) => this.onCardClick(e, i), true);
    });
    this.measure();
  }

  get count() { return this.cards.length; }
  /** page scroll position of the top of the stack */
  get top() { return this.root.getBoundingClientRect().top + window.scrollY; }

  /* ---------------- layout ---------------- */

  measure() {
    this.vw = this.stage.clientWidth;
    this.vh = this.stage.clientHeight;
    const { vw, vh } = this;

    // how far each card's content runs past the bottom of the screen
    // (cards are overflow:clip so focus can never scroll them; measure as a scroller)
    this.overflow = this.cards.map((c) => {
      c.style.setProperty('--pan', '0');
      c.style.overflow = 'hidden';
      const o = Math.max(0, Math.ceil(c.scrollHeight - c.clientHeight));
      c.style.overflow = '';
      return o;
    });

    const trans = vh;
    this.segs = [];
    this.holdStart = [];
    let y = 0;
    this.cards.forEach((_, c) => {
      const hold = c === 0 ? 0.3 * vh : Math.max(0.55 * vh, this.overflow[c] + 0.35 * vh);
      this.holdStart[c] = y;
      this.segs.push({ start: y, end: y + hold, kind: 'hold', card: c });
      y += hold;
      this.segs.push({ start: y, end: y + trans, kind: 'trans', card: c });
      y += trans;
    });
    // the last frame slides into the sheet, then the sheet holds
    this.segs.push({ start: y, end: y + 0.8 * vh, kind: 'trans', card: this.count });
    y += 0.8 * vh;
    this.sheetStart = y;
    this.segs.push({ start: y, end: y + 0.9 * vh, kind: 'sheet', card: this.count + 1 });
    y += 0.9 * vh;
    this.total = y;
    this.root.style.height = `${Math.round(y + vh)}px`;

    // contact sheet: 4 × 3 cells, each a scaled-down screen
    const g = Math.max(8, 0.012 * vw);
    const s = Math.min((0.86 * vw - (COLS - 1) * g) / (COLS * vw), (0.72 * vh - (ROWS - 1) * g) / (ROWS * vh));
    this.slot = { s, cw: s * vw, ch: s * vh, g, oy: 0.025 * vh };
    if (this.now) {
      const p = this.slotXY(this.count);
      Object.assign(this.now.style, {
        width: `${this.slot.cw}px`,
        height: `${this.slot.ch}px`,
        transform: `translate(${p.x - this.slot.cw / 2}px, ${p.y - this.slot.ch / 2}px)`,
      });
    }
  }

  private slotXY(i: number) {
    const { cw, ch, g, oy } = this.slot;
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    return { x: (col - (COLS - 1) / 2) * (cw + g), y: (row - (ROWS - 1) / 2) * (ch + g) + oy };
  }

  /* ---------------- scroll → state ---------------- */

  /** y: scroll offset inside the stack (0 … total) */
  update(scrollY: number) {
    const y = clamp(scrollY - this.top, 0, this.total);
    const seg = this.segs.find((s) => y < s.end) ?? this.segs[this.segs.length - 1];
    const f = seg.end > seg.start ? (y - seg.start) / (seg.end - seg.start) : 1;

    let P: number;
    const pans = this.overflow.map((o, c) => (c < seg.card ? o : 0)); // cards already read stay panned to their end
    if (seg.kind === 'hold') {
      P = seg.card;
      pans[seg.card] = clamp(y - seg.start, 0, this.overflow[seg.card]);
    } else if (seg.kind === 'trans') {
      P = seg.card + ease(f);
      if (seg.card < this.count) pans[seg.card] = this.overflow[seg.card];
    } else {
      P = this.count + 1;
    }
    this.P = P;
    this.render(pans);

    // caption + current card
    const afterStack = scrollY - this.top > this.total + 0.5 * this.vh;
    const card = afterStack ? this.count : Math.min(Math.round(P), this.count);
    let label: string | null;
    if (afterStack) label = 'epilogue';
    else if (P > this.count - 0.5) label = 'Contact sheet · Frames 00–10';
    else label = this.cards[card].dataset.label ?? null;
    if (label !== this.lastLabel) {
      this.lastLabel = label;
      this.onLabel(label);
    }
    if (card !== this.lastCard) {
      this.lastCard = card;
      this.onCard(card);
    }
  }

  private render(pans: number[]) {
    const { vh, P } = this;
    const covering = Number.isInteger(P) && P < this.count; // one card fills the screen
    const sheetVisible = P > this.count - 1;

    for (let c = 0; c < this.count; c++) {
      const el = this.cards[c];
      const t = P - c;
      let x = 0, y = 0, s = 1, rot = 0, rise = 0;

      if (t <= -1) {
        y = vh * 1.02;
      } else if (t < 0) {
        rise = -t; // 1 → 0
        y = rise * vh;
        rot = RISE_ROT * rise;
      } else if (t <= 1) {
        s = lerp(1, RECEDE.scale, t);
        y = lerp(0, RECEDE.y * vh, t);
        rot = lerp(0, RECEDE.rot, t);
      } else {
        const k = Math.min(t - 1, 1);
        const p = this.slotXY(c);
        s = lerp(RECEDE.scale, this.slot.s, k);
        x = lerp(0, p.x, k);
        y = lerp(RECEDE.y * vh, p.y, k);
        rot = lerp(RECEDE.rot, 0, k);
      }

      // (never visibility:hidden: cards off screen or covered must stay focusable by keyboard)
      el.classList.toggle('is-covered', t <= -1 || (covering && t >= 1));
      el.style.transformOrigin = t < 0 ? '50% 100%' : '50% 50%';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotateX(${rot.toFixed(3)}deg) scale(${s.toFixed(4)})`;
      // as a card files itself into the sheet, its content glides back to the numeral
      const pan = (pans[c] ?? 0) * (t > 1 ? 1 - Math.min(t - 1, 1) : 1);
      el.style.setProperty('--pan', String(Math.round(pan)));
      el.style.setProperty('--rise', rise.toFixed(4));
      el.classList.toggle('is-card', t > 0.002);
      el.classList.toggle('is-current', Math.abs(t) < 0.002);
      el.classList.toggle('is-filed', sheetVisible && t >= 1.999);
    }
    if (this.now) this.now.style.opacity = String(clamp((P - (this.count - 1.2)) / 0.8, 0, 1));
  }

  /* ---------------- navigation ---------------- */

  /** scroll positions worth stopping at: each card, the sheet, the epilogue */
  stops(): number[] {
    const top = this.top;
    return [...this.holdStart.map((y) => top + y), top + this.sheetStart, top + this.total + this.vh];
  }

  /** where to scroll to show card c (optionally a point inside it) */
  positionOf(c: number, insideY = 0) {
    if (c >= this.count) return this.top + this.total + this.vh;
    return this.top + this.holdStart[c] + clamp(insideY, 0, this.overflow[c]);
  }

  /** a card's own y for an element inside it, unpanned */
  offsetIn(c: number, el: Element) {
    const card = this.cards[c];
    const pan = Number(card.style.getPropertyValue('--pan')) || 0;
    // rects are affected by the card's transform; only use this on the current card
    return el.getBoundingClientRect().top - card.getBoundingClientRect().top + pan;
  }

  cardOf(el: Element | null) {
    const card = el?.closest<HTMLElement>('.hero, .frame');
    return card ? this.cards.indexOf(card) : -1;
  }

  /** set by the page: how to scroll */
  scrollTo: (y: number, immediate?: boolean) => void = (y) => window.scrollTo(0, y);

  private onCardClick(e: MouseEvent, c: number) {
    // a card in the pile or on the sheet: a click opens that frame
    if (this.cards[c].classList.contains('is-card')) {
      e.preventDefault();
      e.stopPropagation();
      this.scrollTo(this.positionOf(c));
    }
  }
}
