import type { CV, Frame } from '../content/types.ts';
import { esc, inline } from './inline.ts';

/**
 * The ten frames as real, static HTML (indexable, screen-reader friendly, printable).
 * Step 3's stack engine animates these same sections; with reduced motion or no
 * WebGL they simply stay like this.
 */

export const pad = (n: number) => String(n).padStart(2, '0');

const frame = (f: Frame) => `
<section class="frame" id="frame-${pad(f.n)}" data-frame="${f.n}" data-label="Frame ${pad(f.n)}: ${esc(f.value)}" aria-labelledby="frame-${pad(f.n)}-h">
  <div class="frame-stage" aria-hidden="true">
    <p class="frame-numeral">${f.n}</p>
    <p class="frame-value">${esc(f.value)}</p>
  </div>
  <div class="frame-copy">
    <h2 class="frame-h" id="frame-${pad(f.n)}-h">Frame ${pad(f.n)}: ${esc(f.value)}<span class="frame-stage-name"> · ${esc(f.stage)}</span></h2>
    <p class="frame-voice">${inline(f.voice)}</p>
    <ul class="frame-facts">${f.facts.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>${
      f.cta ? `\n    <a class="pill frame-cta" href="./${esc(f.cta.href)}">${esc(f.cta.label)} <span aria-hidden="true">→</span></a>` : ''
    }
  </div>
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
