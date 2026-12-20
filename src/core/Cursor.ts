/**
 * A custom cursor for mouse and trackpad: a small dot that eases after the
 * pointer and opens into a ring over anything pressable, with an optional word
 * ("Drag", "View", "Open") from the nearest [data-cursor]. Decorative only:
 * touch screens, reduced motion and keyboard users keep the system's own.
 */
export function initCursor({ onHover, word: wordFor }: { onHover?: () => void; word?: (el: Element) => string | null } = {}): void {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || calm) return;

  const el = document.createElement('div');
  el.className = 'cursor';
  el.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'cursor-label';
  el.append(label);
  document.body.append(el);
  document.documentElement.classList.add('has-cursor');

  let x = innerWidth / 2;
  let y = innerHeight / 2;
  let cx = x;
  let cy = y;
  let seen = false;
  let hot: Element | null = null;

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX;
    y = e.clientY;
    if (!seen) {
      seen = true;
      cx = x;
      cy = y;
      el.classList.add('is-visible');
    }
    const t = e.target as Element;
    const special = wordFor?.(t) ?? null;
    const target = special !== null ? t : t.closest('[data-cursor], a, button, [role="button"], label, summary');
    if (target !== hot) {
      hot = target;
      const word = special ?? target?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? '';
      label.textContent = word;
      el.classList.toggle('is-hot', !!target);
      el.classList.toggle('has-label', !!word);
      if (target && onHover && !word) onHover();
    }
  }, { passive: true });
  addEventListener('pointerdown', () => el.classList.add('is-down'));
  addEventListener('pointerup', () => el.classList.remove('is-down'));
  document.addEventListener('pointerleave', () => { el.classList.remove('is-visible'); seen = false; });
  // the keyboard takes over: hide the dot until the mouse moves again
  addEventListener('keydown', () => { el.classList.remove('is-visible'); seen = false; });

  const loop = () => {
    cx += (x - cx) * 0.28;
    cy += (y - cy) * 0.28;
    el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
