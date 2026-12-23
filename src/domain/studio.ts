import { race, type Runner } from './ceremony';
import type { Game } from './game';
import type { Standing } from './scoring';

/** What a wide screen has room to say beside the ceremony (DESIGN.md, section 4). */

export interface LiveRow extends Runner {
  /** How many places up (or, below zero, down) this country moved them. */
  moved: number;
}

/** The table once the country in `place` is told, best first. */
export function liveTable(game: Game, place: number): LiveRow[] {
  const size = game.result?.length ?? 0;
  const before = new Map(
    place < size ? race(game, place + 1).map((r) => [r.player, r.rank] as const) : [],
  );
  return race(game, place)
    .map((r) => ({ ...r, moved: (before.get(r.player) ?? r.rank) - r.rank }))
    .sort((a, b) => a.rank - b.rank);
}

export function averageGuess(runners: readonly Runner[]): number {
  return runners.reduce((sum, r) => sum + r.predicted, 0) / Math.max(1, runners.length);
}

/** The countries each player hit from the last place up to this one, the newest first. */
export function hitsSoFar(table: readonly Standing[], place: number): Map<string, string[]> {
  return new Map(
    table.map((s) => [
      s.player,
      s.rows.filter((r) => r.actual >= place && r.off === 0).map((r) => r.country),
    ]),
  );
}

export interface PersonNumbers {
  exact: number;
  oneOff: number;
  /** How many of the real first ten were in theirs. */
  top: number;
  /** Of the full score, in percent. */
  percent: number;
}

export function personNumbers(s: Standing): PersonNumbers {
  return {
    exact: s.exact,
    oneOff: s.rows.filter((r) => r.off === 1).length,
    top: s.rows.filter((r) => r.actual <= 10 && r.predicted <= 10).length,
    percent: Math.round(s.share * 100),
  };
}
