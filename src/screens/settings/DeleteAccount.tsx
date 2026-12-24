import { useState } from 'react';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { clearSession } from '../../state/session';
import { Danger } from '../../ui/Danger';
import { useToast } from '../../ui/toastContext';
import styles from './Settings.module.css';

/** Deleting the account: folded away, and asked twice. */
export function DeleteAccount() {
  const { t } = useI18n();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const remove = async () => {
    const answer = await api.deleteMe();
    if (!answer.ok) return toast(t.errors[answer.error]);
    clearSession();
    toast(t.signIn.deleted);
  };

  return (
    <Danger warning={t.signIn.deleteWarning}>
      {asking ? (
        <div className={styles.confirm} role="group" aria-label={t.signIn.delete}>
          <p>{t.signIn.deleteConfirm}</p>
          <button type="button" className="btn btn-line" onClick={() => void remove()}>
            {t.signIn.deleteYes}
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setAsking(false)}>
            {t.accountPage.cancel}
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-quiet" onClick={() => setAsking(true)}>
          {t.signIn.delete}
        </button>
      )}
    </Danger>
  );
}
