import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Entry, Stage } from '../../shared/years';
import { archive } from '../domain/archive';
import { MAX_YEAR } from '../domain/game';
import {
  groupAt,
  isRehearsed,
  rehearse,
  STEPS,
  type Evening,
  type Field,
  type Step,
} from '../domain/rehearsal';
import type { Route } from '../domain/routes';
import { forgetMemory } from '../hooks/storage';
import { navigate } from '../hooks/useRoute';
import { useI18n } from '../i18n/context';
import { api } from '../net/api';
import { useIsAdmin } from './account';
import { RehearsalContext, type Rehearsal, type Server } from './rehearsal';
import { showing, ShownContext, useShown, type Shown } from './shown';

/** The countries of the newest year the archive knows, as they came to its final. */
function newestField(): Field {
  const { semis, finalists } = archive.editions.reduce((a, b) => (b.year > a.year ? b : a));
  const fields = semis.map((s) => s.countries);
  return { semis: fields, straight: finalists.filter((id) => !fields.flat().includes(id)) };
}

interface Running {
  evening: Evening;
  step: Step;
  /** What the one watching predicted, by stage. */
  mine: ReadonlyMap<Stage, Entry>;
  now: number;
}

/**
 * While a rehearsal runs, its made-up group stands in for the one the server sent, and answers
 * the prediction screens too. It lives in memory alone, and the address ends it: any page that
 * is not one of the year's is the real group's again, at once.
 */
export function RehearsalProvider({ route, children }: { route: Route; children: ReactNode }) {
  const { t } = useI18n();
  const admin = useIsAdmin();
  const real = useShown();
  const [running, setRunning] = useState<Running | null>(null);
  const [watched, setWatched] = useState<number | undefined>(undefined);
  const [seed, setSeed] = useState(() => Date.now() % 100_000);

  const [seen, setSeen] = useState(route);
  if (seen !== route) {
    setSeen(route);
    if (!isRehearsed(route)) setRunning(null);
  }

  const games = useMemo(
    () => running && groupAt(running.evening, running.step, running.mine, running.now),
    [running],
  );
  const shown = useMemo<Shown | undefined>(
    () =>
      games
        ? { ...showing(games, watched), onWatched: setWatched, reload: () => undefined }
        : undefined,
    [games, watched],
  );
  const on = admin && shown !== undefined && isRehearsed(route);

  // The answers are asked for after a change, so they read what is true then.
  const latest = useRef(running);
  useEffect(() => {
    latest.current = running;
  }, [running]);
  const server = useMemo<Server>(() => {
    const at = (state: Running) => groupAt(state.evening, state.step, state.mine, state.now);
    const year = (state: Running) => {
      const [view] = at(state).years;
      return view
        ? ({ ok: true, value: view } as const)
        : ({ ok: false, error: 'not-found' } as const);
    };
    const gone = { ok: false, error: 'not-found' } as const;
    return {
      readGroup: async () =>
        latest.current ? { ok: true, value: latest.current.evening.group } : gone,
      readYear: async () => (latest.current ? year(latest.current) : gone),
      saveEntry: async (_id, _year, stage, entry) => {
        const now = latest.current;
        if (!now) return gone;
        const next = { ...now, mine: new Map(now.mine).set(stage, entry) };
        latest.current = next;
        setRunning(next);
        return year(next);
      },
    };
  }, []);

  const rehearsal: Rehearsal = {
    on,
    server: on ? server : api,
    step: running?.step ?? 'over',
    next: () => {
      if (!running) return;
      const step = STEPS[STEPS.indexOf(running.step) + 1];
      if (step) setRunning({ ...running, step });
      navigate({ name: 'home' });
    },
    start: (plan, from) => {
      // A year the group does not have: the rehearsal is never taken for a real one.
      const last = Math.max(new Date().getFullYear(), ...real.years);
      const year = Math.min(MAX_YEAR, last + 1);
      setRunning({
        evening: rehearse({ ...plan, seed }, year, newestField(), t.rehearsal.name),
        step: from === 'ceremony' ? 'over' : plan.semis ? 'semis' : 'final',
        mine: new Map(),
        now: Date.now(),
      });
      forgetMemory();
      setSeed(seed + 1);
      setWatched(undefined);
      navigate({ name: 'home' });
    },
  };

  return (
    <RehearsalContext.Provider value={rehearsal}>
      <ShownContext.Provider value={on ? shown : real}>{children}</ShownContext.Provider>
    </RehearsalContext.Provider>
  );
}
