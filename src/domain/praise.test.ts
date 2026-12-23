import { describe, expect, it } from 'vitest';
import { archive } from './archive';
import { gameFromEdition, type Game } from './game';
import { praises } from './praise';
import { gameStandings } from './stats';
import { game2026 } from './testGame';

describe('a good word for everyone', () => {
  it('finds one for every player of every real final, at most two', () => {
    for (const edition of archive.editions) {
      const game = gameFromEdition(edition, archive.players);
      const found = praises(game);
      for (const s of gameStandings(game)) {
        const list = found.get(s.player) ?? [];
        expect(list.length, `${edition.year} ${s.player}`).toBeGreaterThan(0);
        expect(list.length).toBeLessThanOrEqual(2);
      }
    }
  });

  it('says "the most" of one player only', () => {
    const all = [...praises(game2026()).values()].flat().map((p) => p.kind);
    for (const kind of ['mostExact', 'mostTop', 'nearestWinner', 'bestTail', 'nearestIsrael'])
      expect(all.filter((k) => k === kind).length, kind).toBeLessThanOrEqual(1);
  });

  const small = (orders: string[][]): Game => ({
    ...game2026(),
    finalists: ['a', 'b', 'c'],
    result: ['a', 'b', 'c'],
    players: orders.map((order, i) => ({ ...game2026().players[0], id: `p${i}`, order })) as never,
  });

  it('compares nobody with nobody in a group of one', () => {
    expect(praises(small([['a', 'b', 'c']])).get('p0')).toEqual([{ kind: 'exact', count: 3 }]);
    expect(praises(small([['b', 'c', 'a']])).get('p0')).toEqual([{ kind: 'share', percent: 43 }]);
  });

  it('gives people with the same prediction the same word', () => {
    const found = praises(
      small([
        ['a', 'b', 'c'],
        ['a', 'b', 'c'],
      ]),
    );
    expect(found.get('p0')).toEqual(found.get('p1'));
  });
});
