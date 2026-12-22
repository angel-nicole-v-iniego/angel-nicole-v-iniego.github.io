import type { CV, Frame } from '../content/types.ts';
import { esc, inline } from './inline.ts';

/**
 * The ten frames as real, static HTML (indexable, screen-reader friendly, printable).
 * Each is a numeral, its value, and boxes holding passages from Angel's essays.
 * With motion and WebGL the boxes start empty and she walks over them to reveal
 * the words (src/core/Story.ts); otherwise everything is simply there to read.
 */

export const pad = (n: number) => String(n).padStart(2, '0');

const frame = (f: Frame) => `
<section class="frame frame-story" id="frame-${pad(f.n)}" data-frame="${f.n}" data-label="Frame ${pad(f.n)}: ${esc(f.value)}" aria-labelledby="frame-${pad(f.n)}-h">
  <h2 class="visually-hidden" id="frame-${pad(f.n)}-h">Frame ${pad(f.n)}: ${esc(f.value)}</h2>
  <div class="frame-stage" aria-hidden="true">
    <p class="frame-numeral">${f.n}</p>
    <p class="frame-value">${esc(f.value)}</p>
    <p class="frame-hint"><span class="hint-mouse">Walk her over the boxes</span><span class="hint-touch">Tap a box and she’ll walk there</span></p>
  </div>${f.story
    .map(
      (t, i) => `
  <div class="tile tile-${i + 1}">
    <p class="tile-from"><span class="tile-n" aria-hidden="true">${i + 1}</span> ${esc(t.from)}</p>
    <p class="tile-text">${inline(t.text)}</p>
  </div>`,
    )
    .join('')}${
    f.cta ? `\n  <a class="pill frame-cta" href="./${esc(f.cta.href)}">${esc(f.cta.label)} <span aria-hidden="true">→</span></a>` : ''
  }
</section>`;

export function renderFrames(cv: CV): string {
  return cv.frames.map(frame).join('');
}

/** Frame 11 / Now: lives after the stack, in normal flow. */
export function renderEpilogue(cv: CV): string {
  const links = cv.contact.links
    .filter((l) => l.url)
    .map((l) => `<li><a href="${esc(l.url)}" rel="noopener" target="_blank">${esc(l.label)}</a></li>`)
    .join('');
  return `
<section class="frame frame-epilogue" id="frame-11" data-frame="11" data-label="${esc(cv.epilogue.label)}" aria-labelledby="frame-11-h">
  <div class="frame-copy">
    <h2 class="frame-h" id="frame-11-h">${esc(cv.epilogue.label)}</h2>
    <p class="frame-next">${inline(cv.epilogue.line)}</p>
    <ul class="frame-contact">
      <li><a href="mailto:${esc(cv.contact.email)}">${esc(cv.contact.email)}</a></li>
      ${links}
    </ul>
    <a class="pill pill-invert" href="./cv/">Read the full CV</a>
  </div>
</section>`;
}
