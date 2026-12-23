import { useEffect, useState } from 'react';
import type { Preview } from '../../../shared/groups';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { api, type Failure } from '../../net/api';
import { useAccount } from '../../state/account';
import { rememberInvite } from '../../state/invites';
import { useSession } from '../../state/session';
import { PageTitle } from '../../ui/PageTitle';
import { NameChoice } from './NameChoice';
import { SignInButton } from './SignInButton';
import styles from './Groups.module.css';

/** The group's page, in place of the invitation: the secret is not kept in the history. */
function enter(id: string) {
  window.history.replaceState(null, '', routeHash({ name: 'group', id }));
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/**
 * Joining from an invitation link: sign in, then tap one's own name, or say one is new.
 * Someone already in the group goes straight to it.
 */
export function JoinScreen({ id, secret }: { id: string; secret: string }) {
  const { t } = useI18n();
  const { state, choose, reload } = useAccount();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const session = useSession();
  const member = state.kind === 'ready' && state.groups.some((g) => g.id === id);

  useEffect(() => {
    let live = true;
    void api.preview(id, secret).then((answer) => {
      if (!live) return;
      if (answer.ok) setPreview(answer.value);
      else setFailed(answer.error);
    });
    return () => {
      live = false;
    };
  }, [id, secret]);

  useEffect(() => {
    if (!member) return;
    choose(id);
    enter(id);
  }, [member, id, choose]);

  const join = async (name: string, claim: boolean) => {
    setBusy(true);
    setFailed(null);
    const answer = await api.join(id, secret, name, claim);
    if (!answer.ok) {
      setBusy(false);
      return setFailed(answer.error);
    }
    rememberInvite(id, secret);
    // Once the account knows its new group, the effect above goes in.
    await reload();
    setBusy(false);
  };

  const choosing = !!session && !!preview && !member;
  const free = preview?.members.some((m) => !m.held) ?? false;
  return (
    <div className={styles.page}>
      <PageTitle
        eyebrow={t.eyebrow.join}
        start={choosing ? t.join.who : t.join.titleStart}
        end={choosing ? '' : t.join.titleEnd}
        lead={
          preview
            ? `${t.join.lead(preview.name)}${choosing ? ` ${free ? t.join.tap : t.join.newHere}` : ''}`
            : ''
        }
      />
      {failed && (
        <p className="note note-warn" role="alert">
          {failed === 'invite-wrong' ? t.join.invalid : t.errors[failed]}
        </p>
      )}
      {preview && !session && (
        <div className={styles.actions}>
          <p className={styles.muted}>{t.signIn.toJoin}</p>
          <SignInButton />
        </div>
      )}
      {choosing && (
        <NameChoice
          members={preview.members}
          busy={busy || state.kind === 'loading'}
          onChoose={(name, claim) => void join(name, claim)}
        />
      )}
    </div>
  );
}
