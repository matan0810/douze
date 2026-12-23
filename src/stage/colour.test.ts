import { describe, expect, it } from 'vitest';
import { css, distance, fromHex, mix, scale, WHITE } from './colour';

describe('colour', () => {
  it('reads a token, and shows a missing one as white', () => {
    expect(fromHex(' #ff8000 ')).toEqual([255, 128, 0]);
    expect(fromHex('')).toEqual(WHITE);
    expect(fromHex('red')).toEqual(WHITE);
  });

  it('mixes, darkens and measures', () => {
    expect(mix([0, 0, 0], [100, 200, 50], 0.5)).toEqual([50, 100, 25]);
    expect(scale([100, 50, 10], 0.5)).toEqual([50, 25, 5]);
    expect(distance([0, 0, 0], [3, 4, 0])).toBe(5);
    expect(css([1.4, 2.6, 3], 0.5)).toBe('rgb(1 3 3 / 0.5)');
  });
});
