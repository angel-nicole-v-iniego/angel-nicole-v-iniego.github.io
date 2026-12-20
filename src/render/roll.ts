import type { Roll, RollGenerated, RollPhoto } from '../content/types.ts';
import { esc, inline, isFill } from './inline.ts';
import { pad } from './frames.ts';

/**
 * The Roll, as static HTML: an ordered list of film frames. Without JS it is a
 * horizontally scrolling, snap-aligned strip; roll.ts upgrades it to the
 * draggable loupe strip and the lightbox.
 */

const srcset = (id: string, widths: number[], ext: string) =>
  widths.map((w) => `img/${id}-${w}.${ext} ${w}w`).join(', ');

/** "title · year · stock · camera", leaving out anything missing or unfilled */
export const captionText = (p: RollPhoto) =>
  [p.title, p.year, p.stock, p.camera].filter((x): x is string => !!x && !isFill(x)).join(' · ');

const frame = (p: RollPhoto, i: number, roll: Roll, gen: RollGenerated) => {
  const n = i + 1;
  const sizes = '(max-aspect-ratio: 1/1) 92vw, 106vh';
  const caption = captionText(p);
  const mid = gen.widths[1] ?? gen.widths[0];
  return `
<li class="roll-frame" data-index="${i}">
  <figure>
    <div class="roll-cell">
      <div class="roll-edge roll-edge-top" aria-hidden="true"><span>${esc(roll.rebate)}</span><span>${n}</span></div>
      <button class="roll-photo" type="button" data-open="${i}" aria-label="Open frame ${pad(n)} full screen"
              style="background-image: url(${gen.photos[p.id]?.placeholder ?? ''})">
        <picture>
          <source type="image/avif" srcset="${srcset(p.id, gen.widths, 'avif')}" sizes="${sizes}">
          <source type="image/webp" srcset="${srcset(p.id, gen.widths, 'webp')}" sizes="${sizes}">
          <img src="img/${p.id}-${mid}.jpg" width="${p.width}" height="${p.height}" alt="${esc(p.alt)}"${p.height > p.width ? ' data-portrait' : ''}
               loading="${i < 3 ? 'eager' : 'lazy'}"${i === 0 ? ' fetchpriority="high"' : ''} decoding="async" draggable="false">
        </picture>
      </button>
      <div class="roll-edge roll-edge-bottom" aria-hidden="true"><span>▸ ${n}</span><span>${n}A</span><span>${esc(roll.rebate)} · ${pad(n)}</span></div>
    </div>
    <figcaption class="roll-caption">
      <span class="roll-caption-n">Frame ${pad(n)}</span>${caption ? ` · ${inline(caption)}` : ''}
    </figcaption>
  </figure>
</li>`;
};

export function renderRoll(roll: Roll, gen: RollGenerated): string {
  return `<ol class="roll-strip" aria-label="The Roll: ${roll.photos.length} film photographs">${roll.photos
    .map((p, i) => frame(p, i, roll, gen))
    .join('')}</ol>`;
}

/** Data the lightbox needs at runtime (full-size sources and captions). */
export function rollData(roll: Roll, gen: RollGenerated): string {
  const big = gen.widths.at(-1);
  return JSON.stringify(
    roll.photos.map((p, i) => ({
      n: i + 1,
      alt: p.alt,
      caption: captionText(p),
      avif: `img/${p.id}-${big}.avif`,
      webp: `img/${p.id}-${big}.webp`,
      jpg: `img/${p.id}-${big}.jpg`,
    })),
  ).replace(/</g, '\\u003c');
}
