import { useCallback, useEffect, useState } from 'react';
import type { GroupView } from '../../../shared/groups';
import { type Failure } from '../../net/api';
import { useRehearsal } from '../../state/rehearsal';
import { useSession } from '../../state/session';

export type GroupState =
  | { kind: 'loading' }
  /** Signed in, but not a member of this group. */
  | { kind: 'out' }
  | { kind: 'failed'; error: Failure }
  | { kind: 'ready'; view: GroupView };

/** A group as the signed-in person sees it, loaded from the server. */
export function useGroupView(id: string) {
  const session = useSession();
  const { server } = useRehearsal();
  const [state, setState] = useState<GroupState>({ kind: 'loading' });

  const load = useCallback(async () => {
    // Signed out, the opening page stands in place of every group's (App.tsx).
    if (!session) return;
    setState({ kind: 'loading' });
    const answer = await server.readGroup(id);
    if (!answer.ok)
      return setState(
        answer.error === 'unauthorized' ? { kind: 'out' } : { kind: 'failed', error: answer.error },
      );
    setState({ kind: 'ready', view: answer.value });
  }, [id, session, server]);

  useEffect(() => {
    // The first load starts here and sets its state when the server answers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /** Shows a view the server sent back after a change, without another round trip. */
  const show = (view: GroupView) =>
    setState((now) => (now.kind === 'ready' ? { ...now, view } : now));

  return { state, reload: load, show };
}
