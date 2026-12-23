import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GroupGames } from '../../shared/groups';
import { groupGame } from '../domain/groupYear';
import { parseRoute } from '../domain/routes';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { api, GROUP_CHANGED, type Result } from '../net/api';
import { useAccount } from './account';
import { ShownContext, type Shown } from './shown';
import { parseWatched, waitingYear, WATCHED_KEY, withWatched } from './watched';

/** What is on the screen is asked for again when the person comes back to it after this. */
const STALE = 15_000;

/** Reads the group on show, whole, and keeps it fresh as people play. */
export function ShownProvider({ children }: { children: ReactNode }) {
  const { group, reload: reloadAccount } = useAccount();
  const id = group?.id;
  const [watched, setWatched] = useLocalStorage(WATCHED_KEY, {}, parseWatched);
  const [known, setKnown] = useState<{ id: string; answer: Result<GroupGames> } | null>(null);
  // Only the last request's answer counts: an older one may still be on its way.
  const asked = useRef(0);
  const at = useRef(0);

  const load = useCallback(async () => {
    if (!id) return;
    const mine = ++asked.current;
    at.current = Date.now();
    const answer = await api.readGames(id);
    if (mine !== asked.current) return;
    // No longer in the group: the account knows which are left.
    if (!answer.ok && answer.error === 'unauthorized') void reloadAccount();
    setKnown((before) =>
      // A failed refresh keeps what is already on the screen.
      !answer.ok && before?.id === id && before.answer.ok ? before : { id, answer },
    );
  }, [id, reloadAccount]);

  useEffect(() => {
    // The first load starts here and sets its state when the server answers.
    void load();
    // A change made here is followed at once, several in a row (saving a year) together.
    let soon: ReturnType<typeof setTimeout> | undefined;
    const changed = () => {
      clearTimeout(soon);
      soon = setTimeout(() => void load(), 100);
    };
    const back = () => {
      if (!document.hidden && Date.now() - at.current > STALE) void load();
    };
    // Home and "My prediction" are about now: a year a manager just opened must be there.
    const moved = () => {
      const { name } = parseRoute(window.location.hash);
      if (name === 'home' || name === 'mine') void load();
      else back();
    };
    window.addEventListener(GROUP_CHANGED, changed);
    window.addEventListener('hashchange', moved);
    document.addEventListener('visibilitychange', back);
    return () => {
      clearTimeout(soon);
      window.removeEventListener(GROUP_CHANGED, changed);
      window.removeEventListener('hashchange', moved);
      document.removeEventListener('visibilitychange', back);
    };
  }, [load]);

  const value = useMemo<Shown>(() => {
    const reload = () => void load();
    const onWatched = (year: number) => {
      if (id) setWatched(withWatched(watched, id, year));
    };
    const none = { games: new Map(), years: [], reload, onWatched };
    const answer = known && known.id === id ? known.answer : undefined;
    if (!answer) return { state: 'loading', ...none };
    if (!answer.ok) return { state: 'failed', error: answer.error, ...none };
    const { group: view } = answer.value;
    const games = new Map(answer.value.years.map((y) => [y.year, groupGame(y, view.members)]));
    const years = answer.value.years.map((y) => y.year);
    const waiting = waitingYear(games, years, watched[view.id]);
    return {
      state: 'ready',
      games,
      years,
      source: answer.value,
      ...(waiting !== undefined && { waiting }),
      onWatched,
      reload,
    };
  }, [known, id, load, watched, setWatched]);
  return <ShownContext.Provider value={value}>{children}</ShownContext.Provider>;
}
