import { describe, expect, it } from 'vitest';
import { climb, dwell, favourite, leaders, race, scenes, sealedFrom, told } from './ceremony';
import { gameStandings } from './stats';
import { archive } from './archive';
import { gameFromEdition } from './game';
import { game2026 } from './testGame';

const kinds = (list: ReturnType<typeof scenes>) =>
  list.map((s) => (s.kind === 'country' ? s.place : s.kind === 'person' ? `p${s.rank}` : s.kind));

const finals = archive.editions.map((e) => gameFromEdition(e, archive.players));

describe('how high the columns stand', () => {
  it.each(finals)('only ever goes up, and the higher has more points: $year', (game) => {
    const size = game.finalists.length;
    const heights = climb(game);
    expect([...heights.keys()][0]).toBe(size);
    expect(heights.has(sealedFrom(size))).toBe(false);
    for (const [place, high] of heights) {
      const total = new Map(race(game, place).map((r) => [r.player, r.total]));
      for (const [id, h] of high) {
        expect(h, `${id} at ${place}`).toBeGreaterThanOrEqual(heights.get(place + 1)?.get(id) ?? 0);
        expect(h).toBeLessThanOrEqual(1);
        for (const [other, g] of high)
          expect(Math.sign(h - g)).toBe(Math.sign((total.get(id) ?? 0) - (total.get(other) ?? 0)));
      }
    }
    // The lead at the end can be seen, not only told.
    const last = [...(heights.get(sealedFrom(size) + 1)?.values() ?? [])];
    expect(Math.max(...last) - Math.min(...last)).toBeGreaterThan(0.15);
  });
});

describe('the reveal ceremony', () => {
  it('tells 2026 from the last country to the champion', () => {
    const game = game2026();
    const order = game.players.map((p) => p.id);
    const list = scenes(gameStandings(game), game.finalists.length, order);
    expect(kinds(list).slice(0, 3)).toEqual(['intro', 25, 24]);
    expect(kinds(list).slice(-6)).toEqual([2, 'winner', 'p3', 'drum', 'p1', 'all']);
    expect(list.filter((s) => s.kind === 'person').map((s) => s.players)).toEqual([
      ['ori'],
      ['matan'],
    ]);
    // The two still in stand in the group's order, not the table's.
    const duel = list.find((s) => s.kind === 'drum')?.players;
    expect(duel).toEqual(order.filter((id) => id !== 'ori'));
  });

  it('never shows who came after the third, and lets people level on a place share a scene', () => {
    const table = [1, 1, 3, 4, 5].map((rank, i) => ({ player: `p${i}`, rank }));
    const list = scenes(table, 3, ['p4', 'p1', 'p0']);
    expect(kinds(list)).toEqual(['intro', 3, 2, 'winner', 'p3', 'drum', 'p1', 'all']);
    expect(list.at(-2)).toMatchObject({ players: ['p0', 'p1'] });
    // Two champions look, until the light, like a first and a second.
    expect(list.at(-3)).toEqual({ kind: 'drum', players: ['p1', 'p0'] });
    const level = [1, 2, 2, 4].map((rank, i) => ({ player: `p${i}`, rank }));
    expect(scenes(level, 3).find((s) => s.kind === 'drum')).toMatchObject({
      players: ['p0', 'p1', 'p2'],
    });
  });

  it('leads one person on their own to the stage too', () => {
    const game = game2026();
    const alone = { ...game, players: game.players.filter((p) => p.id === 'matan') };
    const list = scenes(gameStandings(alone), game.finalists.length, ['matan']);
    expect(kinds(list).slice(-4)).toEqual(['winner', 'drum', 'p1', 'all']);
  });

  it('has nothing to tell without a scored prediction', () => {
    expect(scenes([], 25)).toEqual([]);
  });

  it('keeps the places secret until the people come', () => {
    expect(told({ kind: 'country', place: 2 })).toBe(false);
    expect(told({ kind: 'winner' })).toBe(false);
    expect(told({ kind: 'drum', players: [] })).toBe(false);
    expect(told({ kind: 'person', rank: 3, players: [] })).toBe(true);
  });

  it('goes on by itself, longer the higher the place, until the dark', () => {
    const at = (place: number) => dwell({ kind: 'country', place }) ?? 0;
    for (let place = 25; place > 2; place--)
      expect(at(place - 1), `place ${place - 1}`).toBeGreaterThanOrEqual(at(place));
    expect(at(10)).toBeGreaterThan(2 * at(11));
    expect(dwell({ kind: 'person', rank: 3, players: [] })).toBeGreaterThan(at(2));
    expect(dwell({ kind: 'intro' })).toBeUndefined();
    expect(dwell({ kind: 'drum', players: [] })).toBeUndefined();
    expect(dwell({ kind: 'person', rank: 1, players: [] })).toBeUndefined();
  });

  it('seals the points before the last countries, but not all of a small final', () => {
    expect(sealedFrom(25)).toBe(5);
    expect(sealedFrom(26)).toBe(5);
    expect(sealedFrom(10)).toBe(2);
    expect(sealedFrom(4)).toBe(0);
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
