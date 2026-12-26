import { useState, type FormEvent } from 'react';
import { LIMITS } from '../../../shared/config';
import { parseName, type GroupView } from '../../../shared/groups';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { Dialog } from '../../ui/Dialog';
import { Icon } from '../../ui/Icon';
import { useToast } from '../../ui/toastContext';
import styles from './Groups.module.css';

interface Props {
  view: GroupView;
  onChange: (view: GroupView) => void;
}

/** A manager adds someone who has not signed in: a nickname, and nothing else is asked. */
export function AddMember({ view, onChange }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const [name, setName] = useState<string>();
  const [busy, setBusy] = useState(false);
  const wanted = parseName(name);
  const close = () => setName(undefined);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!wanted) return;
    setBusy(true);
    const answer = await api.addMember(view.id, wanted);
    setBusy(false);
    if (!answer.ok) return toast(t.errors[answer.error]);
    onChange(answer.value);
    close();
  };

  return (
    <>
      <button
        type="button"
        className={`${styles.card} ${styles.fresh}`}
        onClick={() => setName('')}
      >
        <Icon name="plus" size={22} />
        <span className={styles.name}>{t.manage.add}</span>
      </button>
      <Dialog
        open={name !== undefined}
        label={t.manage.add}
        header={<h2 className={styles.moveTitle}>{t.manage.add}</h2>}
        onClose={close}
      >
        <form className={styles.section} onSubmit={(e) => void save(e)}>
          <label className={styles.field}>
            {t.manage.nickname}
            <input
              className="input"
              value={name ?? ''}
              maxLength={LIMITS.nameMax}
              autoComplete="off"
              required
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <p className={styles.muted}>{t.manage.addHint}</p>
          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary" disabled={busy || !wanted}>
              {t.manage.addButton}
            </button>
            <button type="button" className="btn btn-quiet" onClick={close}>
              {t.accountPage.cancel}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
