/**
 * Builds a mechanism once, here, and writes the finished parts to public/models/<id>.pack, so phones download the
 * result instead of building it. Run it after any change to the model's code (tests/parts-pack.test.ts says when).
 *   node scripts/bake-model.mjs [superbike]
 * The parts are built in a hidden browser (they draw textures on canvases): Edge, or CHROMIUM_BIN.
 */
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
import { PACKS, sourcesHash } from './model-sources.mjs';

const id = process.argv[2] ?? 'superbike';
if (!PACKS[id]) throw new Error(`no pack for ${id}`);
const server = await createServer({ server: { host: '127.0.0.1', port: 5230, hmr: false }, logLevel: 'error' });
await server.listen();
const bin = process.env.CHROMIUM_BIN;
const browser = await chromium.launch(bin ? { executablePath: bin } : { channel: 'msedge' });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  // Any page of the server will do: the app itself is not started.
  await page.goto(`${server.resolvedUrls.local[0]}package.json`);
  const data = await page.evaluate(
    async ({ id, sources, step }) => {
      const load = (f) => import(/* @vite-ignore */ f);
      await load('/@vite/client'); // (it defines the constants of vite.config.ts)
      const [{ getMechanism }, { lightPart }, { buildersReady }, { writePack, browserPicture }] = await Promise.all(
        ['/src/core/registry.ts', '/src/three/partCopies.ts', '/src/three/partsPack.ts', '/scripts/packWriter.ts'].map(load),
      );
      await load('/src/mechanisms/index.ts');
      const mech = getMechanism(id);
      await mech.preload();
      await buildersReady(mech);
      const parts = new Map(mech.parts.map((def) => [def.id, lightPart(mech, def)]));
      const bytes = await writePack(parts, sources, browserPicture, step);
      return new Promise((done) => {
        const r = new FileReader();
        r.onload = () => done(r.result.split(',')[1]);
        r.readAsDataURL(new Blob([bytes]));
      });
    },
    { id, sources: sourcesHash(id), step: PACKS[id].step },
  );
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(`public/models/${id}.pack`, bytes);
  console.log(`public/models/${id}.pack: ${(bytes.length / 1e6).toFixed(2)} MB`);
} finally {
  await browser.close();
  await server.close();
}
