/**
 * Offline and licensing: every asset the app asks for is in public/ (the service worker can only cache what
 * exists), nothing is loaded from another site at run time, and every 3D file outside the code has a credit
 * with a licence that allows commercial use.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';

const root = resolve(__dirname, '..');
const pub = join(root, 'public');

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sources(p, out);
    else if (/\.(ts|css|html)$/.test(name)) out.push(p);
  }
  return out;
}

const files = [...sources(join(root, 'src')), join(root, 'index.html')].map((p) => ({ p, text: readFileSync(p, 'utf8') }));

/** Licences whose terms allow use in a paid app (with attribution where they require it). */
const COMMERCIAL_OK = [/CC BY 4\.0/, /CC0/, /own work/i];

describe('offline', () => {
  it('every asset referenced by the code and the manifest exists in public/', () => {
    const refs = new Set<string>();
    for (const { text } of files) for (const m of text.matchAll(/(?:models|icons|pictures)\/[A-Za-z0-9_-]+\.(?:glb|pack|png|webp|jpg|svg)/g)) refs.add(m[0]);
    const manifest = JSON.parse(readFileSync(join(pub, 'manifest.webmanifest'), 'utf8')) as { icons: { src: string }[] };
    for (const i of manifest.icons) refs.add(i.src);
    expect(refs.size).toBeGreaterThan(0);
    for (const r of refs) expect(existsSync(join(pub, r)), r).toBe(true);
  });

  it('nothing is fetched or imported from another site at run time', () => {
    const remote = /(?:fetch\(|import\(|<script[^>]+src=|<link[^>]+rel="stylesheet"[^>]+href=|url\()\s*['"`]?https?:\/\//;
    for (const { p, text } of files) expect(remote.test(text), p).toBe(false);
  });

  it('the author of a model under CC BY is named in the app (Licences on the home screen)', () => {
    const credit = getMechanism('superbike')!.credit!;
    for (const text of [credit.text.bg, credit.text.en]) expect(text).toMatch(/ROY.*CC BY 4\.0/);
    expect(readFileSync(join(pub, 'models', 'CREDITS.txt'), 'utf8')).toContain(credit.href);
  });

  it('every 3D file has a credit with a licence fit for a paid app', () => {
    const dir = join(pub, 'models');
    const credits = readFileSync(join(dir, 'CREDITS.txt'), 'utf8');
    for (const name of readdirSync(dir).filter((n) => n !== 'CREDITS.txt')) {
      const at = credits.indexOf(name);
      expect(at, `${name} has no entry in CREDITS.txt`).toBeGreaterThanOrEqual(0);
      const entry = credits.slice(at).split(/\n\s*\n/)[0];
      expect(/Licen[cs]e:/.test(entry), `${name}: no licence line`).toBe(true);
      expect(COMMERCIAL_OK.some((r) => r.test(entry)), `${name}: licence not on the list for commercial use`).toBe(true);
    }
  });
});
