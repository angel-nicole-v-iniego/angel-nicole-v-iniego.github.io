import type { CV } from '../content/types.ts';
import { esc, inline } from './inline.ts';

/**
 * The "i" panel: a short bio, how to reach Angel, the keyboard shortcuts and
 * credits. A native <dialog>, so it traps focus, closes on Esc and returns
 * focus to the button that opened it.
 */
export function renderInfo(cv: CV, base = './'): string {
  const links = cv.contact.links
    .filter((l) => l.url)
    .map((l) => `<li><a href="${esc(l.url)}" rel="noopener" target="_blank">${esc(l.label)}<span class="info-handle"> ${esc(l.handle ?? '')}</span></a></li>`)
    .join('');
  const keys: [string, string][] = [
    ['↑ ↓', 'Previous / next frame'],
    ['1 – 9, 0', 'Jump to a frame (0 is Frame 10)'],
    ['Tab', 'Walk her to the next box'],
    ['← →', 'Previous / next photo on The Roll'],
    ['I', 'This panel'],
    ['M', 'Sound on / off'],
    ['Esc', 'Close'],
  ];
  return `
<dialog class="info" id="info" aria-labelledby="info-h">
  <div class="info-inner">
    <header class="info-head">
      <h2 id="info-h" class="wordmark">Info</h2>
      <button class="info-close" type="button" aria-label="Close" data-close>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18 M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>
      </button>
    </header>
    <div class="info-body">${cv.info.body.map((p) => `<p>${inline(p)}</p>`).join('')}</div>
    <section class="info-block" aria-labelledby="info-contact">
      <h3 id="info-contact" class="info-label">Contact</h3>
      <ul class="info-links">
        <li><a href="mailto:${esc(cv.contact.email)}">${esc(cv.contact.email)}</a></li>
        ${links}
        <li><a href="${base}cv/">Full CV</a></li>
      </ul>
    </section>
    <section class="info-block info-keys-block" aria-labelledby="info-keys">
      <h3 id="info-keys" class="info-label">Keyboard</h3>
      <dl class="info-keys">${keys.map(([k, v]) => `<div><dt><kbd>${esc(k)}</kbd></dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </section>
    <p class="info-credits">${inline(cv.info.credits)}</p>
  </div>
</dialog>`;
}
