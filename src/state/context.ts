import { createContext, useContext } from 'react';
import type { Game } from '../domain/game';

/**
 * The finals this device knows: the archive's, and those people kept on it before everything
 * moved into groups (1.0.0). They are offered for a move, and only their person drops them.
 */
export interface Games {
  /** By year. */
  games: ReadonlyMap<number, Game>;
  /** Whether this device's final differs from the site's archive. */
  edited: (year: number) => boolean;
  /** Drops the device's copy of a year. */
  drop: (year: number) => void;
}

export const GamesContext = createContext<Games | null>(null);

export function useGames(): Games {
  const games = useContext(GamesContext);
  if (!games) throw new Error('useGames outside GamesProvider');
  return games;
}

/** The final of one year, or undefined if this device does not know it. */
export function useGame(year: number) {
  const games = useGames();
  return games.games.get(year);
}
