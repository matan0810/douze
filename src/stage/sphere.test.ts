import { describe, expect, it } from 'vitest';
import { mirrors, seen } from './sphere';

describe('mirrors', () => {
  it('covers the whole ball, band by band, with no gap around', () => {
    const all = mirrors(12);
    for (const band of new Set(all.map((m) => m.top))) {
      const around = all.filter((m) => m.top === band).reduce((sum, m) => sum + m.width, 0);
      expect(around).toBeCloseTo(2 * Math.PI);
    }
    expect(Math.min(...all.map((m) => m.top))).toBe(0);
    expect(Math.max(...all.map((m) => m.bottom))).toBeCloseTo(Math.PI);
  });

  it('is the same ball every time', () => {
    expect(mirrors(9)).toEqual(mirrors(9));
  });
});

describe('seen', () => {
  it('keeps every place on the ball', () => {
    for (const [top, around] of [
      [0, 0],
      [1, 2],
      [2.5, 5],
    ] as const)
      expect(Math.hypot(...seen(top, around))).toBeCloseTo(1);
  });

  it('shows the crown, and hides the foot', () => {
    expect(seen(0, 0)[2]).toBeGreaterThan(0);
    expect(seen(Math.PI, 0)[2]).toBeLessThan(0);
  });
});
