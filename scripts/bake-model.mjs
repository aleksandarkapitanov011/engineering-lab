/**
 * Builds a mechanism once, here, so that phones download the result instead of building it:
 *   - public/models/<id>.pack: the finished parts;
 *   - public/pictures: the part pictures of the Assemble tab and the model views on the drawing sheets.
 * Run it after any change to the model's code or its drawings (tests/parts-pack.test.ts says when).
 *   node scripts/bake-model.mjs [superbike | fighter-jet | formula-car | jet-engine | jet-cockpit]
 * It all happens in a hidden browser (the parts draw textures on canvases): Edge, or CHROMIUM_BIN.
 */
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { PACKS, sourcesHash } from './model-sources.mjs';

const id = process.argv[2] ?? 'superbike';
if (!PACKS[id]) throw new Error(`no pack for ${id}`);
const server = await createServer({ server: { host: '127.0.0.1', port: 5230, hmr: false }, logLevel: 'error' });
await server.listen();
const bin = process.env.CHROMIUM_BIN;
const browser = await chromium.launch(bin ? { executablePath: bin } : { channel: 'msedge' });
const mb = (n) => `${(n / 1e6).toFixed(2)} MB`;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  // Any page of the server will do: the app itself is not started. (regen: draw, never use the shipped pictures.)
  await page.goto(`${server.resolvedUrls.local[0]}package.json?pictures=regen`);
  await page.evaluate(async (id) => {
    const load = (f) => import(/* @vite-ignore */ f);
    await load('/@vite/client'); // (it defines the constants of vite.config.ts)
    const files = ['/src/core/registry.ts', '/src/three/partCopies.ts', '/src/three/partsPack.ts', '/scripts/packWriter.ts', '/src/three/thumbnails.ts', '/src/three/orthoView.ts', '/src/three/shipped.ts', '/src/i18n/index.ts'];
    window.lab = Object.assign({}, ...(await Promise.all(files.map(load))));
    await load('/src/mechanisms/index.ts');
    // One of the catalogue, or the detailed model that one of them opens.
    const mech = (window.mech = window.lab.catalogue().flatMap((m) => [m, ...(m.closer ?? []).map((c) => c.mechanism)]).find((m) => m.id === id));
    await mech.preload();
    window.base64 = (blob) =>
      new Promise((done) => {
        const r = new FileReader();
        r.onload = () => done(r.result.split(',')[1]);
        r.readAsDataURL(blob);
      });
  }, id);

  const pack = await page.evaluate(
    async ({ sources, step }) => {
      const { lab, mech } = window;
      const parts = new Map(mech.parts.map((def) => [def.id, lab.lightPart(mech, def)]));
      return window.base64(new Blob([await lab.writePack(parts, sources, lab.browserPicture, step)]));
    },
    { sources: sourcesHash(id), step: PACKS[id].step },
  );
  const bytes = Buffer.from(pack, 'base64');
  writeFileSync(`public/models/${id}.pack`, bytes);
  console.log(`public/models/${id}.pack: ${mb(bytes.length)}`);

  const pictures = await page.evaluate(async () => {
    const { lab, mech } = window;
    const out = {};
    /** WebP: pen drawings exactly as they are, shaded pictures near enough. */
    const add = async (name, url, exact) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      out[name] = await window.base64(await new Promise((r) => c.toBlob(r, 'image/webp', exact ? 1 : 0.9)));
    };
    const jobs = [];
    await lab.renderThumbnails(mech, mech.assembly.steps.map((s) => s.partId), (part, url) => jobs.push(add(lab.trayPicture(mech.id, part), url, false)));
    const seen = new Set();
    for (const lang of ['bg', 'en']) {
      lab.setLang(lang);
      for (const d of mech.drawings) {
        const sheet = document.createElement('div');
        sheet.innerHTML = d.render();
        const views = [...sheet.querySelectorAll('image[data-view3d]')]
          .map((i) => i.getAttribute('data-view3d'))
          .filter((raw) => !seen.has(raw) && seen.add(raw))
          .map((raw) => ({ raw, ...JSON.parse(decodeURIComponent(raw)) }));
        if (!views.length) continue;
        await new Promise((ready) => {
          let left = views.length;
          lab.renderOrthoViews(mech, views[0].S, views.map(({ raw, spec }) => {
            const key = `${mech.id}:${raw}`;
            const done = (url) => {
              jobs.push(add(lab.viewPicture(key), url, !!spec.ink));
              if (!--left) ready();
            };
            return { key, spec, done };
          }));
        });
      }
    }
    await Promise.all(jobs);
    return out;
  });
  const manifest = 'src/three/pictures.json';
  const list = JSON.parse(readFileSync(manifest, 'utf8'));
  const mine = (name) => name.startsWith(`tray:${id}:`) || name.startsWith(`view:${id}:`);
  const old = new Set(Object.keys(list).filter(mine).map((k) => list[k]));
  for (const k of Object.keys(list)) if (mine(k)) delete list[k];
  let total = 0;
  for (const [name, data] of Object.entries(pictures)) {
    const b = Buffer.from(data, 'base64');
    total += b.length;
    const file = `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.${createHash('sha256').update(b).digest('hex').slice(0, 8)}.webp`;
    writeFileSync(`public/pictures/${file}`, b);
    list[name] = file;
    old.delete(file);
  }
  for (const f of readdirSync('public/pictures')) if (old.has(f)) unlinkSync(`public/pictures/${f}`);
  writeFileSync(manifest, JSON.stringify(Object.fromEntries(Object.entries(list).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2) + '\n');
  console.log(`public/pictures: ${Object.keys(pictures).length} pictures of ${id}, ${mb(total)}`);
} finally {
  await browser.close();
  await server.close();
}
