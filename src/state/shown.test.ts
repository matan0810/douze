import { describe, expect, it } from 'vitest';
import { archive } from '../domain/archive';
import { emptyGame, gameFromEdition, type Game } from '../domain/game';
import { resultYear } from './shown';

const past = archive.editions.map((e) => gameFromEdition(e, archive.players));
const shown = (games: Game[]) => ({
  games: new Map(games.map((g) => [g.year, g])),
  years: games.map((g) => g.year),
});

describe('the year the results open on', () => {
  it('is the last one with a result, while the next is still being predicted', () => {
    expect(resultYear(shown([emptyGame(2027), ...past]))).toBe(2026);
  });

  it('is the newest when none has a result, and none without years', () => {
    expect(resultYear(shown([emptyGame(2028), emptyGame(2027)]))).toBe(2028);
    expect(resultYear(shown([]))).toBeUndefined();
  });
});
