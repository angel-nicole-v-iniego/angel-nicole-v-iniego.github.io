/**
 * The browser tab as a progress bar: "▰▰▰▱▱▱▱▱▱▱ 03 · ANVI".
 * Shows how far through the film (or the roll) you are, even from another tab.
 */
const base = document.title;
let last = '';

export function setTitleProgress(done: number | null, total: number, label = ''): void {
  const next =
    done === null ? base : `${'▰'.repeat(Math.max(0, Math.min(total, done)))}${'▱'.repeat(Math.max(0, total - done))} ${label}`.trim();
  if (next === last) return;
  last = next;
  document.title = next;
}

/** Film labels from the caption ("Frame 03: Bold", the contact sheet, the epilogue) → the tab title. */
export function titleForFilmLabel(label: string | null): void {
  if (!label) return setTitleProgress(null, 10);
  const m = /^Frame (\d+)/.exec(label);
  if (m) {
    const n = Number(m[1]);
    return setTitleProgress(Math.min(n, 10), 10, n > 10 ? `${m[1]} · Now · ANVI` : `${m[1]} · ANVI`);
  }
  if (/^Contact sheet/.test(label)) return setTitleProgress(10, 10, 'Contact sheet · ANVI');
  setTitleProgress(10, 10, `${label} · ANVI`);
}
