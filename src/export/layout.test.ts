import { describe, expect, it } from 'vitest';
import { columnsFor, shorten } from './layout';

describe('the shared picture of a table', () => {
  it('stands a few in one column and many in two', () => {
    expect([2, 6, 7, 39].map(columnsFor)).toEqual([1, 1, 2, 2]);
  });

  it('cuts only a name that does not fit', () => {
    const within = (n: number) => (text: string) => [...text].length <= n;
    expect(shorten('מתן', within(5))).toBe('מתן');
    expect(shorten('Alexandra', within(5))).toBe('Alex…');
    expect(shorten('Anna Maria', within(6))).toBe('Anna…');
    expect(shorten('Alexandra', () => false)).toBe('A');
  });
});
