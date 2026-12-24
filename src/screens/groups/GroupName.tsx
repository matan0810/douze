import { useState, type FormEvent } from 'react';
import type { GroupView } from '../../../shared/groups';
import { LIMITS } from '../../../shared/config';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { useAccount } from '../../state/account';
import { useToast } from '../../ui/toastContext';
import styles from './Groups.module.css';

/** The group's name, for a manager to change. */
export function GroupName({
  view,
  onRenamed,
}: {
  view: GroupView;
  onRenamed: (view: GroupView) => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const account = useAccount();
  const [name, setName] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (name === undefined)
    return (
      <div>
        <button type="button" className="btn btn-line" onClick={() => setName(view.name)}>
          {t.group.rename}
        </button>
      </div>
    );

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const answer = await api.renameGroup(view.id, name);
    setBusy(false);
    if (!answer.ok) return toast(t.errors[answer.error]);
    onRenamed(answer.value);
    setName(undefined);
    await account.reload();
  };

  return (
    <form className={styles.form} onSubmit={(e) => void save(e)}>
      <label className={styles.field}>
        {t.group.name}
        <input
          className="input"
          value={name}
          maxLength={LIMITS.nameMax}
          required
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
          {t.group.saveName}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setName(undefined)}>
          {t.accountPage.cancel}
        </button>
      </div>
    </form>
  );
}
