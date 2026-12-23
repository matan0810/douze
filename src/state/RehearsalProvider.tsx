import { useMemo, useState, type ReactNode } from 'react';
import type { GroupGames } from '../../shared/groups';
import { archive } from '../domain/archive';
import { MAX_YEAR } from '../domain/game';
import { isRehearsed, rehearse } from '../domain/rehearsal';
import type { Route } from '../domain/routes';
import { navigate } from '../hooks/useRoute';
import { useI18n } from '../i18n/context';
import { useIsAdmin } from './account';
import { RehearsalContext, type Rehearsal } from './rehearsal';
import { showing, ShownContext, useShown, type Shown } from './shown';

/**
 * While a rehearsal runs, its made-up group stands in for the one the server sent, on the
 * screens of the evening. It lives in memory alone, and the address ends it: any other page is
 * the real group's again, at once.
 */
export function RehearsalProvider({ route, children }: { route: Route; children: ReactNode }) {
  const { t } = useI18n();
  const admin = useIsAdmin();
  const real = useShown();
  const [evening, setEvening] = useState<GroupGames | null>(null);
  const [watched, setWatched] = useState<number | undefined>(undefined);
  const [seed, setSeed] = useState(() => Date.now() % 100_000);

  const [seen, setSeen] = useState(route);
  if (seen !== route) {
    setSeen(route);
    if (!isRehearsed(route)) setEvening(null);
  }

  const shown = useMemo<Shown | undefined>(
    () =>
      evening
        ? { ...showing(evening, watched), onWatched: setWatched, reload: () => undefined }
        : undefined,
    [evening, watched],
  );
  const on = admin && shown !== undefined && isRehearsed(route);

  const rehearsal: Rehearsal = {
    on,
    start: (plan) => {
      // A year the group does not have: the rehearsal is never taken for a real one.
      const last = Math.max(new Date().getFullYear(), ...real.years);
      const field = archive.editions.reduce((a, b) => (b.year > a.year ? b : a)).finalists;
      setEvening(
        rehearse({ ...plan, seed }, Math.min(MAX_YEAR, last + 1), field, t.rehearsal.name),
      );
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
