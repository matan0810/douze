import { describe, expect, it } from 'vitest';
import { countryById } from '../domain/archive';
import { fit } from './fit';

/** The size it comes to on a stage of `width` pixels. */
function at(text: string, max: number, width: number): number {
  const [, share] = /\/ ([\d.]+)\)/.exec(fit(text, max)) ?? [];
  return Math.min(max, width / Number(share));
}

describe('fit', () => {
  it('leaves a short name at its full size', () => {
    expect(at('Ori', 160, 358)).toBe(160);
  });

  it('shrinks a long name, and an empty one does not break it', () => {
    expect(at('Bosnia and Herzegovina', 160, 288)).toBeLessThan(40);
    expect(fit('', 80)).toContain('80px');
  });

  it('leaves room for what stands beside it', () => {
    expect(fit('Matan', 200, 0.5)).toBe(fit('MatanMatan', 200));
  });

  it('keeps every country readable on the narrowest phone', () => {
    for (const { name } of countryById.values())
      for (const text of [name.he, name.en]) expect(at(text, 100, 288)).toBeGreaterThan(24);
  });
});
