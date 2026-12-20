// Dev-only turnaround of the character: front, three-quarter, side, back, and posed.
import { PerspectiveCamera, Scene, WebGLRenderer, Color } from 'three';
import { Character, POSES, type Pose } from '../src/three/Character.ts';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new Scene();
scene.background = new Color(0xffffff);
const angel = new Character();
scene.add(angel.root);
const cam = new PerspectiveCamera(22, 1, 0.1, 50);

const params = new URLSearchParams(location.search);
const close = params.has('close');
const views: { yaw: number; pose: keyof typeof POSES; camera?: boolean }[] = [
  { yaw: 0, pose: 'stand' },
  { yaw: 35, pose: 'stand' },
  { yaw: 90, pose: 'stand' },
  { yaw: 180, pose: 'stand' },
  { yaw: 25, pose: 'shoot', camera: true },
];

function draw() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  renderer.setScissorTest(true);
  const n = views.length;
  const cw = w / n;
  views.forEach((v, i) => {
    angel.pose(POSES[v.pose] as Pose);
    angel.root.rotation.y = (v.yaw * Math.PI) / 180;
    angel.holdCamera(!!v.camera);
    cam.aspect = cw / h;
    cam.updateProjectionMatrix();
    const target = close ? 1.42 : 0.88;
    const dist = close ? 2.2 : 5.6;
    cam.position.set(0, target + 0.25, dist);
    cam.lookAt(0, target, 0);
    renderer.setViewport(i * cw, 0, cw, h);
    renderer.setScissor(i * cw, 0, cw, h);
    renderer.render(scene, cam);
  });
  (window as any).__ready = true;
}
addEventListener('resize', draw);
draw();
