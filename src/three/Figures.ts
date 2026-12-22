import { OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { Character, D, OUTLINE, outlineScale } from './Character.ts';
import { breathe, buildScenes, showProps, type Scene as Staging } from './scenes.ts';
import { mixPose, walkPose } from './walk.ts';
import { Story } from '../core/Story.ts';

/**
 * Angel in the ten frames.
 *
 * One hidden WebGL renderer draws her, scene by scene, and each frame copies
 * the result into its own 2D canvas inside `.frame-stage`. Because that canvas
 * lives in the card, it moves, scales, tilts, stacks and files into the contact
 * sheet with the card, with no extra work and correct overlap.
 *
 * She starts on her numeral's baseline, sized to the digit's ink, measured from
 * the real font. On the frame in front she follows the cursor (or walks to a
 * tapped or focused box) and opens the boxes she steps on; when the frame leaves,
 * she walks back to her place. The page is her floor, so the view tips from
 * eye level at the numeral to a higher angle while she is out walking. Cards that are covered or off screen are skipped; small ones
 * (the contact sheet) render at lower resolution and less often.
 */

const SIZE = 0.72; // her height ÷ the numeral's ink height
const HEIGHT_M = 1.72; // her height in model units, hair included
const HALF_W_M = 0.24; // half her width, for spacing from the digit
const OUTLINE_PX = 1.25; // outline width on screen, CSS px
const TILT = 7; // degrees: a touch of top view
const WALK_TILT = 30; // seen from higher up while she walks about the page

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
  // her walk, CSS px from her place by the numeral
  story: Story;
  x: number;
  y: number;
  speed: number;
  yaw: number; // degrees
  away: number; // 0 at the numeral, in pose … 1 out walking
  phase: number; // gait, radians
  gait: number; // 0 standing … 1 full stride
  /** where the visitor sent her: the live cursor, a spot on the page, or a box */
  goal: 'cursor' | { x: number; y: number } | HTMLElement | null;
  set: HTMLCanvasElement | null; // scenery left at the numeral
}

export interface FigureHooks {
  /** a box opened */
  onOpen?: () => void;
  onStep?: () => void;
  /** the 3D stopped working: show all the text */
  onLost?: () => void;
}

