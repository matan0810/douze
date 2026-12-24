import { useI18n } from '../i18n/context';
import { useRehearsal } from '../state/rehearsal';
import styles from './RehearsalBar.module.css';

/** What the admin and the clock do in a real year: here one button moves it on. */
export function RehearsalBar() {
  const { t } = useI18n();
  const { step, next } = useRehearsal();
  if (step === 'over') return null;
  const { now, go } = t.rehearsal.steps[step];
  return (
    <section className={styles.bar} aria-label={t.rehearsal.name}>
      <p>{now}</p>
      <button type="button" className={styles.go} onClick={next}>
        {go}
      </button>
    </section>
  );
}
