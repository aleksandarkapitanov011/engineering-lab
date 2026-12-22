/** Exercise a production build on a phone viewport, including an offline reload in each language. */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const id = process.argv[2] ?? 'spur-gear';
if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error('Expected catalogue ID');
const out = join('coverage', 'browser', id);
mkdirSync(out, { recursive: true });
const server = await preview({ build: { outDir: process.env.LAB_PREVIEW_DIR || 'dist' }, preview: { host: '127.0.0.1', port: 4173 } });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN, args: ['--enable-unsafe-swiftshader'] }).catch(async error => {
  await server.close();
  throw error;
});
const tabs = {
  model: '.model-tab .viewport canvas',
  assemble: '.asm-tab .viewport canvas',
  drawing: '.drawing-sheet svg',
  theory: '.nb-book',
};

try {
  for (const lang of ['bg', 'en']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const issues = [];
    page.setDefaultTimeout(90000);
    page.on('console', message => {
      const text = message.text();
      if (text.startsWith('Studio ')) console.log(text);
      if ((message.type() === 'error' || /GL_INVALID_|Shader Error/.test(text)) && !issues.includes(text)) {
        issues.push(text);
      }
    });
    page.on('pageerror', error => { console.error(error.message); issues.push(error.message); });
    page.on('response', res => { if (res.status() >= 400) issues.push(res.url()); });
    await page.addInitScript(value => localStorage.setItem('engineering-lab:lang', value), lang);
    const base = server.resolvedUrls.local[0] + '#/m/' + id + '/';
    for (const [tab, selector] of Object.entries(tabs)) {
      await page.goto(base + tab);
      console.log(lang, tab, page.url());
      await page.locator(selector).first().waitFor();
      if (tab === 'model') {
        await page.waitForFunction(() => !!navigator.serviceWorker.controller);
        console.log(lang, 'offline cache ready');
        await page.context().setOffline(true);
        await page.reload();
        await page.locator(selector).first().waitFor();
      }
      for (const [width, height] of [[390, 844], [844, 390]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const text = await page.locator('body').innerText();
        if (lang === 'en' && /[Ѐ-ӿ]/.test(text)) issues.push(tab + ': Cyrillic in English');
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) issues.push(tab + ': horizontal overflow');
        await page.screenshot({ path: join(out, `${lang}-${tab}-${width}.png`) });
      }
      if (tab === 'model') {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator('.cine-btn').click();
        await page.waitForFunction(() => performance.getEntriesByName('studio-maps-ready').length > 0);
        await page.locator('.cine-busy').waitFor({ state: 'hidden' });
        await page.screenshot({ path: join(out, `${lang}-studio.png`) });
        await page.locator('.cine-bar button').last().click();
        await page.locator('.model-tab:not(.cine) .cine-btn').waitFor();
      }
    }
    await page.close();
    if (issues.length) throw new Error(issues.join('\n'));
    console.log(id, lang, 'offline reload and four tabs passed');
  }
} finally {
  await browser.close();
  await server.close();
}
