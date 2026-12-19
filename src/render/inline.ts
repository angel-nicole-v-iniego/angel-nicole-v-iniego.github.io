/** Shared, dependency-free string helpers used at build time (vite.config) and at runtime. */

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const isFill = (s: string | undefined): boolean => !!s && s.includes('[FILL');

/**
 * Tiny inline markup: **bold**, *italic*, and [FILL: …] placeholders,
 * which render as a visible dashed tag so nothing unfinished ships unnoticed.
 */
export function inline(s: string | undefined): string {
  if (!s) return '';
  return esc(s)
    .replace(/\[FILL:?\s*([^\]]*)\]/g, '<mark class="fill" title="Placeholder: edit content/cv.json">$1</mark>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

/** Same as inline() but strips all markup, for <title>, meta and aria text. */
export const plain = (s: string): string =>
  s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1');
