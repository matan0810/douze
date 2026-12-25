import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STRINGS } from '../src/i18n/strings';
import { drawnFrom, STAMP } from './brandStamp';

const root = (path: string) => new URL(`../${path}`, import.meta.url);
const read = (path: string) => readFileSync(root(path), 'utf8');

describe('the brand', () => {
  it('has its pictures drawn: the card, the home-screen icons and the manifest', () => {
    for (const file of [
      'apple-touch-icon.png',
      'brand/card.jpg',
      'brand/icon-192.png',
      'brand/icon-512.png',
      'brand/icon-maskable-512.png',
      'manifest.webmanifest',
    ])
      expect(existsSync(root(`public/${file}`)), `public/${file}`).toBe(true);
  });

  it('has them drawn from the mark as it is now (otherwise: node scripts/brand.ts)', () => {
    expect(readFileSync(STAMP, 'utf8').trim()).toBe(drawnFrom());
  });

  it('says one name and one slogan wherever the address travels', () => {
    const { brand, slogan } = STRINGS.he;
    expect(JSON.parse(read('public/manifest.webmanifest'))).toMatchObject({
      name: brand,
      short_name: brand,
      description: slogan,
    });
    expect(read('index.html')).toContain(`<title>${brand}</title>`);
    expect(read('vite.config.ts')).toContain(`content: '${brand} · ${slogan}'`);
    // Drawn into the card, so a new slogan is a new card.
    expect(read('scripts/brand.ts')).toContain(slogan);
  });
});
