import type { Game } from '../domain/game';
import { gameStandings } from '../domain/stats';

/**
 * The newest final this device knows the end of, per group: its ceremony was watched here, or
 * skipped. Kept on the device, so a new one asks once more.
 */
export type Watched = Readonly<Record<string, number>>;

export const WATCHED_KEY = 'eurorank:watched';
const MAX_GROUPS = 100;

export function parseWatched(value: unknown): Watched | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  return Object.fromEntries(
    Object.entries(value)
      .filter((e): e is [string, number] => e[0].length < 40 && Number.isInteger(e[1]))
      .slice(-MAX_GROUPS),
  );
}

export function withWatched(watched: Watched, group: string, year: number): Watched {
  return { ...watched, [group]: Math.max(year, watched[group] ?? 0) };
}

/**
 * The final whose end must not be given away yet: the newest year of the group, once it has a
 * table and until its ceremony is watched. When the next year opens it is history, and open.
 */
export function waitingYear(
  games: ReadonlyMap<number, Game>,
  years: readonly number[],
  known: number | undefined,
): number | undefined {
  const [newest] = years;
  const game = newest === undefined ? undefined : games.get(newest);
  if (!game?.result || (known ?? 0) >= game.year) return undefined;
  return gameStandings(game).length ? game.year : undefined;
}
