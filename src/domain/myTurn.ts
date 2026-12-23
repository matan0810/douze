import type { GroupGames } from '../../shared/groups';
import { isFinalEntry, qualifierCount, type Stage, type StageView } from '../../shared/years';

/**
 * What waits for a person in their group, for the home page's first card: their prediction
 * of the newest year, or the year to come. The final leads once its countries are known; until
 * then the semis do, one after the other.
 */
export type MyTurn =
  /** The newest year is over (or there is none): the next one is for a manager to open. */
  | { kind: 'next'; year: number }
  | { kind: 'predict'; year: number; stage: Stage; placed: number; of: number }
  /** Predictions have closed and the result is not in yet. */
  | { kind: 'closed'; year: number; stage: Stage }
  /** The semis are over, and a manager has still to set the final's countries. */
  | { kind: 'field'; year: number };

export function myTurn({ group, years }: GroupGames, thisYear: number): MyTurn {
  const [newest] = [...years].sort((a, b) => b.year - a.year);
  if (!newest?.stages.length) return { kind: 'next', year: newest?.year ?? thisYear };
  const { year, stages } = newest;
  const find = (stage: Stage) => stages.find((s) => s.stage === stage);
  const final = find('final');
  const semis = [find('semi-1'), find('semi-2')].filter((s): s is StageView => !!s);
  const stage = final ?? semis.find((s) => !s.locked) ?? semis.find((s) => !s.result);
  if (!stage) return { kind: 'field', year };
  if (final?.result) return { kind: 'next', year: year + 1 };
  if (stage.locked) return { kind: 'closed', year, stage: stage.stage };
  const mine = stage.entries.find((e) => e.member === group.me.id)?.entry;
  return {
    kind: 'predict',
    year,
    stage: stage.stage,
    placed: !mine ? 0 : isFinalEntry(mine) ? mine.order.length : mine.picks.length,
    of: final ? final.countries.length : qualifierCount(stage.countries),
  };
}
