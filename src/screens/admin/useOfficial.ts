import { useCallback, useEffect, useState } from 'react';
import type { Official } from '../../../shared/official';
import { useI18n } from '../../i18n/context';
import { officialApi, type Failure, type Result } from '../../net/api';
import { useToast } from '../../ui/toastContext';

export type OfficialState =
  { kind: 'loading' } | { kind: 'failed'; error: Failure } | { kind: 'ready'; official: Official };

/** The official years from the server, and `run` to change them: each change answers with all. */
export function useOfficial() {
  const { t } = useI18n();
  const toast = useToast();
  const [state, setState] = useState<OfficialState>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const answer = await officialApi.read();
    setState(
      answer.ok
        ? { kind: 'ready', official: answer.value }
        : { kind: 'failed', error: answer.error },
    );
  }, []);

  useEffect(() => {
    // The first load starts here and sets its state when the server answers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /** Makes a change, shows what the server answers, and says `done` or what went wrong. */
  const run = async (change: Promise<Result<Official>>, done: string): Promise<boolean> => {
    setBusy(true);
    const answer = await change;
    setBusy(false);
    if (answer.ok) setState({ kind: 'ready', official: answer.value });
    toast(answer.ok ? done : t.errors[answer.error]);
    return answer.ok;
  };

  return { state, busy, reload: load, run };
}
