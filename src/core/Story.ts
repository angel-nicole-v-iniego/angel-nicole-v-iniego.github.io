/**
 * The boxes of one frame. A box is empty until Angel steps on it; then its
 * paragraph appears word by word, spreading outward from where she stands, and
 * stays. The text is ordinary HTML all along (screen readers and search engines
 * always have it): only its visibility changes, and only under `html.story`.
 */

const SPREAD = 0.95; // px of paragraph uncovered per ms
const WORD_MS = 500;

export interface Tile {
  el: HTMLElement;
  open: boolean;
  /** when it finished opening, so she can step aside once there is something to read */
  readyAt: number;
}

export class Story {
  readonly tiles: Tile[];
  onOpen: () => void = () => {};

  constructor(readonly card: HTMLElement) {
    this.tiles = [...card.querySelectorAll<HTMLElement>('.tile')].map((el) => ({ el, open: false, readyAt: 0 }));
    for (const t of this.tiles) t.el.tabIndex = 0; // keyboard: focusing a box walks her to it
  }

  /** She is standing at (x, y), in client pixels: press the box under her feet, opening it if it was empty. */
  step(x: number, y: number, rects: DOMRect[]) {
    this.tiles.forEach((t, i) => {
      const r = rects[i];
      const on = x > r.left && x < r.right && y > r.top && y < r.bottom;
      if (on !== t.el.classList.contains('is-stepped')) t.el.classList.toggle('is-stepped', on);
      if (on && !t.open) this.open(t, x, y);
    });
  }

  private open(t: Tile, x: number, y: number) {
    t.open = true;
    if (!document.documentElement.classList.contains('story')) return; // everything is already showing
    const p = t.el.querySelector<HTMLElement>('.tile-text')!;
    const words = wrapWords(p);
    // read every position first, then write, so the browser lays out once
    const delays = words.map((w) => {
      const r = w.getBoundingClientRect();
      return Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y) / SPREAD;
    });
    words.forEach((w, i) => w.style.setProperty('--d', `${Math.round(delays[i])}ms`));
    t.el.classList.add('is-open', 'is-opening');
    const total = Math.max(0, ...delays) + WORD_MS;
    t.readyAt = performance.now() + total;
    setTimeout(() => {
      t.el.classList.remove('is-opening');
      p.replaceChildren(...unwrapped.get(p)!); // back to plain text
    }, total + 60);
    document.documentElement.classList.add('has-walked');
    this.onOpen();
  }
}

const unwrapped = new WeakMap<HTMLElement, Node[]>();

/** Put each word in a span for the reveal, keeping the original nodes to restore afterwards. */
function wrapWords(p: HTMLElement): HTMLElement[] {
  unwrapped.set(p, [...p.cloneNode(true).childNodes]);
  const words: HTMLElement[] = [];
  const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    const bits = text.data.split(/(\s+)/).map((bit) => {
      if (!bit.trim()) return bit;
      const w = document.createElement('span');
      w.className = 'w';
      w.textContent = bit;
      words.push(w);
      return w;
    });
    text.replaceWith(...bits);
  }
  return words;
}
