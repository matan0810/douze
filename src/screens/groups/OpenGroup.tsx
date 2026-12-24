import { useState, type FormEvent } from 'react';
import { parseName } from '../../../shared/groups';
import { navigate } from '../../hooks/useRoute';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { useAccount } from '../../state/account';
import { rememberInvite } from '../../state/invites';
import { Icon } from '../../ui/Icon';
import styles from './Groups.module.css';

/**
 * Opens a group: with friends, or for someone on their own, who is a group of one. That one is
 * named after them and leads straight to predicting; it is a group like any other, so
 * friends can be invited to it later.
 */
export function OpenGroup() {
  const { t } = useI18n();
  const { choose, reload } = useAccount();
  const [alone, setAlone] = useState(false);
  const [group, setGroup] = useState('');
  const [me, setMe] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const myName = parseName(me);
  const groupName = alone ? myName && parseName(t.groups.aloneName(myName)) : parseName(group);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!groupName || !myName) return;
    setBusy(true);
    const made = await api.createGroup(groupName, myName);
    if (!made.ok) {
      setBusy(false);
      return setError(t.errors[made.error]);
    }
    const { group: view, invite } = made.value;
    if (invite) rememberInvite(view.id, invite);
    choose(view.id);
    await reload();
    navigate(alone ? { name: 'mine' } : { name: 'group', id: view.id });
  };

  return (
    <form className={styles.form} onSubmit={create} aria-labelledby="create">
      <h2 id="create" className="section-label">
        {t.groups.create}
      </h2>
      <div className={styles.how} role="group" aria-label={t.groups.how}>
        {[false, true].map((way) => (
          <button
            key={String(way)}
            type="button"
            aria-pressed={way === alone}
            onClick={() => setAlone(way)}
          >
            <Icon name={way ? 'person' : 'group'} size={18} />
            {way ? t.groups.alone : t.groups.together}
          </button>
        ))}
      </div>
      {alone ? (
        <p className={styles.muted}>{t.groups.aloneHint}</p>
      ) : (
        <label className={styles.field}>
          <span>{t.groups.groupName}</span>
          <input
            className="input"
            value={group}
            maxLength={40}
            onChange={(e) => setGroup(e.target.value)}
          />
        </label>
      )}
      <label className={styles.field}>
        <span>{alone ? t.groups.aloneMyName : t.groups.myName}</span>
        <input
          className="input"
          value={me}
          maxLength={40}
          onChange={(e) => setMe(e.target.value)}
        />
      </label>
      {error && (
        <p className="note note-warn" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={!groupName || !myName || busy}>
        <Icon name="plus" size={16} />
        {alone ? t.groups.aloneButton : t.groups.createButton}
      </button>
    </form>
  );
}
