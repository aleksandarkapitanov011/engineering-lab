/**
 * Calculates the air round the superbike and its rider and writes public/models/superbike.flow for the CFD section.
 * Run it after a change to the outside of the bike or to the rider (scripts/cfd/rider.ts):
 *   node scripts/bake-flow.mjs [cell in mm = 16] [steps to settle = 8000] [steps to average = 8000]
 *   node scripts/bake-flow.mjs --pack      only packs the last calculation again (after a change to scripts/cfd/pack.ts)
 * It needs a graphics card with WebGPU (about 2 GB for 16 mm cells) and takes 5 to 10 minutes in a hidden Edge.
 */
import { chromium } from 'playwright';
import { createServer } from 'vite';
import http from 'node:http';
import { createWriteStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const CACHE = 'node_modules/.cache/flow';
const OUT = 'public/models/superbike.flow';
const args = process.argv.slice(2);
const server = await createServer({ server: { host: '127.0.0.1', port: 5232, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();

if (!args.includes('--pack')) {
  const [h, settle, average] = [16, 8000, 8000].map((d, i) => Number(args[i] ?? d));
  mkdirSync(CACHE, { recursive: true });
  // The page hands its results (200 MB) over in plain requests.
  const sink = http
    .createServer((q, r) => {
      for (const what of ['Origin', 'Headers', 'Methods']) r.setHeader(`Access-Control-Allow-${what}`, '*');
      if (q.method === 'OPTIONS') return r.end();
      return q.pipe(createWriteStream(`${CACHE}/${q.url.replace(/\W/g, '')}`)).on('finish', () => r.end('ok'));
    })
    .listen(5332, '127.0.0.1');
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-webgpu', '--enable-gpu', '--force_high_performance_gpu'] });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e.message));
    page.on('console', (m) => /^(step|area|nvidia|GPU)/.test(m.text()) && console.log(m.text()));
    await page.goto(`${server.resolvedUrls.local[0]}package.json`);
    await page.evaluate(
      async ({ h, settle, average, out }) => {
        const load = (f) => import(/* @vite-ignore */ f);
        await load('/@vite/client'); // (it defines the constants of vite.config.ts)
        const [shape, solver, balance] = await Promise.all(['shape', 'solver', 'balance'].map((f) => load(`/scripts/cfd/${f}.ts`)));
        const g = { h, nx: Math.round(6900 / h / 64) * 64, ny: Math.round(2400 / h), nz: Math.round(2700 / h), front: 3050 };
        const kind = await shape.bikeFlags(g);
        const area = await shape.silhouette();
        console.log(`area ${area.toFixed(3)} m²`);
        const r = await solver.solve(g, kind, shape.wheels(g), settle, average, (s) => console.log(s));
        const put = (name, body) => fetch(out + name, { method: 'PUT', body });
        await put('mean', new Blob([r.mean]));
        await put('kind', new Blob([kind]));
        await put('json', JSON.stringify({ g, area, steps: settle + average, balance: [64, 80, 96].map((b) => balance.momentum(g, r.mean, b)) }));
      },
      { h, settle, average, out: 'http://127.0.0.1:5332/' },
    );
  } finally {
    await browser.close();
    sink.close();
  }
}

const { packFlow } = await server.ssrLoadModule('/scripts/cfd/pack.ts');
const solved = JSON.parse(readFileSync(`${CACHE}/json`, 'utf8'));
const read = (name, Type) => {
  const b = readFileSync(`${CACHE}/${name}`);
  return new Type(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
// The drag from three boxes behind the bike: they should agree.
console.log('c·A', solved.balance.map((b) => b.cda.toFixed(3)).join(' '), 'm²');
const cda = solved.balance.reduce((s, b) => s + b.cda, 0) / solved.balance.length;
const file = gzipSync(packFlow({ ...solved, cda }, read('mean', Float32Array), read('kind', Uint32Array)), { level: 9 });
writeFileSync(OUT, file);
console.log(`${OUT}: ${(file.length / 1e6).toFixed(2)} MB`);
await server.close();
process.exit(0);
