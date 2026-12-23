import { describe, expect, it } from 'vitest';
import type { Standing } from '../../domain/scoring';
import { compared } from './compared';

const table = ['a', 'b', 'c', 'd', 'e'].map((player, i): Standing => ({
  player,
  rank: i + 1,
  total: 50 - i,
  max: 100,
  share: 0.5,
  rows: [],
  exact: 0,
  close: 0,
}));
const ids = (...args: Parameters<typeof compared>) => compared(...args).map((s) => s.player);

describe('who stands beside the real order', () => {
  it('is everyone in a group of three', () => {
    expect(ids(table.slice(0, 3), 'c', undefined)).toEqual(['a', 'b', 'c']);
  });

  it('is me, the champion and the next in line in a larger one', () => {
    expect(ids(table, 'e', undefined)).toEqual(['e', 'a', 'b']);
    expect(ids(table, 'a', undefined)).toEqual(['a', 'b', 'c']);
  });

  it('takes whoever was chosen, and does without me when I did not play', () => {
    expect(ids(table, 'e', 'd')).toEqual(['e', 'a', 'd']);
    expect(ids(table, 'e', 'a')).toEqual(['e', 'a', 'b']);
    expect(ids(table, undefined, 'd')).toEqual(['a', 'd', 'b']);
  });
});
