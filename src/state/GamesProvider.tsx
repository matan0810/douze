import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { differs } from '../domain/game';
import { GamesContext, type Games } from './context';
import { baselineGame, browserStore, GAME_PREFIX, loadGames } from './games';

/** Reads the finals kept on this device once, for the whole page. */
export function GamesProvider({ children }: { children: ReactNode }) {
  const [games, setGames] = useState(() => loadGames(browserStore));

  const drop = useCallback((year: number) => {
    browserStore.remove(GAME_PREFIX + year);
    setGames((all) => {
      const next = new Map(all);
      const baseline = baselineGame(year);
      if (baseline.finalists.length) next.set(year, baseline);
      else next.delete(year);
      return next;
    });
  }, []);

  const value = useMemo<Games>(
    () => ({
      games,
      edited: (year) => {
        const game = games.get(year);
        return !!game && differs(game, baselineGame(year));
      },
      drop,
    }),
    [games, drop],
  );

  return <GamesContext.Provider value={value}>{children}</GamesContext.Provider>;
}
