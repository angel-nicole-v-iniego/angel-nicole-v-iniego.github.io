import 'lenis/dist/lenis.css';
import '../styles/tokens.css';
import '../styles/home.css';
import '../styles/micro.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { Preloader } from '../core/Preloader.ts';
import { Figure } from '../core/Figure.ts';
import { createCaption, observeCaption } from '../core/Caption.ts';
import { Stack } from '../core/Stack.ts';
import { initMicroUI } from '../core/MicroUI.ts';
import { titleForFilmLabel } from '../core/TitleBar.ts';

const motion = document.documentElement.classList.contains('motion');
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;

// With motion and WebGL the boxes in the frames start empty and Angel reveals them.
// Decided up front, so words never show and then vanish; undone if the 3D fails to start.
const story = motion && canDraw3D();
document.documentElement.classList.toggle('story', story);

let pauseScroll: (paused: boolean) => void = () => {};
const ui = initMicroUI({
  onInfo: (open) => pauseScroll(open),
  // contact-sheet cards are clickable: say so
  cursorWord: (el) => (el.closest('.stack-stage .is-filed') ? 'Open' : null),
});

// one label drives the bottom caption, the tab-title progress bar and the film-advance click
const caption = createCaption();
let lastLabel: string | null | undefined;
const setCaption = (label: string | null) => {
  caption(label);
  titleForFilmLabel(label);
  if (lastLabel !== undefined && label !== lastLabel) ui.sound.tick();
  lastLabel = label;
};
const stack = motion ? initStack() : null;
if (!stack) observeCaption(setCaption);

// 1–9 and 0 jump straight to a frame (0 is Frame 10)
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !/^[0-9]$/.test(e.key) || ui.infoOpen()) return;
  if ((e.target as Element).closest('input, textarea, select, [contenteditable]')) return;
  if (document.documentElement.classList.contains('is-loading')) return;
  const n = e.key === '0' ? 10 : Number(e.key);
  e.preventDefault();
  if (stack) stack.stack.scrollTo(stack.stack.positionOf(n));
  else document.getElementById(`frame-${String(n).padStart(2, '0')}`)?.scrollIntoView({ block: 'start' });
});

const svg = $<SVGSVGElement>('.hero-svg');
const figureEl = $<SVGGElement>('.hero-figure');
const startX = Number(svg.dataset.startX);
const stopX = Number(svg.dataset.stopX);

if (!motion) {
  // Static mode: she is already standing between the V and the I, camera raised.
  const fig = new Figure(figureEl, stopX);
  fig.state.raise = 1;
  fig.render();
  document.querySelector('.preloader')?.remove();
} else {
  void intro();
}

/* ---------------- the stack (motion only) ---------------- */

