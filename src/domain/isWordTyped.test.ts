import { describe, expect, it } from 'vitest';
import { STRINGS } from '../i18n/strings';
import { isWordTyped } from './isWordTyped';

describe('isWordTyped', () => {
  it.each(Object.entries(STRINGS))('takes the word of %s as a phone would type it', (_, t) => {
    const word = t.deleteAccount.word;
    const capital = word.charAt(0).toUpperCase() + word.slice(1);
    expect(isWordTyped(word, word)).toBe(true);
    expect(isWordTyped(` ${capital} `, word)).toBe(true);
    expect(isWordTyped(word.slice(0, -1), word)).toBe(false);
    expect(isWordTyped('', word)).toBe(false);
  });
});
