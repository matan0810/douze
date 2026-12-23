import { describe, expect, it } from 'vitest';
import type { Store } from './games';
import { isKept, keep, parseKept } from './kept';

describe('what stays on the device', () => {
  it('is remembered per group and year', () => {
    const map = new Map<string, string>();
    const store: Store = {
      keys: () => [...map.keys()],
      get: (key) => map.get(key) ?? null,
      set: (key, value) => void map.set(key, value),
      remove: (key) => void map.delete(key),
    };
    keep('a', 2027, store);
    keep('a', 2027, store);
    expect(isKept('a', 2027, store)).toBe(true);
    expect(isKept('b', 2027, store)).toBe(false);
    expect(isKept('a', 2026, store)).toBe(false);
  });

  it('is nothing when what was saved is not a list', () => {
    for (const bad of [null, '{', '{"a":1}', '[1,null]']) expect(parseKept(bad)).toEqual([]);
  });
});
