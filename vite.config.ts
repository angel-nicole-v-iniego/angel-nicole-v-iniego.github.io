import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderCV } from './src/render/cv.ts';
import { renderEpilogue, renderFrames } from './src/render/frames.ts';
import { heroSVG } from './src/render/hero.ts';
import { renderRoll, rollData } from './src/render/roll.ts';
import { esc, plain } from './src/render/inline.ts';
import { renderInfo } from './src/render/info.ts';
import type { CV, Roll, RollGenerated } from './src/content/types.ts';

const root = import.meta.dirname;
const CV_PATH = resolve(root, 'content/cv.json');
const loadCV = (): CV => JSON.parse(readFileSync(CV_PATH, 'utf8'));
const ROLL_PATH = resolve(root, 'content/roll.json');
const ROLL_GEN_PATH = resolve(root, 'content/roll.generated.json');
const loadRoll = (): [Roll, RollGenerated] => [
  JSON.parse(readFileSync(ROLL_PATH, 'utf8')),
  JSON.parse(readFileSync(ROLL_GEN_PATH, 'utf8')),
];

/**
 * Fills {{placeholders}} in every HTML page from content/cv.json at build time,
 * so all text is real, indexable HTML. Edits to cv.json live-reload in dev.
 */
function cvContent(): Plugin {
  return {
    name: 'anvi-cv-content',
    configureServer(server) {
      server.watcher.add([CV_PATH, ROLL_PATH, ROLL_GEN_PATH]);
      server.watcher.on('change', (file) => {
        if ([CV_PATH, ROLL_PATH, ROLL_GEN_PATH].includes(file)) server.ws.send({ type: 'full-reload' });
      });
    },
    transformIndexHtml(html, ctx) {
      return socialTags(fillContent(html), ctx.path, loadCV());
    },
  };
}

/**
 * Link-preview tags (Open Graph / Twitter) for every page, from the page's own
 * <title> and description. Preview crawlers need absolute URLs, so they come
 * from meta.url in cv.json.
 */
function socialTags(html: string, path: string, cv: CV): string {
  const site = cv.meta.url.replace(/\/?$/, '/');
  const page = site + path.replace(/^\//, '').replace(/index\.html$/, '');
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? esc(cv.meta.title);
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  const image = `${site}og.png`;
  const alt = esc(`The word ANVI in thin white lines on black, with ${cv.identity.name}'s character holding a film camera between the V and the I.`);
  const tags = `
    <link rel="canonical" href="${page}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(cv.identity.monogram)}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${page}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${alt}" />
    <meta name="twitter:card" content="summary_large_image" />
  </head>`;
  return html.replace('</head>', tags);
}

/** Fills the {{placeholders}} from content/cv.json and the Roll files. */
function fillContent(html: string): string {
  const cv = loadCV();
  if (html.includes('{{roll}}')) {
    const [roll, gen] = loadRoll();
    html = html
      .replaceAll('{{roll}}', renderRoll(roll, gen))
      .replaceAll('{{rollData}}', rollData(roll, gen))
      .replaceAll('{{rollCount}}', String(roll.photos.length).padStart(2, '0'));
  }
  return html
    .replaceAll('{{title}}', esc(cv.meta.title))
    .replaceAll('{{description}}', esc(plain(cv.meta.description)))
    .replaceAll('{{name}}', esc(cv.identity.name))
    .replaceAll('{{cv}}', html.includes('{{cv}}') ? renderCV(cv) : '')
    .replaceAll('{{hero}}', html.includes('{{hero}}') ? heroSVG() : '')
    .replaceAll('{{frames}}', html.includes('{{frames}}') ? renderFrames(cv) : '')
    .replaceAll('{{epilogue}}', html.includes('{{epilogue}}') ? renderEpilogue(cv) : '')
    .replaceAll('{{info}}', html.includes('{{info}}') ? renderInfo(cv, './') : '')
    .replaceAll('{{info-up}}', html.includes('{{info-up}}') ? renderInfo(cv, '../') : '');
}

export default defineConfig({
  // Relative base: works on a GitHub Pages project path, a user site, or a custom domain.
  base: './',
  plugins: [cvContent()],
  build: {
    // three.js lives in its own lazily loaded chunk (src/three/Figures.ts)
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: {
        index: resolve(root, 'index.html'),
        cv: resolve(root, 'cv/index.html'),
        roll: resolve(root, 'roll/index.html'),
      },
    },
  },
});
