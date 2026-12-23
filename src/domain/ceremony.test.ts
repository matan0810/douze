import { describe, expect, it } from 'vitest';
import { favourite, leaders, race, scenes, told } from './ceremony';
import { gameStandings } from './stats';
import { game2026 } from './testGame';

const kinds = (list: ReturnType<typeof scenes>) =>
  list.map((s) => (s.kind === 'country' ? s.place : s.kind === 'person' ? `p${s.rank}` : s.kind));

describe('the reveal ceremony', () => {
  it('tells 2026 from the last country to the champion', () => {
    const game = game2026();
    const list = scenes(gameStandings(game), game.finalists.length);
    expect(kinds(list).slice(0, 3)).toEqual(['intro', 25, 24]);
    expect(kinds(list).slice(-7)).toEqual([2, 'winner', 'p3', 'p2', 'drum', 'p1', 'all']);
    expect(list.filter((s) => s.kind === 'person').map((s) => s.players)).toEqual([
      ['ori'],
      ['adi'],
      ['matan'],
    ]);
  });

  it('gives everyone after the third a scene together, and people level on a place one too', () => {
    const table = [1, 1, 3, 4, 5].map((rank, i) => ({ player: `p${i}`, rank }));
    const list = scenes(table, 3);
    expect(kinds(list)).toEqual(['intro', 3, 2, 'winner', 'rest', 'p3', 'drum', 'p1', 'all']);
    expect(list.at(-2)).toMatchObject({ players: ['p0', 'p1'] });
  });

  it('has nothing to tell without a scored prediction', () => {
    expect(scenes([], 25)).toEqual([]);
  });

  it('keeps the places secret until the people come', () => {
    expect(told({ kind: 'country', place: 2 })).toBe(false);
    expect(told({ kind: 'winner' })).toBe(false);
    expect(told({ kind: 'drum' })).toBe(false);
    expect(told({ kind: 'person', rank: 3, players: [] })).toBe(true);
  });

  it('adds the points up to the final table, in the order of the group', () => {
    const game = game2026();
    const end = race(game, 1);
    expect(end.map((r) => r.player)).toEqual(game.players.map((p) => p.id));
    expect(Object.fromEntries(end.map((r) => [r.player, r.total]))).toEqual(
      Object.fromEntries(gameStandings(game).map((s) => [s.player, s.total])),
    );
    for (const r of race(game, 25)) expect(r.total).toBe(r.gained);
  });

  it('shows the first four of a large group, and always me', () => {
    const run = (player: string, rank: number) => ({
      player,
      rank,
      predicted: 1,
      gained: 1,
      exact: false,
      joker: false,
      total: 50 - rank,
    });
    const all = [run('e', 5), run('a', 1), run('d', 4), run('c', 3), run('b', 2), run('f', 6)];
    expect(leaders(all, 'b').map((r) => r.player)).toEqual(['a', 'b', 'c', 'd']);
    expect(leaders(all, 'f').map((r) => r.player)).toEqual(['a', 'b', 'c', 'f']);
    expect(leaders(all.slice(0, 3), 'a').map((r) => r.player)).toEqual(['e', 'a', 'd']);
  });

  it('knows the favourite', () => {
    const found = favourite(game2026());
    expect(found?.count).toBeGreaterThan(0);
  });
});
