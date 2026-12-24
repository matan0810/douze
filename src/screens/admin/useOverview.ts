import { useCallback, useEffect, useState } from 'react';
import type { Overview } from '../../../shared/site';
import { useI18n } from '../../i18n/context';
import { adminApi, type Failure, type Result } from '../../net/api';
import { useSite } from '../../state/site';
import { useToast } from '../../ui/toastContext';

export interface Whole {
  /** The site as a whole, once read. */
  overview: Overview | undefined;
  error: Failure | undefined;
  busy: boolean;
  reload: () => Promise<void>;
  /** Makes a change, shows what the server answers, and says `done` or what went wrong. */
  run: (change: Promise<Result<Overview>>, done: string) => Promise<boolean>;
}

/** The site as a whole, for its admin: each change answers with all of it. */
export function useOverview(): Whole {
  const { t } = useI18n();
  const toast = useToast();
  const { show } = useSite();
  const [overview, setOverview] = useState<Overview>();
  const [error, setError] = useState<Failure>();
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const answer = await adminApi.read();
    if (answer.ok) setOverview(answer.value);
    setError(answer.ok ? undefined : answer.error);
  }, []);

  useEffect(() => {
    // The first load starts here and sets its state when the server answers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const run: Whole['run'] = async (change, done) => {
    setBusy(true);
    const answer = await change;
    setBusy(false);
    if (answer.ok) {
      setOverview(answer.value);
      show(answer.value.news);
    }
    toast(answer.ok ? done : t.errors[answer.error]);
    return answer.ok;
  };

  return { overview, error, busy, reload, run };
}
