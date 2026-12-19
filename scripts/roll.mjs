// Builds The Roll's images from content/roll/*.jpg (your scans, never modified):
//   public/roll/img/<id>-<w>.avif|webp|jpg   at widths 640, 1280, 2000
//   content/roll.generated.json             tiny blur placeholders (base64)
// Metadata is stripped. Regions listed in a photo's "redact" are blurred in the
// published copies only. Skips work that is already up to date. If the scans are
// absent (as on GitHub), the committed images in public/roll/img/ are used as they are.
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'content/roll.json'), 'utf8'));
const OUT = resolve(root, 'public/roll/img');
const GEN = resolve(root, 'content/roll.generated.json');
export const WIDTHS = [640, 1280, 2000];
mkdirSync(OUT, { recursive: true });

const mtime = (p) => (existsSync(p) ? statSync(p).mtimeMs : 0);
const manifestTime = mtime(resolve(root, 'content/roll.json'));
const generated = {};
let built = 0;

for (const photo of manifest.photos) {
  const src = resolve(root, 'content', photo.file);

  // The original scans stay off GitHub (one shows a readable licence plate).
  // Without them, keep the already-published images and rebuild only the placeholder.
  if (!existsSync(src)) {
    const published = resolve(OUT, `${photo.id}-${WIDTHS[0]}.jpg`);
    if (!existsSync(published)) throw new Error(`roll: no scan and no published images for ${photo.id}`);
    const tiny = await sharp(published).resize({ width: 24 }).webp({ quality: 50 }).toBuffer();
    generated[photo.id] = { placeholder: `data:image/webp;base64,${tiny.toString('base64')}` };
    continue;
  }
  const newest = Math.max(mtime(src), manifestTime);
  const last = resolve(OUT, `${photo.id}-${WIDTHS.at(-1)}.jpg`);

  // base image with any redactions applied
  let base = sharp(src).rotate();
  for (const r of photo.redact ?? []) {
    const patch = await sharp(src)
      .extract({ left: r.x, top: r.y, width: r.w, height: r.h })
      .blur(Math.max(6, r.h / 2.5))
      .toBuffer();
    base = sharp(await base.composite([{ input: patch, left: r.x, top: r.y }]).toBuffer());
  }
  const buf = await base.toBuffer();

  if (mtime(last) < newest) {
    for (const w of WIDTHS) {
      const img = sharp(buf).resize({ width: w, withoutEnlargement: true });
      await Promise.all([
        img.clone().avif({ quality: 55, effort: 4 }).toFile(resolve(OUT, `${photo.id}-${w}.avif`)),
        img.clone().webp({ quality: 78 }).toFile(resolve(OUT, `${photo.id}-${w}.webp`)),
        img.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(resolve(OUT, `${photo.id}-${w}.jpg`)),
      ]);
    }
    built++;
  }

  const tiny = await sharp(buf).resize({ width: 24 }).webp({ quality: 50 }).toBuffer();
  generated[photo.id] = { placeholder: `data:image/webp;base64,${tiny.toString('base64')}` };
}

writeFileSync(GEN, JSON.stringify({ widths: WIDTHS, photos: generated }, null, 2) + '\n');
console.log(`roll: ${manifest.photos.length} photos, ${built} rebuilt → public/roll/img/`);
