// Makes public/og.png, the 1200×630 link-preview image, from the real hero:
// it serves dist/, lets the intro play in headless Chrome until Angel has
// walked out and raised the camera, dresses the frame as a strip of film,
// and screenshots it. Run after a build: `npm run build && npm run og`.
// Needs Google Chrome (set CHROME=/path/to/chrome if it is elsewhere).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const out = join(root, 'public/og.png');
const W = 1200, H = 630, SCALE = 2;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(join(dist, 'index.html'))) throw new Error('og: build the site first (npm run build)');

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer((req, res) => {
  let p = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (p.endsWith('/')) p += 'index.html';
  if (!p.startsWith(dist) || !existsSync(p)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const profile = mkdtempSync(join(tmpdir(), 'anvi-og-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {}
  }
  if (!port) throw new Error('og: Chrome did not start');
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const waiting = new Map();
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    waiting.get(d.id)?.(d.result);
    waiting.delete(d.id);
  });
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });

  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: false });
  await send('Page.navigate', { url });
  await sleep(6500); // preloader + walk-out

  // Film-strip dressing: sprocket holes and rebate text, in the site's one grey.
  const holes = (y) => `<svg width="${W}" height="22" style="position:absolute;left:0;top:${y}px" aria-hidden="true">${
    Array.from({ length: 30 }, (_, i) => `<rect x="${14 + i * 40}" y="0" width="20" height="22" rx="4" fill="#a8a8a8" opacity=".32"/>`).join('')}</svg>`;
  const dress = `
    <style>
      .ui, .skip, .hero-lines, .chevron, .hero-skip, .ui-caption { display: none !important; }
      .hero-wordmark { font-size: 21px !important; margin-bottom: 34px !important; }
      .hero-svg { width: 780px !important; }
      .og { position: fixed; inset: 0; z-index: 99; pointer-events: none; font: 600 13px/1 Jost Variable, sans-serif;
            letter-spacing: .32em; text-transform: uppercase; color: #a8a8a8; }
      .og span { position: absolute; }
    </style>
    <div class="og">
      ${holes(16)}${holes(H - 38)}
      <span style="left:28px;top:50px">ANVI 400</span><span style="right:28px;top:50px">▸ 00</span>
      <span style="left:28px;bottom:50px">Ten Frames</span>
      <span style="right:28px;bottom:50px">Applied Physics · AI Safety · Film</span>
    </div>`;
  await send('Runtime.evaluate', { expression: `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(dress)}); document.fonts.ready` , awaitPromise: true });
  await sleep(400);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  ws.close();

  await sharp(Buffer.from(shot.data, 'base64'))
    .resize(W, H)
    .png({ palette: true, colours: 64, compressionLevel: 9 })
    .toFile(out);
  console.log(`og: wrote public/og.png (${W}×${H})`);
} finally {
  const exited = new Promise((r) => chrome.once('exit', r));
  chrome.kill();
  server.close();
  await Promise.race([exited, sleep(3000)]);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