function initStack() {
  const root = $('.stack');
  const stage = $('.stack-stage');
  const stack = new Stack(root, stage);
  const epilogueLabel = document.getElementById('frame-11')?.dataset.label ?? null;
  stack.onLabel = (l) => setCaption(l === 'epilogue' ? epilogueLabel : l);

  history.scrollRestoration = 'manual';
  const lenis = new Lenis({ autoRaf: false, lerp: 0.085, wheelMultiplier: 0.9, anchors: false });
  lenis.stop(); // until the intro has played
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  let still = 0;
  lenis.on('scroll', () => {
    stack.update(lenis.scroll);
    // the projector whir follows scrolling speed, and settles when it stops
    ui.sound.motion(Math.abs(lenis.velocity) / 45);
    clearTimeout(still);
    still = window.setTimeout(() => ui.sound.motion(0), 160);
  });
  pauseScroll = (paused) => (paused ? lenis.stop() : lenis.start());
  stack.scrollTo = (y, immediate = false) =>
    lenis.scrollTo(y, { immediate, force: true, duration: immediate ? 0 : 1.6, easing: (k) => 1 - (1 - k) ** 4 });

  const remeasure = () => {
    stack.measure();
    lenis.resize();
    stack.update(window.scrollY);
  };
  let resizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(remeasure, 120);
  });
  document.fonts.ready.then(remeasure);
  stack.update(window.scrollY);

  // in-page links: #top, #frame-NN (and the chevron) go through the stack
  const target = (hash: string) => {
    if (hash === '#top' || hash === '#') return 0;
    const n = /^#frame-(\d+)$/.exec(hash);
    return n ? stack.positionOf(Number(n[1])) : null;
  };
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    const y = target(a.getAttribute('href')!);
    if (y === null) return;
    e.preventDefault();
    stack.scrollTo(y);
    history.replaceState(null, '', a.getAttribute('href'));
  });

  // keyboard: ↑/↓ and PageUp/PageDown step frame to frame
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.documentElement.classList.contains('is-loading')) return;
    if (ui.infoOpen()) return;
    const fwd = e.key === 'ArrowDown' || e.key === 'PageDown';
    const back = e.key === 'ArrowUp' || e.key === 'PageUp';
    if (!fwd && !back) return;
    if ((e.target as Element).closest('input, textarea, select, [contenteditable]')) return;
    const y = lenis.targetScroll;
    const stops = stack.stops();
    const next = fwd ? stops.find((s) => s > y + 4) : [...stops].reverse().find((s) => s < y - 4);
    if (next === undefined) return;
    e.preventDefault();
    stack.scrollTo(next);
  });

  // keyboard focus: tabbing into a frame brings that frame (and the focused line) on screen
  // (after a frame: the browser's own scroll-into-view runs after focusin and would win)
  document.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    const c = stack.cardOf(el);
    if (c < 0) return;
    requestAnimationFrame(() => {
      if (stack.cards[c].classList.contains('is-current')) {
        const r = el.getBoundingClientRect();
        if (r.top >= 0 && r.bottom <= innerHeight) return;
        stack.scrollTo(stack.positionOf(c, stack.offsetIn(c, el) - innerHeight * 0.4), true);
      } else {
        stack.scrollTo(stack.positionOf(c), true);
      }
    });
  });

  const start = () => {
    lenis.start();
    const y = target(location.hash);
    if (y) stack.scrollTo(y, true);
  };
  if (import.meta.env.DEV) Object.assign(window, { __anvi: { stack, lenis } });
  return { stack, lenis, start };
}

async function intro() {
  const preloader = new Preloader($('.preloader'));
  preloader.track(document.fonts.ready);
  preloader.track(
    new Promise<void>((r) => (document.readyState === 'complete' ? r() : addEventListener('load', () => r(), { once: true }))),
  );

  // Everything the wipe reveals starts hidden under the (opaque) preloader.
  const letters = gsap.utils.toArray<SVGGElement>('.hero-letter');
  const chrome = gsap.utils.toArray<HTMLElement>('.hero-wordmark, .hero-lines, .chevron, .hero-skip, .ui');
  gsap.set(letters, { y: 118 });
  gsap.set(chrome, { autoAlpha: 0, y: 12 });

  const fig = new Figure(figureEl, startX);
  fig.state.opacity = 0;
  fig.render();

  await preloader.run();
  document.documentElement.classList.remove('is-loading');
  stack?.start();
  // the 3D figures load once the page is up, so they never hold up the intro
  if (stack) {
    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      void loadFigures();
    };
    addEventListener('scroll', go, { once: true, passive: true });
    setTimeout(go, 2600);
  }

  const tl = gsap.timeline({ delay: 0.12 });
  preloader.exit(tl, 0);
  // ANVI rises into its mask as the counter leaves: one vertical wipe
  tl.to(letters, { y: 0, duration: 0.9, ease: 'power4.inOut', stagger: 0.07 }, 0.08)
    .to(chrome, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08 }, 0.75)
    // she is already behind the N; fade up, then walk out in front of the V
    .to(fig.state, { opacity: 1, duration: 0.4, ease: 'power1.out', onUpdate: fig.render }, 1.0)
    .add(fig.walkTo(stopX, 2.6), 1.25)
    .add(fig.raiseCamera(), '+=0.35')
    .add(() => void fig.breathe(), '+=0.1');
}

/* ---------------- Angel in the frames (WebGL, motion only) ---------------- */

async function loadFigures() {
  if (!story) return;
  const showAll = () => document.documentElement.classList.remove('story');
  const late = setTimeout(showAll, 12000); // very slow connection: don't keep the words waiting
  try {
    const { initFigures } = await import('../three/Figures.ts');
    const cards = [...document.querySelectorAll<HTMLElement>('.stack .frame[data-frame]')];
    const figures = initFigures(cards, {
      onOpen: () => ui.sound.shutter(),
      onStep: () => ui.sound.step(),
      onLost: showAll,
    });
    if (!figures) showAll();
  } catch {
    showAll(); // the words matter more than the walk
  } finally {
    clearTimeout(late);
  }
}

function canDraw3D(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}
