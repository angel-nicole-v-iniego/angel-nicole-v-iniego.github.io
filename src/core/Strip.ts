/**
 * The Roll's film strip: a loupe. The frame under the centre line is full size;
 * neighbours shrink and fade with distance. `pos` is a continuous frame index, so
 * dragging, wheeling and easing all share one number.
 *
 *   d = i − pos,  a = min(|d|, 1)
 *   scale(d) = 1 − (1 − SMALL)·a
 *   x(d)     = d·(SMALL·W + GAP) + sign(d)·a·(1 − SMALL)·W/2
 * so adjacent frames always sit exactly GAP apart, at any pos.
 */

const SMALL = 0.56;
const EASE = 0.14;

export class Strip {
  pos = 0;
  target = 0;
  onChange: (i: number) => void = () => {};
  onOpen: (i: number) => void = () => {};

  private frames: HTMLElement[];
  private W = 0;
  private gap = 0;
  private raf = 0;
  private current = -1;
  private wheelTimer = 0;
  private drag: { x: number; pos: number; t: number; vx: number; moved: boolean } | null = null;
  private dragEndedAt = -1e9;
  private readonly instant = !document.documentElement.classList.contains('motion');

  constructor(private viewport: HTMLElement) {
    this.frames = [...viewport.querySelectorAll<HTMLElement>('.roll-frame')];
    viewport.closest('.roll')!.classList.add('is-live');
    this.measure();
    addEventListener('resize', () => { this.measure(); this.render(); });
    viewport.addEventListener('wheel', this.onWheel, { passive: false });
    viewport.addEventListener('pointerdown', this.onDown);
    viewport.addEventListener('click', this.onClick, true);
    // keyboard focus moves the strip to the focused frame
    viewport.addEventListener('focusin', (e) => {
      const i = this.indexOf(e.target as Element);
      if (i >= 0) this.go(i);
    });
    this.render();
  }

  get count() { return this.frames.length; }
  get index() { return Math.round(this.target); }

  go(i: number) {
    this.target = Math.max(0, Math.min(this.count - 1, i));
    this.kick();
  }
  step(by: number) { this.go(this.index + by); }

  private measure() {
    this.W = this.frames[0]?.offsetWidth ?? 0;
    this.gap = Math.max(14, this.W * 0.035);
  }

  private indexOf(el: Element) {
    const f = el.closest<HTMLElement>('.roll-frame');
    return f ? Number(f.dataset.index) : -1;
  }

  private kick() {
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  private tick = () => {
    this.raf = 0;
    const diff = this.target - this.pos;
    this.pos = this.instant || Math.abs(diff) < 0.0005 ? this.target : this.pos + diff * EASE;
    this.render();
    if (this.pos !== this.target) this.kick();
  };

  private render() {
    const { W, gap } = this;
    for (let i = 0; i < this.frames.length; i++) {
      const d = i - this.pos;
      const a = Math.min(Math.abs(d), 1);
      const s = 1 - (1 - SMALL) * a;
      const x = d * (SMALL * W + gap) + Math.sign(d) * a * (1 - SMALL) * (W / 2);
      const far = Math.max(0, Math.abs(d) - 2.5);
      const el = this.frames[i];
      el.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) scale(${s.toFixed(4)})`;
      el.style.opacity = String(Math.max(0, 1 - 0.5 * a - 0.35 * far));
      el.style.setProperty('--focus', (1 - Math.min(Math.abs(d) * 2, 1)).toFixed(3));
      el.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
      el.toggleAttribute('data-active', Math.abs(d) < 0.5);
    }
    const now = Math.round(this.pos);
    if (now !== this.current) {
      this.current = now;
      this.onChange(now);
    }
  }

  private onWheel = (e: WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!delta) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? this.W : 1;
    this.target = Math.max(0, Math.min(this.count - 1, this.target + (delta * unit) / (this.W * 0.9)));
    this.kick();
    // settle on a frame in the direction of travel: one notch is enough to advance
    const dir = Math.sign(delta);
    clearTimeout(this.wheelTimer);
    this.wheelTimer = window.setTimeout(
      () => this.go(dir > 0 ? Math.ceil(this.target - 0.01) : Math.floor(this.target + 0.01)),
      140,
    );
  };

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.drag = { x: e.clientX, pos: this.pos, t: performance.now(), vx: 0, moved: false };
    this.viewport.setPointerCapture(e.pointerId);
    this.viewport.classList.add('is-dragging');
    this.viewport.addEventListener('pointermove', this.onMove);
    this.viewport.addEventListener('pointerup', this.onUp, { once: true });
    this.viewport.addEventListener('pointercancel', this.onUp, { once: true });
  };

  private onMove = (e: PointerEvent) => {
    const g = this.drag;
    if (!g) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 6) g.moved = true;
    const now = performance.now();
    const p = g.pos - dx / (SMALL * this.W + this.gap + (1 - SMALL) * this.W / 2);
    const dt = Math.max(1, now - g.t);
    g.vx = 0.8 * g.vx + 0.2 * ((p - this.pos) / dt) * 1000; // frames per second
    g.t = now;
    // a little resistance past either end
    const lo = 0, hi = this.count - 1;
    this.pos = this.target = p < lo ? lo + (p - lo) * 0.3 : p > hi ? hi + (p - hi) * 0.3 : p;
    this.render();
  };

  private onUp = (e: PointerEvent) => {
    const g = this.drag;
    this.drag = null;
    this.viewport.releasePointerCapture?.(e.pointerId);
    this.viewport.classList.remove('is-dragging');
    this.viewport.removeEventListener('pointermove', this.onMove);
    if (!g) return;
    if (g.moved) this.dragEndedAt = performance.now();
    // a flick carries on by its momentum, then settles on a frame
    this.go(Math.round(this.pos + Math.max(-3, Math.min(3, g.vx * 0.18))));
  };

  private onClick = (e: MouseEvent) => {
    // the click that ends a drag is not a tap (touch swipes may send none at all)
    if (performance.now() - this.dragEndedAt < 250) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const i = this.indexOf(e.target as Element);
    if (i < 0) return;
    e.preventDefault();
    if (i === this.index && Math.abs(this.pos - i) < 0.1) this.onOpen(i);
    else this.go(i);
  };
}
