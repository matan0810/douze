import { describe, expect, it } from 'vitest';
import { archive } from './archive';
import { gameFromEdition } from './game';
import { podium } from './podium';
import { game2026 } from './testGame';

describe('the podium of a group', () => {
  it('stands by titles over the finals played, with the winners each one won with', () => {
    const games = archive.editions.map((e) => gameFromEdition(e, archive.players));
    const found = podium(games);
    expect(found?.by).toBe('titles');
    expect(found?.rows.map((r) => [r.id, r.rank, r.titles, r.won])).toEqual([
      ['ori', 1, 2, ['switzerland', 'austria']],
      ['matan', 2, 1, ['bulgaria']],
      ['adi', 3, 0, []],
    ]);
    // Without a title yet, it is the highest place that is said.
    expect(found?.rows.at(-1)?.highest).toBe(2);
  });

  it('stands by points after a single final', () => {
    const found = podium([game2026()]);
    expect(found?.by).toBe('points');
    expect(found?.rows.map((r) => [r.id, r.points])).toEqual([
      ['matan', 158],
      ['adi', 145],
      ['ori', 139],
    ]);
  });

  it('is empty before the first result', () => {
    expect(podium([{ ...game2026(), result: null }])).toBeUndefined();
  });

  it('gives players level in everything the same place', () => {
    const game = game2026();
    const twin = game.players[0];
    if (!twin) throw new Error('no players');
    const found = podium([{ ...game, players: [...game.players, { ...twin, id: 'twin' }] }]);
    expect(found?.rows.map((r) => r.rank)).toEqual([1, 2, 2, 4]);
  });
});
