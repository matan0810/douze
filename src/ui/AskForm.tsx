import { useState, type RefObject } from 'react';
import { isWordTyped } from '../domain/isWordTyped';
import { useI18n } from '../i18n/context';
import styles from './AskForm.module.css';
import type { Question } from './askContext';

interface Props {
  question: Question;
  cancelRef: RefObject<HTMLButtonElement | null>;
  onReply: (yes: boolean) => void;
}

/** What is asked, the word to type when there is one, and the two ways to answer. */
export function AskForm({ question, cancelRef, onReply }: Props) {
  const { t } = useI18n();
  const [typed, setTyped] = useState('');
  const { text, yes, danger, word } = question;
  const ready = word === undefined || isWordTyped(typed, word);
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onReply(true);
      }}
    >
      <p>{text}</p>
      {word !== undefined && (
        <label className={styles.field}>
          {t.deleteAccount.typeWord(word)}
          <input
            className="input"
            value={typed}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>
      )}
      <div className={styles.choices}>
        <button
          ref={cancelRef}
          type="button"
          className="btn btn-line"
          onClick={() => onReply(false)}
        >
          {t.accountPage.cancel}
        </button>
        <button
          type="submit"
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          disabled={!ready}
        >
          {yes}
        </button>
      </div>
    </form>
  );
}
