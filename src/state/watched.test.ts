import { describe, expect, it } from 'vitest';
import { archive } from '../domain/archive';
import { emptyGame, gameFromEdition, type Game } from '../domain/game';
import { parseWatched, waitingYear, withWatched } from './watched';

describe('what was saved on the device', () => {
  it('is read back checked', () => {
    expect(parseWatched({ a: 2026, b: '2026', c: 2.5, ['x'.repeat(50)]: 2026 })).toEqual({
      a: 2026,
    });
    for (const bad of [null, [], 'a', 3]) expect(parseWatched(bad)).toBeUndefined();
  });

  it('never goes back to an earlier year, and keeps the groups apart', () => {
    expect(withWatched({ a: 2027, b: 2025 }, 'a', 2026)).toEqual({ a: 2027, b: 2025 });
    expect(withWatched({}, 'a', 2026)).toEqual({ a: 2026 });
  });
});

describe('the final that waits for its ceremony', () => {
  const past = archive.editions.map((e) => gameFromEdition(e, archive.players));
  const waiting = (games: Game[], known?: number) =>
    waitingYear(
      new Map(games.map((g) => [g.year, g])),
      games.map((g) => g.year),
      known,
    );

  it('is the newest one, until it is watched', () => {
    expect(waiting(past)).toBe(2026);
    expect(waiting(past, 2025)).toBe(2026);
    expect(waiting(past, 2026)).toBeUndefined();
  });

  it('is none once the next year is open, or while nobody has a score', () => {
    expect(waiting([emptyGame(2027), ...past])).toBeUndefined();
    expect(waiting(past.map((g) => ({ ...g, players: [] })))).toBeUndefined();
    expect(waiting([])).toBeUndefined();
  });
});
