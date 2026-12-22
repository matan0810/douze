import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { saveSession } from '../../state/session';
import { PageTitle } from '../../ui/PageTitle';
import { SignInButton } from './SignInButton';
import styles from './Groups.module.css';

/**
 * The page Google's sign-in comes back to: the one-time code in the address becomes a
 * session on this device, the address is replaced at once so the code is not kept in the
 * history, and the person goes on to where they were.
 */
export function SignedScreen({ code }: { code: string }) {
  const { t } = useI18n();
  const ended = !/^[\w-]{43}$/.test(code);
  const [failed, setFailed] = useState(ended);
  // A code works once: strict mode runs effects twice, and the second would burn it.
  const started = useRef(false);

  useEffect(() => {
    if (ended || started.current) return;
    started.current = true;
    history.replaceState(null, '', `${location.pathname}${location.search}#/signed-in`);
    void api.collectSession(code).then((answer) => {
      if (!answer.ok) return setFailed(true);
      const { back, ...session } = answer.value;
      saveSession(session);
      history.replaceState(null, '', `${location.pathname}${location.search}#${back ?? '/groups'}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  }, [code, ended]);

  return (
    <div className={styles.page}>
      <PageTitle
        eyebrow={t.eyebrow.groups}
        start={t.signIn.titleStart}
        end={t.signIn.titleEnd}
        lead=""
      />
      {failed ? (
        <div className={styles.actions}>
          <p className="note note-warn" role="alert">
            {code === 'unavailable' ? t.signIn.unavailable : t.signIn.failed}
          </p>
          <SignInButton />
        </div>
      ) : (
        <p className={styles.muted}>{t.group.loading}</p>
      )}
    </div>
  );
}
