/**
 * Bottom-centre caption: "Scroll to discover" on the hero, then the current
 * frame's label ("Frame 05: Complex"). With motion the stack engine drives it
 * through the returned setter; without, an IntersectionObserver picks the
 * section in the middle of the screen.
 */
export function createCaption(): (label: string | null) => void {
  const text = document.querySelector<HTMLElement>('.ui-caption-text');
  if (!text) return () => {};
  const initial = text.textContent ?? '';
  let timer = 0;

  return (label) => {
    const next = label ?? initial;
    if (text.dataset.next === next) return;
    text.dataset.next = next;
    text.classList.add('is-swapping');
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      text.textContent = next;
      text.classList.remove('is-swapping');
    }, 180);
  };
}

export function observeCaption(set: (label: string | null) => void): void {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) set((e.target as HTMLElement).dataset.label ?? null);
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  document.querySelectorAll('.hero, .frame').forEach((el) => io.observe(el));
}
