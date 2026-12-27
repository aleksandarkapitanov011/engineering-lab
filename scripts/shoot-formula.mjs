/**
 * Pictures of the formula car's source and of the light file from the same cameras, in the same grey paint.
 *   node scripts/shoot-formula.mjs <file.glb> <out-folder> [--source] [--parts] [--own] [--phone] [--only=side,top] [--hide=regex] [--show=regex]
 * --at=x,y,z,dx,dy,dz,width: one close-up of the point x, y, z seen from the direction dx, dy, dz, saved as at.png.
 * --source: the file is in the author's frame (metres, z forward); --parts: a colour for every node; --own: the file's
 * own materials; --phone: 375 × 812; --bare: no wheels; --gloss: a mirror-like paint that shows every ripple.
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const [file, out, ...flags] = process.argv.slice(2);
const has = (f) => flags.includes(`--${f}`);
const value = (f) => flags.find((x) => x.startsWith(`--${f}=`))?.slice(f.length + 3);
/** The source's tyres, rims and the parts turning with them. */
export const WHEELS = '^Body(391|433|579|580)$';
/** Camera: from where, looking at what (m; x forward, y up, z right; the middle of the car is about 0), width seen. */
const VIEWS = {
  front34: [[4.4, 1.9, 3.4], [0.15, 0.42, 0], 5.5],
  rear34: [[-4.4, 1.9, 3.4], [-0.25, 0.42, 0], 5.6],
  side: [[0, 0.8, 9], [0, 0.5, 0], 5.7],
  top: [[0, 9, 0.001], [0, 0, 0], 5.7],
  below: [[0, -9, 0.001], [0, 0, 0], 5.7],
  front: [[9, 0.9, 0], [0, 0.5, 0], 2.3],
  rear: [[-9, 1.1, 0], [0, 0.52, 0], 2.3],
  wing: [[4.9, 1.3, 1.9], [2.15, 0.2, 0.05], 2.1],
  rearwing: [[-4.6, 1.7, 1.5], [-2.0, 0.65, 0], 1.9],
  pod: [[2.4, 1.6, 2.7], [0.1, 0.55, 0.2], 2.3],
};
if (value('at')) {
  const [x, y, z, a, b, c, w] = value('at').split(',').map(Number);
  VIEWS.at = [[x + a, y + b, z + c], [x, y, z], w];
}
const only = value('at') ? ['at'] : value('only')?.split(',') ?? Object.keys(VIEWS);
const size = has('phone') ? { width: 375, height: 812 } : { width: 1200, height: 750 };
mkdirSync(out, { recursive: true });

