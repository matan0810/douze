import { useCallback, useEffect, useState } from 'react';
import { api, type Failure } from '../../net/api';
import { forgetInvite, inviteOf } from '../../state/invites';

export type Invite =
  | { kind: 'loading' }
  | { kind: 'failed'; error: Failure }
  /** `null`: a link from before the server kept them, that this device does not have either. */
  | { kind: 'ready'; secret: string | null };

/**
 * The group's invitation, for its managers. A link this device kept from before the server
 * did is handed over once, so the one already sent goes on working and shows everywhere.
 */
export function useInvite(group: string) {
  const [invite, setInvite] = useState<Invite>({ kind: 'loading' });
  const read = useCallback(async (): Promise<Invite> => {
    const kept = await api.readInvite(group);
    if (!kept.ok) return { kind: 'failed', error: kept.error };
    const mine = inviteOf(group);
    if (kept.value === null && mine) {
      const handed = await api.keepInvite(group, mine);
      if (handed.ok) {
        forgetInvite(group);
        return { kind: 'ready', secret: handed.value };
      }
      // One that was renewed since is of no more use; after a failure the next visit tries again.
      if (handed.error === 'invite-wrong') forgetInvite(group);
      return { kind: 'ready', secret: null };
    }
    if (kept.value !== null) forgetInvite(group);
    return { kind: 'ready', secret: kept.value };
  }, [group]);

  useEffect(() => {
    let live = true;
    void read().then((next) => live && setInvite(next));
    return () => {
      live = false;
    };
  }, [read]);

  const retry = () => {
    setInvite({ kind: 'loading' });
    void read().then(setInvite);
  };
  const renewed = (secret: string) => setInvite({ kind: 'ready', secret });
  return { invite, retry, renewed };
}
