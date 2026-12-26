import { useState, type FormEvent } from 'react';
import type { GroupView } from '../../../shared/groups';
import { LIMITS } from '../../../shared/config';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { useAccount } from '../../state/account';
import { Dialog } from '../../ui/Dialog';
import { Icon } from '../../ui/Icon';
import { useToast } from '../../ui/toastContext';
import styles from './Groups.module.css';

interface Props {
  view: GroupView;
  onRenamed: (view: GroupView) => void;
}

/** The pencil beside the group's name, for a manager: the name is changed in a window. */
export function GroupName({ view, onRenamed }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const account = useAccount();
  const [name, setName] = useState<string>();
  const [busy, setBusy] = useState(false);
  const close = () => setName(undefined);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (name === undefined) return;
    setBusy(true);
    const answer = await api.renameGroup(view.id, name);
    setBusy(false);
    if (!answer.ok) return toast(t.errors[answer.error]);
    onRenamed(answer.value);
    close();
    await account.reload();
  };

  return (
    <>
      <button type="button" aria-label={t.group.rename} onClick={() => setName(view.name)}>
        <Icon name="edit" size={18} />
      </button>
      <Dialog
        open={name !== undefined}
        label={t.group.rename}
        header={<h2 className={styles.moveTitle}>{t.group.rename}</h2>}
        onClose={close}
      >
        <form className={styles.section} onSubmit={(e) => void save(e)}>
          <label className={styles.field}>
            {t.group.name}
            <input
              className="input"
              value={name ?? ''}
              maxLength={LIMITS.nameMax}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary" disabled={busy || !name?.trim()}>
              {t.group.saveName}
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
