import '@fontsource-variable/jost';
import '../styles/tokens.css';
import '../styles/roll.css';
import '../styles/micro.css';
import { Strip } from '../core/Strip.ts';
import { initMicroUI } from '../core/MicroUI.ts';
import { setTitleProgress } from '../core/TitleBar.ts';

interface Shot { n: number; alt: string; caption: string; avif: string; webp: string; jpg: string }

const shots: Shot[] = JSON.parse(document.getElementById('roll-data')!.textContent || '[]');
const pad = (n: number) => String(n).padStart(2, '0');

const viewport = document.querySelector<HTMLElement>('.roll-viewport')!;
const strip = new Strip(viewport);
const ui = initMicroUI({
  // the centred photo opens; the rest of the strip drags
  cursorWord: (el) => {
    const photo = el.closest<HTMLElement>('.roll-photo');
    if (photo) return Number(photo.dataset.open) === strip.index ? 'View' : '';
    return el.closest('.roll-viewport') ? 'Drag' : null;
  },
});
const infoOpen = () => !!document.querySelector('dialog.info[open]');
const current = document.querySelector<HTMLElement>('.roll-current')!;
const arrows = document.querySelectorAll<HTMLButtonElement>('.roll-controls [data-step]');

// fade each scan in over its blurred placeholder once it has loaded
viewport.querySelectorAll<HTMLImageElement>('.roll-photo img').forEach((im) => {
  const done = () => im.classList.add('is-loaded');
  if (im.complete && im.naturalWidth) done();
  else im.addEventListener('load', done, { once: true });
});

/* ---------- lightbox ---------- */
const box = document.querySelector<HTMLDialogElement>('.lightbox')!;
const [srcAvif, srcWebp] = box.querySelectorAll('source');
const img = box.querySelector('img')!;
const cap = box.querySelector<HTMLElement>('.lightbox-caption')!;
let shown = 0;
let opener: HTMLElement | null = null;

function show(i: number) {
  shown = (i + shots.length) % shots.length;
  const s = shots[shown];
  box.classList.add('is-swapping');
  const next = new Image();
  next.src = s.jpg; // warm the cache with any format; the <picture> picks the best
  const swap = () => {
    srcAvif.srcset = s.avif;
    srcWebp.srcset = s.webp;
    img.src = s.jpg;
    img.alt = s.alt;
    cap.innerHTML = '';
    const n = document.createElement('span');
    n.className = 'lightbox-n';
    n.textContent = `Frame ${pad(s.n)} / ${pad(shots.length)}`;
    cap.append(n);
    if (s.caption) cap.append(` · ${s.caption}`);
    requestAnimationFrame(() => box.classList.remove('is-swapping'));
  };
  next.decode().then(swap, swap);
  strip.go(shown); // keep the strip in step behind the viewer
  preload(shown + 1);
}

function preload(i: number) {
  const s = shots[(i + shots.length) % shots.length];
  if (s) new Image().src = s.jpg;
}

function open(i: number) {
  opener = document.activeElement as HTMLElement;
  ui.sound.shutter();
  show(i);
  box.showModal();
  document.documentElement.classList.add('has-lightbox');
}

function close() {
  box.classList.add('is-closing');
  const done = () => {
    box.classList.remove('is-closing');
    box.close();
  };
  document.documentElement.classList.contains('motion') ? setTimeout(done, 220) : done();
}

box.addEventListener('close', () => {
  document.documentElement.classList.remove('has-lightbox');
  // return focus to the frame now on screen
  const target = viewport.querySelector<HTMLElement>(`[data-open="${shown}"]`) ?? opener;
  target?.focus({ preventScroll: true });
});
box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
box.querySelector('.lightbox-close')!.addEventListener('click', close);
const step = (by: number) => {
  ui.sound.tick();
  show(shown + by);
};
box.querySelectorAll<HTMLButtonElement>('.lightbox-btn[data-step]').forEach((b) =>
  b.addEventListener('click', () => step(Number(b.dataset.step))),
);
// click on the dark surround closes; click on the photo does nothing
box.addEventListener('click', (e) => { if (e.target === box || e.target === box.querySelector('.lightbox-figure')) close(); });

// swipe in the viewer
let sx = 0, sy = 0;
box.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
box.addEventListener('pointerup', (e) => {
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) step(dx < 0 ? 1 : -1);
  else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.3) close();
});

/* ---------- strip wiring ---------- */
strip.onOpen = open;
let first = true;
strip.onChange = (i) => {
  current.textContent = pad(i + 1);
  arrows[0].disabled = i <= 0;
  arrows[1].disabled = i >= strip.count - 1;
  setTitleProgress(i + 1, strip.count, `${pad(i + 1)} · The Roll`);
  if (!first) ui.sound.tick();
  first = false;
};
strip.onChange(0);
arrows.forEach((b) => b.addEventListener('click', () => strip.step(Number(b.dataset.step))));

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || infoOpen()) return;
  if (box.open) {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else return;
  } else {
    if (e.key === 'ArrowRight') strip.step(1);
    else if (e.key === 'ArrowLeft') strip.step(-1);
    else if (e.key === 'Home') strip.go(0);
    else if (e.key === 'End') strip.go(strip.count - 1);
    else if (/^[1-9]$/.test(e.key) && Number(e.key) <= strip.count) strip.go(Number(e.key) - 1);
    else return;
  }
  e.preventDefault();
});

// deep link: /roll/#4 opens on frame 04
const hash = Number(location.hash.slice(1));
if (hash >= 1 && hash <= shots.length) strip.go(hash - 1);
