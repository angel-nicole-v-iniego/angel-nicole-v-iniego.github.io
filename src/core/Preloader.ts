
/**
 * Film-counter preloader: 00 → 36, driven by real asset progress.
 *
 * The counter shows min(time progress, asset progress), so it never runs ahead of
 * what has actually loaded, and never sprints faster than a film advance feels.
 * Hard cap: whatever is still loading at MAX_MS is left to finish in the background.
 * Later steps register their own assets (GLBs, first photos) with `track()`.
 */

const LAST = 36;
const MIN_MS = 1500; // first visit: long enough to read as a counter
const MIN_MS_REPEAT = 450; // same session, second visit
const MAX_MS = 2500;

export class Preloader {
  private total = 0;
  private done = 0;
  private start = performance.now();
  private minMs: number;
  private el: HTMLElement;
  private count: HTMLElement;

  constructor(root: HTMLElement) {
    this.el = root;
    this.count = root.querySelector('.preloader-count')!;
    const seen = sessionStorage.getItem('anvi:seen') === '1';
    this.minMs = seen ? MIN_MS_REPEAT : MIN_MS;
    sessionStorage.setItem('anvi:seen', '1');
  }

  track<T>(p: Promise<T>): Promise<T> {
    this.total++;
    const tick = () => { this.done++; };
    p.then(tick, tick);
    return p;
  }

  /** Resolves when the counter reads 36 (or the cap is hit). */
  run(): Promise<void> {
    return new Promise((resolve) => {
      let shown = -1;
      const frame = () => {
        const t = performance.now() - this.start;
        const timeP = Math.min(1, t / this.minMs);
        const assetP = this.total ? this.done / this.total : 1;
        const p = t >= MAX_MS ? 1 : Math.min(timeP, assetP);
        // ease the time axis so the counter settles into 36 like a wound film
        const n = Math.round(LAST * (1 - Math.pow(1 - p, 2.2)));
        if (n !== shown) {
          shown = n;
          this.count.textContent = String(n).padStart(2, '0');
        }
        if (p >= 1) resolve();
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  /** Vertical mask wipe: the numerals leave upward; the caller brings ANVI in from below. */
  exit(tl: gsap.core.Timeline, at = 0): void {
    tl.to(this.count, { yPercent: -105, duration: 0.7, ease: 'power4.inOut' }, at)
      .set(this.el, { autoAlpha: 0 }, at + 0.7)
      .add(() => this.el.remove(), at + 0.75);
  }
}
