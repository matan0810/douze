import { useState, type FormEvent, type RefObject } from 'react';

import { isWordTyped } from '../../domain/isWordTyped';
import { useI18n } from '../../i18n/context';
import { api, type Failure } from '../../net/api';
import styles from './Settings.module.css';

interface Props {
  cancelRef: RefObject<HTMLButtonElement | null>;
  onCancel: () => void;
  onSignedOut: () => void;
  onDeleted: () => void;
}

/** What deleting takes and what it leaves; the red button waits for the word. */
export function DeleteAccountForm({ cancelRef, onCancel, onSignedOut, onDeleted }: Props) {
  const { t } = useI18n();
  const words = t.deleteAccount;
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const ready = isWordTyped(typed, words.word) && !busy && error !== 'unauthorized';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    const answer = await api.deleteMe();
    if (answer.ok) return onDeleted();
    setBusy(false);
    setError(answer.error);
    if (answer.error === 'unauthorized') onSignedOut();
  };

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)}>
      <p>{words.intro}</p>
      <div>
        <h3>{words.goes}</h3>
        <ul>
          {words.goesList.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <div>
        <h3>{words.stays}</h3>
        <ul>
          {words.staysList.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <label className={styles.field}>
        {words.typeWord(words.word)}
        <input
          className="input"
          value={typed}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => setTyped(e.target.value)}
        />
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error === 'unauthorized'
            ? words.signedOut
            : error === 'owner-stays'
              ? words.ownerStays
              : words.failed}
        </p>
      )}
      <div className={styles.choices}>
        <button ref={cancelRef} type="button" className="btn btn-line" onClick={onCancel}>
          {t.accountPage.cancel}
        </button>
        <button type="submit" className="btn btn-danger" disabled={!ready}>
          {words.title}
        </button>
      </div>
    </form>
  );
}
