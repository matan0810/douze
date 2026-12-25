import { useRef, useState } from 'react';
import { useI18n } from '../../i18n/context';
import { clearSession } from '../../state/session';
import { Danger } from '../../ui/Danger';
import { Dialog } from '../../ui/Dialog';
import { useToast } from '../../ui/toastContext';
import { DeleteAccountForm } from './DeleteAccountForm';

/** Deleting the account, as every site of the owner's asks it (DESIGN.md, section 4). */
export function DeleteAccount() {
  const { t } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  // Set once the server no longer knows this session: closing then leads to signing in.
  const over = useRef(false);
  const close = () => {
    setOpen(false);
    if (over.current) clearSession();
  };

  return (
    <Danger warning={t.deleteAccount.warning}>
      <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
        {t.deleteAccount.title}
      </button>
      <Dialog
        open={open}
        onClose={close}
        label={t.deleteAccount.title}
        header={<h2>{t.deleteAccount.title}</h2>}
        focus={cancel}
      >
        <DeleteAccountForm
          cancelRef={cancel}
          onCancel={close}
          onSignedOut={() => {
            over.current = true;
          }}
          onDeleted={() => {
            clearSession();
            toast(t.deleteAccount.done);
          }}
        />
      </Dialog>
    </Danger>
  );
}
