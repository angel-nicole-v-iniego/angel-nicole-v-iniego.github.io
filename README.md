# ANVI — Ten Frames

Personal site and living CV of Angel Nicole V. Iniego: ten frames from a roll still being shot.

- `/` the film: ten chapters, each a value and a stage of the CV, in a receding card stack
- `/cv/` a classic, printable résumé from the same content
- `/roll/` film photographs on a 35mm strip

## Editing

All words live in `content/cv.json`; the photographs in `content/roll.json`.
Anything still starting with `[FILL` shows as a dashed placeholder and is listed in `TODO-CONTENT.md`.

## Running it

```bash
npm install
npm run dev      # local preview
npm run build    # static site in dist/
npm run og       # after a build: remakes public/og.png, the link-preview image (needs Chrome)
```

Pushing to `main` builds and deploys to GitHub Pages.

New film scans go in `content/roll/` (kept off GitHub) with an entry in `content/roll.json`;
`npm run roll` publishes them to `public/roll/img/`, stripped of metadata.

Built with Vite, TypeScript, GSAP, Lenis and Jost. Inspired by Bonhomme's *10 ans* and by Bruno Simon's work.

## The character

Angel appears twice: a flat SVG drawing in the hero (`src/render/hero.ts`, rigged by
`src/core/Figure.ts`), and a 3D figure in each of the ten frames, built from primitives
in Three.js (`src/three/Character.ts`; poses and props per frame in `src/three/scenes.ts`).
The 3D code loads only after the intro, only with motion on and WebGL available; otherwise
the frames show just their numerals. `npm run dev`, then open `/dev/character.html` or
`/dev/scenes.html` to preview her (those pages are not part of the built site).
