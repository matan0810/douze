import { useI18n } from '../i18n/context';
import styles from './Loading.module.css';

/** A page whose content is on its way. */
export function Loading() {
  const { t } = useI18n();
  return (
    <p className={styles.loading} role="status">
      {t.group.loading}
    </p>
  );
}