const page = `<!doctype html><style>body{margin:0;background:#eef0f2}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const o = ${JSON.stringify({ source: has('source'), parts: has('parts'), own: has('own'), gloss: has('gloss'), wheels: !has('bare') && !value('show'), hide: value('hide') ?? (has('bare') ? WHEELS : ''), show: value('show') ?? '' })};
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(${has('phone') ? 2 : 1}); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
r.toneMappingExposure = 0.8; r.toneMapping = THREE.ACESFilmicToneMapping;
const s = new THREE.Scene(); s.background = new THREE.Color('#eef0f2');
s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture;
const key = new THREE.DirectionalLight('#fff', 1.4); key.position.set(3, 6, 4); s.add(key);
const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/model.glb');
const root = new THREE.Group(); root.add(g.scene); s.add(root);
g.scene.updateMatrixWorld(true);
if (o.source) { root.rotation.y = Math.PI / 2; root.scale.setScalar(1.1); root.position.set(3.08, 0.4193, 0); } else { root.scale.setScalar(1e-3); }
const list = []; let k = 0;
const rubber = new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: 0.75 });
const disc = new THREE.MeshStandardMaterial({ color: '#4a4e53', roughness: 0.4, metalness: 0.5 });
// Stand-ins for the wheels that will be built from code: one turned profile each, drawn four times, not in the file.
if (!o.source && o.wheels) for (const [x, inner, outer] of [[1.4707, 0.587, 0.926], [-1.8491, 0.495, 0.92]]) for (const side of [1, -1]) {
  const [R, r0, w] = [0.342, 0.232, (outer - inner) / 2];
  const tyre = [[r0, -w + 0.012], [r0 + 0.03, -w], [R - 0.05, -w], [R - 0.018, -w + 0.012], [R - 0.003, -w + 0.04], [R, 0], [R - 0.003, w - 0.04], [R - 0.018, w - 0.012], [R - 0.05, w], [r0 + 0.03, w], [r0, w - 0.012]];
  const rim = [[0, w - 0.05], [0.05, w - 0.05], [0.06, w - 0.075], [0.2, w - 0.03], [r0, w - 0.012], [r0, -w + 0.012], [r0 - 0.01, -w + 0.012]];
  for (const [profile, m] of [[tyre, rubber], [rim, disc]]) {
    const q = new THREE.Mesh(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), 64), m.clone());
    q.material.side = THREE.DoubleSide; q.rotation.x = side * Math.PI / 2; q.position.set(x, 0.342, side * (inner + outer) / 2); s.add(q);
  }
}
const colours = new Map();
const nameOf = (m) => { let n = m; while (n && !/^(Body\\d+|FRONT_?NOSE|FRONT NOSE)$/.test(n.name) && n.parent && o.source) n = n.parent; return (o.source ? n.name : (m.parent?.name && m.parent !== g.scene ? m.parent.name : m.name)) || m.name; };
g.scene.traverse((m) => { if (m.isMesh) list.push(m); });
const paint = new THREE.MeshStandardMaterial({ color: '#5f6a75', roughness: 0.3, metalness: 0.25, side: THREE.DoubleSide });
if (o.gloss) Object.assign(paint, { roughness: 0.08, metalness: 0.5 });
const dark = new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: 0.6, side: THREE.DoubleSide });
let tris = 0, calls = 0;
for (const m of list) {
  const n = nameOf(m);
  if ((o.hide && new RegExp(o.hide).test(n)) || (o.show && !new RegExp(o.show).test(n))) { m.visible = false; continue; }
  tris += m.geometry.index.count / 3; calls++;
  if (o.parts) { if (!colours.has(n)) colours.set(n, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((k++ * 0.381) % 1, 0.75, 0.3 + 0.3 * ((k * 0.27) % 1)), roughness: 0.6, side: THREE.DoubleSide })); m.material = colours.get(n); }
  else if (!o.own) m.material = new RegExp('${WHEELS}').test(n) ? dark : paint;
}
window.stats = { tris, calls, legend: [...colours].map(([n, c]) => n + ' #' + c.color.getHexString()) };
window.shoot = (from, to, width) => {
  const c = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.05, 60);
  const a = new THREE.Vector3(...to), d = new THREE.Vector3(...from).sub(a).normalize();
  const dist = width / 2 / Math.tan((11 * Math.PI) / 180) / c.aspect;
  c.position.copy(a).addScaledVector(d, dist); if (Math.abs(d.y) > 0.99) c.up.set(0, 0, -1);
  c.lookAt(a); r.render(s, c); r.getContext().finish();
};
window.ready = true;
</script>`;
const type = { '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = createServer((q, a) => {
  const path = decodeURIComponent(q.url.split('?')[0]);
  if (path === '/') return a.setHeader('content-type', 'text/html').end(page);
  const f = path === '/model.glb' ? resolve(file) : path.startsWith('/node_modules/three/') && !path.includes('..') ? join(process.cwd(), path) : '';
  if (!f || !existsSync(f)) return a.writeHead(404).end();
  a.setHeader('content-type', type[extname(f)] ?? 'application/octet-stream');
  createReadStream(f).pipe(a);
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : { channel: 'msedge', args: ['--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await browser.newPage({ viewport: size, deviceScaleFactor: has('phone') ? 2 : 1 });
  p.on('pageerror', (e) => console.error(e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/`);
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  const stats = await p.evaluate(() => window.stats);
  console.log(`${stats.tris} triangles, ${stats.calls} meshes`);
  if (has('parts')) console.log(stats.legend.join('\n'));
  for (const v of only) {
    await p.evaluate((a) => window.shoot(...a), VIEWS[v]);
    await p.screenshot({ path: join(out, `${v}.png`) });
  }
} finally {
  await browser.close();
  server.close();
}
