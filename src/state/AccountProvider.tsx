import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Me } from '../../shared/accounts';
import { isId } from '../../shared/ids';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { api, apiOrigin, type Result } from '../net/api';
import { AccountContext, groupOnShow, type Account, type AccountState } from './account';
import { clearSession, loadSession, useSession } from './session';

const GROUP_KEY = 'eurorank:group';

/** Asks the server for the signed-in account's groups, once for the whole page. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const token = useSession()?.token;
  // The last answer, with the session it is about: another session's is never shown.
  const [known, setKnown] = useState<{ token: string; answer: Result<Me> } | null>(null);
  const [chosen, choose] = useLocalStorage<string | null>(GROUP_KEY, null, (v) =>
    isId(v) ? v : undefined,
  );

  const reload = useCallback(async () => {
    const asked = loadSession()?.token;
    if (!asked || !apiOrigin()) return;
    const answer = await api.me();
    // A session the server no longer knows (ended elsewhere, or expired) is dropped.
    if (!answer.ok && answer.error === 'unauthorized') return clearSession();
    setKnown((before) =>
      // A failed refresh keeps the groups already on the screen.
      !answer.ok && before?.token === asked && before.answer.ok ? before : { token: asked, answer },
    );
  }, []);

  useEffect(() => {
    // The first load starts here and sets its state when the server answers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (token) void reload();
  }, [token, reload]);

  const value = useMemo<Account>(() => {
    const state = stateOf(token, known);
    const group = state.kind === 'ready' ? groupOnShow(state.groups, chosen) : undefined;
    return { state, group, choose, reload };
  }, [token, known, chosen, choose, reload]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

function stateOf(
  token: string | undefined,
  known: { token: string; answer: Result<Me> } | null,
): AccountState {
  if (!token || !apiOrigin()) return { kind: 'out' };
  if (known?.token !== token) return { kind: 'loading' };
  const { answer } = known;
  if (!answer.ok) return { kind: 'failed', error: answer.error };
  const { groups, code, admin = false } = answer.value;
  return { kind: 'ready', groups, code, admin };
}
