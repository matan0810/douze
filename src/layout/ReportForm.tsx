import { useState, type FormEvent } from 'react';
import { REPORT_MAX, REPORTS_PER_DAY } from '../../shared/reports';
import { screenAt } from '../domain/failure';
import { useI18n } from '../i18n/context';
import { api } from '../net/api';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/toastContext';
import styles from './ReportForm.module.css';

/** Something went wrong: a person's own words, over the screen they were on, which goes along. */
export function ReportForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const answer = await api.report({
      words,
      screen: screenAt(window.location.hash),
      version: __APP_VERSION__,
    });
    setBusy(false);
    if (!answer.ok)
      return toast(
        answer.error === 'rate-limited'
          ? t.report.tooMany(REPORTS_PER_DAY)
          : t.errors[answer.error],
      );
    setWords('');
    onClose();
    toast(t.report.sent);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label={t.report.title}
      header={<h2 className={styles.title}>{t.report.title}</h2>}
    >
      <form className={styles.form} onSubmit={(e) => void send(e)}>
        <label className={styles.field}>
          {t.report.what}
          <textarea
            className="input"
            rows={4}
            maxLength={REPORT_MAX}
            required
            value={words}
            aria-describedby="report-note"
            onChange={(e) => setWords(e.target.value)}
          />
        </label>
        <p id="report-note" className={styles.note}>
          {t.report.note}
        </p>
        <button type="submit" className="btn btn-primary" disabled={busy || !words.trim()}>
          {t.report.send}
        </button>
      </form>
    </Dialog>
  );
}
