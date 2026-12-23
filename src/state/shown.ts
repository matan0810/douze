import { createContext, useContext } from 'react';
import type { GroupGames } from '../../shared/groups';
import type { Game } from '../domain/game';
import type { Failure } from '../net/api';

/**
 * The finals on show: the group's, read from the server, on every viewing screen (home,
 * results, semis, season, reveal, statistics, all the years).
 */
export interface Shown {
  state: 'loading' | 'failed' | 'ready';
  error?: Failure;
  games: ReadonlyMap<number, Game>;
  /** Their years, newest first. */
  years: number[];
  /** The group they are of, as the server sent it. */
  source?: GroupGames;
  /** The final whose end is not given away yet (`watched.ts`), on every one of these screens. */
  waiting?: number;
  /** Its ceremony was watched to the champion, or skipped. */
  onWatched: (year: number) => void;
  reload: () => void;
}

export const ShownContext = createContext<Shown | null>(null);

export function useShown(): Shown {
  const shown = useContext(ShownContext);
  if (!shown) throw new Error('useShown outside ShownProvider');
  return shown;
}

export function useShownGame(year: number): Game | undefined {
  return useShown().games.get(year);
}

/** The year the results open on: the newest with a result, else the newest there is. */
export function resultYear(shown: Pick<Shown, 'games' | 'years'>): number | undefined {
  return shown.years.find((y) => shown.games.get(y)?.result) ?? shown.years[0];
}
