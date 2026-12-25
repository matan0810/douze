import { expect, it } from 'vitest';
import { asksNotToCount, countedToday } from './counted';

const now = Date.UTC(2027, 4, 15, 12);
const empty = { day: '2027-05-15', uses: [] };

it('remembers what was counted today, and starts again tomorrow', () => {
  const saved = { day: '2027-05-15', uses: ['visit'] };
  expect(countedToday(saved, now)).toEqual(saved);
  expect(countedToday(saved, now + 86_400_000)).toEqual({ day: '2027-05-16', uses: [] });
});

it('reads anything else as nothing counted', () => {
  for (const bad of [null, 'visit', [], { day: '2027-05-15', uses: 'visit' }])
    expect(countedToday(bad, now)).toEqual(empty);
  expect(countedToday({ day: '2027-05-15', uses: ['x', 'visit'] }, now).uses).toEqual(['visit']);
});

it('counts nothing where the browser asks not to be followed', () => {
  expect(asksNotToCount({ globalPrivacyControl: true })).toBe(true);
  expect(asksNotToCount({ doNotTrack: '1' })).toBe(true);
  expect(asksNotToCount({ doNotTrack: null })).toBe(false);
});
