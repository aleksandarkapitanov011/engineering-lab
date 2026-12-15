/** Check stable views against an explicitly selected reference. Never approve new images automatically. */
import { chromium } from 'playwright';
import pixelmatch from 'pixelmatch';
import sharp from 'sharp';
import { join } from 'node:path';

export async function inspectImage(file, reference) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  let foreground = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (Math.abs(data[i] - data[0]) + Math.abs(data[i+1] - data[1]) + Math.abs(data[i+2] - data[2]) < 30) continue;
    foreground++;
    const x = i / 4 % width, y = Math.floor(i / 4 / width);
    if (!x || !y || x === width - 1 || y === height - 1) throw new Error('Clipped view: ' + file);
  }
  if (foreground < width * height * 0.02) throw new Error('Blank or tiny model: ' + file);
  if (!reference) return;
  const before = await sharp(reference).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (before.info.width !== width || before.info.height !== height) throw new Error('Reference dimensions changed');
  const diff = Buffer.alloc(data.length);
  const changes = pixelmatch(before.data, data, diff, width, height, { threshold: 0.1 });
  if (changes > width * height * 0.002) {
    await sharp(diff, { raw: { width, height, channels: 4 } }).png().toFile(file + '.diff.png');
    throw new Error('Visual change: ' + changes + ' pixels in ' + file);
  }
}

export async function capture(url, id, spec, out, baseline) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN, args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 480, height: 480 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || /GL_INVALID_/.test(m.text())) errors.push(m.text()); });
    await page.goto(url + 'factory-view.html');
    const images = await page.evaluate(async ({ id, spec }) => {
      const { makeDrive } = await import('/src/mechanisms/drive-kit/index.ts');
      const { MechanismScene } = await import('/src/three/mechanismScene.ts');
      const T = await import('/scripts/factory/three.mjs');
      const scene = new T.Scene();
      const rig = new MechanismScene(makeDrive(id, spec));
      scene.add(rig.root, new T.HemisphereLight(0xffffff, 0xaaaaff, 2));
      const key = new T.DirectionalLight(0xffffff, 3);
      key.position.set(1, 2, 3);
      scene.add(key);
      const renderer = new T.WebGLRenderer({ antialias: true });
      renderer.setSize(480, 480);
      renderer.setClearColor(0x18202d);
      rig.update(0);
      const box = new T.Box3().setFromObject(rig.root);
      const centre = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() * 0.53;
      const camera = new T.OrthographicCamera(-r, r, r, -r, 1, 1500);
      const images = {};
      for (const [view, direction] of Object.entries({ front: [0,0,1], iso: [1,0.7,1.8], rear: [-1,0.6,-2] })) {
        camera.position.copy(centre).addScaledVector(new T.Vector3(...direction), 300);
        camera.lookAt(centre);
        rig.inputAngle = (view === 'front' ? 0 : view === 'iso' ? Math.PI : 2 * Math.PI) / (spec.driver || 1);
        rig.update(0);
        renderer.render(scene, camera);
        images[view] = renderer.domElement.toDataURL().split(',')[1];
      }
      rig.dispose();
      renderer.dispose();
      return images;
    }, { id, spec });
    if (errors.length) throw new Error(errors.join('\n'));
    for (const [view, data] of Object.entries(images)) {
      const file = join(out, view + '.png');
      await sharp(Buffer.from(data, 'base64')).png().toFile(file);
      await inspectImage(file, baseline && join(baseline, view + '.png'));
    }
  } finally { await browser.close(); }
}
