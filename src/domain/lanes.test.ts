import { describe, expect, it } from 'vitest';
import { lanes } from './lanes';

describe('people on one line of places', () => {
  it('stay on one lane while nobody covers another', () => {
    expect(lanes([5, 1, 9], 2)).toEqual([0, 0, 0]);
  });

  it('go up a lane when they would cover each other, and come back down after', () => {
    expect(lanes([5, 5, 6, 8], 2)).toEqual([0, 1, 2, 0]);
  });

  it('never cover one another, for forty people on 25 places', () => {
    const places = Array.from({ length: 40 }, (_, i) => 1 + ((i * 7) % 25));
    for (const gap of [1, 2]) {
      const found = lanes(places, gap);
      places.forEach((a, i) =>
        places.forEach((b, j) => {
          if (i < j && found[i] === found[j]) expect(Math.abs(a - b)).toBeGreaterThanOrEqual(gap);
        }),
      );
    }
    expect(Math.max(...lanes(places, 1))).toBe(1);
  });
});
