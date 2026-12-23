import type { GroupGames } from '../../shared/groups';
import { isFinalEntry } from '../../shared/years';

/**
 * What waits for a person in their group, for the home page's first card: their prediction
 * of the newest year's final, or the year to come.
 */
export type MyTurn =
  /** The newest year is over (or there is none): the next one is for a manager to open. */
  | { kind: 'next'; year: number }
  | { kind: 'predict'; year: number; placed: number; of: number }
  /** Predictions have closed and the result is not in yet. */
  | { kind: 'closed'; year: number };

export function myTurn({ group, years }: GroupGames, thisYear: number): MyTurn {
  const [newest] = [...years].sort((a, b) => b.year - a.year);
  if (!newest) return { kind: 'next', year: thisYear };
  const final = newest.stages.find((s) => s.stage === 'final');
  if (!final || final.result) return { kind: 'next', year: newest.year + 1 };
  if (final.locked) return { kind: 'closed', year: newest.year };
  const mine = final.entries.find((e) => e.member === group.me.id)?.entry;
  return {
    kind: 'predict',
    year: newest.year,
    placed: mine && isFinalEntry(mine) ? mine.order.length : 0,
    of: final.countries.length,
  };
}