export function initFigures(cards: HTMLElement[], hooks: FigureHooks = {}): { destroy(): void } | null {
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
    let set: HTMLCanvasElement | null = null;
    if (staging.fixed && staging.props.length) {
      set = document.createElement('canvas');
      set.className = 'frame-set';
      set.hidden = true;
      stage.append(set);
    }
    stage.append(canvas);
    const story = new Story(card);
    story.onOpen = () => hooks.onOpen?.();
    slots.push({
      n, card, stage, numeral, canvas, ctx: canvas.getContext('2d')!, staging,
      w: 0, h: 0, feetX: 0, feetY: 0, scale: 1, res: 0,
      story, set, x: 0, y: 0, speed: 0, yaw: staging.yaw, away: 0, phase: 0, gait: 0, goal: null,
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

  /* ---------------- walking ---------------- */

  let mouse: { x: number; y: number } | null = null;

  /** Where she should be heading, in client px, or null for her place by the numeral. */
  function heading(s: Slot, rects: DOMRect[], feet: { x: number; y: number }): { x: number; y: number } | null {
    if (!s.card.classList.contains('is-current') || s.goal === null) return null;
    const stage = s.stage.getBoundingClientRect();
    let to: { x: number; y: number };
    if (s.goal === 'cursor') {
      if (!mouse) return null;
      to = mouse;
    } else if (s.goal instanceof HTMLElement) {
      const r = s.goal.getBoundingClientRect();
      to = { x: r.left + r.width * 0.4, y: r.top + r.height * 0.6 };
    } else {
      to = { x: stage.left + s.goal.x, y: stage.top + s.goal.y };
    }
    // A box that has opened is for reading: she waits beside it, not on the words.
    const i = rects.findIndex((r) => to.x > r.left && to.x < r.right && to.y > r.top && to.y < r.bottom);
    if (i >= 0 && s.story.tiles[i].open) {
      const inside = feet.x > rects[i].left && feet.x < rects[i].right && feet.y > rects[i].top && feet.y < rects[i].bottom;
      if (inside && performance.now() < s.story.tiles[i].readyAt) return to; // keep walking while the words appear
      const r = rects[i];
      const room = HALF_W_M * s.scale * 1.25;
      const left = r.left - room;
      const right = r.right + room;
      const fitsL = left > room;
      const fitsR = right < innerWidth - room;
      const y = Math.min(Math.max(to.y, r.top + s.scale * HEIGHT_M * 0.95), Math.max(r.bottom, r.top + s.scale * HEIGHT_M * 0.95));
      if (fitsL && (!fitsR || Math.abs(feet.x - left) < Math.abs(feet.x - right))) return { x: left, y };
      if (fitsR) return { x: right, y };
      return { x: Math.min(Math.max(to.x, r.left + room), r.right - room), y: r.top - 6 }; // full-width box: on its top edge
    }
    return to;
  }

  function walk(s: Slot, dt: number) {
    const stage = s.stage.getBoundingClientRect();
    const k = s.stage.offsetWidth ? stage.width / s.stage.offsetWidth : 1; // 1 on the frame in front
    const current = s.card.classList.contains('is-current');
    const homeX = stage.left + (s.canvas.offsetLeft + s.feetX) * k;
    const homeY = stage.top + (s.canvas.offsetTop + s.feetY) * k;
    const feet = { x: homeX + s.x * k, y: homeY + s.y * k };
    const rects = current ? s.story.tiles.map((t) => t.el.getBoundingClientRect()) : [];
    const to = heading(s, rects, feet);
    const dx = to ? (to.x - feet.x) / k : -s.x;
    const dy = to ? (to.y - feet.y) / k : -s.y;
    const dist = Math.hypot(dx, dy);

    // speed follows distance, in body heights per second, with a soft start and stop
    const H = s.scale * HEIGHT_M;
    const want = dist < 2 ? 0 : Math.min(H * 4.2, Math.max(H * 0.7, dist * 3.2));
    s.speed += (want - s.speed) * Math.min(1, dt * 9);
    const stepLen = Math.min(dist, s.speed * dt);
    if (dist > 0.01) {
      s.x += (dx / dist) * stepLen;
      s.y += (dy / dist) * stepLen;
    }
    const moving = dist > 3 && s.speed > H * 0.2;
    s.gait += ((moving ? Math.min(1, 0.45 + s.speed / (H * 3)) : 0) - s.gait) * Math.min(1, dt * 10);
    const before = Math.floor(s.phase / Math.PI);
    s.phase += (stepLen / (H * 0.42)) * Math.PI; // one step per 0.42 body heights
    if (moving && Math.floor(s.phase / Math.PI) !== before) hooks.onStep?.();

    const home = !to && Math.hypot(s.x, s.y) < 1.5;
    if (home) s.x = s.y = 0;
    const out = home ? 0 : 1;
    s.away += (out - s.away) * Math.min(1, dt * 7);
    if (!out && s.away < 0.004) s.away = 0;

    // face the way she walks (the page is the floor: down the screen is toward you); at rest, face the reader
    const face = moving ? Math.atan2(dx, dy) / D : home ? s.staging.yaw : s.yaw * 0.25;
    const turn = ((face - s.yaw + 540) % 360) - 180;
    s.yaw += turn * Math.min(1, dt * (moving ? 11 : 4));

    s.canvas.style.transform = s.x || s.y ? `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)` : '';
    if (current && s.goal !== null) s.story.step(feet.x, feet.y, rects);
    return moving || (s.away > 0 && s.away < 0.99);
  }

  const inFront = () => slots.find((s) => s.card.classList.contains('is-current'));
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (mouse && Math.abs(e.clientX - mouse.x) < 1 && Math.abs(e.clientY - mouse.y) < 1) return; // scrolling, not pointing
    mouse = { x: e.clientX, y: e.clientY };
    const s = inFront();
    if (s) s.goal = 'cursor';
  };
  // a tap or click sends her to that spot; on touch it is the only way to lead her
  const onClick = (e: MouseEvent) => {
    const s = inFront();
    if (!s || !(e.target instanceof Element) || !s.card.contains(e.target) || e.target.closest('a, button')) return;
    if ((e as PointerEvent).pointerType === 'mouse') return; // she is already following the cursor
    const r = s.stage.getBoundingClientRect();
    s.goal = e.target.closest<HTMLElement>('.tile') ?? { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onFocus = (e: FocusEvent) => {
    const tile = (e.target as Element).closest?.<HTMLElement>('.tile');
    if (!tile || !tile.matches(':focus-visible')) return;
    const s = slots.find((x) => x.card.contains(tile));
    if (s) s.goal = tile;
  };
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('click', onClick);
  document.addEventListener('focusin', onFocus);

  /** what: her with everything at the numeral, her alone, or just the scenery she left */
  function render(s: Slot, target: HTMLCanvasElement, ctx: CanvasRenderingContext2D, t: number, what: 'all' | 'her' | 'set') {
    const bw = target.width;
    const bh = target.height;
    if (gl.width < bw || gl.height < bh) renderer.setSize(Math.max(gl.width, bw), Math.max(gl.height, bh), false);

    showProps(angel, scenes, s.n);
    const away = what === 'set' ? 0 : s.away;
    // out walking, her legs walk; her arms keep what they hold, or swing if they hold nothing
    angel.pose(away ? mixPose(s.staging.pose, walkPose(s.phase, s.gait, !s.staging.fixed), away) : s.staging.pose);
    angel.root.position.set(s.feetX, -s.feetY, 0);
    angel.root.scale.setScalar(s.scale);
    angel.root.rotation.set((TILT + (WALK_TILT - TILT) * away) * D, (what === 'set' ? s.staging.yaw : s.yaw) * D, 0, 'XYZ');
    if (what === 'her' && s.staging.fixed) {
      breathe(angel, t);
      for (const p of s.staging.props) p.visible = false;
    } else {
      s.staging.tick(angel, t);
    }
    angel.joints.hips.visible = angel.shadow.visible = what !== 'set';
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

    ctx.clearRect(0, 0, bw, bh);
    ctx.drawImage(gl, 0, gl.height - bh, bw, bh, 0, 0, bw, bh);
  }

  function draw(s: Slot, t: number, onScreenScale: number) {
    // backing store follows the on-screen size, in quarter steps
    const q = Math.max(0.25, Math.min(1, Math.ceil(onScreenScale * 4) / 4));
    const res = dpr() * q;
    if (res !== s.res) {
      s.res = res;
      s.canvas.width = Math.max(1, Math.round(s.w * res));
      s.canvas.height = Math.max(1, Math.round(s.h * res));
    }
    const left = !!s.set && s.away > 0; // the scenery stays put on its own canvas
    render(s, s.canvas, s.ctx, t, left ? 'her' : 'all');
    if (s.set) {
      const fresh = left && (s.set.hidden || s.set.width !== s.canvas.width || s.set.height !== s.canvas.height);
      s.set.hidden = !left;
      if (fresh) {
        s.set.width = s.canvas.width;
        s.set.height = s.canvas.height;
      }
      // scenery hardly moves: a third of the frames is plenty
      if (fresh || (left && tick % 3 === 0)) render(s, s.set, s.set.getContext('2d')!, t, 'set');
    }
  }

  let tick = 0;
  let last = performance.now();
  function frame() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    tick++;
    const t = now / 1000;
    const vw = innerWidth;
    const vh = innerHeight;
    for (const s of slots) {
      if (s.card.classList.contains('is-covered')) {
        // out of sight: she is back at her place when the frame returns
        if (s.away || s.goal !== null) {
          s.x = s.y = s.speed = s.away = s.gait = 0;
          s.yaw = s.staging.yaw;
          s.goal = null;
          s.canvas.style.transform = '';
          s.res = 0;
        }
        continue;
      }
      const busy = walk(s, dt);
      const r = s.canvas.getBoundingClientRect();
      if (!s.away && (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw || r.width < 2)) continue;
      const k = s.w ? r.width / s.w : 1;
      // Scrolling moves the canvas with its card for free; only her idle loop
      // needs redrawing, so ~30 fps is plenty (the contact sheet: ~15), staggered.
      // A card that has never been drawn, or changed size, draws at once.
      const every = busy ? 1 : k < 0.6 ? 4 : 2;
      const q = Math.max(0.25, Math.min(1, Math.ceil(k * 4) / 4)) * dpr();
      if (s.res === q && (tick + s.n) % every) continue;
      draw(s, t, k);
    }
  }

  let lost = false;
  gl.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    for (const s of slots) {
      s.canvas.remove();
      s.set?.remove();
    }
    hooks.onLost?.();
  });

  measure();
  for (const s of slots) {
    s.canvas.classList.add('is-ready');
    s.set?.classList.add('is-ready');
  }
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
      removeEventListener('pointermove', onMove);
      document.removeEventListener('click', onClick);
      document.removeEventListener('focusin', onFocus);
      for (const s of slots) {
        s.canvas.remove();
        s.set?.remove();
      }
      angel.dispose();
      renderer.dispose();
    },
  };
}
