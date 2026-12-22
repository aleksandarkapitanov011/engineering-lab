/** Pictures that come with the app (public/pictures, listed in pictures.json) instead of being drawn on the device. */
import shipped from './pictures.json';

const PICTURES = shipped as Record<string, string>;
/** Dev: draw every picture again (?pictures=regen, see thumbs.ts). */
export const REGEN = import.meta.env.DEV && typeof location !== 'undefined' && /[?&]pictures=regen\b/.test(location.search);

/** The address of a shipped picture, or null when there is none. */
export function shippedPicture(id: string): string | null {
  const file = REGEN ? undefined : PICTURES[id];
  return file ? `${import.meta.env.BASE_URL}pictures/${file}` : null;
}

/** The addresses of all the model views on a mechanism's drawings. */
export const viewPictures = (mech: string): string[] =>
  Object.keys(PICTURES)
    .filter((id) => id.startsWith(`view:${mech}:`))
    .map((id) => shippedPicture(id)!)
    .filter(Boolean);

/** Names of the pictures a loaded model needs on its other pages; scripts/bake-model.mjs draws them all. */
export const trayPicture = (mech: string, part: string): string => `tray:${mech}:${part}`;
/** A view on a drawing sheet: its whole description (long) makes the name, as a short hash. */
export function viewPicture(key: string): string {
  let a = 0x811c9dc5;
  let b = 0x1b873593;
  for (let i = 0; i < key.length; i++) {
    a = Math.imul(a ^ key.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ key.charCodeAt(i), 0x5bd1e995);
    b ^= b >>> 13;
  }
  const hex = (n: number): string => (n >>> 0).toString(16).padStart(8, '0');
  return `view:${key.split(':')[0]}:${hex(a)}${hex(b)}`;
}
