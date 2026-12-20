// Dev-only: all ten scenes side by side (5 × 2), each at t = ?t seconds.
import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Character } from '../src/three/Character.ts';
import { buildScenes, showProps } from '../src/three/scenes.ts';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new Scene();
scene.background = new Color(0xffffff);
const angel = new Character();
scene.add(angel.root);
const scenes = buildScenes(angel);
const cam = new PerspectiveCamera(24, 1, 0.1, 50);
const t = Number(new URLSearchParams(location.search).get('t') ?? 0.4);

function draw() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  renderer.setScissorTest(true);
  const cw = w / 5, ch = h / 2;
  for (let n = 1; n <= 10; n++) {
    const s = scenes[n];
    const col = (n - 1) % 5, row = n <= 5 ? 1 : 0;
    showProps(angel, scenes, n);
    angel.pose(s.pose);
    angel.root.rotation.y = (s.yaw * Math.PI) / 180;
    s.tick(angel, t);
    cam.aspect = cw / ch;
    cam.updateProjectionMatrix();
    cam.position.set(0, 1.25, 5.4);
    cam.lookAt(0, 0.95, 0);
    renderer.setViewport(col * cw, row * ch, cw, ch);
    renderer.setScissor(col * cw, row * ch, cw, ch);
    renderer.render(scene, cam);
  }
  (window as any).__ready = true;
}
draw();
