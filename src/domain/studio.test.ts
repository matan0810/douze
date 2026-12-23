import { describe, expect, it } from 'vitest';
import { withMe } from './ceremony';
import { gameStandings } from './stats';
import { averageGuess, hitsSoFar, liveTable, personNumbers } from './studio';
import { game2026 } from './testGame';

const game = game2026();
const table = gameStandings(game);
const named = (id: string | undefined) => game.players.find((p) => p.id === id)?.name.en;

describe('the live table', () => {
  it('ends as the final table, and starts with nobody moving', () => {
    expect(liveTable(game, 1).map((r) => [r.player, r.total])).toEqual(
      table.map((s) => [s.player, s.total]),
    );
    expect(liveTable(game, 25).every((r) => r.moved === 0)).toBe(true);
  });

  it('says how many places a country moved each player', () => {
    for (let place = 24; place >= 1; place--) {
      const before = liveTable(game, place + 1);
      for (const r of liveTable(game, place))
        expect(r.rank + r.moved).toBe(before.find((b) => b.player === r.player)?.rank);
    }
  });

  it('keeps me in a table cut short', () => {
    const rows = ['a', 'b', 'c', 'd'].map((player) => ({ player }));
    expect(withMe(rows, 'd', 2).map((r) => r.player)).toEqual(['a', 'd']);
    expect(withMe(rows, 'a', 2).map((r) => r.player)).toEqual(['a', 'b']);
    expect(withMe(rows, undefined, 9)).toHaveLength(4);
  });
});

describe('the details', () => {
  it('averages the guesses', () => {
    expect(averageGuess(liveTable(game, 4))).toBeCloseTo(5 / 3);
    expect(averageGuess([])).toBe(0);
  });

  it('counts only the hits already told', () => {
    const [matan] = table;
    expect(named(matan?.player)).toBe('Matan');
    expect(hitsSoFar(table, 24).get(matan?.player ?? '')).toEqual(['united-kingdom']);
    expect(hitsSoFar(table, 1).get(matan?.player ?? '')).toHaveLength(2);
  });

  it("sums up a person's prediction", () => {
    expect(table[0] && personNumbers(table[0])).toEqual({
      exact: 2,
      oneOff: 4,
      top: 9,
      percent: 56,
    });
  });
});
