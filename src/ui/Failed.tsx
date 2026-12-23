import { useI18n } from '../i18n/context';
import type { Failure } from '../net/api';
import styles from './Loading.module.css';

/** A page whose content did not come, and a way to try again. */
export function Failed({ error, onRetry }: { error: Failure; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className={styles.loading}>
      <p role="alert">{t.errors[error]}</p>
      <button type="button" className="btn btn-line" onClick={onRetry}>
        {t.group.retry}
      </button>
    </div>
  );
}
