import { OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { Character, D, OUTLINE, outlineScale } from './Character.ts';
import { buildScenes, showProps, type Scene as Staging } from './scenes.ts';

/**
 * Angel in the ten frames.
 *
 * One hidden WebGL renderer draws her, scene by scene, and each frame copies
 * the result into its own 2D canvas inside `.frame-stage`. Because that canvas
 * lives in the card, it moves, scales, tilts, stacks and files into the contact
 * sheet with the card, with no extra work and correct overlap.
 *
 * She stands on her numeral's baseline, sized to the digit's ink, measured from
 * the real font. Cards that are covered or off screen are skipped; small ones
 * (the contact sheet) render at lower resolution and less often.
 */

const SIZE = 0.72; // her height ÷ the numeral's ink height
const HEIGHT_M = 1.72; // her height in model units, hair included
const HALF_W_M = 0.24; // half her width, for spacing from the digit
const OUTLINE_PX = 1.25; // outline width on screen, CSS px
const TILT = 7; // degrees: a touch of top view

interface Slot {
  n: number;
  card: HTMLElement;
  stage: HTMLElement;
  numeral: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  staging: Staging;
  // layout, CSS px inside the canvas
  w: number;
  h: number;
  feetX: number;
  feetY: number;
  scale: number; // px per model unit
  res: number; // backing resolution factor (dpr × on-screen scale)
  skip: number;
}

export function initFigures(cards: HTMLElement[]): { destroy(): void } | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  } catch {
    return null; // no WebGL: the frames stay as they are
  }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const gl = renderer.domElement;

  const scene = new Scene();
  const angel = new Character();
  scene.add(angel.root);
  const scenes = buildScenes(angel);
  const cam = new OrthographicCamera(0, 1, 0, -1, -4000, 4000);
  cam.position.z = 1000;

  const slots: Slot[] = [];
  for (const card of cards) {
    const n = Number(card.dataset.frame);
    const staging = scenes[n];
    const stage = card.querySelector<HTMLElement>('.frame-stage');
    const numeral = card.querySelector<HTMLElement>('.frame-numeral');
    if (!staging || !stage || !numeral) continue;
    const canvas = document.createElement('canvas');
    canvas.className = 'frame-figure';
    canvas.setAttribute('aria-hidden', 'true');
    stage.append(canvas);
    slots.push({
      n, card, stage, numeral, canvas, ctx: canvas.getContext('2d')!, staging,
      w: 0, h: 0, feetX: 0, feetY: 0, scale: 1, res: 0, skip: 0,
    });
  }

  const measurer = document.createElement('canvas').getContext('2d')!;

  /** Where the digit's ink sits, and so where she stands. Layout only: ignores the stack's transforms. */
  function measure() {
    for (const s of slots) {
      const cs = getComputedStyle(s.numeral);
      const fs = parseFloat(cs.fontSize);
      measurer.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      if ('letterSpacing' in measurer) (measurer as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing;
      const m = measurer.measureText(s.numeral.textContent ?? '');
      const lh = parseFloat(cs.lineHeight) || fs;
      const baseline = s.numeral.offsetTop + (lh - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
      const inkL = s.numeral.offsetLeft - m.actualBoundingBoxLeft;
      const inkR = s.numeral.offsetLeft + m.actualBoundingBoxRight;
      const inkH = m.actualBoundingBoxAscent;

      s.w = s.canvas.offsetWidth;
      s.h = s.canvas.offsetHeight;
      const H = inkH * SIZE;
      s.scale = H / HEIGHT_M;
      const half = HALF_W_M * s.scale;
      const gap = s.staging.gap * H;
      const x = s.staging.side === 'right' ? inkR + gap + half : inkL - gap - half;
      s.feetX = x - s.canvas.offsetLeft;
      s.feetY = baseline - s.canvas.offsetTop;
      s.res = 0; // force a backing-store resize
    }
  }

  const dpr = () => Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 2);

  function draw(s: Slot, t: number, onScreenScale: number) {
    // backing store follows the on-screen size, in quarter steps
    const q = Math.max(0.25, Math.min(1, Math.ceil(onScreenScale * 4) / 4));
    const res = dpr() * q;
    if (res !== s.res) {
      s.res = res;
      s.canvas.width = Math.max(1, Math.round(s.w * res));
      s.canvas.height = Math.max(1, Math.round(s.h * res));
    }
    const bw = s.canvas.width;
    const bh = s.canvas.height;
    if (gl.width < bw || gl.height < bh) renderer.setSize(Math.max(gl.width, bw), Math.max(gl.height, bh), false);

    // stage her: pose, idle motion, props, place
    showProps(angel, scenes, s.n);
    angel.pose(s.staging.pose);
    angel.root.position.set(s.feetX, -s.feetY, 0);
    angel.root.scale.setScalar(s.scale);
    angel.root.rotation.set(TILT * D, s.staging.yaw * D, 0, 'XYZ');
    s.staging.tick(angel, t);
    outlineScale.value = OUTLINE_PX / (OUTLINE * s.scale);

    cam.left = 0;
    cam.right = s.w;
    cam.top = 0;
    cam.bottom = -s.h;
    cam.updateProjectionMatrix();

    renderer.setViewport(0, 0, bw, bh);
    renderer.setScissor(0, 0, bw, bh);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(scene, cam);

    s.ctx.clearRect(0, 0, bw, bh);
    s.ctx.drawImage(gl, 0, gl.height - bh, bw, bh, 0, 0, bw, bh);
  }

  let tick = 0;
  function frame() {
    if (document.hidden) return;
    tick++;
    const t = performance.now() / 1000;
    const vw = innerWidth;
    const vh = innerHeight;
    for (const s of slots) {
      if (s.card.classList.contains('is-covered')) continue;
      const r = s.canvas.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw || r.width < 2) continue;
      const k = s.w ? r.width / s.w : 1;
      // Scrolling moves the canvas with its card for free; only her idle loop
      // needs redrawing, so ~30 fps is plenty (the contact sheet: ~15), staggered.
      // A card that has never been drawn, or changed size, draws at once.
      const every = k < 0.6 ? 4 : 2;
      const q = Math.max(0.25, Math.min(1, Math.ceil(k * 4) / 4)) * dpr();
      if (s.res === q && (tick + s.n) % every) continue;
      draw(s, t, k);
    }
  }

  let lost = false;
  gl.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    for (const s of slots) s.canvas.remove();
  });

  measure();
  for (const s of slots) s.canvas.classList.add('is-ready');
  let raf = 0;
  const loop = () => {
    if (!lost) frame();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(measure, 120);
  };
  addEventListener('resize', onResize);
  void document.fonts.ready.then(measure);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      removeEventListener('resize', onResize);
      for (const s of slots) s.canvas.remove();
      angel.dispose();
      renderer.dispose();
    },
  };
}
